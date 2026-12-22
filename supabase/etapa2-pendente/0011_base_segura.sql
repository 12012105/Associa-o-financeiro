-- 0011 Base segura (Fase 0). Aplicada SOMENTE no Supabase de testes.
-- O Supabase concede, por padrão, todos os privilégios a tabelas, sequências e
-- funções novas para anon, authenticated e service_role. Aqui o padrão passa a
-- ser "sem acesso": cada tabela ou função nova só fica acessível depois de um
-- GRANT explícito na própria migração.

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from public, anon, authenticated, service_role;
