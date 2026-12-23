-- Teste da 0016. Somente Supabase de TESTES. Desfaz tudo ao final (termina com exceção 'LOG ...').
-- Usa uma cobrança em aberto do demo.proprietario. Cada linha do LOG deve terminar em OK.
do $$
declare
  p1 uuid; p2 uuid; tes uuid; adm uuid; c uuid; c_ag uuid; c_q uuid; inf uuid; r record; lg text := ''; m text;
  val0 numeric; val1 numeric; n int; a0 bigint; t0 numeric; t1 numeric;
begin
  select id into p1 from public.profiles where email = 'demo.proprietario@exemplo.invalid';
  select id into p2 from public.profiles where email = 'demo.proprietario2@exemplo.invalid';
  select id into tes from public.profiles where email = 'demo.tesoureiro@exemplo.invalid';
  select id into adm from public.profiles where email = 'demo.admin@exemplo.invalid';
  select b.id, b.valor into c, val0 from public.cobrancas b join public.cobranca_responsaveis cr on cr.cobranca_id = b.id
    join public.owners o on o.id = cr.owner_id where o.profile_id = p1 and b.situacao = 'aberta' order by b.vencimento limit 1;
  select id into c_ag from public.cobrancas where situacao = 'aguardando' limit 1;
  select id into c_q from public.cobrancas where situacao = 'quitada' limit 1;
  if c is null or c_ag is null or c_q is null then raise exception 'LOG faltam dados de teste'; end if;
  select coalesce(sum(valor), 0) into t0 from public.cobrancas where situacao = 'quitada';

  -- 1) perfis que não podem registrar
  for r in select role::text papel, min(id::text)::uuid id from public.profiles where active and role <> 'treasurer' group by role loop
    perform set_config('request.jwt.claims', json_build_object('sub', r.id, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform public.registrar_pagamento_tesoureiro(c, 'teste');
      reset role; lg := lg || r.papel || ' REGISTROU: ERRO | ';
    exception when raise_exception then get stacked diagnostics m = message_text; reset role;
      lg := lg || r.papel || case when m like 'Somente o tesoureiro%' then ' recusado OK | ' else ' motivo inesperado ERRO: ' || m || ' | ' end;
    end;
  end loop;
  set local role anon;
  begin perform public.registrar_pagamento_tesoureiro(c, 'teste'); reset role; lg := lg || 'anon ERRO | ';
  exception when insufficient_privilege then reset role; lg := lg || 'anon recusado OK | '; end;

  -- 2) recusas para o tesoureiro
  perform set_config('request.jwt.claims', json_build_object('sub', tes, 'role', 'authenticated')::text, true);
  for r in select * from (values (c, '   ', 'Informe a justificativa%', 'sem justificativa'),
                                 (c_ag, 'x', 'O proprietário já informou%', 'aguardando'),
                                 (c_q, 'x', 'Essa cobrança já está quitada%', 'ja quitada'),
                                 (gen_random_uuid(), 'x', 'Cobrança não encontrada%', 'inexistente')) v(id, j, msg, nome) loop
    set local role authenticated;
    begin perform public.registrar_pagamento_tesoureiro(r.id, r.j); reset role; lg := lg || r.nome || ' ERRO | ';
    exception when raise_exception then get stacked diagnostics m = message_text; reset role;
      lg := lg || r.nome || case when m like r.msg then ' recusada OK | ' else ' ERRO: ' || m || ' | ' end; end;
  end loop;

  -- 3) registro válido
  select coalesce(max(id), 0) into a0 from public.audit_log;
  set local role authenticated;
  inf := public.registrar_pagamento_tesoureiro(c, '  Pagou em dinheiro na sede  ');
  reset role;
  select valor into val1 from public.cobrancas where id = c and situacao = 'quitada';
  lg := lg || 'quitada sem mudar o valor ' || case when val1 = val0 then 'OK' else 'ERRO' end || ' | ';
  select coalesce(sum(valor), 0) into t1 from public.cobrancas where situacao = 'quitada';
  lg := lg || 'arrecadado soma só essa cobranca ' || case when t1 - t0 = val0 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.pagamentos_informados where id = inf and status = 'confirmado' and origem = 'tesoureiro'
    and owner_id is null and informado_por = tes and conferido_por = tes and justificativa_registro = 'Pagou em dinheiro na sede';
  lg := lg || 'registro ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.audit_log where id > a0 and action = 'PAGAMENTO_REGISTRADO_TESOUREIRO' and user_id = tes
    and details ->> 'justificativa' = 'Pagou em dinheiro na sede' and (details ->> 'valor')::numeric = val0;
  lg := lg || 'auditoria ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';

  -- 4) visibilidade no portal
  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role', 'authenticated')::text, true);
  set local role authenticated; select count(*) into n from public.pagamentos_informados where id = inf; reset role;
  lg := lg || 'proprietario 1 ve ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';
  set local role authenticated;
  begin perform public.informar_pagamento(c); reset role; lg := lg || 'informe apos quitada ERRO | ';
  exception when raise_exception then reset role; lg := lg || 'informe apos quitada recusado OK | '; end;
  perform set_config('request.jwt.claims', json_build_object('sub', p2, 'role', 'authenticated')::text, true);
  set local role authenticated; select count(*) into n from public.pagamentos_informados where id = inf; reset role;
  lg := lg || 'proprietario 2 nao ve ' || case when n = 0 then 'OK' else 'ERRO' end || ' | ';

  -- 5) desfazer: tesoureiro não, administrador sim
  perform set_config('request.jwt.claims', json_build_object('sub', tes, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.desfazer_confirmacao(inf, 'x'); reset role; lg := lg || 'tesoureiro desfez ERRO | ';
  exception when raise_exception then reset role; lg := lg || 'tesoureiro nao desfaz OK | '; end;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.desfazer_confirmacao(inf, 'Registro na cobrança errada'); reset role;
  select count(*) into n from public.pagamentos_informados i join public.cobrancas b on b.id = i.cobranca_id
   where i.id = inf and i.status = 'desfeito' and b.situacao = 'aberta';
  lg := lg || 'admin desfaz e volta a aberta ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';

  -- 6) fluxo normal do proprietário continua igual
  perform set_config('request.jwt.claims', json_build_object('sub', p1, 'role', 'authenticated')::text, true);
  set local role authenticated; inf := public.informar_pagamento(c); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', tes, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.conferir_pagamento(inf, true, null); reset role;
  select count(*) into n from public.pagamentos_informados where id = inf and origem = 'proprietario' and owner_id is not null and status = 'confirmado';
  lg := lg || 'fluxo pelo portal ' || case when n = 1 then 'OK' else 'ERRO' end;

  raise exception 'LOG %', lg;
end $$;
