-- =====================================================================
-- Teste de segurança (RLS) da Etapa 2
-- Rodar SOMENTE depois que as migrações 0002 a 0005 forem aprovadas
-- e aplicadas. Cria usuários e dados de teste DENTRO de uma transação e
-- desfaz tudo no final (ROLLBACK): nada permanece no banco.
-- Se algum teste falhar, o script para com "FALHA: ...".
-- Se tudo passar, o resultado final é "OK: todos os testes passaram".
--
-- Compatível com as permissões reais já existentes (conferidas no banco):
--  * profiles: authenticated tem SELECT e UPDATE(active, full_name, role);
--    políticas: leitura própria/admin/auditor; alteração só admin.
--  * audit_log: authenticated tem só SELECT; política: admin e auditor.
-- =====================================================================
begin;

-- Instantâneo da auditoria existente (para provar, no fim, que nada foi alterado).
create temp table _audit_antes as select * from public.audit_log;

-- ---------- Funções auxiliares do teste (somem no ROLLBACK) ----------
-- Executam com os privilégios de quem chama e devolvem true se deu erro.
create function public.t_falha(p_sql text) returns boolean language plpgsql as $$
begin execute p_sql; return false; exception when others then return true; end $$;
create function public.t_criar(p_user uuid, p_email text, p_map jsonb, p_ver smallint, p_last4 text)
returns text language plpgsql as $$
begin
  return 'ok:' || public.criar_solicitacao_acesso(p_user, 'Teste Nome', p_email, null, p_map, p_ver, p_last4, 'TESTE-A')::text;
exception when others then return 'erro:' || sqlstate;
end $$;
create function public.t_aprovar(p_req uuid, p_owner uuid, p_just text, p_val boolean)
returns text language plpgsql as $$
begin
  perform public.aprovar_solicitacao(p_req, p_owner, p_just, p_val);
  return 'ok';
exception when others then return 'erro:' || sqlerrm;
end $$;

-- ---------- Dados de teste (como administrador do banco) ----------
insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'authenticated', 'authenticated', 't-admin@example.invalid'),
  ('00000000-0000-0000-0000-0000000000e1', 'authenticated', 'authenticated', 't-tesoureiro@example.invalid'),
  ('00000000-0000-0000-0000-0000000000c1', 'authenticated', 'authenticated', 't-consulta@example.invalid'),
  ('00000000-0000-0000-0000-0000000000d1', 'authenticated', 'authenticated', 't-auditor@example.invalid'),
  ('00000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 't-assoc-a@example.invalid'),
  ('00000000-0000-0000-0000-0000000000a2', 'authenticated', 'authenticated', 't-assoc-b@example.invalid'),
  ('00000000-0000-0000-0000-0000000000a4', 'authenticated', 'authenticated', 't-assoc-sem-vinculo@example.invalid'),
  ('00000000-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated', 't-novo@example.invalid'),
  ('00000000-0000-0000-0000-0000000000b2', 'authenticated', 'authenticated', 't-novo2@example.invalid'),
  ('00000000-0000-0000-0000-0000000000a9', 'authenticated', 'authenticated', 't-leitor@example.invalid'),
  ('00000000-0000-0000-0000-0000000000b3', 'authenticated', 'authenticated', 't-novo3@example.invalid'),
  ('00000000-0000-0000-0000-0000000000b4', 'authenticated', 'authenticated', 't-novo4-vinculado@example.invalid'),
  ('00000000-0000-0000-0000-0000000000b5', 'authenticated', 'authenticated', 't-novo5-consulta@example.invalid'),
  ('00000000-0000-0000-0000-0000000000b6', 'authenticated', 'authenticated', 't-novo6@example.invalid'),
  ('00000000-0000-0000-0000-0000000000b7', 'authenticated', 'authenticated', 't-novo7@example.invalid'),
  ('00000000-0000-0000-0000-0000000000b8', 'authenticated', 'authenticated', 't-novo8@example.invalid'),
  ('00000000-0000-0000-0000-0000000000b9', 'authenticated', 'authenticated', 't-novo9-ativo@example.invalid'),
  ('00000000-0000-0000-0000-0000000000ba', 'authenticated', 'authenticated', 't-novo10-sem-terreno@example.invalid'),
  ('00000000-0000-0000-0000-0000000000bb', 'authenticated', 'authenticated', 't-novo11-terreno-inativo@example.invalid');

-- Usuário novo (b1) deve nascer sem acesso: perfil associado e inativo.
-- E a função de criação de perfil não pode mais conter promoção por e-mail.
do $$
begin
  if not exists (
    select 1 from public.profiles
    where id = '00000000-0000-0000-0000-0000000000b1' and role = 'associado' and active = false
  ) then
    raise exception 'FALHA: usuário novo não nasceu como associado inativo';
  end if;

  if exists (
    select 1 from pg_proc
    where proname = 'handle_new_user'
      and pronamespace = 'public'::regnamespace
      and prosrc ilike '%associacaoestancia25%'
  ) then
    raise exception 'FALHA: handle_new_user ainda promove administrador por e-mail';
  end if;
end $$;

update public.profiles set role = 'admin', active = true
  where id = '00000000-0000-0000-0000-0000000000f1';
update public.profiles set role = 'treasurer', active = true
  where id = '00000000-0000-0000-0000-0000000000e1';
update public.profiles set role = 'view', active = true
  where id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set role = 'auditor', active = true
  where id = '00000000-0000-0000-0000-0000000000d1';
update public.profiles set role = 'view' where id = '00000000-0000-0000-0000-0000000000b5';
update public.profiles set active = true where id = '00000000-0000-0000-0000-0000000000b9';
update public.profiles set role = 'leitor', active = true
  where id = '00000000-0000-0000-0000-0000000000a9';
update public.profiles set active = true
  where id in ('00000000-0000-0000-0000-0000000000a1',
               '00000000-0000-0000-0000-0000000000a2',
               '00000000-0000-0000-0000-0000000000a4');

insert into public.owners (id, full_name, profile_id, portal_status) values
  ('00000000-0000-0000-0000-000000000a01', 'Teste Proprietario A', '00000000-0000-0000-0000-0000000000a1', 'liberado'),
  ('00000000-0000-0000-0000-000000000a02', 'Teste Proprietario B', '00000000-0000-0000-0000-0000000000a2', 'liberado'),
  ('00000000-0000-0000-0000-000000000a03', 'Teste Proprietario Pendente', null, 'pendente'),
  ('00000000-0000-0000-0000-000000000a05', 'Teste Proprietario Aprovacao', null, 'pendente'),
  ('00000000-0000-0000-0000-000000000a06', 'Teste Proprietario Outro Cpf', null, 'pendente');
update public.owners set cpf_hmac = repeat('3', 64), cpf_last4 = '3333', cpf_key_version = 1
  where id = '00000000-0000-0000-0000-000000000a06';
insert into public.owners (id, full_name) values
  ('00000000-0000-0000-0000-000000000a08', 'Teste Fixture Vinculado'),
  ('00000000-0000-0000-0000-000000000a09', 'Teste Fixture Chave Antiga'),
  ('00000000-0000-0000-0000-000000000a0a', 'Teste Fixture Chave Dois'),
  ('00000000-0000-0000-0000-000000000a0b', 'Teste Fixture Sem Cpf'),
  ('00000000-0000-0000-0000-000000000a0c', 'Teste Fixture Cpf Outro'),
  ('00000000-0000-0000-0000-000000000a0d', 'Teste Fixture Definir Cpf'),
  ('00000000-0000-0000-0000-000000000a0e', 'Teste Fixture Sem Terreno'),
  ('00000000-0000-0000-0000-000000000a0f', 'Teste Fixture Terreno Inativo');
update public.owners set profile_id = '00000000-0000-0000-0000-0000000000b4'
  where id = '00000000-0000-0000-0000-000000000a08';
update public.owners set cpf_hmac = repeat('4', 64), cpf_last4 = '4444', cpf_key_version = 3
  where id = '00000000-0000-0000-0000-000000000a09';
update public.owners set cpf_hmac = repeat('7', 64), cpf_last4 = '7777', cpf_key_version = 2
  where id = '00000000-0000-0000-0000-000000000a0a';
update public.owners set cpf_hmac = repeat('8', 64), cpf_last4 = '8888', cpf_key_version = 2
  where id = '00000000-0000-0000-0000-000000000a0c';
insert into public.owner_contacts (owner_id, email, phone) values
  ('00000000-0000-0000-0000-000000000a01', 'contato-a@example.invalid', '11911110000'),
  ('00000000-0000-0000-0000-000000000a02', 'contato-b@example.invalid', '11922220000');

insert into public.lots (id, code, owner_id) values
  ('00000000-0000-0000-0000-000000000b01', 'TESTE-A', '00000000-0000-0000-0000-000000000a01'),
  ('00000000-0000-0000-0000-000000000b02', 'TESTE-B', '00000000-0000-0000-0000-000000000a02'),
  ('00000000-0000-0000-0000-000000000b03', 'TESTE-P', '00000000-0000-0000-0000-000000000a03'),
  ('00000000-0000-0000-0000-000000000b04', 'TESTE-SEM-DONO', null),
  ('00000000-0000-0000-0000-000000000b05', 'TESTE-APROV', '00000000-0000-0000-0000-000000000a05'),
  ('00000000-0000-0000-0000-000000000b06', 'TESTE-CHAVE3', '00000000-0000-0000-0000-000000000a09'),
  ('00000000-0000-0000-0000-000000000b07', 'TESTE-CHAVE2', '00000000-0000-0000-0000-000000000a0a'),
  ('00000000-0000-0000-0000-000000000b08', 'TESTE-SEMCPF', '00000000-0000-0000-0000-000000000a0b');
insert into public.lots (id, code, owner_id, active) values
  ('00000000-0000-0000-0000-000000000b09', 'TESTE-INATIVO', '00000000-0000-0000-0000-000000000a0f', false);

-- Terreno sem proprietário deve ficar marcado como pendente.
do $$
begin
  if not exists (
    select 1 from public.lots
    where id = '00000000-0000-0000-0000-000000000b04' and owner_pendente
  ) then
    raise exception 'FALHA: terreno sem proprietário não ficou pendente';
  end if;
end $$;

-- ---------- 1) Associado A ----------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","email":"t-assoc-a@example.invalid"}', true);
set local role authenticated;

