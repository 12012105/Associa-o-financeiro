-- 0024: acesso rápido ao portal com lote + PIN de 4 números, para quem tem dificuldade com e-mail e senha.
--  * Só o administrador cria, troca o PIN, destrava e desliga, sempre com justificativa.
--  * O PIN nunca chega ao banco: guarda-se o HMAC feito no servidor, diferente para cada proprietário.
--  * 5 erros seguidos no lote travam o acesso até o administrador liberar.
--  * O usuário criado não tem senha: só entra pelo servidor, depois de o banco aprovar o PIN.
create table public.acesso_rapido (
  owner_id   uuid primary key references public.owners(id),
  user_id    uuid not null unique references public.profiles(id),
  pin_hmac   text not null check (pin_hmac ~ '^[0-9a-f]{64}$'),
  erros      int not null default 0,
  travado_em timestamptz,
  criado_em  timestamptz not null default now(),
  pin_em     timestamptz not null default now(),
  ultimo_em  timestamptz
);
alter table public.acesso_rapido enable row level security;
revoke all on public.acesso_rapido from public, anon, authenticated, service_role;

-- "18 c" e "18C" são o mesmo lote.
create function public._lote_normal(p text) returns text language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(p, ''), '\s', '', 'g'))
$$;

create function public._acesso_rapido_do_lote(p_lote text)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select a.owner_id from public.acesso_rapido a
  where exists (select 1 from public.lot_owners lo join public.lots l on l.id = lo.lot_id
                where lo.owner_id = a.owner_id and lo.valid_to is null and l.active
                  and public._lote_normal(l.code) = public._lote_normal(p_lote))
$$;

-- ───────────── entrada (só o servidor) ─────────────
create function public.acesso_rapido_candidatos(p_lote text)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select * from public._acesso_rapido_do_lote(p_lote)
$$;

-- p_hmacs: {"owner_id": "hmac do PIN digitado para aquele proprietário"}. Nunca dá erro: a contagem precisa ficar gravada.
create function public.acesso_rapido_entrar(p_lote text, p_hmacs jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare ids uuid[]; certos uuid[]; r record; v jsonb;
begin
  select array_agg(x) into ids from public._acesso_rapido_do_lote(p_lote) x;
  if ids is null then return jsonb_build_object('situacao', 'errado'); end if;
  perform 1 from public.acesso_rapido where owner_id = any (ids) order by owner_id for update;
  if not exists (select 1 from public.acesso_rapido where owner_id = any (ids) and travado_em is null) then
    return jsonb_build_object('situacao', 'travado');
  end if;

  select array_agg(a.owner_id) into certos
    from public.acesso_rapido a join public.owners o on o.id = a.owner_id join public.profiles p on p.id = a.user_id
   where a.owner_id = any (ids) and a.travado_em is null and a.pin_hmac = p_hmacs ->> a.owner_id::text
     and o.active and o.portal_status = 'liberado' and o.profile_id = a.user_id and p.active and p.role = 'associado';

  if cardinality(certos) = 1 then
    update public.acesso_rapido set erros = 0, ultimo_em = now() where owner_id = certos[1];
    select jsonb_build_object('situacao', 'ok', 'email', p.email) into v
      from public.acesso_rapido a join public.profiles p on p.id = a.user_id where a.owner_id = certos[1];
    return v;
  end if;

  for r in update public.acesso_rapido set erros = erros + 1, travado_em = case when erros + 1 >= 5 then now() end
            where owner_id = any (ids) and travado_em is null returning owner_id, travado_em loop
    if r.travado_em is not null then
      perform public._audit('ACESSO_RAPIDO_TRAVADO', 'owners', r.owner_id::text, jsonb_build_object('motivo', '5 erros seguidos'));
    end if;
  end loop;
  return jsonb_build_object('situacao', 'errado');
end $$;

-- ───────────── administração ─────────────
-- Outros acessos rápidos que dividem algum lote com este proprietário: o PIN não pode ser igual ao deles.
create function public.acesso_rapido_vizinhos(p_owner uuid)
returns setof uuid language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador cuida do acesso rápido.');
  return query select a.owner_id from public.acesso_rapido a
    where a.owner_id <> p_owner and exists (
      select 1 from public.lot_owners x join public.lot_owners y on y.lot_id = x.lot_id
      where x.owner_id = p_owner and y.owner_id = a.owner_id and x.valid_to is null and y.valid_to is null);
end $$;

create function public._acesso_rapido_pin_livre(p_owner uuid, p_vizinhos jsonb)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.acesso_rapido_vizinhos(p_owner) v join public.acesso_rapido a on a.owner_id = v
             where a.pin_hmac = p_vizinhos ->> v::text or not coalesce(p_vizinhos, '{}'::jsonb) ? v::text) then
    raise exception 'Sorteie outro PIN.' using errcode = 'PIN01';
  end if;
