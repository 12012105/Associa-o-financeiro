-- =====================================================================
-- REVERSÃO da Etapa 2 (usar somente se necessário, e só enquanto as
-- tabelas novas ainda não tiverem dados reais - elas serão apagadas).
-- Não mexe em profiles existentes nem em audit_log (o histórico fica).
-- Os valores 'associado' e 'leitor' do tipo app_role permanecem (inofensivos;
-- o PostgreSQL não permite remover valor de enum com segurança).
--
-- IMPORTANTE: esta reversão NÃO restaura a promoção automática de
-- administrador por e-mail da Etapa 1. Depois dela, usuários novos nascem
-- com o perfil de consulta ('view') e INATIVOS, e nenhum e-mail é promovido
-- a administrador. O administrador atual não é alterado.
-- Rodar inteiro, de uma vez, em uma transação.
-- =====================================================================
begin;

-- 0007: devolve a edição direta de role/active (Etapa 1) e remove a função/gatilho novos.
-- Os privilégios retirados de service_role/anon em profiles e audit_log NÃO são
-- devolvidos (eram excessivos).
drop trigger if exists profiles_protege_permissoes on public.profiles;
drop function if exists public.profiles_protege_permissoes();
drop function if exists public.alterar_perfil_usuario(uuid, public.app_role, boolean, text);
grant update (role, active) on public.profiles to authenticated;

-- 0006: volta ao comportamento da Etapa 1 (política, gatilho e função de eventos)
drop policy if exists profiles_select on public.profiles;
create policy profiles_select
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or public.app_has_role(array['admin', 'auditor']::public.app_role[])
  );

drop trigger if exists profiles_auditoria on public.profiles;
create trigger profiles_auditoria
  after insert or update or delete on public.profiles
  for each row execute function public.audit_trigger();

create or replace function public.registrar_evento_auditoria(p_acao text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Usuário não autenticado.';
  end if;
  if p_acao not in ('LOGIN', 'LOGOUT') then
    raise exception 'Ação de auditoria inválida.';
  end if;

  insert into public.audit_log (user_id, user_email, action)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), p_acao);
end;
$$;
revoke all on function public.registrar_evento_auditoria(text) from public, anon, authenticated;
grant execute on function public.registrar_evento_auditoria(text) to authenticated;

-- 0005
drop function if exists public.criar_solicitacao_acesso(uuid, text, text, text, jsonb, smallint, text, text);
drop function if exists public.aprovar_solicitacao(uuid, uuid, text, boolean);
drop function if exists public.corrigir_cpf_solicitacao(uuid, jsonb, smallint, text, text);
drop function if exists public.rejeitar_solicitacao(uuid, text);
drop function if exists public.reabrir_solicitacao(uuid, text);
drop table if exists public.access_requests;
drop type if exists public.solicitacao_status;

-- 0004: padrões seguros (sem acesso automático e sem promoção por e-mail)
alter table public.profiles alter column role set default 'view';
alter table public.profiles alter column active set default false;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role, active)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    'view'::public.app_role,
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- 0003
drop function if exists public.alterar_acesso_portal(uuid, public.portal_status, text, uuid);
drop function if exists public.trocar_proprietario_terreno(uuid, uuid, date, text);
drop table if exists public.owner_contacts;
drop table if exists public.lots;
drop table if exists public.owners;
drop type if exists public.portal_status;
drop function if exists public.proprietario_por_cpf(jsonb);
drop function if exists public.definir_cpf_proprietario(uuid, jsonb, smallint, text, text);
drop function if exists public.terrenos_para_leitura();
drop function if exists public.cpf_mapa_valido(jsonb);
drop function if exists public.app_is_staff();
drop function if exists public.app_current_owner_id();
drop function if exists public.owners_protege_acesso();
drop function if exists public.lots_controla_troca_proprietario();
drop function if exists public.audit_trigger_dados_pessoais();
drop function if exists public.mascarar_dados_pessoais(jsonb);

commit;
