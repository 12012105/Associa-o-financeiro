-- =====================================================================
-- 0004 - Usuários NOVOS nascem sem acesso
-- Altera apenas o que acontece com usuários criados DEPOIS desta migração.
-- NÃO altera nenhum usuário ou perfil existente: o cadastro do
-- administrador atual (perfil admin, ativo) permanece exatamente como está.
-- Pré-requisito: 0002 já aplicado.
--
-- Regra: TODO usuário novo recebe o perfil de menor privilégio
-- ("associado") e fica INATIVO. Sem vínculo com proprietário, o
-- associado não enxerga nenhum dado. A administração define o perfil
-- e ativa cada acesso expressamente.
--
-- Esta versão REMOVE a promoção automática por e-mail que existia
-- (função antiga: e-mail do primeiro administrador => admin).
-- Se um dia for preciso recriar o administrador, a promoção será feita
-- manualmente, por SQL, com aprovação.
-- =====================================================================

alter table public.profiles alter column role set default 'associado';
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
    'associado'::public.app_role,
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