do $$
declare n int; v_ok boolean;
begin
  select count(*) into n from public.owners;
  if n <> 1 then raise exception 'FALHA: associado A vê % proprietários (esperado 1)', n; end if;

  select count(*) into n from public.lots;
  if n <> 1 then raise exception 'FALHA: associado A vê % terrenos (esperado 1)', n; end if;

  select count(*) into n from public.lots where code in ('TESTE-B', 'TESTE-SEM-DONO');
  if n <> 0 then raise exception 'FALHA: associado A vê terreno de outro proprietário ou sem dono'; end if;

  select count(*) into n from public.audit_log;
  if n <> 0 then raise exception 'FALHA: associado A lê a auditoria'; end if;

  select count(*) into n from public.owner_contacts;
  if n <> 1 then raise exception 'FALHA: associado A vê % contatos (esperado 1)', n; end if;
  if (select email from public.owner_contacts) <> 'contato-a@example.invalid' then
    raise exception 'FALHA: associado A vê contato de outro';
  end if;
  update public.owner_contacts set phone = '0';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: associado A alterou contato'; end if;

  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'FALHA: associado A vê % perfis (esperado 1)', n; end if;

  -- não pode se promover nem alterar o próprio perfil
  update public.profiles set role = 'admin';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: associado A alterou o próprio perfil'; end if;

  update public.lots set description = 'invasao';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: associado A alterou terreno'; end if;

  update public.owners set full_name = 'invasao';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: associado A alterou cadastro'; end if;

  v_ok := false;
  begin
    insert into public.lots (code, owner_id) values ('TESTE-HACK', '00000000-0000-0000-0000-000000000a01');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: associado A inseriu terreno'; end if;

  v_ok := false;
  begin
    insert into public.audit_log (action) values ('FORJADO');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: associado A escreveu na auditoria'; end if;

  v_ok := false;
  begin
    delete from public.lots;
    get diagnostics n = row_count;
    v_ok := n > 0;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: associado A apagou terreno'; end if;
end $$;

-- ---------- 2) Associado sem vínculo / pendente ----------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a4","role":"authenticated","email":"t-assoc-sem-vinculo@example.invalid"}', true);
set local role authenticated;

do $$
declare n int;
begin
  select count(*) into n from public.owners;
  if n <> 0 then raise exception 'FALHA: associado sem vínculo vê proprietários'; end if;
  select count(*) into n from public.lots;
  if n <> 0 then raise exception 'FALHA: associado sem vínculo vê terrenos'; end if;
end $$;

-- ---------- 3) Bloqueio e usuário inativo têm efeito imediato ----------
reset role;
select set_config('request.jwt.claims', '', true);  -- volta a ser o administrador do banco
update public.owners set portal_status = 'bloqueado'
  where id = '00000000-0000-0000-0000-000000000a01';
update public.profiles set active = false
  where id = '00000000-0000-0000-0000-0000000000a2';

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","email":"t-assoc-a@example.invalid"}', true);
set local role authenticated;
do $$
declare n int;
begin
  select count(*) into n from public.owners;
  if n <> 0 then raise exception 'FALHA: associado BLOQUEADO ainda vê dados'; end if;
  select count(*) into n from public.lots;
  if n <> 0 then raise exception 'FALHA: associado BLOQUEADO ainda vê terrenos'; end if;
end $$;

reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated","email":"t-assoc-b@example.invalid"}', true);
set local role authenticated;
do $$
declare n int;
begin
  select count(*) into n from public.lots;
  if n <> 0 then raise exception 'FALHA: associado INATIVO ainda vê terrenos'; end if;
end $$;

reset role;
select set_config('request.jwt.claims', '', true);  -- volta a ser o administrador do banco
update public.owners set portal_status = 'liberado'
  where id = '00000000-0000-0000-0000-000000000a01';
update public.profiles set active = true
  where id = '00000000-0000-0000-0000-0000000000a2';

-- ---------- 4) Consulta (view) ----------
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated","email":"t-consulta@example.invalid"}', true);
set local role authenticated;
do $$
declare n int; v_ok boolean := false;
begin
  select count(*) into n from public.owners where full_name like 'Teste Proprietario%';
  if n <> 5 then raise exception 'FALHA: consulta vê % proprietários de teste (esperado 5)', n; end if;

  select count(*) into n from public.lots where code like 'TESTE-%';
  if n <> 9 then raise exception 'FALHA: consulta vê % terrenos de teste (esperado 9)', n; end if;

  select count(*) into n from public.audit_log;
  if n <> 0 then raise exception 'FALHA: consulta lê a auditoria'; end if;

  select count(*) into n from public.owner_contacts;
  if n <> 0 then raise exception 'FALHA: consulta vê telefone/e-mail dos proprietários'; end if;

  begin
    insert into public.owners (full_name) values ('Teste Hack Consulta');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: consulta inseriu proprietário'; end if;
end $$;

-- ---------- 5) Auditor ----------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated","email":"t-auditor@example.invalid"}', true);
set local role authenticated;
do $$
declare n int; v_ok boolean := false;
begin
  select count(*) into n from public.audit_log;
  if n < 1 then raise exception 'FALHA: auditor não lê a auditoria'; end if;

  select count(*) into n from public.owner_contacts;
  if n <> 0 then raise exception 'FALHA: auditor vê telefone/e-mail dos proprietários'; end if;

  select count(*) into n from public.audit_log
   where table_name = 'owner_contacts' and (new_data::text like '%example.invalid%' or new_data::text like '%1191111%');
  if n <> 0 then raise exception 'FALHA: auditor vê e-mail/telefone na auditoria'; end if;
  select count(*) into n from public.audit_log where table_name = 'owner_contacts';
  if n < 1 then raise exception 'FALHA: auditoria de contatos não registrada'; end if;

  select count(*) into n from public.owners;
  if n < 1 then raise exception 'FALHA: auditor não consegue conferir o cadastro de proprietários'; end if;

  begin
    insert into public.lots (code) values ('TESTE-HACK-AUDITOR');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: auditor inseriu terreno'; end if;
end $$;

-- ---------- 6) Tesoureiro: consulta, mas NÃO altera a base cadastral ----------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated","email":"t-tesoureiro@example.invalid"}', true);
set local role authenticated;
do $$
declare n int; v_ok boolean;
begin
  select count(*) into n from public.owners where full_name like 'Teste Proprietario%';
  if n < 5 then raise exception 'FALHA: tesoureiro não consulta proprietários'; end if;
  select count(*) into n from public.lots where code like 'TESTE-%';
  if n < 5 then raise exception 'FALHA: tesoureiro não consulta terrenos'; end if;
  select count(*) into n from public.owner_contacts;
  if n < 2 then raise exception 'FALHA: tesoureiro não consulta telefone/e-mail'; end if;

  v_ok := false;
  begin insert into public.owners (full_name) values ('Teste Hack Tesoureiro'); v_ok := true;
  exception when others then null; end;
  if v_ok then raise exception 'FALHA: tesoureiro cadastrou proprietário'; end if;

  v_ok := false;
  begin insert into public.lots (code) values ('TESTE-HACK-TES'); v_ok := true;
  exception when others then null; end;
  if v_ok then raise exception 'FALHA: tesoureiro cadastrou terreno'; end if;

  v_ok := false;
  begin insert into public.owner_contacts (owner_id, email) values ('00000000-0000-0000-0000-000000000a03', 'x@x.x'); v_ok := true;
  exception when others then null; end;
  if v_ok then raise exception 'FALHA: tesoureiro cadastrou contato'; end if;

  update public.owners set full_name = 'invasao';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: tesoureiro alterou proprietário'; end if;
  update public.lots set description = 'invasao';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: tesoureiro alterou terreno'; end if;
  update public.owner_contacts set phone = '0';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: tesoureiro alterou contato'; end if;

  v_ok := false;
  begin
    update public.owners set portal_status = 'liberado' where id = '00000000-0000-0000-0000-000000000a03';
    get diagnostics n = row_count;
    v_ok := n > 0;
  exception when others then null; end;
  if v_ok then raise exception 'FALHA: tesoureiro liberou acesso ao portal'; end if;

  if not public.t_falha('select public.alterar_acesso_portal(''00000000-0000-0000-0000-000000000a03'', ''liberado'', ''Justificativa'', ''00000000-0000-0000-0000-0000000000a4'')') then
    raise exception 'FALHA: tesoureiro liberou acesso pela função'; end if;
  if not public.t_falha('select public.trocar_proprietario_terreno(''00000000-0000-0000-0000-000000000b03'', ''00000000-0000-0000-0000-000000000a01'', date ''2026-01-01'', ''Justificativa'')') then
    raise exception 'FALHA: tesoureiro trocou proprietário pela função'; end if;

  select count(*) into n from public.audit_log;
  if n <> 0 then raise exception 'FALHA: tesoureiro lê a auditoria'; end if;
end $$;

