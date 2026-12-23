-- Teste da 0022 e da troca de tesoureiro. Postgres LOCAL (cria usuários fictícios em auth.users). Desfaz tudo ao final.
do $$
declare adm uuid; tes uuid := gen_random_uuid(); dono uuid := gen_random_uuid(); lg text := ''; v text; n int; a0 bigint; r record;
begin
  select id into adm from public.profiles where role = 'admin' and active order by created_at limit 1;
  select coalesce(max(id), 0) into a0 from public.audit_log;
  insert into auth.users (id, email, raw_user_meta_data) values (tes, 'tes.lk@exemplo.invalid', '{"full_name":"Tesoureiro Ficticio"}'), (dono, 'dono.lk@exemplo.invalid', '{}');
  select count(*) into n from public.profiles where id = tes and not active and role = 'associado' and full_name = 'Tesoureiro Ficticio';
  lg := lg || 'conta nasce inativa e com nome ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true); set local role authenticated;
  perform public.alterar_perfil_usuario(tes, 'treasurer', true, 'eleito');
  v := public.autorizar_link_senha(tes, 'perdeu a senha'); reset role;
  lg := lg || 'link da equipe ' || case when v = 'tes.lk@exemplo.invalid' then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.audit_log where id > a0 and action = 'LINK_SENHA_GERADO' and record_id = tes::text and user_id = adm;
  lg := lg || 'auditoria ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';
  for r in select * from (values ('proprio', adm, 'x'), ('proprietario', dono, 'x'), ('inexistente', gen_random_uuid(), 'x'), ('sem justificativa', tes, ' ')) t(nome, id, j) loop
    set local role authenticated;
    begin perform public.autorizar_link_senha(r.id, r.j); reset role; lg := lg || r.nome || ' ERRO | '; exception when raise_exception then reset role; lg := lg || r.nome || ' recusado OK | '; end;
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', tes, 'role', 'authenticated')::text, true); set local role authenticated;
  begin perform public.autorizar_link_senha(adm, 'x'); reset role; lg := lg || 'tesoureiro ERRO | '; exception when raise_exception then reset role; lg := lg || 'tesoureiro recusado OK | '; end;
  set local role authenticated; select count(*) into n from public.feriados; reset role;
  lg := lg || 'tesoureiro ativo le dados ' || case when n > 0 then 'OK' else 'ERRO' end || ' | ';
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true); set local role authenticated;
  perform public.alterar_perfil_usuario(tes, 'treasurer', false, 'troca de tesoureiro');
  begin perform public.autorizar_link_senha(tes, 'x'); reset role; lg := lg || 'inativo ERRO | '; exception when raise_exception then reset role; lg := lg || 'link para inativo recusado OK | '; end;
  perform set_config('request.jwt.claims', json_build_object('sub', tes, 'role', 'authenticated')::text, true); set local role authenticated;
  select (select count(*) from public.feriados) + (select count(*) from public.lots) + (select count(*) from public.owners) into n;
  begin perform public.abrir_competencia(date '2030-01-01'); reset role; n := n + 1; exception when others then reset role; end;
  lg := lg || 'inativo perde leitura e gravacao na hora ' || case when n = 0 then 'OK' else 'ERRO' end || ' | ';
  lg := lg || 'anonimo e servidor sem execucao ' || case when not has_function_privilege('anon', 'public.autorizar_link_senha(uuid,text)', 'execute') and not has_function_privilege('service_role', 'public.autorizar_link_senha(uuid,text)', 'execute') then 'OK' else 'ERRO' end;
  raise exception 'LOG %', lg;
end $$;
