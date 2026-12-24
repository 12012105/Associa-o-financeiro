-- Uma assinatura por tipo de objeto. Roda com search_path vazio, então os nomes saem completos.
select tipo, count(*), pg_catalog.md5(string_agg(x, '|' order by x collate "C")) from (
  select 'colunas' tipo, table_name || '.' || column_name || ' ' || udt_name || ' ' || coalesce(column_default, '') || ' ' || is_nullable || ' ' || coalesce(numeric_precision::text, '') || ',' || coalesce(numeric_scale::text, '') x
    from information_schema.columns where table_schema = 'public'
  union all select 'indices', indexdef from pg_catalog.pg_indexes where schemaname = 'public'
  union all select 'vinculos e regras', conrelid::regclass::text || ' ' || conname || ' ' || pg_catalog.pg_get_constraintdef(oid) from pg_catalog.pg_constraint where connamespace = 'public'::regnamespace
  union all select 'funcoes', pg_catalog.pg_get_functiondef(oid) from pg_catalog.pg_proc where pronamespace = 'public'::regnamespace and prokind in ('f', 'p')
  union all select 'gatilhos', t.tgrelid::regclass::text || ' ' || t.tgenabled::text || ' ' || pg_catalog.pg_get_triggerdef(t.oid) from pg_catalog.pg_trigger t join pg_catalog.pg_proc p on p.oid = t.tgfoid
    where not t.tgisinternal and p.pronamespace = 'public'::regnamespace
  union all select 'politicas RLS', schemaname || '.' || tablename || ' ' || policyname || ' ' || permissive || ' ' || roles::text || ' ' || cmd || ' ' || coalesce(qual, '') || ' ' || coalesce(with_check, '')
    from pg_catalog.pg_policies where schemaname in ('public', 'storage')
  union all select 'RLS ligado', relname || relrowsecurity::text || relforcerowsecurity::text from pg_catalog.pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
  union all select 'permissoes de tabelas', c.relname || ' ' || r.rolname || ' ' || p || pg_catalog.has_table_privilege(r.rolname, c.oid, p)::text
    from pg_catalog.pg_class c, pg_catalog.pg_roles r, unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and r.rolname in ('anon', 'authenticated', 'service_role')
  union all select 'permissoes de funcoes', f.oid::regprocedure::text || ' ' || r.rolname || pg_catalog.has_function_privilege(r.rolname, f.oid, 'execute')::text
    from pg_catalog.pg_proc f, pg_catalog.pg_roles r where f.pronamespace = 'public'::regnamespace and r.rolname in ('anon', 'authenticated', 'service_role')
  union all select 'permissoes padrao', d.defaclobjtype::text || ' ' || a.grantee::regrole::text || ' ' || a.privilege_type from pg_catalog.pg_default_acl d, pg_catalog.aclexplode(d.defaclacl) a
    where d.defaclnamespace = 'public'::regnamespace and d.defaclrole = 'postgres'::regrole
  union all select 'acesso ao esquema', r.rolname || pg_catalog.has_schema_privilege(r.rolname, 'public', 'usage')::text || pg_catalog.has_schema_privilege(r.rolname, 'public', 'create')::text
    from pg_catalog.pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role')
  union all select 'permissoes de sequencias', c.relname || ' ' || r.rolname || pg_catalog.has_sequence_privilege(r.rolname, c.oid, 'usage')::text || pg_catalog.has_sequence_privilege(r.rolname, c.oid, 'update')::text
    from pg_catalog.pg_class c, pg_catalog.pg_roles r where c.relnamespace = 'public'::regnamespace and c.relkind = 'S' and r.rolname in ('anon', 'authenticated', 'service_role')
  union all select 'tipos', t.typname || ' ' || string_agg(e.enumlabel, ',' order by e.enumsortorder) from pg_catalog.pg_type t join pg_catalog.pg_enum e on e.enumtypid = t.oid
    where t.typnamespace = 'public'::regnamespace group by t.typname
  union all select 'sequencias', sequencename || ' ' || coalesce(last_value::text, '-') from pg_catalog.pg_sequences where schemaname = 'public'
) z group by tipo order by tipo
