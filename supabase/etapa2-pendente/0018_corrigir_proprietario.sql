-- 0018 (somente no Supabase de TESTES)
-- Correção de nome, e-mail e telefone de um proprietário já cadastrado.
--  * Só o administrador, com justificativa. A auditoria guarda o nome anterior e o novo; de e-mail e
--    telefone registra só QUE mudaram, nunca o conteúdo.
--  * Serve para corrigir o cadastro da MESMA pessoa. Venda do terreno é trocar_proprietario_terreno.
--  * O e-mail de contato não é o e-mail de login do portal: o login não muda aqui.
--  * E-mail ou telefone vazio apaga aquele contato. Telefone é guardado só com números (DDD + número).

create function public.corrigir_proprietario(p_owner uuid, p_nome text, p_email text, p_phone text, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  o public.owners%rowtype; c public.owner_contacts%rowtype; j text; campos text[] := '{}'; det jsonb;
  v_nome text := regexp_replace(btrim(coalesce(p_nome, '')), '\s+', ' ', 'g');
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_phone text := nullif(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), '');
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador corrige os dados do proprietário.');
  j := public._just(p_justificativa);
  if v_nome = '' or length(v_nome) > 120 then raise exception 'Informe o nome, com até 120 caracteres.'; end if;
  if v_email is not null and (length(v_email) > 254 or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$') then
    raise exception 'E-mail inválido.';
  end if;
  if (btrim(coalesce(p_phone, '')) <> '' and v_phone is null) or (v_phone is not null and v_phone !~ '^\d{10,11}$') then
    raise exception 'Telefone inválido. Informe DDD e número.';
  end if;

  select * into o from public.owners where id = p_owner for update;
  if not found then raise exception 'Proprietário não encontrado.'; end if;
  select * into c from public.owner_contacts where owner_id = p_owner for update;

  if v_nome <> o.full_name then campos := campos || 'nome'::text; end if;
  if v_email is distinct from c.email then campos := campos || 'e-mail'::text; end if;
  if v_phone is distinct from regexp_replace(c.phone, '\D', '', 'g') then campos := campos || 'telefone'::text; end if;
  if cardinality(campos) = 0 then raise exception 'Nada a alterar.'; end if;

  if 'nome' = any (campos) then update public.owners set full_name = v_nome where id = p_owner; end if;
  if campos && array['e-mail', 'telefone'] then
    insert into public.owner_contacts (owner_id, email, phone) values (p_owner, v_email, v_phone)
    on conflict (owner_id) do update set email = excluded.email, phone = excluded.phone;
  end if;

  det := jsonb_build_object('campos', to_jsonb(campos), 'justificativa', j);
  if 'nome' = any (campos) then det := det || jsonb_build_object('nome_anterior', o.full_name, 'nome_novo', v_nome); end if;
  perform public._audit('PROPRIETARIO_CORRIGIDO', 'owners', p_owner::text, det);
end $$;

revoke all on function public.corrigir_proprietario(uuid, text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.corrigir_proprietario(uuid, text, text, text, text) to authenticated;
