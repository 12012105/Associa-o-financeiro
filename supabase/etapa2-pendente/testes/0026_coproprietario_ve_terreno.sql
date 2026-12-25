-- Teste da 0026. Nunca rodar no oficial. Desfaz tudo ao final (termina com exceção 'LOG ...').
do $$
declare adm uuid; dono uuid; o1 uuid; o2 uuid; la uuid; lb uuid; lc uuid; m text; n0 int; n int; lg text := '';
begin
  select id into adm from public.profiles where role = 'admin' and active order by email limit 1;
  select o.profile_id, o.id into dono, o1 from public.owners o join public.profiles p on p.id = o.profile_id where o.portal_status = 'liberado' and p.active and o.active order by o.full_name limit 1;
  select id into o2 from public.owners where id <> o1 and active order by id limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  insert into public.lots(code, owner_id, owner_since) values ('T26-A', o2, '2020-01-01') returning id into la;
  insert into public.lots(code, owner_id, owner_since) values ('T26-B', o2, '2020-01-01') returning id into lb;
  insert into public.lots(code, owner_id, owner_since) values ('T26-C', o2, '2020-01-01') returning id into lc;
  insert into public.lot_owners(lot_id, owner_id, valid_from) select x, o2, '2020-01-01' from unnest(array[la, lb, lc]) x;
  perform public.adicionar_proprietario_terreno(la, o1, '2021-01-01', 'marido');
  perform public.adicionar_proprietario_terreno(lc, o1, '2021-01-01', 'x'); perform public.remover_coproprietario(lc, o1, '2022-01-01', 'saiu');
  perform set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select string_agg(code, ',' order by code) into m from public.lots where code like 'T26-%';
  select count(*) into n from public.lot_owners v join public.lots l on l.id = v.lot_id where v.valid_to is null and l.code = 'T26-A';
  select count(*) into n0 from public.owners where id <> o1;
  reset role;
  lg := lg || 'coproprietário vê só o terreno atual ' || case when m = 'T26-A' then 'OK' else 'ERRO ' || coalesce(m, 'nada') end
    || ' | consulta do portal ' || case when n = 1 then 'OK' else 'ERRO ' || n end || ' | não vê o outro proprietário ' || case when n0 = 0 then 'OK' else 'ERRO' end;
  begin set local role authenticated; update public.lots set code = 'X' where id = la; get diagnostics n = row_count; reset role; exception when insufficient_privilege then reset role; n := 0; end;
  lg := lg || ' | não altera ' || case when n = 0 then 'OK' else 'ERRO' end;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  update public.owners set portal_status = 'bloqueado' where id = o1;
  perform set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated')::text, true);
  set local role authenticated; select count(*) into n from public.lots; reset role;
  lg := lg || ' | bloqueado não vê nada ' || case when n = 0 then 'OK' else 'ERRO' end;
  set local role anon; begin select count(*) into n from public.lots; exception when insufficient_privilege then n := 0; end; reset role;
  lg := lg || ' | visitante não vê nada ' || case when n = 0 then 'OK' else 'ERRO' end;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated; select count(*) into n from public.lots where code like 'T26-%'; reset role;
  lg := lg || ' | administrador vê todos ' || case when n = 3 then 'OK' else 'ERRO' end;
  raise exception 'LOG %', lg;
end $$;
