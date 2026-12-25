-- 0025: cancelar cobranças e reabrir o último mês fechado. Regras aprovadas em 25/12/2026.
--  * Só o administrador, com justificativa. Nada é apagado: a cobrança fica "cancelada", fora de dívidas e totais.
--  * Cobrança quitada só é cancelada depois de desfazer a confirmação; com informe aguardando, depois de conferir.
--  * Só o último mês reabre. Leituras, valores e pagamentos permanecem. No novo fechamento, o que não mudou fica
--    (inclusive pago) e só o que mudou é trocado: a antiga vira cancelada e a nova entra no lugar.
--  * Cobrança cancelada uma a uma não volta sozinha no novo fechamento: o administrador precisa marcar.
--  * Enquanto o mês está reaberto, ninguém informa nem registra pagamento dele.
-- Nenhum registro existente é alterado por esta migração.

alter type public.situacao_cobranca add value if not exists 'cancelada';

alter table public.cobrancas
  add column cancelada_em timestamptz,
  add column cancelada_por uuid,
  add column motivo_cancelamento text,
  add column cancelada_isolada boolean;
-- A comparação é por texto porque o valor novo do tipo só pode ser usado depois do commit.
alter table public.cobrancas add constraint cobrancas_cancelada_check check (
  (situacao::text = 'cancelada') = (cancelada_em is not null)
  and (cancelada_em is null) = (motivo_cancelamento is null)
  and (cancelada_em is null) = (cancelada_isolada is null));

-- Uma cobrança válida por terreno, mês e item; as canceladas ficam no histórico.
alter table public.cobrancas drop constraint cobrancas_lot_id_competencia_id_tipo_key;
create unique index cobrancas_uma_valida on public.cobrancas(lot_id, competencia_id, tipo) where cancelada_em is null;

alter table public.competencias add column primeira_fechada_em timestamptz, add column reaberta_em timestamptz;

create or replace function public.lancar_leitura(p_meter uuid, p_comp uuid, p_valor numeric)
returns text language plpgsql security definer set search_path = '' as $$
declare c public.competencias%rowtype; prev numeric; ex public.leituras%rowtype; uid uuid := (select auth.uid());
begin
  perform public._exigir_papel(array['admin','leitor']::public.app_role[], 'Somente o operador de leituras ou o administrador lançam leituras.');
  if p_valor is null or p_valor < 0 then raise exception 'Informe um valor válido.'; end if;
  select * into c from public.competencias where id = p_comp for update;
  if not found then raise exception 'Competência não encontrada.'; end if;
  if c.status <> 'em_preparacao' then raise exception 'A competência está fechada. Para corrigir, o administrador reabre o último mês fechado.'; end if;
  if not exists (select 1 from public.meters where id = p_meter and active) then raise exception 'Medidor não encontrado ou inativo.'; end if;
  select r.valor into prev from public.leituras r join public.competencias k on k.id = r.competencia_id
   where r.meter_id = p_meter and k.ref < c.ref order by k.ref desc limit 1;
  if prev is not null and p_valor < prev then
    raise exception 'A leitura é menor que a anterior (%).', prev;
  end if;
  select * into ex from public.leituras where meter_id = p_meter and competencia_id = p_comp;
  if found then
    if ex.valor = p_valor then return 'igual'; end if;
    if ex.lida_por <> uid and not public.app_is_admin() then
      raise exception 'Só quem lançou a leitura ou o administrador pode corrigi-la.';
    end if;
    insert into public.leitura_correcoes (leitura_id, valor_anterior, valor_novo, corrigida_por) values (ex.id, ex.valor, p_valor, uid);
    update public.leituras set valor = p_valor where id = ex.id;
    perform public._audit('LEITURA_CORRIGIDA', 'leituras', ex.id::text, jsonb_build_object('de', ex.valor, 'para', p_valor));
    return 'corrigida';
  end if;
  insert into public.leituras (meter_id, competencia_id, valor, lida_por) values (p_meter, p_comp, p_valor, uid);
  perform public._audit('LEITURA_LANCADA', 'leituras', p_meter::text, jsonb_build_object('competencia', c.ref, 'valor', p_valor));
  return 'lancada';
end $$;

create or replace function public.calcular_competencia(p_comp uuid)
returns table(lot_id uuid, codigo text, tipo public.tipo_cobranca, valor numeric, consumo numeric, meses integer,
              vencimento date, owner_ids uuid[], pendencia text)