-- ---------- 7) Administrador ----------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","email":"t-admin@example.invalid"}', true);
set local role authenticated;
do $$
declare n int; v_ok boolean; v_lote uuid; v_ant uuid;
begin
  -- cadastro base
  insert into public.owners (full_name) values ('Teste Proprietario Novo Admin');
  insert into public.owner_contacts (owner_id, email, phone)
    values ('00000000-0000-0000-0000-000000000a03', 'contato-p@example.invalid', '11933330000');
  update public.owner_contacts set phone = '11944440000' where owner_id = '00000000-0000-0000-0000-000000000a03';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHA: administrador não altera contato'; end if;

  -- vincular, liberar e bloquear: só pela função, com justificativa
  if not public.t_falha('update public.owners set portal_status = ''liberado'' where id = ''00000000-0000-0000-0000-000000000a03''') then
    raise exception 'FALHA: administrador liberou acesso por UPDATE direto'; end if;
  if not public.t_falha('update public.owners set profile_id = ''00000000-0000-0000-0000-0000000000a4'' where id = ''00000000-0000-0000-0000-000000000a03''') then
    raise exception 'FALHA: administrador vinculou usuário por UPDATE direto'; end if;
  if not public.t_falha('insert into public.owners (full_name, portal_status) values (''x'', ''liberado'')') then
    raise exception 'FALHA: administrador inseriu proprietário já liberado'; end if;

  if not public.t_falha('select public.alterar_acesso_portal(''00000000-0000-0000-0000-000000000a03'', ''liberado'', ''   '', ''00000000-0000-0000-0000-0000000000a4'')') then
    raise exception 'FALHA: liberação aceita sem justificativa'; end if;
  if not public.t_falha('select public.alterar_acesso_portal(''00000000-0000-0000-0000-000000000a03'', ''liberado'', null, ''00000000-0000-0000-0000-0000000000a4'')') then
    raise exception 'FALHA: liberação aceita com justificativa nula'; end if;
  if not public.t_falha('select public.alterar_acesso_portal(''00000000-0000-0000-0000-000000000a03'', ''pendente'', ''x'', null)') then
    raise exception 'FALHA: situação inválida aceita'; end if;
  if not public.t_falha('select public.alterar_acesso_portal(''00000000-0000-0000-0000-000000000a03'', ''liberado'', ''x'', ''00000000-0000-0000-0000-0000000000e1'')') then
    raise exception 'FALHA: vinculou usuário que não é associado'; end if;
  if (select portal_status from public.owners where id = '00000000-0000-0000-0000-000000000a03') <> 'pendente' then
    raise exception 'FALHA: tentativas recusadas alteraram o acesso'; end if;

  perform public.alterar_acesso_portal('00000000-0000-0000-0000-000000000a03', 'liberado',
    'Vínculo conferido com documento', '00000000-0000-0000-0000-0000000000a4');
  if not exists (select 1 from public.owners where id = '00000000-0000-0000-0000-000000000a03'
                   and profile_id = '00000000-0000-0000-0000-0000000000a4' and portal_status = 'liberado') then
    raise exception 'FALHA: administrador não conseguiu vincular e liberar'; end if;
  if not exists (select 1 from public.audit_log where action = 'ACESSO_PORTAL_LIBERADO'
                   and record_id = '00000000-0000-0000-0000-000000000a03'
                   and details ->> 'justificativa' = 'Vínculo conferido com documento') then
    raise exception 'FALHA: liberação sem justificativa na auditoria'; end if;

  if not public.t_falha('select public.alterar_acesso_portal(''00000000-0000-0000-0000-000000000a03'', ''bloqueado'', '' '', null)') then
    raise exception 'FALHA: bloqueio aceito sem justificativa'; end if;
  perform public.alterar_acesso_portal('00000000-0000-0000-0000-000000000a03', 'bloqueado', 'Inadimplência com decisão da diretoria', null);
  if not exists (select 1 from public.owners where id = '00000000-0000-0000-0000-000000000a03' and portal_status = 'bloqueado') then
    raise exception 'FALHA: bloqueio não registrado'; end if;
  if exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000000000a4' and active) then
    raise exception 'FALHA: bloqueio não desativou o usuário'; end if;
  if not exists (select 1 from public.audit_log where action = 'ACESSO_PORTAL_BLOQUEADO'
                   and record_id = '00000000-0000-0000-0000-000000000a03'
                   and details ->> 'justificativa' = 'Inadimplência com decisão da diretoria') then
    raise exception 'FALHA: bloqueio sem justificativa na auditoria'; end if;
  perform public.alterar_acesso_portal('00000000-0000-0000-0000-000000000a03', 'liberado', 'Regularizado', null);
  if not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000000000a4' and active) then
    raise exception 'FALHA: nova liberação não reativou o usuário'; end if;

  -- proprietário do terreno: só pela função, com data e justificativa
  if not public.t_falha('update public.lots set owner_id = ''00000000-0000-0000-0000-000000000a01'' where id = ''00000000-0000-0000-0000-000000000b03''') then
    raise exception 'FALHA: proprietário trocado por UPDATE direto'; end if;
  if not public.t_falha('update public.lots set owner_since = date ''2026-01-01'' where id = ''00000000-0000-0000-0000-000000000b03''') then
    raise exception 'FALHA: data de titularidade alterada por UPDATE direto'; end if;
  if not public.t_falha('select public.trocar_proprietario_terreno(''00000000-0000-0000-0000-000000000b03'', ''00000000-0000-0000-0000-000000000a01'', date ''2026-01-01'', '' '')') then
    raise exception 'FALHA: troca de proprietário aceita sem justificativa'; end if;
  if not public.t_falha('select public.trocar_proprietario_terreno(''00000000-0000-0000-0000-000000000b03'', ''00000000-0000-0000-0000-000000000a01'', date ''2026-01-01'', null)') then
    raise exception 'FALHA: troca de proprietário aceita com justificativa nula'; end if;
  if not public.t_falha('select public.trocar_proprietario_terreno(''00000000-0000-0000-0000-000000000b03'', ''00000000-0000-0000-0000-000000000a01'', null, ''x'')') then
    raise exception 'FALHA: troca de proprietário aceita sem data de transferência'; end if;
  if not public.t_falha('select public.trocar_proprietario_terreno(''00000000-0000-0000-0000-000000000b03'', null, date ''2026-01-01'', ''x'')') then
    raise exception 'FALHA: troca aceita sem novo proprietário'; end if;
  if not public.t_falha('select public.trocar_proprietario_terreno(''00000000-0000-0000-0000-000000000b03'', ''00000000-0000-0000-0000-000000000a03'', date ''2026-01-01'', ''x'')') then
    raise exception 'FALHA: troca para o mesmo proprietário aceita'; end if;
  if (select owner_id from public.lots where id = '00000000-0000-0000-0000-000000000b03') <> '00000000-0000-0000-0000-000000000a03'::uuid then
    raise exception 'FALHA: tentativas recusadas alteraram o terreno'; end if;

  perform public.trocar_proprietario_terreno('00000000-0000-0000-0000-000000000b03',
    '00000000-0000-0000-0000-000000000a01', date '2026-01-01', 'Escritura registrada em cartório');
  select previous_owner_id into v_ant from public.lots where id = '00000000-0000-0000-0000-000000000b03';
  if v_ant is distinct from '00000000-0000-0000-0000-000000000a03'::uuid then
    raise exception 'FALHA: proprietário anterior não foi guardado'; end if;
  if (select owner_since from public.lots where id = '00000000-0000-0000-0000-000000000b03') <> date '2026-01-01' then
    raise exception 'FALHA: data da transferência não gravada'; end if;
  if not exists (select 1 from public.audit_log where action = 'TERRENO_PROPRIETARIO_ALTERADO'
                   and record_id = '00000000-0000-0000-0000-000000000b03'
                   and details ->> 'justificativa' = 'Escritura registrada em cartório') then
    raise exception 'FALHA: troca de proprietário sem justificativa na auditoria'; end if;

  -- previous_owner_id não pode ser gravado diretamente
  v_ok := false;
  begin
    update public.lots set previous_owner_id = '00000000-0000-0000-0000-000000000a02'
      where id = '00000000-0000-0000-0000-000000000b03';
    v_ok := true;
  exception when others then null; end;
  if v_ok then raise exception 'FALHA: previous_owner_id foi gravado manualmente'; end if;

  -- terreno sem proprietário identificado: permitido (pendente); identificar pela função
  insert into public.lots (code) values ('TESTE-NOVO-SEM-DONO') returning id into v_lote;
  if not (select owner_pendente from public.lots where id = v_lote) then
    raise exception 'FALHA: terreno cadastrado sem dono não ficou pendente'; end if;
  perform public.trocar_proprietario_terreno(v_lote, '00000000-0000-0000-0000-000000000a01', date '2026-02-01', 'Proprietário identificado na escritura');
  if (select owner_id from public.lots where id = v_lote) <> '00000000-0000-0000-0000-000000000a01'::uuid then
    raise exception 'FALHA: não foi possível identificar o proprietário do terreno pendente'; end if;
  if (select previous_owner_id from public.lots where id = v_lote) is not null then
    raise exception 'FALHA: identificar proprietário não deveria criar proprietário anterior'; end if;
  if not public.t_falha('update public.lots set owner_id = null where id = ''' || v_lote || '''') then
    raise exception 'FALHA: proprietário removido de terreno que já tinha dono'; end if;

  select count(*) into n from public.audit_log;
  if n < 1 then raise exception 'FALHA: administrador não lê a auditoria'; end if;

  update public.profiles set full_name = 'Teste Nome'
    where id = '00000000-0000-0000-0000-0000000000a4';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHA: administrador não consegue editar perfis'; end if;

  v_ok := false;
  begin
    delete from public.owners;
    get diagnostics n = row_count;
    v_ok := n > 0;
  exception when others then null; end;
  if v_ok then raise exception 'FALHA: exclusão de proprietários permitida'; end if;
end $$;

-- ---------- 7b) Responsável por leituras ----------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","email":"t-leitor@example.invalid"}', true);
set local role authenticated;
do $$
declare n int; v_ok boolean;
begin
  -- terrenos só pela função mínima (id, código, situação)
  select count(*) into n from public.terrenos_para_leitura() where code like 'TESTE-%';
  if n < 5 then raise exception 'FALHA: leitor não consegue listar terrenos (% vistos)', n; end if;
  if not public.t_falha('select owner_id from public.terrenos_para_leitura()') then
    raise exception 'FALHA: função de leitura expõe owner_id';
  end if;
  if not public.t_falha('select previous_owner_id from public.terrenos_para_leitura()') then
    raise exception 'FALHA: função de leitura expõe previous_owner_id';
  end if;
  if not public.t_falha('select owner_since from public.terrenos_para_leitura()') then
    raise exception 'FALHA: função de leitura expõe datas de titularidade';
  end if;
  -- a tabela de terrenos em si não é legível pelo leitor
  select count(*) into n from public.lots;
  if n <> 0 then raise exception 'FALHA: leitor lê a tabela de terrenos (% linhas)', n; end if;

  select count(*) into n from public.owners;
  if n <> 0 then raise exception 'FALHA: leitor vê proprietários'; end if;

  select count(*) into n from public.access_requests;
  if n <> 0 then raise exception 'FALHA: leitor vê solicitações'; end if;

  select count(*) into n from public.audit_log;
  if n <> 0 then raise exception 'FALHA: leitor lê a auditoria'; end if;

  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'FALHA: leitor vê % perfis (esperado 1)', n; end if;

  v_ok := false;
  begin
    insert into public.lots (code) values ('TESTE-HACK-LEITOR');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: leitor inseriu terreno'; end if;

  update public.lots set description = 'invasao';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: leitor alterou terreno'; end if;
end $$;

-- Associado e visitante não usam a função de leitura
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","email":"t-assoc-a@example.invalid"}', true);
set local role authenticated;
do $$
begin
  if not public.t_falha('select * from public.terrenos_para_leitura()') then
    raise exception 'FALHA: associado usou a função de leitura de terrenos';
  end if;
end $$;
reset role;
set local role anon;
do $$
begin
  if not public.t_falha('select * from public.terrenos_para_leitura()') then
    raise exception 'FALHA: visitante usou a função de leitura de terrenos';
  end if;
end $$;
reset role;

-- ---------- 7c) Proteção do CPF ----------
reset role;
select set_config('request.jwt.claims', '', true);
insert into public.owners (id, full_name, cpf_hmac, cpf_last4, cpf_key_version)
  values ('00000000-0000-0000-0000-000000000a07', 'Teste Proprietario Com Cpf', repeat('9', 64), '9999', 1);

do $$
declare v_ok boolean; n int;
begin
  -- mesmo CPF (mesmo HMAC) em outro proprietário: bloqueado
  v_ok := false;
  begin
    insert into public.owners (full_name, cpf_hmac, cpf_last4, cpf_key_version)
      values ('Teste Duplicado', repeat('9', 64), '9999', 1);
    v_ok := true;
  exception when unique_violation then null;
  end;
  if v_ok then raise exception 'FALHA: CPF duplicado aceito em proprietários'; end if;

  -- formato inválido (CPF em texto aberto) é recusado
  v_ok := false;
  begin
    insert into public.owners (full_name, cpf_hmac, cpf_last4, cpf_key_version)
      values ('Teste Cpf Aberto', '12345678901', '8901', 1);
    v_ok := true;
  exception when check_violation then null;
  end;
  if v_ok then raise exception 'FALHA: CPF em texto aberto foi aceito'; end if;
end $$;

-- ninguém logado lê o HMAC (nem administrador/tesoureiro); últimos 4 dígitos sim
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","email":"t-admin@example.invalid"}', true);
set local role authenticated;
do $$
declare v_ok boolean; n int;
begin
  v_ok := false;
  begin
    perform cpf_hmac from public.owners;
    v_ok := true;
  exception when insufficient_privilege then null;
  end;
  if v_ok then raise exception 'FALHA: administrador conseguiu ler cpf_hmac'; end if;

  v_ok := false;
  begin
    perform * from public.owners;
    v_ok := true;
  exception when insufficient_privilege then null;
  end;
  if v_ok then raise exception 'FALHA: "select *" em owners funcionou (expõe colunas restritas)'; end if;

  select count(*) into n from public.owners where cpf_last4 = '9999';
  if n <> 1 then raise exception 'FALHA: últimos 4 dígitos não legíveis'; end if;
end $$;

reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","email":"t-assoc-a@example.invalid"}', true);
set local role authenticated;
do $$
declare v_ok boolean := false;
begin
  begin
    perform cpf_hmac from public.owners;
    v_ok := true;
  exception when insufficient_privilege then null;
  end;
  if v_ok then raise exception 'FALHA: associado leu cpf_hmac'; end if;
end $$;

-- consulta de CPF por HMAC: administrador sim; demais não
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","email":"t-admin@example.invalid"}', true);
set local role authenticated;
do $$
begin
  if public.proprietario_por_cpf(jsonb_build_object('2', repeat('0', 64), '1', repeat('9', 64))) is distinct from '00000000-0000-0000-0000-000000000a07'::uuid then
    raise exception 'FALHA: busca de CPF (várias versões de chave) não achou o proprietário';
  end if;
  if public.proprietario_por_cpf(jsonb_build_object('1', repeat('0', 64))) is not null then
    raise exception 'FALHA: busca de CPF devolveu proprietário inexistente';
  end if;
  -- o mesmo HMAC em outra versão de chave NÃO é o mesmo CPF
  if public.proprietario_por_cpf(jsonb_build_object('2', repeat('9', 64))) is not null then
    raise exception 'FALHA: busca de CPF ignorou a versão da chave';
  end if;
end $$;
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated","email":"t-tesoureiro@example.invalid"}', true);
set local role authenticated;
do $$
declare v_ok boolean := false;
begin
  begin perform public.proprietario_por_cpf(jsonb_build_object('1', repeat('9', 64))); v_ok := true;
  exception when others then null; end;
  if v_ok then raise exception 'FALHA: tesoureiro consultou CPF por HMAC'; end if;
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
do $$
begin
  if public.proprietario_por_cpf(jsonb_build_object('1', repeat('9', 64))) is null then
    raise exception 'FALHA: servidor não consegue consultar CPF por HMAC';
  end if;
  -- A2: a chave de servidor NÃO define nem corrige CPF
  if not public.t_falha('select public.definir_cpf_proprietario(''00000000-0000-0000-0000-000000000a0d'', jsonb_build_object(''1'', repeat(''d'',64)), 1::smallint, ''4444'', ''Tentativa do servidor'')') then
    raise exception 'FALHA: service_role definiu CPF de proprietário';
  end if;
  if not public.t_falha('select public.corrigir_cpf_solicitacao(gen_random_uuid(), jsonb_build_object(''1'', repeat(''d'',64)), 1::smallint, ''4444'', ''Tentativa do servidor'')') then
    raise exception 'FALHA: service_role corrigiu CPF de solicitação';
  end if;
end $$;
reset role;
do $$
begin
  if (select cpf_hmac from public.owners where id = '00000000-0000-0000-0000-000000000a0d') is not null then
    raise exception 'FALHA: tentativa do service_role alterou CPF';
  end if;
end $$;

-- gravação das colunas de CPF: NENHUM usuário logado grava direto; só funções
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","email":"t-admin@example.invalid"}', true);
set local role authenticated;
do $$
declare n int; r text;
begin
  if not public.t_falha('insert into public.owners (full_name, cpf_hmac, cpf_last4, cpf_key_version) values (''x'', repeat(''a'',64), ''1234'', 1)') then
    raise exception 'FALHA: administrador inseriu CPF direto em owners';
  end if;
  if not public.t_falha('update public.owners set cpf_hmac = repeat(''a'',64) where id = ''00000000-0000-0000-0000-000000000a07''') then
    raise exception 'FALHA: administrador gravou cpf_hmac direto';
  end if;
  if not public.t_falha('update public.owners set cpf_last4 = ''0000'' where id = ''00000000-0000-0000-0000-000000000a07''') then
    raise exception 'FALHA: administrador gravou cpf_last4 direto';
  end if;
  if not public.t_falha('update public.owners set cpf_key_version = 9 where id = ''00000000-0000-0000-0000-000000000a07''') then
    raise exception 'FALHA: administrador gravou cpf_key_version direto';
  end if;
  if not public.t_falha('update public.access_requests set cpf_last4 = ''0000''') then
    raise exception 'FALHA: administrador gravou CPF direto em access_requests';
  end if;
  if not public.t_falha('update public.access_requests set cpf_hmac = repeat(''a'',64)') then
    raise exception 'FALHA: administrador gravou cpf_hmac direto em access_requests';
  end if;
  if not public.t_falha('update public.access_requests set cpf_key_version = 5') then
    raise exception 'FALHA: administrador gravou cpf_key_version direto em access_requests';
  end if;

  -- pela função: ok
  perform public.definir_cpf_proprietario('00000000-0000-0000-0000-000000000a0d',
    jsonb_build_object('1', repeat('d', 64)), 1::smallint, '4444', 'Cadastro inicial conferido');
  if not exists (select 1 from public.owners where id = '00000000-0000-0000-0000-000000000a0d'
                   and cpf_last4 = '4444' and cpf_key_version = 1) then
    raise exception 'FALHA: definir_cpf_proprietario não gravou';
  end if;

  -- justificativa obrigatória, mapa válido, versão no mapa, duplicidade entre versões
  if not public.t_falha('select public.definir_cpf_proprietario(''00000000-0000-0000-0000-000000000a0d'', jsonb_build_object(''1'', repeat(''d'',64)), 1::smallint, ''4444'', '' '')') then
    raise exception 'FALHA: CPF gravado sem justificativa';
  end if;
  if not public.t_falha('select public.definir_cpf_proprietario(''00000000-0000-0000-0000-000000000a0d'', ''{"1":"curto"}''::jsonb, 1::smallint, ''4444'', ''x'')') then
    raise exception 'FALHA: mapa de HMAC inválido aceito';
  end if;
  if not public.t_falha('select public.definir_cpf_proprietario(''00000000-0000-0000-0000-000000000a0d'', jsonb_build_object(''1'', repeat(''d'',64)), 2::smallint, ''4444'', ''x'')') then
    raise exception 'FALHA: versão fora do mapa aceita';
  end if;
  -- a07 usa (versão 1, hash 9...): o mesmo CPF em outro proprietário, mesmo com versão atual diferente, é recusado
  if not public.t_falha('select public.definir_cpf_proprietario(''00000000-0000-0000-0000-000000000a0d'', jsonb_build_object(''1'', repeat(''9'',64), ''2'', repeat(''f'',64)), 2::smallint, ''9999'', ''x'')') then
    raise exception 'FALHA: CPF duplicado entre versões aceito em definir_cpf_proprietario';
  end if;

  -- rotação: o mesmo proprietário passa da versão 1 para a 2
  perform public.definir_cpf_proprietario('00000000-0000-0000-0000-000000000a0d',
    jsonb_build_object('1', repeat('d', 64), '2', repeat('e', 64)), 2::smallint, '4444', 'Rotação da chave para a versão 2');
  if not exists (select 1 from public.owners where id = '00000000-0000-0000-0000-000000000a0d' and cpf_key_version = 2) then
    raise exception 'FALHA: rotação não gravou a nova versão';
  end if;
  if public.proprietario_por_cpf(jsonb_build_object('2', repeat('e', 64))) is distinct from '00000000-0000-0000-0000-000000000a0d'::uuid then
    raise exception 'FALHA: busca pela nova versão não achou o proprietário';
  end if;