end $$;

create function public.criar_acesso_rapido(p_owner uuid, p_user uuid, p_pin_hmac text, p_vizinhos jsonb, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.owners%rowtype; j text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador cria acesso rápido.');
  j := public._just(p_justificativa);
  select * into o from public.owners where id = p_owner for update;
  if not found then raise exception 'Proprietário não encontrado.'; end if;
  if not o.active then raise exception 'Proprietário inativo.'; end if;
  if o.profile_id is not null then raise exception 'Este proprietário já tem acesso ao portal.'; end if;
  if not exists (select 1 from public.lot_owners lo join public.lots l on l.id = lo.lot_id where lo.owner_id = p_owner and lo.valid_to is null and l.active) then
    raise exception 'O proprietário precisa ter um terreno ativo.';
  end if;
  if not exists (select 1 from public.profiles where id = p_user and role = 'associado' and not active)
     or exists (select 1 from public.access_requests where user_id = p_user) then
    raise exception 'Usuário inválido para acesso rápido.';
  end if;
  perform public._acesso_rapido_pin_livre(p_owner, p_vizinhos);
  insert into public.acesso_rapido (owner_id, user_id, pin_hmac) values (p_owner, p_user, p_pin_hmac);
  update public.owners set profile_id = p_user, portal_status = 'liberado' where id = p_owner;
  update public.profiles set active = true where id = p_user;
  perform public._audit('ACESSO_RAPIDO_CRIADO', 'owners', p_owner::text, jsonb_build_object('justificativa', j));
end $$;

create function public.trocar_pin_acesso_rapido(p_owner uuid, p_pin_hmac text, p_vizinhos jsonb, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare j text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador troca o PIN.');
  j := public._just(p_justificativa);
  perform 1 from public.acesso_rapido where owner_id = p_owner for update;
  if not found then raise exception 'Este proprietário não tem acesso rápido.'; end if;
  perform public._acesso_rapido_pin_livre(p_owner, p_vizinhos);
  update public.acesso_rapido set pin_hmac = p_pin_hmac, pin_em = now(), erros = 0, travado_em = null where owner_id = p_owner;
  perform public._audit('ACESSO_RAPIDO_PIN_TROCADO', 'owners', p_owner::text, jsonb_build_object('justificativa', j));
end $$;

create function public.destravar_acesso_rapido(p_owner uuid, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare j text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador destrava o acesso.');
  j := public._just(p_justificativa);
  update public.acesso_rapido set erros = 0, travado_em = null where owner_id = p_owner and travado_em is not null;
  if not found then raise exception 'Este acesso não está travado.'; end if;
  perform public._audit('ACESSO_RAPIDO_DESTRAVADO', 'owners', p_owner::text, jsonb_build_object('justificativa', j));
end $$;

-- Desliga de vez: o usuário fica inativo (o aparelho perdido para de funcionar) e o proprietário volta a poder
-- se cadastrar com e-mail ou ganhar outro acesso rápido. O histórico dele continua.
create function public.desligar_acesso_rapido(p_owner uuid, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare j text; u uuid;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador desliga o acesso rápido.');
  j := public._just(p_justificativa);
  perform 1 from public.owners where id = p_owner for update;
  delete from public.acesso_rapido where owner_id = p_owner returning user_id into u;
  if u is null then raise exception 'Este proprietário não tem acesso rápido.'; end if;
  update public.owners set profile_id = null, portal_status = 'pendente' where id = p_owner and profile_id = u;
  update public.profiles set active = false where id = u;
  perform public._audit('ACESSO_RAPIDO_DESLIGADO', 'owners', p_owner::text, jsonb_build_object('justificativa', j));
end $$;

create function public.situacao_acesso_rapido()
returns table (owner_id uuid, travado boolean, criado_em timestamptz, ultimo_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._exigir_papel(array['admin', 'treasurer']::public.app_role[], 'Sem permissão.');
  return query select a.owner_id, a.travado_em is not null, a.criado_em, a.ultimo_em from public.acesso_rapido a;
end $$;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
            and p.proname = any (array['_lote_normal', '_acesso_rapido_do_lote', 'acesso_rapido_candidatos', 'acesso_rapido_entrar', 'acesso_rapido_vizinhos',
              '_acesso_rapido_pin_livre', 'criar_acesso_rapido', 'trocar_pin_acesso_rapido', 'destravar_acesso_rapido', 'desligar_acesso_rapido', 'situacao_acesso_rapido'])
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', r.sig);
    if r.proname in ('acesso_rapido_candidatos', 'acesso_rapido_entrar') then
      execute format('grant execute on function %s to service_role', r.sig);
    elsif r.proname not like '\_%' then
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;
  end loop;
end $$;
