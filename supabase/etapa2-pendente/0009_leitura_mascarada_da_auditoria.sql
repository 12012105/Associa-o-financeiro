-- 0009: leitura da auditoria somente por funções que mascaram dados pessoais.
-- Motivo: linhas históricas (ids 87..122 no banco de testes) guardam access_requests.cpf_hmacs sem máscara
-- e a auditoria é imutável. NENHUMA linha é alterada ou apagada: muda apenas COMO ela pode ser lida.
-- 1) authenticated deixa de ler a tabela audit_log (nem pela API REST nem por consulta direta).
-- 2) admin e auditor leem pelas funções abaixo, que removem cpf_hmac/cpf_hmacs e ocultam e-mail/telefone
--    contidos nos dados (mascarar_dados_pessoais) no momento da leitura.
-- A política RLS audit_log_select e os gatilhos de imutabilidade permanecem como defesa adicional.

revoke select on table public.audit_log from authenticated, anon, public;

create or replace function public.listar_auditoria(p_limite integer default 100, p_antes bigint default null)
returns table (
  id bigint, occurred_at timestamptz, user_id uuid, user_email text, action text,
  table_name text, record_id text, old_data jsonb, new_data jsonb, details jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.app_has_role(array['admin','auditor']::public.app_role[]) then
    raise exception 'Somente administrador ou auditor leem a auditoria.' using errcode = '42501';
  end if;
  return query
    select a.id, a.occurred_at, a.user_id, a.user_email, a.action, a.table_name, a.record_id,
           public.mascarar_dados_pessoais(a.old_data),
           public.mascarar_dados_pessoais(a.new_data),
           public.mascarar_dados_pessoais(a.details)
      from public.audit_log a
     where (p_antes is null or a.id < p_antes)
     order by a.id desc
     limit least(greatest(coalesce(p_limite, 100), 1), 500);
end;
$$;

create or replace function public.contar_auditoria()
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.app_has_role(array['admin','auditor']::public.app_role[]) then
    raise exception 'Somente administrador ou auditor leem a auditoria.' using errcode = '42501';
  end if;
  return (select count(*) from public.audit_log);
end;
$$;

revoke all on function public.listar_auditoria(integer, bigint) from public, anon;
revoke all on function public.contar_auditoria() from public, anon;
grant execute on function public.listar_auditoria(integer, bigint) to authenticated;
grant execute on function public.contar_auditoria() to authenticated;