end $$;

reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated","email":"t-tesoureiro@example.invalid"}', true);
set local role authenticated;
do $$
begin
  if not public.t_falha('select public.definir_cpf_proprietario(''00000000-0000-0000-0000-000000000a0d'', jsonb_build_object(''1'', repeat(''d'',64)), 1::smallint, ''4444'', ''x'')') then
    raise exception 'FALHA: tesoureiro definiu CPF';
  end if;
end $$;
reset role;
select set_config('request.jwt.claims', '', true);

-- a auditoria não carrega o HMAC do CPF
reset role;
select set_config('request.jwt.claims', '', true);
do $$
declare n int;
begin
  select count(*) into n from public.audit_log
   where table_name in ('owners', 'access_requests')
     and (new_data ? 'cpf_hmac' or old_data ? 'cpf_hmac');
  if n <> 0 then raise exception 'FALHA: auditoria contém cpf_hmac'; end if;

  select count(*) into n from public.audit_log
   where table_name = 'owners' and new_data ->> 'cpf_last4' = '9999';
  if n < 1 then raise exception 'FALHA: auditoria do proprietário com CPF não foi registrada'; end if;

  select count(*) into n from public.audit_log
   where table_name in ('owner_contacts', 'access_requests')
     and (coalesce(new_data::text, '') like '%example.invalid%' or coalesce(old_data::text, '') like '%example.invalid%');
  if n <> 0 then raise exception 'FALHA: auditoria contém e-mail/telefone em aberto'; end if;
