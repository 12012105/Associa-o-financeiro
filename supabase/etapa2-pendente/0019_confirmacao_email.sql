-- 0019 (somente no Supabase de TESTES)
-- 1) A solicitação só pode ser aprovada depois que a pessoa confirma o e-mail pelo link (automático).
-- 2) Administrador e tesoureiro veem se o e-mail foi confirmado.
-- 3) Auditoria aceita dois eventos novos: EMAIL_CONFIRMADO e SENHA_REDEFINIDA (sem e-mail de associado).
-- aprovar_solicitacao é a função da 0005 com UMA verificação a mais; o resto está igual.

create or replace function public.aprovar_solicitacao(
  p_solicitacao uuid,
  p_owner uuid,
  p_justificativa text,
  p_validacao_identidade boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.access_requests%rowtype;
  o public.owners%rowtype;
  v_incomparavel boolean := false;
  v_outro uuid;
begin
  if not public.app_is_admin() then
    raise exception 'Somente o administrador pode aprovar solicitações.';
  end if;
  if length(btrim(coalesce(p_justificativa, ''))) = 0 then
    raise exception 'Informe a justificativa da aprovação.';
  end if;

  select * into r from public.access_requests where id = p_solicitacao for update;
  if not found then raise exception 'Solicitação não encontrada.'; end if;
  if r.status <> 'pendente' then raise exception 'Solicitação já foi analisada.'; end if;
  if not exists (select 1 from auth.users u where u.id = r.user_id and u.email_confirmed_at is not null) then
    raise exception 'A pessoa ainda não confirmou o e-mail. Peça para abrir o link que recebeu.';
  end if;

  select * into o from public.owners where id = p_owner for update;
  if not found then raise exception 'Proprietário não encontrado.'; end if;
  if not o.active then raise exception 'Proprietário inativo.'; end if;
  if not exists (select 1 from public.lots where owner_id = o.id and active) then
    raise exception 'O proprietário precisa ter ao menos um terreno ativo vinculado para aprovar o acesso.';
  end if;
  if o.profile_id is not null and o.profile_id <> r.user_id then
    raise exception 'Este proprietário já está vinculado a outro usuário.';
  end if;
  if not exists (select 1 from public.profiles where id = r.user_id and role = 'associado') then
    raise exception 'O usuário da solicitação precisa ter o perfil Associado.';
  end if;

  -- Duplicidade: nenhum OUTRO proprietário com o mesmo CPF, em qualquer versão.
  select o2.id into v_outro from public.owners o2
   where o2.id <> o.id
     and exists (
       select 1 from jsonb_each_text(r.cpf_hmacs) e
       where o2.cpf_key_version::text = e.key and o2.cpf_hmac = e.value
     )
   limit 1;
  if v_outro is not null then
    raise exception 'Este CPF já está cadastrado em outro proprietário.' using errcode = '23505';
  end if;

  -- Conferência com o CPF do proprietário escolhido.
  if o.cpf_hmac is not null then
    if r.cpf_hmacs ? (o.cpf_key_version::text) then
      if r.cpf_hmacs ->> o.cpf_key_version::text <> o.cpf_hmac then
        raise exception 'O CPF da solicitação não confere com o CPF do proprietário.';
      end if;
    else
      v_incomparavel := true;
      if not coalesce(p_validacao_identidade, false) then
        raise exception 'Não é possível comparar o CPF (chave de versão diferente). Confirme a validação administrativa da identidade.';
      end if;
    end if;
  end if;

  -- Vincula, grava o CPF protegido no proprietário se ainda não houver, libera.
  update public.owners
     set profile_id = r.user_id,
         portal_status = 'liberado',
         cpf_hmac = coalesce(o.cpf_hmac, r.cpf_hmac),
         cpf_last4 = coalesce(o.cpf_last4, r.cpf_last4),
         cpf_key_version = coalesce(o.cpf_key_version, r.cpf_key_version)
   where id = o.id;

  -- Contato do proprietário: usa o da solicitação se ainda não houver.
  insert into public.owner_contacts (owner_id, email, phone)
  values (o.id, r.email, r.phone)
  on conflict (owner_id) do nothing;

  update public.profiles set active = true where id = r.user_id;

  update public.access_requests
     set status = 'aprovada', owner_id = o.id,
         reviewed_by = (select auth.uid()), reviewed_at = now()
   where id = r.id;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, details)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), 'SOLICITACAO_APROVADA',
          'access_requests', r.id::text,
          jsonb_build_object('owner_id', o.id,
                             'justificativa', btrim(p_justificativa),
                             'cpf_nao_comparavel', v_incomparavel,
                             'validacao_administrativa_identidade', v_incomparavel and coalesce(p_validacao_identidade, false)));
end;
$$;

create function public.emails_confirmados_solicitacoes()
returns table(solicitacao uuid, confirmado boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._exigir_papel(array['admin','treasurer']::public.app_role[], 'Sem permissão para consultar solicitações.');
  return query select r.id, u.email_confirmed_at is not null
    from public.access_requests r join auth.users u on u.id = r.user_id;
end $$;
revoke all on function public.emails_confirmados_solicitacoes() from public, anon, authenticated, service_role;
grant execute on function public.emails_confirmados_solicitacoes() to authenticated;

create or replace function public.registrar_evento_auditoria(p_acao text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_associado boolean;
begin
  if (select auth.uid()) is null then
    raise exception 'Usuário não autenticado.';
  end if;
  if p_acao not in ('LOGIN', 'LOGOUT', 'EMAIL_CONFIRMADO', 'SENHA_REDEFINIDA') then
    raise exception 'Ação de auditoria inválida.';
  end if;

  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'associado'
  ) into v_associado;

  insert into public.audit_log (user_id, user_email, action)
  values ((select auth.uid()),
          case when v_associado then null else (select auth.jwt() ->> 'email') end,
          p_acao);
end;
$$;