language plpgsql stable security definer set search_path = '' as $$
declare
  c public.competencias%rowtype;
  par public.parametros_cobranca%rowtype;
  tar numeric;
  venc date;
  l record;
  m record;
  cur numeric;
  prev numeric;
  prev_ref date;
  v_owners uuid[];
  hoje date := current_date;
begin
  if not public.app_is_staff() then raise exception 'Sem permissão.'; end if;
  select * into c from public.competencias k where k.id = p_comp;
  if not found then raise exception 'Competência não encontrada.'; end if;
  if c.status <> 'em_preparacao' then raise exception 'A competência já está fechada.'; end if;
  -- Mês reaberto: água e energia continuam com quem era proprietário no primeiro fechamento.
  hoje := coalesce(c.primeira_fechada_em::date, current_date);
  select * into par from public.parametros_cobranca pc where pc.vigencia_inicio <= c.ref order by pc.vigencia_inicio desc limit 1;
  if not found then raise exception 'Defina os valores de mensalidade e água para esta competência.'; end if;
  select t.valor_kwh into tar from public.tarifas_energia t where t.vigencia_inicio <= c.ref order by t.vigencia_inicio desc limit 1;
  venc := public.proximo_dia_util(c.ref + 14);

  for l in select x.id, x.code from public.lots x where x.active order by x.code loop
    -- mensalidade: responsável = quem era proprietário no último dia do mês anterior
    if exists (select 1 from public.lot_contribuinte lc
               where lc.lot_id = l.id and lc.comp_inicio <= c.ref and (lc.comp_fim is null or lc.comp_fim >= c.ref)) then
      select coalesce(array_agg(lo.owner_id), '{}') into v_owners from public.lot_owners lo
       where lo.lot_id = l.id and lo.valid_from <= c.ref - 1 and (lo.valid_to is null or lo.valid_to >= c.ref - 1);
      lot_id := l.id; codigo := l.code; tipo := 'mensalidade'; consumo := null; meses := 1; vencimento := venc; owner_ids := v_owners;
      if cardinality(v_owners) = 0 then valor := null; pendencia := 'Sem proprietário na competência';
      else valor := par.mensalidade; pendencia := null; end if;
      return next;
    end if;

    -- água e energia: responsável = proprietário vigente na data em que a cobrança é gerada
    select coalesce(array_agg(lo.owner_id), '{}') into v_owners from public.lot_owners lo
     where lo.lot_id = l.id and lo.valid_from <= hoje and (lo.valid_to is null or lo.valid_to >= hoje);
    for m in select mm.id, mm.tipo from public.meters mm where mm.lot_id = l.id and mm.active order by mm.tipo loop
      lot_id := l.id; codigo := l.code; tipo := m.tipo; consumo := null; meses := null; vencimento := venc; owner_ids := v_owners; valor := null;
      select r.valor into cur from public.leituras r where r.meter_id = m.id and r.competencia_id = c.id;
      if cur is null then pendencia := 'Sem leitura'; return next; continue; end if;
      select r.valor, k.ref into prev, prev_ref from public.leituras r join public.competencias k on k.id = r.competencia_id
       where r.meter_id = m.id and k.ref < c.ref order by k.ref desc limit 1;
      if prev is null then pendencia := 'Leitura de referência (primeira)'; return next; continue; end if;
      consumo := cur - prev;
      meses := (extract(year from c.ref)::int - extract(year from prev_ref)::int) * 12
             + (extract(month from c.ref)::int - extract(month from prev_ref)::int);
      if cardinality(v_owners) = 0 then pendencia := 'Sem proprietário'; return next; continue; end if;
      if m.tipo = 'agua' then
        valor := meses * par.agua_franquia_valor
               + par.agua_adicional_valor * ceil(greatest(0, consumo - par.agua_franquia_litros * meses) / par.agua_intervalo_litros);
        pendencia := null;
      else
        if tar is null then pendencia := 'Sem tarifa de energia';
        else valor := round(consumo * tar, 2); pendencia := null; end if;
      end if;
      return next;
    end loop;
  end loop;
end $$;

