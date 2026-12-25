-- Teste da 0025. Nunca rodar no oficial. Cria terrenos próprios e desfaz tudo ao final (termina com exceção 'LOG ...').
-- Cada item do LOG deve terminar em OK.
do $$
declare
  adm uuid; tes uuid; dono uuid; o1 uuid; o2 uuid; r record; lg text := ''; m text; n int; x uuid; k0 uuid; k1 uuid; ref0 date;
  la uuid; lb uuid; lc uuid; ld uuid; ma uuid; mb uuid; ca uuid; cb uuid; mens_a uuid; mens_b uuid; mens_c uuid; mens_d uuid; inf uuid; inf2 uuid;
  v numeric; tr0 jsonb; tot0 numeric; leit text; a0 bigint; cod text;
begin
  select id into adm from public.profiles where role = 'admin' and active order by email limit 1;
  select id into tes from public.profiles where role = 'treasurer' and active order by email limit 1;
  select o.profile_id, o.id into dono, o1 from public.owners o join public.profiles p on p.id = o.profile_id where o.portal_status = 'liberado' and p.active and o.active order by o.full_name limit 1;
  select id into o2 from public.owners where id <> o1 and active order by id limit 1;
  if adm is null or tes is null or dono is null or o2 is null then raise exception 'LOG faltam perfis de teste'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);

  -- cenário: A (mensalidade + água), B (mensalidade + energia), C e D (mensalidade; D é de outro proprietário)
  update public.competencias set status = 'fechada', fechada_em = now() where status = 'em_preparacao';
  select coalesce((max(ref) + interval '1 month')::date, date '2027-01-01') into ref0 from public.competencias;
  insert into public.lots(code) values ('T25-A') returning id into la; insert into public.lots(code) values ('T25-B') returning id into lb;
  insert into public.lots(code) values ('T25-C') returning id into lc; insert into public.lots(code) values ('T25-D') returning id into ld;
  insert into public.lot_owners(lot_id, owner_id, valid_from) values (la, o1, '2020-01-01'), (lb, o1, '2020-01-01'), (lc, o1, '2020-01-01'), (ld, o2, '2020-01-01');
  insert into public.lot_contribuinte(lot_id, comp_inicio, created_by, justificativa) select z, ref0, adm, 'teste' from unnest(array[la, lb, lc, ld]) z;
  insert into public.meters(lot_id, tipo) values (la, 'agua') returning id into ma; insert into public.meters(lot_id, tipo) values (lb, 'energia') returning id into mb;
  perform public.definir_parametros(ref0, 35, 60, 10000, 8, 1000); perform public.definir_tarifa_energia(ref0, 1.13935192);
  k0 := public.abrir_competencia(ref0); perform public.lancar_leitura(ma, k0, 1000); perform public.lancar_leitura(mb, k0, 500); perform public.fechar_competencia(k0, true);
  k1 := public.abrir_competencia((ref0 + interval '1 month')::date); perform public.lancar_leitura(ma, k1, 21000); perform public.lancar_leitura(mb, k1, 600);
  select count(*) into n from public.plano_fechamento(k1) where codigo like 'T25-%' and acao = 'nova';
  lg := lg || 'primeiro fechamento: tudo novo ' || case when n = 6 then 'OK' else 'ERRO ' || n end || ' | ';
  perform public.fechar_competencia(k1, true);
  select id into ca from public.cobrancas where competencia_id = k1 and lot_id = la and tipo = 'agua';
  select id into cb from public.cobrancas where competencia_id = k1 and lot_id = lb and tipo = 'energia';
  select id into mens_a from public.cobrancas where competencia_id = k1 and lot_id = la and tipo = 'mensalidade';
  select id into mens_b from public.cobrancas where competencia_id = k1 and lot_id = lb and tipo = 'mensalidade';
  select id into mens_c from public.cobrancas where competencia_id = k1 and lot_id = lc and tipo = 'mensalidade';
  select id into mens_d from public.cobrancas where competencia_id = k1 and lot_id = ld and tipo = 'mensalidade';
  select string_agg(valor::text, '/' order by valor) into m from public.cobrancas where id in (ca, cb, mens_a);
  lg := lg || 'valores ' || case when m = '35.00/113.94/140.00' then 'OK' else 'ERRO ' || m end || ' | ';

  -- quem não é administrador não cancela nem reabre
  for r in select role::text papel, min(id::text)::uuid id from public.profiles where active and role <> 'admin' group by role loop
    perform set_config('request.jwt.claims', json_build_object('sub', r.id, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.cancelar_cobrancas(array[mens_c], 'x'); m := 'CANCELOU'; exception when raise_exception then get stacked diagnostics m = message_text; end;
    begin perform public.reabrir_competencia(k1, 'x'); m := m || 'REABRIU'; exception when raise_exception then get stacked diagnostics cod = message_text; m := m || '/' || cod; end;
    reset role;
    lg := lg || r.papel || ' recusado ' || case when m = 'Somente o administrador cancela cobranças./Somente o administrador reabre um mês.' then 'OK' else 'ERRO ' || m end || ' | ';
  end loop;
  set local role anon;
  begin perform public.cancelar_cobrancas(array[mens_c], 'x'); reset role; lg := lg || 'anon ERRO | '; exception when insufficient_privilege then reset role; lg := lg || 'anon recusado OK | '; end;

  -- pagamentos: A mensalidade quitada, B mensalidade aguardando
  perform set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated')::text, true);
  set local role authenticated; inf := public.informar_pagamento(mens_a); inf2 := public.informar_pagamento(mens_b); reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', tes, 'role', 'authenticated')::text, true);
  set local role authenticated; perform public.conferir_pagamento(inf, true, null); reset role;

  -- cancelamento isolado: recusas
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  for r in select * from (values (array[mens_c], '  ', 'Informe a justificativa%', 'sem justificativa'), ('{}'::uuid[], 'x', 'Escolha ao menos%', 'sem escolha'), (null::uuid[], 'x', 'Escolha ao menos%', 'lista nula'),
      (array[mens_c, mens_a], 'x', '%está quitada. Desfaça%', 'quitada'), (array[mens_c, mens_b], 'x', '%aguardando conferência%', 'aguardando'), (array[mens_c, gen_random_uuid()], 'x', 'Cobrança não encontrada%', 'inexistente')) t(ids, j, msg, nome) loop
    set local role authenticated;
    begin perform public.cancelar_cobrancas(r.ids, r.j); reset role; lg := lg || r.nome || ' ERRO | ';
    exception when raise_exception then get stacked diagnostics m = message_text; reset role; lg := lg || r.nome || case when m like r.msg then ' recusada OK | ' else ' ERRO ' || m || ' | ' end; end;
  end loop;
  select count(*) into n from public.cobrancas where id = mens_c and situacao = 'aberta';
  lg := lg || 'lista com uma recusada não cancela nenhuma ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';

  -- cancelamento isolado: repetido na lista conta uma vez; sai dos totais; leituras ficam
  select string_agg(l::text, ',' order by l.id) into leit from public.leituras l;
  select coalesce(sum(valor), 0) into tot0 from public.cobrancas where cancelada_em is null;
  select coalesce(max(id), 0) into a0 from public.audit_log;
  set local role authenticated; n := public.cancelar_cobrancas(array[mens_c, mens_c, mens_d], ' Não contribui '); reset role;
  select count(*) into n from public.cobrancas where id in (mens_c, mens_d) and situacao = 'cancelada' and cancelada_por = adm and motivo_cancelamento = 'Não contribui' and cancelada_isolada and valor = 35 and n = 2;
  lg := lg || 'cancela duas ' || case when n = 2 then 'OK' else 'ERRO' end || ' | ';
  select sum(valor) into v from public.cobrancas where cancelada_em is null;
  lg := lg || 'total diminui só delas ' || case when tot0 - v = 70 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.audit_log where id > a0 and action = 'COBRANCA_CANCELADA' and user_id = adm and details ->> 'justificativa' = 'Não contribui';
  lg := lg || 'auditoria do cancelamento ' || case when n = 2 then 'OK' else 'ERRO' end || ' | ';
  begin perform public.cancelar_cobrancas(array[mens_c], 'x'); lg := lg || 'cancelar de novo ERRO | '; exception when raise_exception then lg := lg || 'cancelar de novo recusado OK | '; end;
  perform set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.informar_pagamento(mens_c); m := 'ERRO'; exception when raise_exception then get stacked diagnostics m = message_text; end;
  select count(*) into n from public.cobrancas where id in (mens_c, mens_d);
  reset role;
  lg := lg || 'pagar cancelada recusado ' || case when m = 'Essa cobrança foi cancelada.' then 'OK' else 'ERRO ' || m end || ' | proprietário vê só a dele ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';
  perform set_config('request.jwt.claims', json_build_object('sub', tes, 'role', 'authenticated')::text, true);
  begin perform public.registrar_pagamento_tesoureiro(mens_c, 'x'); m := 'ERRO'; exception when raise_exception then get stacked diagnostics m = message_text; end;
  lg := lg || 'tesoureiro registrar cancelada recusado ' || case when m = 'Essa cobrança foi cancelada.' then 'OK' else 'ERRO ' || m end || ' | ';

  -- reabrir
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  begin perform public.reabrir_competencia(k0, 'x'); m := 'ERRO'; exception when raise_exception then get stacked diagnostics m = message_text; end;
  lg := lg || 'mês antigo não reabre ' || case when m like 'Só o último mês%' then 'OK' else 'ERRO ' || m end || ' | ';
  set local role authenticated; perform public.reabrir_competencia(k1, 'Relógio digitado errado'); reset role;
  begin perform public.reabrir_competencia(k1, 'x'); m := 'ERRO'; exception when raise_exception then get stacked diagnostics m = message_text; end;
  lg := lg || 'reabrir duas vezes recusado ' || case when m like '%já está em preparação%' then 'OK' else 'ERRO ' || m end || ' | ';
  select count(*) into n from public.cobrancas where competencia_id = k1 and codigo_terreno like 'T25-%' and cancelada_em is null;
  select string_agg(l::text, ',' order by l.id) into m from public.leituras l;
  lg := lg || 'reabrir mantém cobranças e leituras ' || case when n = 4 and m = leit then 'OK' else 'ERRO' end || ' | ';
  perform set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated')::text, true);
  begin perform public.informar_pagamento(ca); m := 'ERRO'; exception when raise_exception then get stacked diagnostics m = message_text; end;
  lg := lg || 'em revisão ninguém informa ' || case when m like 'Este mês está em revisão%' then 'OK' else 'ERRO ' || m end || ' | ';
  perform set_config('request.jwt.claims', json_build_object('sub', tes, 'role', 'authenticated')::text, true);
  begin perform public.registrar_pagamento_tesoureiro(ca, 'x'); m := 'ERRO'; exception when raise_exception then get stacked diagnostics m = message_text; end;
  lg := lg || 'nem o tesoureiro registra ' || case when m like 'Este mês está em revisão%' then 'OK' else 'ERRO ' || m end || ' | ';

  -- plano sem mudança: tudo mantido, canceladas uma a uma ficam canceladas
  select string_agg(codigo || ':' || tipo || ':' || acao, ' ' order by codigo, tipo) into m from public.plano_fechamento(k1) where codigo like 'T25-%';
  lg := lg || 'plano sem mudança ' || case when m = 'T25-A:mensalidade:manter T25-A:agua:manter T25-B:mensalidade:manter T25-B:energia:manter T25-C:mensalidade:cancelada_antes T25-D:mensalidade:cancelada_antes' then 'OK' else 'ERRO ' || m end || ' | ';

  -- corrige só a água de A
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  perform public.lancar_leitura(ma, k1, 12000);
  select string_agg(codigo || ':' || tipo || ':' || valor_atual || '>' || valor_novo, ' ') into m from public.plano_fechamento(k1) where acao = 'trocar';
  lg := lg || 'plano mostra a troca ' || case when m = 'T25-A:agua:140.00>68.00' then 'OK' else 'ERRO ' || coalesce(m, 'nada') end || ' | ';
  perform set_config('request.jwt.claims', json_build_object('sub', tes, 'role', 'authenticated')::text, true);
  begin perform public.fechar_competencia(k1, true, array[mens_c]); m := 'ERRO'; exception when raise_exception then get stacked diagnostics m = message_text; end;
  lg := lg || 'tesoureiro não gera de novo a cancelada ' || case when m like 'Somente o administrador gera%' then 'OK' else 'ERRO ' || m end || ' | ';
  set local role authenticated; n := public.fechar_competencia(k1, true); reset role;
  lg := lg || 'fecha de novo: gera só uma ' || case when n = 1 then 'OK' else 'ERRO ' || n end || ' | ';
  select count(*) into n from public.cobrancas where id = ca and situacao = 'cancelada' and valor = 140 and not cancelada_isolada and motivo_cancelamento = 'Substituída na correção do mês';
  select count(*) + n into n from public.cobrancas b join public.cobranca_responsaveis cr on cr.cobranca_id = b.id where b.competencia_id = k1 and b.lot_id = la and b.tipo = 'agua' and b.situacao = 'aberta' and b.valor = 68 and b.consumo = 11000 and cr.owner_id = o1;
  lg := lg || 'antiga cancelada e nova no lugar ' || case when n = 2 then 'OK' else 'ERRO ' || n end || ' | ';
  select count(*) into n from public.cobrancas where (id = mens_a and situacao = 'quitada') or (id = mens_b and situacao = 'aguardando') or (id = cb and situacao = 'aberta') or (id in (mens_c, mens_d) and situacao = 'cancelada');
  lg := lg || 'paga, aguardando, iguais e canceladas não mudam ' || case when n = 5 then 'OK' else 'ERRO ' || n end || ' | ';

  -- cobrança paga que mudaria: não fecha
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  perform public.reabrir_competencia(k1, 'Mensalidade'); perform public.definir_parametros((ref0 + interval '1 month')::date, 36, 60, 10000, 8, 1000);
  begin perform public.fechar_competencia(k1, true); m := 'ERRO'; exception when raise_exception then get stacked diagnostics m = message_text; end;
  lg := lg || 'paga que mudaria trava o fechamento ' || case when m like '%T25-A (mensalidade), T25-B (mensalidade)' then 'OK' else 'ERRO ' || m end || ' | ';
  perform public.desfazer_confirmacao(inf, 'Valor errado'); perform public.conferir_pagamento(inf2, false, 'Valor errado');
  -- consumo dentro da franquia: mesma cobrança, consumo certo; C é gerada de novo a pedido; D continua cancelada
  perform public.definir_parametros((ref0 + interval '1 month')::date, 36, 60, 10000, 8, 1000);
  perform public.lancar_leitura(ma, k1, 11500);
  select id into x from public.cobrancas where competencia_id = k1 and lot_id = la and tipo = 'agua' and cancelada_em is null;
  perform public.fechar_competencia(k1, true, array[mens_c]);
  select count(*) into n from public.cobrancas where id = x and situacao = 'aberta' and valor = 68 and consumo = 10500;
  lg := lg || 'mesmo valor: mesma cobrança com o consumo certo ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';
  select string_agg(codigo_terreno || valor, ' ' order by codigo_terreno) into m from public.cobrancas where competencia_id = k1 and tipo = 'mensalidade' and codigo_terreno like 'T25-%' and cancelada_em is null;
  lg := lg || 'mensalidades refeitas, C volta e D não ' || case when m = 'T25-A36.00 T25-B36.00 T25-C36.00' then 'OK' else 'ERRO ' || m end || ' | ';
  select count(*) into n from public.pagamentos_informados where id in (inf, inf2) and status in ('desfeito', 'rejeitado');
  lg := lg || 'pagamentos continuam no histórico ' || case when n = 2 then 'OK' else 'ERRO' end || ' | ';

  -- item que deixa de existir é retirado; venda depois do fechamento não troca o responsável
  update public.competencias set fechada_em = now() - interval '10 days', primeira_fechada_em = now() - interval '10 days' where id = k1;
  update public.lot_owners set valid_to = current_date - 1 where lot_id = lb; insert into public.lot_owners(lot_id, owner_id, valid_from) values (lb, o2, current_date);
  perform public.reabrir_competencia(k1, 'Retirar relógio'); update public.meters set active = false where id = ma;
  select string_agg(codigo || ':' || tipo || ':' || acao, ' ' order by codigo, tipo) into m from public.plano_fechamento(k1) where codigo in ('T25-A', 'T25-B');
  lg := lg || 'retirada e venda posterior ' || case when m like '%T25-A:agua:cancelar%T25-B:energia:manter' then 'OK' else 'ERRO ' || m end || ' | ';
  perform public.fechar_competencia(k1, true);
  select count(*) into n from public.cobrancas where id = x and situacao = 'cancelada' and motivo_cancelamento = 'Retirada na correção do mês';
  lg := lg || 'retirada vira cancelada ' || case when n = 1 then 'OK' else 'ERRO' end || ' | ';

  -- transparência ignora canceladas; conferências do backup; mês seguinte abre normalmente
  tr0 := public.transparencia_financeira(); select coalesce(sum(valor), 0) into v from public.cobrancas where situacao in ('aberta', 'aguardando');
  lg := lg || 'transparência sem canceladas ' || case when (tr0 -> 'em_aberto' ->> 'valor')::numeric = v or (tr0 -> 'em_aberto' ->> 'oculto')::boolean then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from (select 1 from public.cobrancas where cancelada_em is null group by lot_id, competencia_id, tipo having count(*) > 1) z;
  lg := lg || 'sem repetida ' || case when n = 0 then 'OK' else 'ERRO' end || ' | ';
  select count(*) into n from public.audit_log where id > a0 and action = 'COMPETENCIA_REABERTA' and details ->> 'justificativa' is not null;
  lg := lg || 'auditoria da reabertura ' || case when n = 3 then 'OK' else 'ERRO ' || n end || ' | ';
  perform public.abrir_competencia((ref0 + interval '2 months')::date);
  begin perform public.reabrir_competencia(k1, 'x'); m := 'ERRO'; exception when raise_exception then get stacked diagnostics m = message_text; end;
  lg := lg || 'com mês novo aberto, o anterior não reabre ' || case when m like 'Só o último%' then 'OK' else 'ERRO ' || m end || ' | ';
  begin update public.cobrancas set situacao = 'cancelada' where id = cb; lg := lg || 'cancelada sem motivo ERRO'; exception when check_violation then lg := lg || 'cancelada sem motivo impossível OK'; end;
  raise exception 'LOG %', lg;
end $$;