end $$;

-- ---------- 7d) Cadastro público: solicitações ----------
-- Criação: somente a chave de servidor (service_role).
set local role anon;
do $$
declare v_ok boolean := false;
begin
  begin
    perform public.criar_solicitacao_acesso('00000000-0000-0000-0000-0000000000b1', 'X', 't-novo@example.invalid', null, jsonb_build_object('1', repeat('1', 64)), 1::smallint, '1111', 'TESTE-A');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: visitante criou solicitação'; end if;
end $$;

reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","email":"t-novo@example.invalid"}', true);
set local role authenticated;
do $$
declare v_ok boolean := false;
begin
  begin
    perform public.criar_solicitacao_acesso('00000000-0000-0000-0000-0000000000b1', 'X', 't-novo@example.invalid', null, jsonb_build_object('1', repeat('1', 64)), 1::smallint, '1111', 'TESTE-A');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: usuário logado criou solicitação pela função do servidor'; end if;

  v_ok := false;
  begin
    insert into public.access_requests (user_id, full_name, email, cpf_hmac, cpf_last4, cpf_key_version)
      values ('00000000-0000-0000-0000-0000000000b1', 'X', 'x@x.x', repeat('1', 64), '1111', 1);
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: usuário logado inseriu solicitação direto na tabela'; end if;
end $$;

reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
do $$
declare v_id1 uuid; v_id2 uuid; v_ok boolean := false;
begin
  v_id1 := public.criar_solicitacao_acesso('00000000-0000-0000-0000-0000000000b1', 'Teste Novo Um', 'T-Novo@Example.invalid', '11999990000', jsonb_build_object('1', repeat('1', 64)), 1::smallint, '1111', 'TESTE-A');
  v_id2 := public.criar_solicitacao_acesso('00000000-0000-0000-0000-0000000000b2', 'Teste Novo Dois', 't-novo2@example.invalid', null, jsonb_build_object('1', repeat('2', 64)), 1::smallint, '2222', 'TESTE-B');

  -- mesmo CPF em solicitação em aberto (mesma versão): bloqueado
  if public.t_criar('00000000-0000-0000-0000-0000000000b3', 't-novo3@example.invalid', jsonb_build_object('1', repeat('1', 64)), 1::smallint, '1111') <> 'erro:23505' then
    raise exception 'FALHA: CPF duplicado aceito em solicitações pendentes';
  end if;
  -- mesmo CPF, agora com versão de chave atual diferente (cruzada pelo mapa): bloqueado
  if public.t_criar('00000000-0000-0000-0000-0000000000b3', 't-novo3@example.invalid', jsonb_build_object('2', repeat('7', 64), '1', repeat('1', 64)), 2::smallint, '1111') <> 'erro:23505' then
    raise exception 'FALHA: CPF duplicado entre versões aceito em solicitações pendentes';
  end if;

  -- validações do usuário
  if public.t_criar('00000000-0000-0000-0000-00000000dead', 'x@x.x', jsonb_build_object('1', repeat('6', 64)), 1::smallint, '6666') like 'ok:%' then
    raise exception 'FALHA: solicitação criada para usuário inexistente';
  end if;
  if public.t_criar('00000000-0000-0000-0000-0000000000a1', 't-assoc-a@example.invalid', jsonb_build_object('1', repeat('6', 64)), 1::smallint, '6666') like 'ok:%' then
    raise exception 'FALHA: solicitação criada para usuário já ativo';
  end if;
  if public.t_criar('00000000-0000-0000-0000-0000000000b9', 't-novo9-ativo@example.invalid', jsonb_build_object('1', repeat('6', 64)), 1::smallint, '6666') like 'ok:%' then
    raise exception 'FALHA: solicitação criada para usuário associado ativo e sem vínculo';
  end if;
  if public.t_criar('00000000-0000-0000-0000-0000000000b4', 't-novo4-vinculado@example.invalid', jsonb_build_object('1', repeat('6', 64)), 1::smallint, '6666') like 'ok:%' then
    raise exception 'FALHA: solicitação criada para usuário já vinculado a proprietário';
  end if;
  if public.t_criar('00000000-0000-0000-0000-0000000000b5', 't-novo5-consulta@example.invalid', jsonb_build_object('1', repeat('6', 64)), 1::smallint, '6666') like 'ok:%' then
    raise exception 'FALHA: solicitação criada para usuário sem perfil associado';
  end if;
  if public.t_criar('00000000-0000-0000-0000-0000000000b3', 'outro-email@example.invalid', jsonb_build_object('1', repeat('6', 64)), 1::smallint, '6666') like 'ok:%' then
    raise exception 'FALHA: solicitação criada com e-mail diferente do usuário';
  end if;
  if public.t_criar('00000000-0000-0000-0000-0000000000b3', 't-novo3@example.invalid', '{}'::jsonb, 1::smallint, '6666') like 'ok:%' then
    raise exception 'FALHA: solicitação criada com mapa de HMAC vazio';
  end if;
  if public.t_criar('00000000-0000-0000-0000-0000000000b3', 't-novo3@example.invalid', jsonb_build_object('2', repeat('6', 64)), 1::smallint, '6666') like 'ok:%' then
    raise exception 'FALHA: solicitação criada com versão fora do mapa';
  end if;
  if public.t_criar('00000000-0000-0000-0000-0000000000b3', 't-novo3@example.invalid', jsonb_build_object('1', 'curto'), 1::smallint, '6666') like 'ok:%' then
    raise exception 'FALHA: solicitação criada com HMAC em formato inválido';
  end if;
  if public.t_criar('00000000-0000-0000-0000-0000000000b3', 't-novo3@example.invalid', jsonb_build_object('1', repeat('6', 64)), 1::smallint, '66') like 'ok:%' then
    raise exception 'FALHA: solicitação criada com últimos dígitos inválidos';
  end if;
end $$;
reset role;

