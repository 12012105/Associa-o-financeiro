-- Teste da 0024. Postgres LOCAL (cria usuários fictícios em auth.users). Desfaz tudo ao final.
do $$
declare
  adm uuid; ua uuid := gen_random_uuid(); ub uuid := gen_random_uuid(); uc uuid := gen_random_uuid(); a uuid; b uuid; l uuid; lg text := ''; r jsonb; n int; i int; a0 bigint;
  p1 text := repeat('1', 64); p2 text := repeat('2', 64); p3 text := repeat('3', 64); ruim text := repeat('f', 64);
begin
  select id into adm from public.profiles where role = 'admin' and active order by created_at limit 1; select coalesce(max(id), 0) into a0 from public.audit_log;
  insert into auth.users (id, email, raw_user_meta_data) values (ua, 'rapido-a@exemplo.invalid', '{"full_name":"Dona Ficticia"}'), (ub, 'rapido-b@exemplo.invalid', '{}'), (uc, 'rapido-c@exemplo.invalid', '{}');
  insert into public.owners (full_name) values ('Dona Ficticia') returning id into a; insert into public.owners (full_name) values ('Dono Ficticio') returning id into b;
  insert into public.lots (code, owner_id, owner_since) values ('ZZ9 r', a, '2000-01-01') returning id into l; insert into public.lot_owners (lot_id, owner_id, valid_from) values (l, a, '2000-01-01'), (l, b, '2000-01-01');
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true); set local role authenticated;
  perform public.criar_acesso_rapido(a, ua, p1, '{}', 'sem e-mail');
  begin perform public.criar_acesso_rapido(b, ub, p1, jsonb_build_object(a, p1), 'x'); lg := lg || 'PIN repetido ERRO | '; exception when sqlstate 'PIN01' then lg := lg || 'PIN igual ao do outro dono recusado OK | '; end;
  begin perform public.criar_acesso_rapido(b, ub, p2, '{}', 'x'); lg := lg || 'vizinho omitido ERRO | '; exception when sqlstate 'PIN01' then lg := lg || 'vizinho omitido recusado OK | '; end;
  perform public.criar_acesso_rapido(b, ub, p2, jsonb_build_object(a, p2), 'x');
  begin perform public.criar_acesso_rapido(a, uc, p3, jsonb_build_object(b, p3), 'x'); lg := lg || 'segundo acesso ERRO | '; exception when raise_exception then lg := lg || 'quem ja tem acesso recusado OK | '; end;
  begin perform public.trocar_pin_acesso_rapido(a, p3, jsonb_build_object(b, p3), ' '); lg := lg || 'sem justificativa ERRO | '; exception when raise_exception then lg := lg || 'sem justificativa recusado OK | '; end;
  begin perform 1 from public.acesso_rapido; lg := lg || 'tabela aberta ERRO | '; exception when insufficient_privilege then lg := lg || 'tabela fechada OK | '; end;
  begin perform public.acesso_rapido_entrar('ZZ9R', '{}'); lg := lg || 'entrada pelo navegador ERRO | '; exception when insufficient_privilege then lg := lg || 'entrada so pelo servidor OK | '; end;
  reset role; set local role service_role;
  select count(*) into n from public.acesso_rapido_candidatos(' zz9R '); lg := lg || 'lote com espaco e minuscula ' || case when n = 2 then 'OK' else 'ERRO' end || ' | ';
  r := public.acesso_rapido_entrar('zz9 r', jsonb_build_object(a, p1, b, ruim)); lg := lg || 'dona entra ' || case when r ->> 'email' = 'rapido-a@exemplo.invalid' then 'OK' else 'ERRO' end || ' | ';
  r := public.acesso_rapido_entrar('ZZ9R', jsonb_build_object(a, ruim, b, p2)); lg := lg || 'dono entra com o dele ' || case when r ->> 'email' = 'rapido-b@exemplo.invalid' then 'OK' else 'ERRO' end || ' | ';
  r := public.acesso_rapido_entrar('NAOEXISTE', '{}'); lg := lg || 'lote sem acesso ' || case when r = '{"situacao":"errado"}' then 'OK' else 'ERRO' end || ' | ';
  for i in 1..4 loop perform public.acesso_rapido_entrar('ZZ9R', jsonb_build_object(a, ruim, b, ruim)); end loop;
  r := public.acesso_rapido_entrar('ZZ9R', jsonb_build_object(a, p1, b, ruim)); lg := lg || '4 erros e acerto ' || case when r ->> 'situacao' = 'ok' then 'OK' else 'ERRO' end || ' | ';
  for i in 1..4 loop perform public.acesso_rapido_entrar('ZZ9R', jsonb_build_object(a, ruim, b, ruim)); end loop; -- b: 8 no total; a: 4
  reset role; select count(*) into n from public.acesso_rapido where owner_id in (a, b) and travado_em is not null; lg := lg || 'erros contados por pessoa ' || case when n = 1 then 'OK' else 'ERRO ' || n end || ' | ';
  set local role service_role; perform public.acesso_rapido_entrar('ZZ9R', jsonb_build_object(a, ruim, b, ruim));
  r := public.acesso_rapido_entrar('ZZ9R', jsonb_build_object(a, p1, b, p2)); lg := lg || 'travado nem com PIN certo ' || case when r = '{"situacao":"travado"}' then 'OK' else 'ERRO' end || ' | '; reset role;
  select count(*) into n from public.audit_log where id > a0 and action = 'ACESSO_RAPIDO_TRAVADO'; lg := lg || 'trava na auditoria ' || case when n = 2 then 'OK' else 'ERRO ' || n end || ' | ';
  set local role authenticated; perform public.destravar_acesso_rapido(a, 'conferido'); perform public.trocar_pin_acesso_rapido(b, p3, jsonb_build_object(a, p3), 'esqueceu'); reset role; set local role service_role;
  r := public.acesso_rapido_entrar('ZZ9R', jsonb_build_object(a, p1, b, ruim)); lg := lg || 'destravado ' || case when r ->> 'situacao' = 'ok' then 'OK' else 'ERRO' end || ' | ';
  r := public.acesso_rapido_entrar('ZZ9R', jsonb_build_object(a, ruim, b, p2)); lg := lg || 'PIN antigo nao serve ' || case when r ->> 'situacao' = 'errado' then 'OK' else 'ERRO' end || ' | ';
  r := public.acesso_rapido_entrar('ZZ9R', jsonb_build_object(a, ruim, b, p3)); lg := lg || 'PIN novo serve ' || case when r ->> 'situacao' = 'ok' then 'OK' else 'ERRO' end || ' | '; reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true); set local role authenticated;
  select (select count(*) from public.owners) * 10 + (select count(*) from public.lots) into n; lg := lg || 've so o proprio cadastro e lote ' || case when n = 11 then 'OK' else 'ERRO ' || n end || ' | ';
  begin perform public.trocar_pin_acesso_rapido(a, p2, '{}', 'x'); lg := lg || 'proprietario troca PIN ERRO | '; exception when raise_exception then lg := lg || 'proprietario nao administra OK | '; end; reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true); set local role authenticated;
  perform public.alterar_acesso_portal(b, 'bloqueado', 'teste', null); reset role; set local role service_role;
  r := public.acesso_rapido_entrar('ZZ9R', jsonb_build_object(a, ruim, b, p3)); lg := lg || 'portal bloqueado nao entra ' || case when r ->> 'situacao' = 'errado' then 'OK' else 'ERRO' end || ' | '; reset role; set local role authenticated;
  perform public.desligar_acesso_rapido(a, 'perdeu o celular'); reset role;
  select count(*) into n from public.owners o join public.profiles p on p.id = ua where o.id = a and o.profile_id is null and o.portal_status = 'pendente' and not p.active; lg := lg || 'desligar desvincula e inativa ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true); set local role authenticated;
  select (select count(*) from public.owners) + (select count(*) from public.lots) into n; reset role; lg := lg || 'aparelho perdido nao ve nada ' || case when n = 0 then 'OK' else 'ERRO' end || ' | ';
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true); set local role authenticated; perform public.criar_acesso_rapido(a, uc, p1, jsonb_build_object(b, p1), 'celular novo'); reset role; lg := lg || 'pode ganhar outro acesso OK | ';
  select count(*) into n from public.audit_log where id > a0 and (coalesce(details::text, '') || coalesce(new_data::text, '') || coalesce(old_data::text, '')) ~ '(1{64}|2{64}|3{64})'; lg := lg || 'PIN fora da auditoria ' || case when n = 0 then 'OK' else 'ERRO' end;
  raise exception 'LOG %', lg;
end $$;
