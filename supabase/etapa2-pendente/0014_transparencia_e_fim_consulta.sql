-- 0014 (somente no Supabase de TESTES)
-- 1) Perfil Consulta deixa de dar acesso: app_is_staff() = administrador, tesoureiro e auditor.
--    O valor 'view' continua existindo no enum (histórico e auditoria), mas sem acesso.
-- 2) alterar_perfil_usuario deixa de aceitar a função Consulta.
-- 3) transparencia_financeira(): somente totais agregados, sem identificação de terrenos/pessoas,
--    com ocultação de grupos de 1 a 4 cobranças.

create or replace function public.app_is_staff()
returns boolean language sql stable security definer set search_path = ''
as $$ select public.app_has_role(array['admin', 'treasurer', 'auditor']::public.app_role[]) $$;

create or replace function public.alterar_perfil_usuario(p_user uuid, p_role public.app_role, p_active boolean, p_justificativa text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_old public.profiles%rowtype;
begin
  if not public.app_is_admin() then
    raise exception 'Somente o administrador altera função e situação de usuários.';
  end if;
  if p_justificativa is null or length(btrim(p_justificativa)) = 0 then
    raise exception 'A justificativa é obrigatória.';
  end if;
  if p_role is null or p_active is null then
    raise exception 'Informe a função e a situação.';
  end if;
  if p_user is null or p_user = (select auth.uid()) then
    raise exception 'Ninguém pode alterar a própria função ou situação.';
  end if;
  if p_role not in ('admin', 'treasurer', 'auditor', 'leitor') then
    raise exception 'Função inválida para usuário da equipe.';
  end if;

  select * into v_old from public.profiles where id = p_user for update;
  if not found then raise exception 'Usuário não encontrado.'; end if;
  if exists (select 1 from public.owners where profile_id = p_user) then
    raise exception 'Usuário vinculado a proprietário: use o controle de acesso ao portal.';
  end if;
  if v_old.role = p_role and v_old.active = p_active then raise exception 'Nada a alterar.'; end if;

  update public.profiles set role = p_role, active = p_active where id = p_user;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, details)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), 'PERFIL_ALTERADO', 'profiles', p_user::text,
          jsonb_build_object('funcao_anterior', v_old.role, 'funcao_nova', p_role,
                             'ativo_anterior', v_old.active, 'ativo_novo', p_active,
                             'justificativa', btrim(p_justificativa)));
end $$;

create or replace function public.transparencia_financeira()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_quit_n int; v_quit_v numeric;
  v_ab_n int; v_ab_v numeric;
  v_venc_n int; v_venc_v numeric;
  v_base_n int;
  v_desp numeric; v_serie jsonb;
begin
  if not (public.app_current_owner_id() is not null
          or public.app_has_role(array['admin', 'treasurer', 'auditor']::public.app_role[])) then
    raise exception 'Sem permissão para consultar a transparência financeira.';
  end if;

  select count(*) filter (where situacao = 'quitada'),
         coalesce(sum(valor) filter (where situacao = 'quitada'), 0),
         count(*) filter (where situacao <> 'quitada'),
         coalesce(sum(valor) filter (where situacao <> 'quitada'), 0),
         count(*) filter (where situacao <> 'quitada' and vencimento < hoje),
         coalesce(sum(valor) filter (where situacao <> 'quitada' and vencimento < hoje), 0),
         count(*) filter (where vencimento < hoje)
    into v_quit_n, v_quit_v, v_ab_n, v_ab_v, v_venc_n, v_venc_v, v_base_n
    from public.cobrancas;

  select coalesce(sum(valor), 0) into v_desp from public.despesas where status = 'aprovada';

  select coalesce(jsonb_agg(m order by ref), '[]'::jsonb) into v_serie from (
    select k.ref,
      jsonb_build_object('ref', k.ref,
        'arrecadado', case when q.n between 1 and 4 then jsonb_build_object('oculto', true)
                           else jsonb_build_object('valor', q.v, 'oculto', false) end,
        'em_aberto', case when a.n between 1 and 4 then jsonb_build_object('oculto', true)
                          else jsonb_build_object('valor', a.v, 'oculto', false) end) as m
    from (select ref from public.competencias
          where exists (select 1 from public.cobrancas b where b.competencia_id = competencias.id)
          order by ref desc limit 6) k
    cross join lateral (select count(*) n, coalesce(sum(b.valor), 0) v
                        from public.cobrancas b join public.competencias c on c.id = b.competencia_id
                        where c.ref = k.ref and b.situacao = 'quitada') q
    cross join lateral (select count(*) n, coalesce(sum(b.valor), 0) v
                        from public.cobrancas b join public.competencias c on c.id = b.competencia_id
                        where c.ref = k.ref and b.situacao <> 'quitada') a
  ) s;

  return jsonb_build_object(
    'data_referencia', hoje,
    'arrecadado', case when v_quit_n between 1 and 4 then jsonb_build_object('oculto', true)
                       else jsonb_build_object('valor', v_quit_v, 'oculto', false) end,
    'despesas', jsonb_build_object('valor', v_desp),
    'saldo', case when v_quit_n between 1 and 4 then jsonb_build_object('oculto', true)
                  else jsonb_build_object('valor', v_quit_v - v_desp, 'oculto', false) end,
    'em_aberto', case when v_ab_n between 1 and 4 then jsonb_build_object('oculto', true)
                      else jsonb_build_object('valor', v_ab_v, 'quantidade', v_ab_n, 'oculto', false) end,
    'vencido', case when v_venc_n between 1 and 4 then jsonb_build_object('oculto', true)
                    else jsonb_build_object('valor', v_venc_v, 'quantidade', v_venc_n, 'oculto', false) end,
    'inadimplencia', case when v_venc_n between 1 and 4 or v_base_n < 5 then jsonb_build_object('oculto', true)
                          else jsonb_build_object('percentual', round(100.0 * v_venc_n / v_base_n, 1), 'oculto', false) end,
    'serie_mensal', v_serie);
end $$;

revoke all on function public.transparencia_financeira() from public, anon;
grant execute on function public.transparencia_financeira() to authenticated;
