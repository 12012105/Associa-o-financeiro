-- =====================================================================
-- 0006 - Privacidade do e-mail do associado (achado A1 da auditoria)
-- ALTERA objetos da Etapa 1 (autorizado): política de leitura de profiles,
-- gatilho de auditoria de profiles e a função de eventos de login/logout.
-- Pré-requisitos: 0002 a 0005 (usa audit_trigger_dados_pessoais, de 0003).
--
--  1) O auditor deixa de ler os perfis de associados (o e-mail de login do
--     associado fica fora do alcance dele). Continuam: cada pessoa vê o próprio
--     perfil; o administrador vê todos; o auditor vê os perfis da equipe interna.
--  2) A auditoria de profiles passa a mascarar e-mail e telefone ("[oculto]"),
--     como nas demais tabelas de dados pessoais.
--  3) Novos registros de LOGIN/LOGOUT de associado não gravam o e-mail.
--
-- Registros de auditoria já existentes NÃO são alterados (auditoria imutável).
-- Não toca em nenhum dado de profiles.
-- =====================================================================

drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.app_is_admin())
    or ((select public.app_has_role(array['auditor']::public.app_role[])) and role <> 'associado')
  );

drop trigger profiles_auditoria on public.profiles;
create trigger profiles_auditoria
  after insert or update or delete on public.profiles
  for each row execute function public.audit_trigger_dados_pessoais();

create or replace function public.registrar_evento_auditoria(p_acao text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_associado boolean;
begin
  if (select auth.uid()) is null then
    raise exception 'Usuário não autenticado.';
  end if;
  if p_acao not in ('LOGIN', 'LOGOUT') then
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

revoke all on function public.registrar_evento_auditoria(text) from public, anon, authenticated, service_role;
grant execute on function public.registrar_evento_auditoria(text) to authenticated;
