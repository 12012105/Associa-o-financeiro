-- Teste da 0019. Somente Supabase de TESTES. Desfaz tudo ao final (termina com exceção 'LOG ...').
-- Não altera auth.users: usa uma solicitação fictícia já existente sem e-mail confirmado e, para o caso
-- confirmado, reabre só dentro do teste a da pessoa fictícia maria.teste@exemplo.invalid.
do $$
declare rq uuid; sc uuid; us uuid; dono uuid; adm uuid; r record; lg text := ''; m text; n int; a0 bigint;
begin
  select id, user_id, owner_id into rq, us, dono from public.access_requests where email = 'maria.teste@exemplo.invalid';
  select id into adm from public.profiles where email = 'demo.admin@exemplo.invalid';
  update public.access_requests set status = 'pendente', owner_id = null, reviewed_by = null, reviewed_at = null where id = rq;
  select q.id into sc from public.access_requests q join auth.users u on u.id = q.user_id where q.status = 'pendente' and u.email_confirmed_at is null limit 1;

  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.aprovar_solicitacao(sc, dono, 'x'); reset role; lg := lg || 'sem confirmar: aprovou ERRO | ';
  exception when raise_exception then get stacked diagnostics m = message_text; reset role;
    lg := lg || 'sem confirmar ' || case when m like 'A pessoa ainda não confirmou%' then 'recusada OK | ' else 'ERRO ' || m || ' | ' end; end;
  set local role authenticated; select count(*) into n from public.emails_confirmados_solicitacoes() where (solicitacao = sc and not confirmado) or (solicitacao = rq and confirmado); reset role;
  lg := lg || 'tela mostra a situacao certa ' || case when n = 2 then 'OK' else 'ERRO' end || ' | ';

  set local role authenticated; perform public.aprovar_solicitacao(rq, dono, 'Conferido'); reset role;
  select count(*) into n from public.access_requests where id = rq and status = 'aprovada' and owner_id = dono;
  lg := lg || 'confirmada: aprovada ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';

  for r in select role::text papel, min(id::text)::uuid id from public.profiles where active group by role loop
    perform set_config('request.jwt.claims', json_build_object('sub', r.id, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform * from public.emails_confirmados_solicitacoes(); reset role; lg := lg || r.papel || ' le ' || case when r.papel in ('admin', 'treasurer') then 'OK | ' else 'ERRO | ' end;
    exception when raise_exception then reset role; lg := lg || r.papel || ' negado ' || case when r.papel in ('admin', 'treasurer') then 'ERRO | ' else 'OK | ' end; end;
  end loop;
  set local role anon;
  begin perform * from public.emails_confirmados_solicitacoes(); reset role; lg := lg || 'anon ERRO | '; exception when insufficient_privilege then reset role; lg := lg || 'anon negado OK | '; end;

  select max(id) into a0 from public.audit_log;
  perform set_config('request.jwt.claims', json_build_object('sub', us, 'role', 'authenticated', 'email', 'maria.teste@exemplo.invalid')::text, true);
  set local role authenticated;
  perform public.registrar_evento_auditoria('EMAIL_CONFIRMADO'); perform public.registrar_evento_auditoria('SENHA_REDEFINIDA');
  begin perform public.registrar_evento_auditoria('QUALQUER'); reset role; lg := lg || 'acao livre ERRO | '; exception when raise_exception then reset role; lg := lg || 'acao livre recusada OK | '; end;
  reset role;
  select count(*) into n from public.audit_log where id > a0 and user_id = us and user_email is null and action in ('EMAIL_CONFIRMADO', 'SENHA_REDEFINIDA');
  lg := lg || 'eventos sem e-mail ' || case when n = 2 then 'OK' else 'ERRO' end;
  raise exception 'LOG %', lg;
end $$;
