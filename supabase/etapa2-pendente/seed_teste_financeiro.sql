-- Dados FICTÍCIOS para visualizar o sistema. Só no Supabase de testes. Nunca no principal.
-- Usa as próprias funções do sistema, com perfis fictícios simulados (admin f1, leitor a9).

-- 1) Valores aprovados e carga de contribuintes e medidores
insert into public.parametros_cobranca (vigencia_inicio, mensalidade, agua_franquia_valor, agua_franquia_litros, agua_adicional_valor, agua_intervalo_litros)
values ('2026-01-01', 35, 60, 10000, 8, 1000);
insert into public.tarifas_energia (vigencia_inicio, valor_kwh) values ('2026-01-01', 1.13935192);

insert into public.lot_contribuinte (lot_id, comp_inicio, justificativa)
select id, date '2026-01-01', 'Carga inicial de teste (dados fictícios)' from public.lots;

insert into public.meters (lot_id, tipo, identificacao)
select l.id, m.tipo::public.tipo_cobranca, 'MED-' || l.code || '-' || upper(left(m.tipo, 1))
from public.lots l
join (values ('TESTE-A','agua'),('TESTE-A','energia'),('TESTE-B','agua'),('TESTE-B','energia'),
             ('TESTE-P','agua'),('TESTE-P','energia'),('TESTE-APROV','agua'),
             ('TESTE-CHAVE2','agua'),('TESTE-CHAVE2','energia')) m(code, tipo) on m.code = l.code;

-- 2) Competências de outubro e novembro (fechadas) e dezembro (em preparação)
do $$
declare
  adm text := '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","email":"t-admin@example.invalid"}';
  leitor text := '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated","email":"t-leitor@example.invalid"}';
  cid uuid;
  r record;
begin
  -- outubro: primeira leitura (referência)
  perform set_config('request.jwt.claims', adm, true);
  cid := public.abrir_competencia('2026-10-01');
  perform set_config('request.jwt.claims', leitor, true);
  for r in select m.id, l.code, m.tipo from public.meters m join public.lots l on l.id = m.lot_id loop
    perform public.lancar_leitura(r.id, cid,
      case r.code || r.tipo when 'TESTE-Aagua' then 120000 when 'TESTE-Aenergia' then 8200
        when 'TESTE-Bagua' then 98000 when 'TESTE-Benergia' then 6100 when 'TESTE-Pagua' then 45000
        when 'TESTE-Penergia' then 3300 when 'TESTE-APROVagua' then 30000 when 'TESTE-CHAVE2agua' then 51000
        else 4500 end);
  end loop;
  perform set_config('request.jwt.claims', adm, true);
  perform public.fechar_competencia(cid, true);

  -- novembro
  cid := public.abrir_competencia('2026-11-01');
  perform set_config('request.jwt.claims', leitor, true);
  for r in select m.id, l.code, m.tipo from public.meters m join public.lots l on l.id = m.lot_id loop
    perform public.lancar_leitura(r.id, cid,
      case r.code || r.tipo when 'TESTE-Aagua' then 129500 when 'TESTE-Aenergia' then 8430
        when 'TESTE-Bagua' then 112200 when 'TESTE-Benergia' then 6280 when 'TESTE-Pagua' then 67000
        when 'TESTE-Penergia' then 3610 when 'TESTE-APROVagua' then 38800 when 'TESTE-CHAVE2agua' then 62000
        else 4595 end);
  end loop;
  perform set_config('request.jwt.claims', adm, true);
  perform public.fechar_competencia(cid, true);

  -- dezembro: em preparação, leituras parciais (o restante fica pendente)
  cid := public.abrir_competencia('2026-12-01');
  perform set_config('request.jwt.claims', leitor, true);
  for r in select m.id, l.code, m.tipo from public.meters m join public.lots l on l.id = m.lot_id
           where (l.code, m.tipo::text) in (('TESTE-A','agua'),('TESTE-A','energia'),('TESTE-B','agua'),('TESTE-CHAVE2','agua')) loop
    perform public.lancar_leitura(r.id, cid,
      case r.code || r.tipo when 'TESTE-Aagua' then 139400 when 'TESTE-Aenergia' then 8640
        when 'TESTE-Bagua' then 127300 else 70500 end);
  end loop;
end $$;

-- 3) Situação de pagamentos (informes fictícios, inseridos como dono dos dados para variar os estados)
insert into public.pagamentos_informados (cobranca_id, owner_id, status, informado_por, conferido_em, conferido_por)
select c.id, cr.owner_id, 'confirmado', p.id, now(), '00000000-0000-0000-0000-0000000000e1'
from public.cobrancas c
join public.competencias k on k.id = c.competencia_id
join public.cobranca_responsaveis cr on cr.cobranca_id = c.id
join public.owners o on o.id = cr.owner_id join public.profiles p on p.id = o.profile_id
where (k.ref = '2026-10-01' and c.codigo_terreno in ('TESTE-A', 'TESTE-B'))
   or (k.ref = '2026-11-01' and c.codigo_terreno = 'TESTE-APROV' and c.tipo = 'mensalidade');

insert into public.pagamentos_informados (cobranca_id, owner_id, status, informado_por, conferido_em, conferido_por, motivo_rejeicao)
select c.id, cr.owner_id, 'rejeitado', p.id, now(), '00000000-0000-0000-0000-0000000000e1',
       'Pagamento não localizado no extrato (dado fictício).'
from public.cobrancas c join public.competencias k on k.id = c.competencia_id
join public.cobranca_responsaveis cr on cr.cobranca_id = c.id
join public.owners o on o.id = cr.owner_id join public.profiles p on p.id = o.profile_id
where k.ref = '2026-11-01' and c.codigo_terreno = 'TESTE-B' and c.tipo = 'mensalidade';

insert into public.pagamentos_informados (cobranca_id, owner_id, status, informado_por)
select c.id, cr.owner_id, 'aguardando', p.id
from public.cobrancas c join public.competencias k on k.id = c.competencia_id
join public.cobranca_responsaveis cr on cr.cobranca_id = c.id
join public.owners o on o.id = cr.owner_id join public.profiles p on p.id = o.profile_id
where k.ref = '2026-11-01' and c.codigo_terreno = 'TESTE-A' and c.tipo = 'agua';

update public.cobrancas set situacao = 'quitada'
 where id in (select cobranca_id from public.pagamentos_informados where status = 'confirmado');
update public.cobrancas set situacao = 'aguardando'
 where id in (select cobranca_id from public.pagamentos_informados where status = 'aguardando');

-- 4) Despesas fictícias
insert into public.despesas (data, descricao, categoria_id, valor, status, lancada_por, decidida_por, decidida_em)
select d.data::date, d.descricao, (select id from public.despesa_categorias where nome = d.cat), d.valor, d.status::public.status_despesa,
       '00000000-0000-0000-0000-0000000000e1', case when d.status = 'aprovada' then '00000000-0000-0000-0000-0000000000f1'::uuid end,
       case when d.status = 'aprovada' then now() end
from (values
  ('2026-11-05','Conta de energia das áreas comuns','Energia elétrica das áreas comuns',412.80,'aprovada'),
  ('2026-11-12','Roçada e limpeza das áreas verdes','Limpeza e jardinagem',650.00,'aprovada'),
  ('2026-12-03','Reparo na bomba do poço','Manutenção e reparos',980.00,'aprovada'),
  ('2026-12-10','Material para a confraternização','Eventos e confraternizações',300.00,'aguardando')
) d(data, descricao, cat, valor, status);
