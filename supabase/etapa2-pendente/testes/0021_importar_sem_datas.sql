-- Teste da 0021. Supabase de TESTES ou Postgres local. Desfaz tudo ao final (termina com exceção 'LOG ...'). Só dados fictícios.
do $$
declare adm uuid; lg text := ''; res jsonb; a0 bigint; n int; v uuid; v2 uuid; mes date;
  pl jsonb := '[{"linha":2,"terreno":"IMS-01","proprietario":"Ana Sem Data","desde":"","contribuinte":"sim","contribuinte_desde":"","hidrometro":"sim"},
                {"linha":3,"terreno":"IMS-02","proprietario":"Ana Sem Data","desde":"2021-03-04","contribuinte":"nao"},
                {"linha":4,"terreno":"IMS-03","contribuinte":"sim"}]';
begin
  select id into adm from public.profiles where role = 'admin' and active order by email like 'demo.%' desc limit 1;
  select coalesce(max(id), 0) into a0 from public.audit_log;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated; res := public.importar_cadastros(pl, false, null); reset role;
  lg := lg || 'sem erros ' || case when jsonb_array_length(res -> 'erros') = 0 then 'OK' else 'ERRO ' || (res ->> 'erros') end || ' | ';
  lg := lg || 'resumo ' || case when res -> 'resumo' @> '{"sem_data":1,"contribuintes_sem_mes":2,"contribuintes":0,"terrenos":3}' then 'OK' else 'ERRO ' || (res ->> 'resumo') end || ' | ';
  select count(*) into n from jsonb_array_elements(res -> 'avisos') e where e ->> 'linha' = '0' and (e ->> 'texto' like '1 linha(s) sem%' or e ->> 'texto' like '%IMS-01, IMS-03.');
  lg := lg || 'avisos ' || case when n = 2 then 'OK' else 'ERRO ' || (res ->> 'avisos') end || ' | ';
  set local role authenticated; res := public.importar_cadastros(pl, true, 'Sem datas'); reset role;
  select id into v from public.lots where code = 'IMS-01'; select id into v2 from public.lots where code = 'IMS-02';
  lg := lg || 'data marcada como sem informacao ' || case when (select valid_from from public.lot_owners where lot_id = v) = '2000-01-01' then 'OK' else 'ERRO' end || ' | ';
  lg := lg || 'data informada mantida ' || case when (select valid_from from public.lot_owners where lot_id = v2) = '2021-03-04' then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.lot_contribuinte c join public.lots l on l.id = c.lot_id where l.code like 'IMS-%';
  lg := lg || 'ninguem virou contribuinte ' || case when n = 0 then 'OK' else 'ERRO' end || ' | ';
  lg := lg || 'hidrometro criado ' || case when (select count(*) from public.meters where lot_id = v) = 1 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.audit_log where id > a0 and action = 'IMPORTACAO_CADASTROS' and details -> 'terrenos_contribuintes_sem_mes' = '["IMS-01","IMS-03"]';
  lg := lg || 'lista na auditoria ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';
  select greatest(date_trunc('month', now())::date, coalesce((max(ref) + interval '1 month')::date, date '2000-01-01')) into mes from public.competencias where status = 'fechada';
  set local role authenticated; perform public.marcar_contribuinte(v, mes, 'mes informado depois'); reset role;
  select count(*) into n from public.lot_contribuinte where lot_id = v and comp_inicio = mes;
  lg := lg || 'mes informado depois ' || case when n = 1 then 'OK' else 'ERRO' end;
  raise exception 'LOG %', lg;
end $$;