do $$
begin
  if exists (select 1 from public.access_requests where user_id in
       ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b3',
        '00000000-0000-0000-0000-0000000000b4','00000000-0000-0000-0000-0000000000b5',
        '00000000-0000-0000-0000-0000000000b9')) then
    raise exception 'FALHA: alguma solicitação inválida foi gravada';
  end if;
  if (select count(*) from public.access_requests where status = 'pendente') <> 2 then
    raise exception 'FALHA: solicitações não ficaram pendentes';
  end if;
  if exists (select 1 from public.profiles where id in
      ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2') and (active or role <> 'associado')) then
    raise exception 'FALHA: solicitante ganhou acesso antes da aprovação';
  end if;
end $$;

-- Solicitante (inativo): enxerga só a própria solicitação e nenhum dado de terceiros,
-- mesmo tendo informado o número de um terreno existente (TESTE-A).
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","email":"t-novo@example.invalid"}', true);
set local role authenticated;
do $$
declare n int; v_ok boolean;
begin
  select count(*) into n from public.access_requests;
  if n <> 1 then raise exception 'FALHA: solicitante vê % solicitações (esperado 1)', n; end if;
  select count(*) into n from public.owners;
  if n <> 0 then raise exception 'FALHA: solicitante pendente vê proprietários'; end if;
  select count(*) into n from public.lots;
  if n <> 0 then raise exception 'FALHA: solicitante pendente vê terrenos (número de terreno não pode dar acesso)'; end if;

  update public.access_requests set lot_code_informed = 'TESTE-B';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: solicitante alterou a própria solicitação'; end if;

  v_ok := false;
  begin
    perform public.aprovar_solicitacao((select id from public.access_requests limit 1), '00000000-0000-0000-0000-000000000a05', 'Tentativa');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: solicitante aprovou a própria solicitação'; end if;

  v_ok := false;
  begin
    perform cpf_hmac from public.access_requests;
    v_ok := true;
  exception when insufficient_privilege then null;
  end;
  if v_ok then raise exception 'FALHA: solicitante leu cpf_hmac'; end if;
end $$;

-- Associado já liberado (A) não vê solicitações de outras pessoas.
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","email":"t-assoc-a@example.invalid"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.access_requests) <> 0 then
    raise exception 'FALHA: associado A vê solicitações de terceiros';
  end if;
end $$;

-- Tesoureiro vê as solicitações, mas não aprova nem rejeita.
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated","email":"t-tesoureiro@example.invalid"}', true);
set local role authenticated;
do $$
declare v_ok boolean := false; v_req uuid;
begin
  select id into v_req from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000b1';
  if v_req is null then raise exception 'FALHA: tesoureiro não vê solicitações'; end if;
  begin
    perform public.aprovar_solicitacao(v_req, '00000000-0000-0000-0000-000000000a05', 'Tentativa');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: tesoureiro aprovou solicitação'; end if;

  v_ok := false;
  begin
    perform public.rejeitar_solicitacao(v_req, 'x');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: tesoureiro rejeitou solicitação'; end if;
end $$;

-- Administrador: corrige, valida vínculo, aprova, rejeita.
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","email":"t-admin@example.invalid"}', true);
set local role authenticated;
do $$
declare v_b1 uuid; v_b2 uuid; v_ok boolean; n int;
begin
  select id into v_b1 from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000b1';
  select id into v_b2 from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000b2';

  update public.access_requests set lot_code_informed = 'TESTE-APROV' where id = v_b1;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHA: administrador não corrigiu a solicitação'; end if;

  -- status não pode ser alterado direto (só pelas funções)
  v_ok := false;
  begin
    update public.access_requests set status = 'aprovada' where id = v_b1;
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: status alterado direto na tabela'; end if;

  -- proprietário já vinculado a outro usuário: recusado
  v_ok := false;
  begin
    perform public.aprovar_solicitacao(v_b1, '00000000-0000-0000-0000-000000000a01', 'Tentativa');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: aprovou vínculo com proprietário de outro usuário'; end if;

  -- CPF da solicitação não confere com o do proprietário: recusado
  v_ok := false;
  begin
    perform public.aprovar_solicitacao(v_b2, '00000000-0000-0000-0000-000000000a06', 'Tentativa');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: aprovou com CPF divergente'; end if;

  -- justificativa obrigatória em toda aprovação
  if public.t_aprovar(v_b1, '00000000-0000-0000-0000-000000000a05', '   ', false) = 'ok' then
    raise exception 'FALHA: aprovação aceita sem justificativa'; end if;
  if public.t_aprovar(v_b1, '00000000-0000-0000-0000-000000000a05', null, false) = 'ok' then
    raise exception 'FALHA: aprovação aceita com justificativa nula'; end if;
  if (select status from public.access_requests where id = v_b1) <> 'pendente' then
    raise exception 'FALHA: aprovação recusada deixou efeitos'; end if;

  -- aprovação correta
  perform public.aprovar_solicitacao(v_b1, '00000000-0000-0000-0000-000000000a05', 'Conferido com a planilha');
  if not exists (select 1 from public.owner_contacts where owner_id = '00000000-0000-0000-0000-000000000a05'
                   and email = 't-novo@example.invalid') then
    raise exception 'FALHA: contato da solicitação não foi copiado para o proprietário';
  end if;
  if not exists (select 1 from public.owners where id = '00000000-0000-0000-0000-000000000a05'
                   and profile_id = '00000000-0000-0000-0000-0000000000b1'
                   and portal_status = 'liberado' and cpf_last4 = '1111') then
    raise exception 'FALHA: vínculo/liberação não foram gravados';
  end if;
  if not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000000000b1' and active) then
    raise exception 'FALHA: perfil aprovado não foi ativado';
  end if;

  -- aprovar de novo: recusado
  v_ok := false;
  begin
    perform public.aprovar_solicitacao(v_b1, '00000000-0000-0000-0000-000000000a05', 'Segunda tentativa');
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: solicitação aprovada duas vezes'; end if;

  -- rejeição exige justificativa
  v_ok := false;
  begin
    perform public.rejeitar_solicitacao(v_b2, '   ');
    v_ok := true;
  exception when others then null; end;
  if v_ok then raise exception 'FALHA: rejeição aceita sem justificativa';
  end if;

  -- rejeição: usuário continua inativo
  perform public.rejeitar_solicitacao(v_b2, 'Dados não conferem');
  if not exists (select 1 from public.audit_log where action = 'SOLICITACAO_REJEITADA'
                   and record_id = v_b2::text and details ->> 'justificativa' = 'Dados não conferem') then
    raise exception 'FALHA: justificativa da rejeição não foi para a auditoria';
  end if;
  if not exists (select 1 from public.access_requests where id = v_b2 and status = 'rejeitada') then
    raise exception 'FALHA: rejeição não registrada';
  end if;
  if exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000000000b2' and active) then
    raise exception 'FALHA: usuário rejeitado ficou ativo';
  end if;
end $$;

-- Solicitação rejeitada: preservada; reabertura só pelo administrador, com justificativa.
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
do $$
declare v_ok boolean := false;
begin
  -- a mesma pessoa (mesmo usuário) não consegue abrir outra solicitação
  begin
    perform public.criar_solicitacao_acesso('00000000-0000-0000-0000-0000000000b2', 'Outra', 't-novo2@example.invalid', null, jsonb_build_object('1', repeat('5', 64)), 1::smallint, '5555', null);
    v_ok := true;
  exception when unique_violation then null; end;
  if v_ok then raise exception 'FALHA: usuário rejeitado abriu nova solicitação';
  end if;
end $$;
reset role;
do $$
begin
  if (select count(*) from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000b2' and status = 'rejeitada') <> 1 then
    raise exception 'FALHA: solicitação rejeitada não foi preservada';
  end if;
end $$;

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated","email":"t-tesoureiro@example.invalid"}', true);
set local role authenticated;
do $$
declare v_ok boolean := false;
begin
  begin
    perform public.reabrir_solicitacao((select id from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000b2'), 'tentativa');
    v_ok := true;
  exception when others then null; end;
  if v_ok then raise exception 'FALHA: tesoureiro reabriu solicitação';
  end if;
end $$;

reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","email":"t-admin@example.invalid"}', true);
set local role authenticated;
do $$
declare v_b2 uuid; v_b1 uuid; v_ok boolean;
begin
  select id into v_b2 from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000b2';
  select id into v_b1 from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000b1';

  v_ok := false;
  begin perform public.reabrir_solicitacao(v_b2, ''); v_ok := true; exception when others then null; end;
  if v_ok then raise exception 'FALHA: reabertura aceita sem justificativa'; end if;

  v_ok := false;
  begin perform public.reabrir_solicitacao(v_b1, 'ja aprovada'); v_ok := true; exception when others then null; end;
  if v_ok then raise exception 'FALHA: solicitação aprovada foi reaberta'; end if;

  perform public.reabrir_solicitacao(v_b2, 'Documento corrigido pelo associado');
  if not exists (select 1 from public.access_requests where id = v_b2 and status = 'pendente') then
    raise exception 'FALHA: solicitação não voltou a pendente';
  end if;
  if not exists (select 1 from public.audit_log where action = 'SOLICITACAO_REABERTA'
                   and record_id = v_b2::text and details ->> 'justificativa' = 'Documento corrigido pelo associado') then
    raise exception 'FALHA: justificativa da reabertura não foi para a auditoria';
  end if;
  -- e o usuário continua sem acesso até nova aprovação
  if exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000000000b2' and active) then
    raise exception 'FALHA: reabertura liberou acesso';
  end if;

  perform public.rejeitar_solicitacao(v_b2, 'Reanalisada e mantida a rejeição');
end $$;

-- Aprovação com chaves de versões diferentes (rotação) e duplicidade entre versões
reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
do $$
begin
  -- b6: o proprietário-alvo tem CPF na versão 3, que não consta no mapa (incomparável)
  if public.t_criar('00000000-0000-0000-0000-0000000000b6', 't-novo6@example.invalid', jsonb_build_object('1', repeat('a', 64)), 1::smallint, '1010') not like 'ok:%' then
    raise exception 'FALHA: não criou solicitação b6'; end if;
  -- b7: o mapa contém a versão 2 (a do proprietário-alvo): comparável
  if public.t_criar('00000000-0000-0000-0000-0000000000b7', 't-novo7@example.invalid', jsonb_build_object('1', repeat('b', 64), '2', repeat('7', 64)), 1::smallint, '2020') not like 'ok:%' then
    raise exception 'FALHA: não criou solicitação b7'; end if;
  -- b8: o mapa coincide com o CPF de OUTRO proprietário (versão 2)
  if public.t_criar('00000000-0000-0000-0000-0000000000b8', 't-novo8@example.invalid', jsonb_build_object('1', repeat('c', 64), '2', repeat('8', 64)), 1::smallint, '3030') not like 'ok:%' then
    raise exception 'FALHA: não criou solicitação b8'; end if;
end $$;
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","email":"t-admin@example.invalid"}', true);
set local role authenticated;
do $$
declare r6 uuid; r7 uuid; r8 uuid; res text; d jsonb;
begin
  select id into r6 from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000b6';
  select id into r7 from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000b7';
  select id into r8 from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000b8';

  -- versões diferentes: sem validação explícita, recusa
  res := public.t_aprovar(r6, '00000000-0000-0000-0000-000000000a09', 'Conferido', false);
  if res = 'ok' then raise exception 'FALHA: aprovou CPF incomparável sem validação administrativa'; end if;
  -- com validação, mas sem justificativa, recusa
  res := public.t_aprovar(r6, '00000000-0000-0000-0000-000000000a09', '   ', true);
  if res = 'ok' then raise exception 'FALHA: aprovou CPF incomparável sem justificativa'; end if;
  res := public.t_aprovar(r6, '00000000-0000-0000-0000-000000000a09', null, true);
  if res = 'ok' then raise exception 'FALHA: aprovou CPF incomparável sem justificativa (nula)'; end if;
  res := public.t_aprovar(r6, '00000000-0000-0000-0000-000000000a09', 'Justificativa presente, sem validação de identidade', false);
  if res = 'ok' then raise exception 'FALHA: aprovou CPF incomparável sem validação administrativa'; end if;
  if (select status from public.access_requests where id = r6) <> 'pendente' then
    raise exception 'FALHA: recusa deixou a solicitação em estado errado'; end if;

  -- com validação explícita e justificativa: aceita e audita
  res := public.t_aprovar(r6, '00000000-0000-0000-0000-000000000a09', 'Identidade e CPF conferidos pessoalmente com documento', true);
  if res <> 'ok' then raise exception 'FALHA: aprovação validada foi recusada (%)', res; end if;
  select details into d from public.audit_log
   where action = 'SOLICITACAO_APROVADA' and record_id = r6::text;
  if d is null or d ->> 'cpf_nao_comparavel' <> 'true'
     or d ->> 'validacao_administrativa_identidade' <> 'true'
     or coalesce(d ->> 'justificativa', '') = '' then
    raise exception 'FALHA: validação administrativa não ficou registrada na auditoria (%)', d;
  end if;
  if (select cpf_key_version from public.owners where id = '00000000-0000-0000-0000-000000000a09') <> 3 then
    raise exception 'FALHA: aprovação incomparável alterou o CPF do proprietário';
  end if;

  -- versão comparável (consta no mapa) e coincidente: aprova sem validação extra
  res := public.t_aprovar(r7, '00000000-0000-0000-0000-000000000a0a', 'Conferido pela diretoria', false);
  if res <> 'ok' then raise exception 'FALHA: aprovação comparável recusada (%)', res; end if;
  select details into d from public.audit_log where action = 'SOLICITACAO_APROVADA' and record_id = r7::text;
  if d ->> 'cpf_nao_comparavel' <> 'false' then
    raise exception 'FALHA: aprovação comparável marcada como incomparável'; end if;

  -- CPF já usado por outro proprietário (versão cruzada): recusa, mesmo com validação
  res := public.t_aprovar(r8, '00000000-0000-0000-0000-000000000a0b', 'Tentativa', true);
  if res = 'ok' then raise exception 'FALHA: aprovou CPF já cadastrado em outro proprietário (entre versões)'; end if;
  if (select status from public.access_requests where id = r8) <> 'pendente'
     or (select profile_id from public.owners where id = '00000000-0000-0000-0000-000000000a0b') is not null then
    raise exception 'FALHA: aprovação recusada deixou efeitos';
  end if;

  -- correção do CPF da solicitação: só por função, com justificativa
  perform public.corrigir_cpf_solicitacao(r8, jsonb_build_object('1', repeat('c', 64), '2', repeat('d', 64)), 1::smallint, '3030', 'CPF digitado errado, corrigido');
  if (select status from public.access_requests where id = r8) <> 'pendente' then
    raise exception 'FALHA: correção alterou a situação'; end if;
  if not public.t_falha('select public.corrigir_cpf_solicitacao(''' || r8 || ''', jsonb_build_object(''1'', repeat(''c'',64)), 1::smallint, ''3030'', '' '')') then
    raise exception 'FALHA: correção de CPF aceita sem justificativa'; end if;
end $$;
reset role;

-- Após aprovação: o novo associado vê SOMENTE o próprio proprietário e terreno.
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","email":"t-novo@example.invalid"}', true);
set local role authenticated;
do $$
declare n int;
begin
  select count(*) into n from public.owners;
  if n <> 1 then raise exception 'FALHA: associado aprovado vê % proprietários (esperado 1)', n; end if;
  select count(*) into n from public.lots;
  if n <> 1 then raise exception 'FALHA: associado aprovado vê % terrenos (esperado 1)', n; end if;
  if (select code from public.lots) <> 'TESTE-APROV' then raise exception 'FALHA: terreno errado'; end if;
end $$;

-- Usuário rejeitado continua sem acesso a qualquer dado.
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated","email":"t-novo2@example.invalid"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.owners) <> 0 or (select count(*) from public.lots) <> 0 then
    raise exception 'FALHA: usuário rejeitado enxerga dados';
  end if;
end $$;

reset role;

-- ---------- 7c) A3: aprovar/liberar exige terreno ativo vinculado ----------
reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
do $$
begin
  if public.t_criar('00000000-0000-0000-0000-0000000000ba', 't-novo10-sem-terreno@example.invalid', jsonb_build_object('1', repeat('5', 64)), 1::smallint, '5555') not like 'ok:%' then
    raise exception 'FALHA: não criou solicitação ba'; end if;
  if public.t_criar('00000000-0000-0000-0000-0000000000bb', 't-novo11-terreno-inativo@example.invalid', jsonb_build_object('1', repeat('6', 64)), 1::smallint, '6666') not like 'ok:%' then
    raise exception 'FALHA: não criou solicitação bb'; end if;
end $$;
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","email":"t-admin@example.invalid"}', true);
set local role authenticated;
do $$
declare ra uuid; rb uuid; res text; msg text;
begin
  select id into ra from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000ba';
  select id into rb from public.access_requests where user_id = '00000000-0000-0000-0000-0000000000bb';

  -- proprietário SEM terreno: recusado, pela razão certa
  res := public.t_aprovar(ra, '00000000-0000-0000-0000-000000000a0e', 'Conferido', false);
  if res = 'ok' then raise exception 'FALHA: aprovou proprietário sem terreno vinculado'; end if;
  if res not like '%terreno%' then raise exception 'FALHA: recusa sem terreno por outro motivo (%)', res; end if;
  -- proprietário só com terreno INATIVO: recusado
  res := public.t_aprovar(rb, '00000000-0000-0000-0000-000000000a0f', 'Conferido', false);
  if res = 'ok' then raise exception 'FALHA: aprovou proprietário só com terreno inativo'; end if;
  if res not like '%terreno%' then raise exception 'FALHA: recusa de terreno inativo por outro motivo (%)', res; end if;
  if exists (select 1 from public.access_requests where id in (ra, rb) and status <> 'pendente')
     or exists (select 1 from public.owners where id in ('00000000-0000-0000-0000-000000000a0e','00000000-0000-0000-0000-000000000a0f')
                  and (profile_id is not null or portal_status <> 'pendente')) then
    raise exception 'FALHA: aprovação recusada por falta de terreno deixou efeitos';
  end if;
  if exists (select 1 from public.profiles where id in ('00000000-0000-0000-0000-0000000000ba','00000000-0000-0000-0000-0000000000bb') and active) then
    raise exception 'FALHA: usuário ativado sem aprovação';
  end if;

  -- liberar pela função de acesso: mesma regra
  msg := null;
  begin perform public.alterar_acesso_portal('00000000-0000-0000-0000-000000000a0e', 'liberado', 'Teste sem terreno', '00000000-0000-0000-0000-0000000000ba');
  exception when others then msg := sqlerrm; end;
  if msg is null then raise exception 'FALHA: liberou acesso de proprietário sem terreno'; end if;
  if msg not like '%terreno%' then raise exception 'FALHA: liberação sem terreno recusada por outro motivo (%)', msg; end if;
  msg := null;
  begin perform public.alterar_acesso_portal('00000000-0000-0000-0000-000000000a0f', 'liberado', 'Teste terreno inativo', '00000000-0000-0000-0000-0000000000bb');
  exception when others then msg := sqlerrm; end;
  if msg is null then raise exception 'FALHA: liberou acesso de proprietário só com terreno inativo'; end if;
  if msg not like '%terreno%' then raise exception 'FALHA: liberação com terreno inativo recusada por outro motivo (%)', msg; end if;

  -- com terreno ativo vinculado: aprova e libera
  insert into public.lots (code, owner_id) values ('TESTE-A3-NOVO', '00000000-0000-0000-0000-000000000a0e');
  res := public.t_aprovar(ra, '00000000-0000-0000-0000-000000000a0e', 'Conferido com terreno vinculado', false);
  if res <> 'ok' then raise exception 'FALHA: aprovação com terreno vinculado recusada (%)', res; end if;
  if not exists (select 1 from public.owners where id = '00000000-0000-0000-0000-000000000a0e'
                   and profile_id = '00000000-0000-0000-0000-0000000000ba' and portal_status = 'liberado') then
    raise exception 'FALHA: aprovação com terreno não liberou o acesso'; end if;
  update public.lots set active = true where id = '00000000-0000-0000-0000-000000000b09';
  perform public.alterar_acesso_portal('00000000-0000-0000-0000-000000000a0f', 'liberado', 'Terreno ativado e conferido', '00000000-0000-0000-0000-0000000000bb');
  if not exists (select 1 from public.owners where id = '00000000-0000-0000-0000-000000000a0f' and portal_status = 'liberado') then
    raise exception 'FALHA: liberação com terreno ativo não funcionou'; end if;
end $$;
reset role;

-- ---------- 7d) A1: privacidade do e-mail do associado ----------
-- Auditor não lê perfis de associados; vê os da equipe. Administrador vê todos.
-- Associado vê só o próprio.
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated","email":"t-auditor@example.invalid"}', true);
set local role authenticated;
do $$
declare n int;
begin
  select count(*) into n from public.profiles where role = 'associado';
  if n <> 0 then raise exception 'FALHA: auditor vê % perfis de associados', n; end if;
  select count(*) into n from public.profiles
   where email like 't-assoc%' or (email like 't-novo%' and email <> 't-novo5-consulta@example.invalid');
  if n <> 0 then raise exception 'FALHA: auditor lê e-mail de associado em profiles'; end if;
  select count(*) into n from public.profiles where role <> 'associado';
  if n < 4 then raise exception 'FALHA: auditor deixou de ver os perfis da equipe (%)', n; end if;
  -- a auditoria que o auditor lê não traz e-mail de associado
  select count(*) into n from public.audit_log
   where coalesce(user_email, '') like 't-assoc%' or coalesce(user_email, '') like 't-novo%'
      or coalesce(new_data ->> 'email', '') like 't-assoc%' or coalesce(new_data ->> 'email', '') like 't-novo%'
      or coalesce(old_data ->> 'email', '') like 't-assoc%' or coalesce(old_data ->> 'email', '') like 't-novo%';
  if n <> 0 then raise exception 'FALHA: auditor lê % registros de auditoria com e-mail de associado', n; end if;
end $$;
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","email":"t-admin@example.invalid"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.profiles where role = 'associado') < 3 then
    raise exception 'FALHA: administrador deixou de ver perfis de associados'; end if;
  perform public.registrar_evento_auditoria('LOGIN');
end $$;
reset role;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","email":"t-assoc-a@example.invalid"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.profiles) <> 1 then raise exception 'FALHA: associado vê perfis de outros'; end if;
  perform public.registrar_evento_auditoria('LOGIN');
  perform public.registrar_evento_auditoria('LOGOUT');
end $$;
reset role;
do $$
declare n int;
begin
  -- novos registros de login/logout: associado SEM e-mail; equipe COM e-mail
  select count(*) into n from public.audit_log
   where action in ('LOGIN', 'LOGOUT') and user_id = '00000000-0000-0000-0000-0000000000a1';
  if n <> 2 then raise exception 'FALHA: eventos do associado não foram registrados (%)', n; end if;
  select count(*) into n from public.audit_log
   where action in ('LOGIN', 'LOGOUT') and user_id = '00000000-0000-0000-0000-0000000000a1' and user_email is not null;
  if n <> 0 then raise exception 'FALHA: login/logout do associado gravou o e-mail'; end if;
  if not exists (select 1 from public.audit_log where action = 'LOGIN'
                   and user_id = '00000000-0000-0000-0000-0000000000f1'
                   and user_email = 't-admin@example.invalid') then
    raise exception 'FALHA: login da equipe deixou de registrar o e-mail';
  end if;
  -- auditoria de profiles: novos registros sem e-mail em claro
  select count(*) into n from public.audit_log where table_name = 'profiles' and occurred_at >= now();
  if n < 5 then raise exception 'FALHA: teste vazio: poucos registros de auditoria de profiles (%)', n; end if;
  select count(*) into n from public.audit_log
   where table_name = 'profiles' and occurred_at >= now()
     and ((new_data ? 'email' and new_data ->> 'email' <> '[oculto]')
       or (old_data ? 'email' and old_data ->> 'email' <> '[oculto]'));
  if n <> 0 then raise exception 'FALHA: auditoria de profiles guarda % e-mails em claro', n; end if;
end $$;

-- ---------- 7e) Privilégios de service_role, anon e authenticated nos objetos novos ----------
reset role;
select set_config('request.jwt.claims', '', true);
do $$
declare
  v_tab text; v_papel text; v_priv text; v_func record; v_lista text;
  v_esperado_service text := 'cpf_mapa_valido,criar_solicitacao_acesso,proprietario_por_cpf';
  v_esperado_auth text := 'aprovar_solicitacao,alterar_acesso_portal,app_current_owner_id,app_is_staff,corrigir_cpf_solicitacao,cpf_mapa_valido,definir_cpf_proprietario,proprietario_por_cpf,reabrir_solicitacao,rejeitar_solicitacao,terrenos_para_leitura,trocar_proprietario_terreno';
begin
  -- tabelas novas: anon e service_role sem nenhum privilégio
  foreach v_tab in array array['owners', 'owner_contacts', 'lots', 'access_requests'] loop
    foreach v_papel in array array['anon', 'service_role'] loop
      foreach v_priv in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'] loop
        if has_table_privilege(v_papel, 'public.' || v_tab, v_priv) then
          raise exception 'FALHA: % tem % em public.%', v_papel, v_priv, v_tab;
        end if;
      end loop;
    end loop;
    -- authenticated: sem DELETE, TRUNCATE, REFERENCES, TRIGGER
    foreach v_priv in array array['DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'] loop
      if has_table_privilege('authenticated', 'public.' || v_tab, v_priv) then
        raise exception 'FALHA: authenticated tem % em public.%', v_priv, v_tab;
      end if;
    end loop;
  end loop;

  -- funções novas: quem executa o quê
  select string_agg(p.proname, ',' order by p.proname) into v_lista
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('app_is_staff','app_current_owner_id','owners_protege_acesso','lots_controla_troca_proprietario','audit_trigger_dados_pessoais','mascarar_dados_pessoais','cpf_mapa_valido','proprietario_por_cpf','definir_cpf_proprietario','terrenos_para_leitura','alterar_acesso_portal','trocar_proprietario_terreno','criar_solicitacao_acesso','aprovar_solicitacao','rejeitar_solicitacao','reabrir_solicitacao','corrigir_cpf_solicitacao')
     and has_function_privilege('anon', p.oid, 'EXECUTE');
  if v_lista is not null then raise exception 'FALHA: anon executa funções novas: %', v_lista; end if;

  select string_agg(p.proname, ',' order by p.proname) into v_lista
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('app_is_staff','app_current_owner_id','owners_protege_acesso','lots_controla_troca_proprietario','audit_trigger_dados_pessoais','mascarar_dados_pessoais','cpf_mapa_valido','proprietario_por_cpf','definir_cpf_proprietario','terrenos_para_leitura','alterar_acesso_portal','trocar_proprietario_terreno','criar_solicitacao_acesso','aprovar_solicitacao','rejeitar_solicitacao','reabrir_solicitacao','corrigir_cpf_solicitacao')
     and has_function_privilege('service_role', p.oid, 'EXECUTE');
  if v_lista is distinct from v_esperado_service then
    raise exception 'FALHA: service_role executa funções fora do previsto: % (esperado %)', v_lista, v_esperado_service;
  end if;

  select string_agg(p.proname, ',' order by p.proname) into v_lista
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('app_is_staff','app_current_owner_id','owners_protege_acesso','lots_controla_troca_proprietario','audit_trigger_dados_pessoais','mascarar_dados_pessoais','cpf_mapa_valido','proprietario_por_cpf','definir_cpf_proprietario','terrenos_para_leitura','alterar_acesso_portal','trocar_proprietario_terreno','criar_solicitacao_acesso','aprovar_solicitacao','rejeitar_solicitacao','reabrir_solicitacao','corrigir_cpf_solicitacao')
     and has_function_privilege('authenticated', p.oid, 'EXECUTE');
  if (select array_agg(x order by x) from unnest(string_to_array(v_lista, ',')) x)
     is distinct from (select array_agg(x order by x) from unnest(string_to_array(v_esperado_auth, ',')) x) then
    raise exception 'FALHA: authenticated executa funções fora do previsto: %', v_lista;
  end if;
end $$;

-- ---------- 8) Visitante sem login ----------
reset role;
set local role anon;
do $$
declare n int; v_ok boolean := false;
begin
  begin
    select count(*) into n from public.owners;
    v_ok := true;
  exception when others then null;
  end;
  if v_ok then raise exception 'FALHA: visitante sem login leu proprietários'; end if;
end $$;

reset role;
-- Registros de auditoria anteriores ao teste continuam idênticos (imutáveis).
do $$
begin
  if exists (select 1 from _audit_antes b left join public.audit_log a using (id)
              where a.id is null or to_jsonb(a) <> to_jsonb(b)) then
    raise exception 'FALHA: registro de auditoria anterior foi alterado ou apagado';
  end if;
end $$;
select 'OK: todos os testes passaram' as resultado;

rollback;