create or replace function public.informar_pagamento(p_cobranca uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_owner uuid := public.app_current_owner_id(); cb public.cobrancas%rowtype; v uuid;
begin
  if v_owner is null then raise exception 'Somente o proprietário com acesso liberado informa pagamento.'; end if;
  -- Mês primeiro, cobrança depois: mesma ordem do fechamento, para um não travar o outro.
  perform 1 from public.competencias k where k.id = (select b.competencia_id from public.cobrancas b where b.id = p_cobranca) for share;
  select * into cb from public.cobrancas where id = p_cobranca for update;
  if not found then raise exception 'Cobrança não encontrada.'; end if;
  if not exists (select 1 from public.cobranca_responsaveis where cobranca_id = p_cobranca and owner_id = v_owner) then
    raise exception 'Essa cobrança não pertence ao seu acesso.';
  end if;
  if cb.situacao = 'cancelada' then raise exception 'Essa cobrança foi cancelada.'; end if;
  if exists (select 1 from public.competencias where id = cb.competencia_id and status <> 'fechada') then
    raise exception 'Este mês está em revisão. Aguarde o novo fechamento para informar o pagamento.';
  end if;
  if cb.situacao = 'quitada' then raise exception 'Essa cobrança já está quitada.'; end if;
  if cb.situacao = 'aguardando' then raise exception 'Já existe um informe aguardando conferência.'; end if;
  insert into public.pagamentos_informados (cobranca_id, owner_id, informado_por)
  values (p_cobranca, v_owner, (select auth.uid())) returning id into v;
  update public.cobrancas set situacao = 'aguardando' where id = p_cobranca;
  perform public._audit('PAGAMENTO_INFORMADO', 'pagamentos_informados', v::text, jsonb_build_object('cobranca', p_cobranca));
  return v;
end $$;

create or replace function public.registrar_pagamento_tesoureiro(p_cobranca uuid, p_justificativa text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare cb public.cobrancas%rowtype; j text; v uuid; uid uuid := (select auth.uid());
begin
  perform public._exigir_papel(array['treasurer']::public.app_role[], 'Somente o tesoureiro registra pagamento em nome do proprietário.');
  j := public._just(p_justificativa);
  -- Mês primeiro, cobrança depois: mesma ordem do fechamento, para um não travar o outro.
  perform 1 from public.competencias k where k.id = (select b.competencia_id from public.cobrancas b where b.id = p_cobranca) for share;
  select * into cb from public.cobrancas where id = p_cobranca for update;
  if not found then raise exception 'Cobrança não encontrada.'; end if;
  if cb.situacao = 'cancelada' then raise exception 'Essa cobrança foi cancelada.'; end if;
  if exists (select 1 from public.competencias where id = cb.competencia_id and status <> 'fechada') then
    raise exception 'Este mês está em revisão. Aguarde o novo fechamento para registrar o pagamento.';
  end if;
  if cb.situacao = 'quitada' then raise exception 'Essa cobrança já está quitada.'; end if;
  if cb.situacao = 'aguardando' then
    raise exception 'O proprietário já informou esse pagamento. Confirme ou rejeite o informe que aguarda conferência.';
  end if;
  insert into public.pagamentos_informados
    (cobranca_id, owner_id, status, informado_por, conferido_em, conferido_por, origem, justificativa_registro)
  values (p_cobranca, null, 'confirmado', uid, now(), uid, 'tesoureiro', j) returning id into v;
  update public.cobrancas set situacao = 'quitada' where id = p_cobranca;
  perform public._audit('PAGAMENTO_REGISTRADO_TESOUREIRO', 'pagamentos_informados', v::text,
    jsonb_build_object('cobranca', p_cobranca, 'terreno', cb.codigo_terreno, 'tipo', cb.tipo, 'valor', cb.valor, 'justificativa', j));
  return v;
end $$;

create or replace function public.transparencia_financeira()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_quit_n int; v_quit_v numeric;
  v_ab_n int; v_ab_v numeric;
  v_venc_n int; v_venc_v numeric;
  v_base_n int;
  v_desp numeric; v_serie jsonb;
begin
  if not (public.app_current_owner_id() is not null
          or public.app_has_role(array['admin', 'treasurer', 'auditor']::public.app_role[])) then
    raise exception 'Sem permissão para consultar a transparência financeira.';
  end if;

  select count(*) filter (where situacao = 'quitada'),
         coalesce(sum(valor) filter (where situacao = 'quitada'), 0),
         count(*) filter (where situacao <> 'quitada'),
         coalesce(sum(valor) filter (where situacao <> 'quitada'), 0),
         count(*) filter (where situacao <> 'quitada' and vencimento < hoje),
         coalesce(sum(valor) filter (where situacao <> 'quitada' and vencimento < hoje), 0),
         count(*) filter (where vencimento < hoje)
    into v_quit_n, v_quit_v, v_ab_n, v_ab_v, v_venc_n, v_venc_v, v_base_n
    from public.cobrancas where cancelada_em is null;

  select coalesce(sum(valor), 0) into v_desp from public.despesas where status = 'aprovada';

  select coalesce(jsonb_agg(m order by ref), '[]'::jsonb) into v_serie from (
    select k.ref,
      jsonb_build_object('ref', k.ref,
        'arrecadado', case when q.n between 1 and 4 then jsonb_build_object('oculto', true)
                           else jsonb_build_object('valor', q.v, 'oculto', false) end,
        'em_aberto', case when a.n between 1 and 4 then jsonb_build_object('oculto', true)
                          else jsonb_build_object('valor', a.v, 'oculto', false) end) as m
    from (select ref from public.competencias
          where exists (select 1 from public.cobrancas b where b.competencia_id = competencias.id and b.cancelada_em is null)
          order by ref desc limit 6) k
    cross join lateral (select count(*) n, coalesce(sum(b.valor), 0) v
                        from public.cobrancas b join public.competencias c on c.id = b.competencia_id
                        where c.ref = k.ref and b.cancelada_em is null and b.situacao = 'quitada') q
    cross join lateral (select count(*) n, coalesce(sum(b.valor), 0) v
                        from public.cobrancas b join public.competencias c on c.id = b.competencia_id
                        where c.ref = k.ref and b.cancelada_em is null and b.situacao <> 'quitada') a
  ) s;

  return jsonb_build_object(
    'data_referencia', hoje,
    'arrecadado', case when v_quit_n between 1 and 4 then jsonb_build_object('oculto', true)
                       else jsonb_build_object('valor', v_quit_v, 'oculto', false) end,
    'despesas', jsonb_build_object('valor', v_desp),
    'saldo', case when v_quit_n between 1 and 4 then jsonb_build_object('oculto', true)
                  else jsonb_build_object('valor', v_quit_v - v_desp, 'oculto', false) end,
    'em_aberto', case when v_ab_n between 1 and 4 then jsonb_build_object('oculto', true)
                      else jsonb_build_object('valor', v_ab_v, 'quantidade', v_ab_n, 'oculto', false) end,
    'vencido', case when v_venc_n between 1 and 4 then jsonb_build_object('oculto', true)
                    else jsonb_build_object('valor', v_venc_v, 'quantidade', v_venc_n, 'oculto', false) end,
    'inadimplencia', case when v_venc_n between 1 and 4 or v_base_n < 5 then jsonb_build_object('oculto', true)
                          else jsonb_build_object('percentual', round(100.0 * v_venc_n / v_base_n, 1), 'oculto', false) end,
    'serie_mensal', v_serie);
end $$;

create function public.cancelar_cobrancas(p_cobrancas uuid[], p_justificativa text)
returns integer language plpgsql security definer set search_path = '' as $$
declare j text; b record; n integer := 0; ids uuid[];
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador cancela cobranças.');
  j := public._just(p_justificativa);
  select array_agg(distinct x) into ids from unnest(p_cobrancas) x where x is not null;
  if ids is null then raise exception 'Escolha ao menos uma cobrança.'; end if;
  perform 1 from public.competencias k where k.id in (select c.competencia_id from public.cobrancas c where c.id = any(ids)) order by k.ref for share;
  for b in select * from public.cobrancas c where c.id = any(ids) order by c.id for update loop
    if b.situacao = 'cancelada' then raise exception 'A cobrança do terreno % (%) já está cancelada.', b.codigo_terreno, b.tipo; end if;
    if b.situacao = 'quitada' then
      raise exception 'A cobrança do terreno % (%) está quitada. Desfaça a confirmação do pagamento antes de cancelar.', b.codigo_terreno, b.tipo;
    end if;
    if b.situacao = 'aguardando' then
      raise exception 'A cobrança do terreno % (%) tem pagamento aguardando conferência. Confira antes de cancelar.', b.codigo_terreno, b.tipo;
    end if;
    update public.cobrancas set situacao = 'cancelada', cancelada_em = now(), cancelada_por = (select auth.uid()),
      motivo_cancelamento = j, cancelada_isolada = true where id = b.id;
    perform public._audit('COBRANCA_CANCELADA', 'cobrancas', b.id::text,
      jsonb_build_object('terreno', b.codigo_terreno, 'tipo', b.tipo, 'valor', b.valor, 'vencimento', b.vencimento, 'justificativa', j));
    n := n + 1;
  end loop;
  if n <> cardinality(ids) then raise exception 'Cobrança não encontrada.'; end if;
  return n;
end $$;

create function public.reabrir_competencia(p_comp uuid, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.competencias%rowtype; j text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador reabre um mês.');
  j := public._just(p_justificativa);
  select * into c from public.competencias where id = p_comp for update;
  if not found then raise exception 'Competência não encontrada.'; end if;
  if c.status <> 'fechada' then raise exception 'Este mês já está em preparação.'; end if;
  if exists (select 1 from public.competencias where ref > c.ref) then
    raise exception 'Só o último mês pode ser reaberto. Já existe um mês mais novo.';
  end if;
  update public.competencias set status = 'em_preparacao', reaberta_em = now(),
    primeira_fechada_em = coalesce(primeira_fechada_em, fechada_em) where id = p_comp;
  perform public._audit('COMPETENCIA_REABERTA', 'competencias', p_comp::text, jsonb_build_object('ref', c.ref, 'justificativa', j));
end $$;

-- O que o fechamento fará com cada item. A tela mostra este plano e o fechamento executa o mesmo.
create function public.plano_fechamento(p_comp uuid)
returns table(acao text, lot_id uuid, codigo text, tipo public.tipo_cobranca, cobranca_id uuid, situacao public.situacao_cobranca,
              valor_atual numeric, valor_novo numeric, consumo numeric, meses integer, vencimento date, owner_ids uuid[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.app_is_staff() then raise exception 'Sem permissão.'; end if;
  return query
  with calc as (select * from public.calcular_competencia(p_comp) x where x.valor is not null),
  atual as (
    select b.*, coalesce((select array_agg(cr.owner_id order by cr.owner_id) from public.cobranca_responsaveis cr where cr.cobranca_id = b.id), '{}') donos
    from public.cobrancas b where b.competencia_id = p_comp and b.cancelada_em is null),
  ultima as (
    select distinct on (b.lot_id, b.tipo) b.id, b.lot_id, b.tipo, b.valor, b.cancelada_isolada
    from public.cobrancas b where b.competencia_id = p_comp and b.cancelada_em is not null
    order by b.lot_id, b.tipo, b.cancelada_em desc, b.created_at desc)
  select case
      when a.id is null and u.cancelada_isolada then 'cancelada_antes'
      when a.id is null then 'nova'
      when k.lot_id is null then 'cancelar'
      when a.valor = k.valor and a.donos = (select coalesce(array_agg(o order by o), '{}') from unnest(k.owner_ids) o)
           and (a.vencimento = k.vencimento or a.situacao <> 'aberta') then 'manter'
      else 'trocar' end,
    coalesce(k.lot_id, a.lot_id), coalesce(a.codigo_terreno, k.codigo), coalesce(k.tipo, a.tipo),
    coalesce(a.id, case when u.cancelada_isolada then u.id end), a.situacao,
    coalesce(a.valor, case when u.cancelada_isolada then u.valor end), k.valor, k.consumo, k.meses, k.vencimento, k.owner_ids
  from calc k full join atual a on a.lot_id = k.lot_id and a.tipo = k.tipo
  left join ultima u on a.id is null and u.lot_id = k.lot_id and u.tipo = k.tipo
  order by 3, 4;
end $$;

drop function public.fechar_competencia(uuid, boolean);
-- p_refazer: cobranças canceladas uma a uma que o administrador quer gerar de novo.
create function public.fechar_competencia(p_comp uuid, p_aceitar_pendencias boolean default false, p_refazer uuid[] default '{}')
returns integer language plpgsql security definer set search_path = '' as $$
declare c public.competencias%rowtype; r record; cid uuid; n integer := 0; pend integer; sem_tarifa integer; trava text;
  mantidas integer := 0; canceladas integer := 0; uid uuid := (select auth.uid()); refazer uuid[] := coalesce(p_refazer, '{}');
begin
  perform public._exigir_papel(array['admin','treasurer']::public.app_role[], 'Somente administrador ou tesoureiro fecham a competência.');
  if cardinality(refazer) > 0 then
    perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador gera de novo uma cobrança cancelada.');
  end if;
  select * into c from public.competencias where id = p_comp for update;
  if not found then raise exception 'Competência não encontrada.'; end if;
  if c.status <> 'em_preparacao' then raise exception 'A competência já está fechada.'; end if;
  perform 1 from public.cobrancas b where b.competencia_id = p_comp order by b.id for update;
  select count(*) filter (where x.pendencia = 'Sem tarifa de energia'),
         count(*) filter (where x.pendencia in ('Sem leitura', 'Sem proprietário', 'Sem proprietário na competência'))
    into sem_tarifa, pend from public.calcular_competencia(p_comp) x;
  if sem_tarifa > 0 then raise exception 'A energia aguarda a tarifa. Informe a tarifa de energia antes de fechar.'; end if;
  if pend > 0 and not p_aceitar_pendencias then
    raise exception 'Há % pendência(s). Confirme para fechar mesmo assim.', pend;
  end if;
  select string_agg(x.codigo || ' (' || x.tipo || ')', ', ' order by x.codigo) into trava from public.plano_fechamento(p_comp) x
   where x.acao in ('trocar', 'cancelar') and x.situacao in ('quitada', 'aguardando');
  if trava is not null then
    raise exception 'A correção muda cobrança já paga ou com pagamento a conferir. Em Pagamentos, desfaça ou rejeite antes de fechar: %', trava;
  end if;
  for r in select * from public.plano_fechamento(p_comp) loop
    if r.acao = 'manter' then
      -- Consumo corrigido sem mudar o valor (dentro da franquia): a cobrança é a mesma, com o consumo certo.
      update public.cobrancas b set consumo = r.consumo, meses_cobertos = coalesce(r.meses, 1)
       where b.id = r.cobranca_id and (b.consumo is distinct from r.consumo or b.meses_cobertos <> coalesce(r.meses, 1));
      if found then perform public._audit('CONSUMO_CORRIGIDO', 'cobrancas', r.cobranca_id::text, jsonb_build_object('terreno', r.codigo, 'tipo', r.tipo, 'consumo', r.consumo)); end if;
      mantidas := mantidas + 1; continue;
    end if;
    if r.acao = 'cancelada_antes' and not (r.cobranca_id = any(refazer)) then continue; end if;
    if r.acao in ('trocar', 'cancelar') then
      update public.cobrancas set situacao = 'cancelada', cancelada_em = now(), cancelada_por = uid, cancelada_isolada = false,
        motivo_cancelamento = case r.acao when 'trocar' then 'Substituída na correção do mês' else 'Retirada na correção do mês' end
       where id = r.cobranca_id;
      perform public._audit('COBRANCA_CANCELADA', 'cobrancas', r.cobranca_id::text, jsonb_build_object('terreno', r.codigo, 'tipo', r.tipo,
        'valor', r.valor_atual, 'valor_novo', r.valor_novo, 'motivo', case r.acao when 'trocar' then 'Substituída na correção do mês' else 'Retirada na correção do mês' end));
      canceladas := canceladas + 1;
      if r.acao = 'cancelar' then continue; end if;
    end if;
    insert into public.cobrancas (lot_id, codigo_terreno, competencia_id, tipo, valor, vencimento, consumo, meses_cobertos)
    values (r.lot_id, r.codigo, p_comp, r.tipo, r.valor_novo, r.vencimento, r.consumo, coalesce(r.meses, 1))
    returning id into cid;
    insert into public.cobranca_responsaveis (cobranca_id, owner_id) select cid, unnest(r.owner_ids);
    n := n + 1;
  end loop;
  update public.competencias set status = 'fechada', fechada_em = now(), fechada_por = uid where id = p_comp;
  perform public._audit('COMPETENCIA_FECHADA', 'competencias', p_comp::text,
    jsonb_build_object('ref', c.ref, 'cobrancas_geradas', n, 'mantidas', mantidas, 'canceladas', canceladas, 'pendencias_aceitas', pend));
  return n;
end $$;

revoke all on function public.cancelar_cobrancas(uuid[], text), public.reabrir_competencia(uuid, text), public.plano_fechamento(uuid),
  public.fechar_competencia(uuid, boolean, uuid[]) from public, anon, authenticated;
grant execute on function public.cancelar_cobrancas(uuid[], text), public.reabrir_competencia(uuid, text), public.plano_fechamento(uuid),
  public.fechar_competencia(uuid, boolean, uuid[]) to authenticated;
