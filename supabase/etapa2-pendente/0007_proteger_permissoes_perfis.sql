-- =====================================================================
-- 0007 - Proteção de profiles.role e profiles.active
--
-- Problema (confirmado no Supabase de testes): o administrador alterava
-- função (role) e situação (active) direto na tabela, sem justificativa, e a
-- chave service_role tinha INSERT/UPDATE nessas colunas em projeto novo.
--
-- Regra nova:
--  * Nenhum papel de API (authenticated, anon, service_role) altera role/active
--    direto na tabela. Só a função alterar_perfil_usuario(), que exige:
--      - administrador ativo;
--      - justificativa preenchida;
--      - usuário diferente de si mesmo (ninguém altera a própria permissão);
--      - destino com função de equipe (admin, treasurer, view, auditor, leitor);
--      - usuário que NÃO é proprietário vinculado ao portal (esses seguem por
--        alterar_acesso_portal / aprovar_solicitacao).
--    Cada alteração vai para a auditoria (PERFIL_ALTERADO) com função e
--    situação anteriores e novas, e a justificativa. Sem e-mail.
--  * Continua valendo o gatilho que protege o último administrador ativo.
--  * Edição do próprio nome (full_name) continua como está.
--  * service_role e anon perdem todo privilégio direto em profiles e audit_log
--    (as funções SECURITY DEFINER não dependem disso).
-- Rodar depois da 0006.
-- =====================================================================

revoke update (role, active) on public.profiles from authenticated;
revoke all on public.profiles from anon, service_role;
revoke all on public.audit_log from anon, service_role;

-- Defesa em profundidade: mesmo que algum privilégio volte por engano, os
-- papéis de API não conseguem mudar role/active direto.
create or replace function public.profiles_protege_permissoes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role or new.active is distinct from old.active)
     and current_user in ('authenticated', 'anon', 'service_role', 'authenticator') then
    raise exception 'Função e situação do usuário só podem ser alteradas por alterar_perfil_usuario().';
  end if;
  return new;
end;
$$;
revoke all on function public.profiles_protege_permissoes() from public, anon, authenticated, service_role;

create trigger profiles_protege_permissoes
  before update on public.profiles
  for each row execute function public.profiles_protege_permissoes();

create or replace function public.alterar_perfil_usuario(
  p_user          uuid,
  p_role          public.app_role,
  p_active        boolean,
  p_justificativa text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.profiles%rowtype;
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
  if p_role not in ('admin', 'treasurer', 'view', 'auditor', 'leitor') then
    raise exception 'Função inválida para usuário da equipe.';
  end if;

  select * into v_old from public.profiles where id = p_user for update;
  if not found then
    raise exception 'Usuário não encontrado.';
  end if;
  if exists (select 1 from public.owners where profile_id = p_user) then
    raise exception 'Usuário vinculado a proprietário: use o controle de acesso ao portal.';
  end if;
  if v_old.role = p_role and v_old.active = p_active then
    raise exception 'Nada a alterar.';
  end if;

  update public.profiles set role = p_role, active = p_active where id = p_user;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, details)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'),
          'PERFIL_ALTERADO', 'profiles', p_user::text,
          jsonb_build_object(
            'funcao_anterior', v_old.role, 'funcao_nova', p_role,
            'ativo_anterior', v_old.active, 'ativo_novo', p_active,
            'justificativa', btrim(p_justificativa)));
end;
$$;
revoke all on function public.alterar_perfil_usuario(uuid, public.app_role, boolean, text) from public, anon, authenticated, service_role;
grant execute on function public.alterar_perfil_usuario(uuid, public.app_role, boolean, text) to authenticated;
