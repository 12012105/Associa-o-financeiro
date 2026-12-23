-- Teste da 0023. Supabase de TESTES ou Postgres local. Desfaz tudo ao final. Só dados fictícios.
do $$
declare adm uuid; tes uuid; lg text := ''; n int; mes date; ids uuid[]; m text;
begin
  select id into adm from public.profiles where role = 'admin' and active order by email like 'demo.%' desc limit 1;
  select id into tes from public.profiles where role = 'treasurer' and active limit 1;
  select greatest(date_trunc('month', now())::date, coalesce((max(ref) + interval '1 month')::date, date '2000-01-01')) into mes from public.competencias where status = 'fechada';
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true); set local role authenticated;
  perform public.importar_cadastros('[{"linha":2,"terreno":"CTB-1","proprietario":"Ana Lote","contribuinte":"sim"},{"linha":3,"terreno":"CTB-2","proprietario":"Bia Lote","contribuinte":"sim"},{"linha":4,"terreno":"CTB-3","proprietario":"Caio Lote","contribuinte":"nao"}]', true, 'x');
  select array_agg(id order by code) into ids from public.lots where code like 'CTB-%';
  select count(*) into n from public.contribuintes_da_planilha() x where x = any (ids);
  lg := lg || 'pendentes da planilha ' || case when n = 2 then 'OK' else 'ERRO ' || n end || ' | ';
  begin perform public.marcar_contribuintes('{}', mes, 'x'); lg := lg || 'vazio ERRO | '; exception when raise_exception then lg := lg || 'vazio recusado OK | '; end;
  begin perform public.marcar_contribuintes(ids, mes, ' '); lg := lg || 'sem justificativa ERRO | '; exception when raise_exception then lg := lg || 'sem justificativa recusada OK | '; end;
  begin perform public.marcar_contribuintes(ids, null, 'x'); lg := lg || 'sem mes ERRO | '; exception when raise_exception then lg := lg || 'sem mes recusado OK | '; end;
  perform public.marcar_contribuinte(ids[3], mes, 'ja era');
  begin perform public.marcar_contribuintes(ids, mes, 'x'); lg := lg || 'repetido ERRO | '; exception when raise_exception then get stacked diagnostics m = message_text;
    select count(*) into n from public.lot_contribuinte where lot_id = any (ids);
    lg := lg || 'um invalido: nada gravado e diz qual ' || case when n = 1 and m like 'Terreno CTB-3:%' then 'OK' else 'ERRO ' || m end || ' | '; end;
  n := public.marcar_contribuintes(array[ids[1], ids[2], ids[1]], mes, 'inicio');
  lg := lg || 'marca sem repetir ' || case when n = 2 and (select count(*) from public.lot_contribuinte where lot_id = any (ids) and comp_inicio = mes) = 3 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.contribuintes_da_planilha() x where x = any (ids);
  lg := lg || 'saem dos pendentes ' || case when n = 0 then 'OK' else 'ERRO' end || ' | ';
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', tes, 'role', 'authenticated')::text, true); set local role authenticated;
  begin perform public.marcar_contribuintes(ids, mes, 'x'); lg := lg || 'tesoureiro ERRO | '; exception when raise_exception then lg := lg || 'tesoureiro recusado OK | '; end;
  reset role;
  lg := lg || 'anonimo sem acesso ' || case when not has_function_privilege('anon', 'public.marcar_contribuintes(uuid[],date,text)', 'execute') and not has_function_privilege('anon', 'public.contribuintes_da_planilha()', 'execute') then 'OK' else 'ERRO' end;
  raise exception 'LOG %', lg;
end $$;
