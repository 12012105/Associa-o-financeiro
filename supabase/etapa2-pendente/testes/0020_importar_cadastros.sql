-- Teste da 0020, com os textos da 0021 (rode com a 0021 aplicada; datas vazias estão em 0021_importar_sem_datas.sql). Supabase de TESTES ou Postgres local. Desfaz tudo ao final (termina com exceção 'LOG ...').
-- Só dados fictícios. Códigos começam com IMP-. Cada item do LOG deve terminar em OK.
do $$
declare
  adm uuid; r record; lg text := ''; m text; n int; a0 bigint; res jsonb; pl jsonb; mes date; v uuid; dono uuid; lin jsonb; c0 int; c1 int; hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  select id into adm from public.profiles where role = 'admin' and active order by email like 'demo.%' desc limit 1;
  select greatest(date_trunc('month', hoje)::date, coalesce((max(ref) + interval '1 month')::date, date '2000-01-01')) into mes from public.competencias where status = 'fechada';
  pl := jsonb_build_array(
    jsonb_build_object('linha', 2, 'terreno', 'IMP-01', 'descricao', 'Esquina', 'proprietario', 'Ana  Importada Um', 'telefone', '(11) 90000-0001', 'email', 'Ana.Imp@Exemplo.invalid', 'desde', '2020-05-10', 'contribuinte', 'sim', 'contribuinte_desde', mes, 'hidrometro', 'sim', 'hidrometro_numero', 'H-1', 'energia', 'sim', 'energia_numero', ''),
    jsonb_build_object('linha', 3, 'terreno', 'imp-01', 'proprietario', 'Bruno Importado Dois', 'telefone', '', 'email', '', 'desde', '2021-01-01'),
    jsonb_build_object('linha', 4, 'terreno', 'IMP-02', 'proprietario', 'ana importada um', 'telefone', '', 'email', '', 'desde', '2022-02-02', 'contribuinte', 'nao', 'hidrometro', 'nao', 'energia', 'sim', 'energia_numero', 'E-9'),
    jsonb_build_object('linha', 5, 'terreno', 'IMP-03'));

  -- 1) permissões
  for r in select role::text papel, min(id::text)::uuid id from public.profiles where active and role <> 'admin' group by role loop
    perform set_config('request.jwt.claims', json_build_object('sub', r.id, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.importar_cadastros(pl, false, null); reset role; lg := lg || r.papel || ' ERRO | ';
    exception when raise_exception then get stacked diagnostics m = message_text; reset role; lg := lg || r.papel || case when m like 'Somente o administrador%' then ' recusado OK | ' else ' ERRO ' || m || ' | ' end; end;
  end loop;
  set local role anon;
  begin perform public.importar_cadastros(pl, false, null); reset role; lg := lg || 'anon ERRO | '; exception when insufficient_privilege then reset role; lg := lg || 'anon recusado OK | '; end;

  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  select coalesce(max(id), 0) into a0 from public.audit_log;
  select (select count(*) from public.lots) + (select count(*) from public.owners) + (select count(*) from public.meters) into c0;

  -- 2) conferência não grava nada
  set local role authenticated; res := public.importar_cadastros(pl, false, null); reset role;
  select (select count(*) from public.lots) + (select count(*) from public.owners) + (select count(*) from public.meters) into c1;
  lg := lg || 'conferir nao grava ' || case when c0 = c1 and not exists (select 1 from public.audit_log where id > a0) then 'OK' else 'ERRO' end || ' | ';
  lg := lg || 'resumo ' || case when res -> 'erros' = '[]' and res -> 'resumo' @> '{"terrenos":3,"proprietarios_novos":2,"proprietarios_existentes":0,"vinculos":3,"contribuintes":1,"hidrometros":1,"medidores_energia":2,"sem_proprietario":1}' then 'OK' else 'ERRO ' || res::text end || ' | ';

  -- 3) cada erro é apontado, e a gravação com erro é recusada por inteiro
  for r in select * from (values
    ('codigo vazio', '{"terreno":" "}', 'Falta o código%'),
    ('sim/nao', '{"terreno":"IMP-X","contribuinte":"talvez"}', '%use Sim ou Não%'),
    ('mes invalido', '{"terreno":"IMP-X","contribuinte":"sim","contribuinte_desde":"13/2030"}', '%mês válido%'),
    ('mes sem contribuir', '{"terreno":"IMP-X","contribuinte":"nao","contribuinte_desde":"2030-01-01"}', '%não está marcado como contribuinte%'),
    ('numero sem medidor', '{"terreno":"IMP-X","hidrometro_numero":"1"}', '%"Tem hidrômetro" não está%'),
    ('contato sem nome', '{"terreno":"IMP-X","telefone":"11900000000"}', '%falta o nome%'),
    ('data em texto', '{"terreno":"IMP-X","proprietario":"Fulano Imp","desde":"não sei"}', '%Proprietário desde%'),
    ('data impossivel', '{"terreno":"IMP-X","proprietario":"Fulano Imp","desde":"2020-02-31"}', '%data válida%'),
    ('data futura', '{"terreno":"IMP-X","proprietario":"Fulano Imp","desde":"2099-01-01"}', '%entre 1950 e hoje%'),
    ('telefone', '{"terreno":"IMP-X","proprietario":"Fulano Imp","desde":"2020-01-01","telefone":"123"}', 'Telefone inválido%'),
    ('email', '{"terreno":"IMP-X","proprietario":"Fulano Imp","desde":"2020-01-01","email":"abc"}', 'E-mail inválido%'),
    ('homonimo', '{"terreno":"IMP-X","proprietario":"Ana Importada Um","desde":"2020-01-01","telefone":"11911111111"}', '%com outro telefone ou e-mail%'),
    ('terreno repetido', '{"terreno":"IMP-02"}', '%repetido%'),
    ('dados diferentes', '{"terreno":"IMP-01","proprietario":"Fulano Imp","desde":"2020-01-01","energia":"nao"}', '%dados diferentes%'),
    ('mesmo dono duas vezes', '{"terreno":"IMP-01","proprietario":"Ana Importada Um","desde":"2020-01-01"}', '%em outra linha%')) t(nome, linha, msg) loop
    lin := pl || jsonb_build_array(r.linha::jsonb || '{"linha":6}');
    set local role authenticated; res := public.importar_cadastros(lin, false, null); reset role;
    select count(*) into n from jsonb_array_elements(res -> 'erros') e where e ->> 'texto' like r.msg and e ->> 'linha' = '6';
    lg := lg || r.nome || case when n = 1 and jsonb_array_length(res -> 'erros') = 1 then ' OK | ' else ' ERRO ' || (res ->> 'erros') || ' | ' end;
  end loop;
  set local role authenticated;
  begin perform public.importar_cadastros(lin, true, 'x'); reset role; lg := lg || 'gravou com erro ERRO | ';
  exception when raise_exception then reset role; select count(*) into n from public.lots where code ilike 'IMP-%'; lg := lg || 'com erro nada grava ' || case when n = 0 then 'OK' else 'ERRO' end || ' | '; end;
  set local role authenticated;
  begin perform public.importar_cadastros(pl, true, ' '); reset role; lg := lg || 'sem justificativa ERRO | '; exception when raise_exception then reset role; lg := lg || 'sem justificativa recusada OK | '; end;

  -- 4) gravação
  set local role authenticated; res := public.importar_cadastros(pl, true, 'Carga de teste'); reset role;
  select l.id, l.owner_id into v, dono from public.lots l where l.code = 'IMP-01' and l.description = 'Esquina' and l.owner_since = '2020-05-10';
  select count(*) into n from public.owners o join public.owner_contacts c on c.owner_id = o.id where o.id = dono and o.full_name = 'Ana Importada Um' and c.phone = '11900000001' and c.email = 'ana.imp@exemplo.invalid' and o.portal_status = 'pendente' and o.profile_id is null;
  lg := lg || 'proprietario e contato ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.lot_owners lo join public.owners o on o.id = lo.owner_id where lo.lot_id = v and lo.valid_to is null and (o.full_name, lo.valid_from) in (('Ana Importada Um', '2020-05-10'), ('Bruno Importado Dois', '2021-01-01'));
  lg := lg || 'dois proprietarios no terreno ' || case when n = 2 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.lots where owner_id = dono; lg := lg || 'mesma pessoa em dois terrenos ' || case when n = 2 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.lot_contribuinte c join public.lots l on l.id = c.lot_id where l.code ilike 'IMP-%' and c.comp_inicio = mes and l.code = 'IMP-01'; 
  lg := lg || 'contribuinte ' || case when n = 1 and (select count(*) from public.lot_contribuinte c join public.lots l on l.id = c.lot_id where l.code ilike 'IMP-%') = 1 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.meters t join public.lots l on l.id = t.lot_id where (l.code, t.tipo::text, coalesce(t.identificacao, '')) in (('IMP-01', 'agua', 'H-1'), ('IMP-01', 'energia', ''), ('IMP-02', 'energia', 'E-9'));
  lg := lg || 'medidores ' || case when n = 3 and (select count(*) from public.meters t join public.lots l on l.id = t.lot_id where l.code ilike 'IMP-%') = 3 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.audit_log where id > a0 and action = 'IMPORTACAO_CADASTROS' and details ->> 'justificativa' = 'Carga de teste' and details ->> 'terrenos' = '3';
  lg := lg || 'auditoria ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.audit_log where id > a0 and (coalesce(old_data::text, '') || coalesce(new_data::text, '') || coalesce(details::text, '')) ~* 'ana.imp@|11900000001|90000-0001';
  lg := lg || 'contatos fora da auditoria ' || case when n = 0 then 'OK' else 'ERRO' end || ' | ';

  -- 5) repetir a planilha não duplica; carga em partes reaproveita o proprietário sem mudar os dados
  set local role authenticated; res := public.importar_cadastros(pl, false, null); reset role;
  lg := lg || 'repetir acusa os 3 terrenos ' || case when jsonb_array_length(res -> 'erros') = 3 then 'OK' else 'ERRO ' || (res ->> 'erros') end || ' | ';
  set local role authenticated; res := public.importar_cadastros('[{"linha":2,"terreno":"IMP-09","proprietario":"Ana Importada Um","desde":"2023-01-01"}]', true, 'Parte 2'); reset role;
  select count(*) into n from public.owners where full_name = 'Ana Importada Um';
  lg := lg || 'parte 2 reaproveita ' || case when n = 1 and (select owner_id from public.lots where code = 'IMP-09') = dono and jsonb_array_length(res -> 'avisos') = 1 then 'OK' else 'ERRO' end || ' | ';

  -- 6) primeira mensalidade sem responsável no mês anterior: avisa
  set local role authenticated; res := public.importar_cadastros(jsonb_build_array(jsonb_build_object('linha', 2, 'terreno', 'IMP-10', 'proprietario', 'Caio Importado', 'desde', hoje, 'contribuinte', 'sim', 'contribuinte_desde', mes)), false, null); reset role;
  select count(*) into n from jsonb_array_elements(res -> 'avisos') e where e ->> 'texto' like '%não será cobrada%';
  lg := lg || 'aviso do 1o mes ' || case when n = case when hoje < mes then 0 else 1 end then 'OK' else 'ERRO ' || res::text end || ' | ';

  -- 7) limites
  set local role authenticated;
  begin perform public.importar_cadastros('[]', false, null); reset role; lg := lg || 'vazia ERRO | '; exception when raise_exception then reset role; lg := lg || 'vazia recusada OK | '; end;
  set local role authenticated;
  begin perform public.importar_cadastros((select jsonb_agg(jsonb_build_object('linha', g, 'terreno', 'IMP-L' || g)) from generate_series(1, 501) g), false, null); reset role; lg := lg || '501 linhas ERRO'; exception when raise_exception then reset role; lg := lg || '501 linhas recusadas OK'; end;
  raise exception 'LOG %', lg;
end $$;
