-- =====================================================================
-- Etapa 1 - Fundação: perfis, permissões (RLS) e auditoria
-- Execute este arquivo UMA vez, inteiro, no SQL Editor do Supabase.
-- =====================================================================

-- ---------- Perfis de acesso ----------
create type public.app_role as enum ('admin', 'treasurer', 'view', 'auditor');

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text,
  role        public.app_role not null default 'view',
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- Funções auxiliares de permissão ----------
-- security definer: leem profiles sem recursão de RLS.
create or replace function public.app_current_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid()) and p.active
$$;

create or replace function public.app_has_role(papeis public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.app_current_role() = any (papeis), false)
$$;

create or replace function public.app_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.app_has_role(array['admin']::public.app_role[])
$$;

revoke all on function public.app_current_role() from public, anon, authenticated;
revoke all on function public.app_has_role(public.app_role[]) from public, anon, authenticated;
revoke all on function public.app_is_admin() from public, anon, authenticated;
grant execute on function public.app_current_role() to authenticated;
grant execute on function public.app_has_role(public.app_role[]) to authenticated;
grant execute on function public.app_is_admin() to authenticated;

-- ---------- Auditoria ----------
create table public.audit_log (
  id           bigint generated always as identity primary key,
  occurred_at  timestamptz not null default now(),
  user_id      uuid,
  user_email   text,
  action       text not null,
  table_name   text,
  record_id    text,
  old_data     jsonb,
  new_data     jsonb,
  details      jsonb
);

create index audit_log_occurred_at_idx on public.audit_log (occurred_at desc);

-- Trigger genérico de auditoria (será reutilizado nas tabelas financeiras).
create or replace function public.audit_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_id  text;
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    v_id  := v_new ->> 'id';
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_id  := v_new ->> 'id';
  else
    v_old := to_jsonb(old);
    v_id  := v_old ->> 'id';
  end if;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, old_data, new_data)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), tg_op, tg_table_name, v_id, v_old, v_new);

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- O registro de auditoria é imutável: ninguém altera, apaga ou esvazia.
create or replace function public.audit_log_imutavel()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'O registro de auditoria não pode ser alterado nem apagado.';
end;
$$;

create trigger audit_log_bloqueia_alteracao
  before update or delete on public.audit_log
  for each row execute function public.audit_log_imutavel();

create trigger audit_log_bloqueia_truncate
  before truncate on public.audit_log
  for each statement execute function public.audit_log_imutavel();

-- Eventos de acesso (entrada/saída) registrados pelo servidor da aplicação.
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

revoke all on function public.audit_trigger() from public, anon, authenticated;
revoke all on function public.audit_log_imutavel() from public, anon, authenticated;

-- ---------- Triggers de perfis ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Impede remover ou desativar o último administrador ativo.
create or replace function public.profiles_protege_ultimo_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin' and old.active and (new.role <> 'admin' or not new.active) then
    if not exists (
      select 1 from public.profiles p
      where p.role = 'admin' and p.active and p.id <> old.id
    ) then
      raise exception 'Não é possível remover ou desativar o último administrador ativo.';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.profiles_protege_ultimo_admin() from public, anon, authenticated;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger profiles_protege_ultimo_admin
  before update on public.profiles
  for each row execute function public.profiles_protege_ultimo_admin();

create trigger profiles_auditoria
  after insert or update or delete on public.profiles
  for each row execute function public.audit_trigger();

-- ---------- Criação automática do perfil ----------
-- O primeiro administrador é definido pelo e-mail abaixo.
-- Qualquer outro usuário nasce com o perfil 'view' (somente consulta);
-- o administrador ajusta o perfil depois.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    case
      when lower(new.email) = 'associacaoestancia25@gmail.com' then 'admin'::public.app_role
      else 'view'::public.app_role
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Perfis para usuários que já existam antes desta migração.
insert into public.profiles (id, email, role)
select
  u.id,
  u.email,
  case
    when lower(u.email) = 'associacaoestancia25@gmail.com' then 'admin'::public.app_role
    else 'view'::public.app_role
  end
from auth.users u
on conflict (id) do nothing;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.audit_log enable row level security;

-- Cada pessoa vê o próprio perfil; admin e auditor veem todos.
create policy profiles_select
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or public.app_has_role(array['admin', 'auditor']::public.app_role[])
  );

-- Somente admin altera perfis (nome, papel, ativo).
create policy profiles_update_admin
  on public.profiles for update to authenticated
  using (public.app_is_admin())
  with check (public.app_is_admin());

-- Somente admin e auditor leem a auditoria. Ninguém escreve direto.
create policy audit_log_select
  on public.audit_log for select to authenticated
  using (public.app_has_role(array['admin', 'auditor']::public.app_role[]));

-- ---------- Privilégios mínimos ----------
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, role, active) on public.profiles to authenticated;

revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
