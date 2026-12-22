-- 0010: o e-mail de login do AUTOR de um evento não pode chegar ao auditor quando o autor for associado
-- (ou não puder ser classificado). Corrige listar_auditoria (0009) no próprio SQL, sem depender da tela.
-- Nenhuma linha da auditoria é alterada: muda só o que a função devolve.
--
-- Regras de retorno de user_email:
--   * administrador: sempre o e-mail registrado (permitido pela regra de acesso do admin);
--   * auditor: só quando o autor tem perfil de EQUIPE (admin, tesoureiro, consulta, auditor, leitor) e o e-mail
--     não coincide com o de nenhum associado; caso contrário NULL (autor associado, autor sem perfil atual
--     ou não classificável). A identificação continua por user_id (uuid) e pela nova coluna autor_papel.
--   * dados (old_data/new_data/details): além da máscara por chave (0008), o auditor recebe qualquer texto no
--     formato de e-mail substituído por "[e-mail oculto]", mesmo em chaves não previstas.

create or replace function public.ocultar_emails_json(j jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case when j is null then null else
    regexp_replace(j::text, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[e-mail oculto]', 'g')::jsonb
  end
$$;
revoke all on function public.ocultar_emails_json(jsonb) from public, anon, authenticated, service_role;

drop function if exists public.listar_auditoria(integer, bigint);

create function public.listar_auditoria(p_limite integer default 100, p_antes bigint default null)
returns table (
  id bigint, occurred_at timestamptz, user_id uuid, user_email text, autor_papel text, action text,
  table_name text, record_id text, old_data jsonb, new_data jsonb, details jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin boolean;
begin
  if not public.app_has_role(array['admin','auditor']::public.app_role[]) then
    raise exception 'Somente administrador ou auditor leem a auditoria.' using errcode = '42501';
  end if;
  v_admin := public.app_is_admin();

  return query
    select a.id, a.occurred_at, a.user_id,
           case
             when v_admin then a.user_email
             when p.role in ('admin','treasurer','view','auditor','leitor')
                  and not exists (
                    select 1 from public.profiles pa
                    where pa.role = 'associado' and lower(pa.email) = lower(a.user_email)
                  )
               then a.user_email
             else null
           end,
           case when a.user_id is null then 'sistema'
                when p.id is null then 'removido'
                when p.role = 'associado' then 'associado'
                else p.role::text end,
           a.action, a.table_name, a.record_id,
           case when v_admin then public.mascarar_dados_pessoais(a.old_data)
                else public.ocultar_emails_json(public.mascarar_dados_pessoais(a.old_data)) end,
           case when v_admin then public.mascarar_dados_pessoais(a.new_data)
                else public.ocultar_emails_json(public.mascarar_dados_pessoais(a.new_data)) end,
           case when v_admin then public.mascarar_dados_pessoais(a.details)
                else public.ocultar_emails_json(public.mascarar_dados_pessoais(a.details)) end
      from public.audit_log a
      left join public.profiles p on p.id = a.user_id
     where (p_antes is null or a.id < p_antes)
     order by a.id desc
     limit least(greatest(coalesce(p_limite, 100), 1), 500);
end;
$$;

revoke all on function public.listar_auditoria(integer, bigint) from public, anon;
grant execute on function public.listar_auditoria(integer, bigint) to authenticated;
