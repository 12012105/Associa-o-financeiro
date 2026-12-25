-- Cada bloco devolve um valor. "zero:" precisa ser 0; os demais precisam ser iguais na origem e na cópia.
-- @@ cobranças por mês, tipo e situação
select coalesce(string_agg(x, ' ' order by x), '-') from (select to_char(k.ref, 'YYYYMM') || '/' || c.tipo || '/' || c.situacao || '=' || count(*) || ':' || sum(c.valor) x from public.cobrancas c join public.competencias k on k.id = c.competencia_id group by k.ref, c.tipo, c.situacao) z
-- @@ pagamentos por situação e origem
select coalesce(string_agg(x, ' ' order by x), '-') from (select p.status || '/' || p.origem || '=' || count(*) || ':' || sum(c.valor) x from public.pagamentos_informados p join public.cobrancas c on c.id = p.cobranca_id group by p.status, p.origem) z
-- @@ despesas por mês, categoria e situação
select coalesce(string_agg(x, ' ' order by x), '-') from (select to_char(d.data, 'YYYYMM') || '/' || g.nome || '/' || d.status || '=' || count(*) || ':' || sum(d.valor) x from public.despesas d join public.despesa_categorias g on g.id = d.categoria_id group by to_char(d.data, 'YYYYMM'), g.nome, d.status) z
-- @@ saldo calculado
select coalesce((select sum(valor) from public.cobrancas where situacao = 'quitada'), 0) - coalesce((select sum(valor) from public.despesas where status = 'aprovada'), 0)
-- @@ total em aberto
select coalesce(sum(valor), 0) from public.cobrancas where situacao::text not in ('quitada', 'cancelada')
-- @@ leituras e correções
select (select count(*) || ':' || coalesce(sum(valor), 0) from public.leituras) || ' ' || (select count(*) from public.leitura_correcoes)
-- @@ usuários por função e situação
select coalesce(string_agg(x, ' ' order by x), '-') from (select role || '/' || active || '=' || count(*) x from public.profiles group by role, active) z
-- @@ autores que não existem mais entre os usuários
select count(*) from (select user_id u from public.audit_log union select criada_por from public.competencias union select fechada_por from public.competencias union select lida_por from public.leituras
  union select corrigida_por from public.leitura_correcoes union select informado_por from public.pagamentos_informados union select conferido_por from public.pagamentos_informados union select desfeito_por from public.pagamentos_informados
  union select lancada_por from public.despesas union select decidida_por from public.despesas union select estornada_por from public.despesas union select created_by from public.lot_owners union select created_by from public.lot_contribuinte
  union select created_by from public.parametros_cobranca union select created_by from public.tarifas_energia union select reviewed_by from public.access_requests union select portal_status_changed_by from public.owners) z
  where u is not null and not exists (select 1 from auth.users x where x.id = u)
-- @@ zero: perfil sem usuário
select count(*) from public.profiles p where not exists (select 1 from auth.users u where u.id = p.id)
-- @@ zero: cobrança repetida
select count(*) from (select 1 from public.cobrancas where situacao::text <> 'cancelada' group by lot_id, competencia_id, tipo having count(*) > 1) z
-- @@ zero: cobrança sem responsável
select count(*) from public.cobrancas c where not exists (select 1 from public.cobranca_responsaveis r where r.cobranca_id = c.id)
-- @@ zero: quitada sem um único pagamento confirmado
select count(*) from public.cobrancas c where situacao = 'quitada' and (select count(*) from public.pagamentos_informados p where p.cobranca_id = c.id and p.status = 'confirmado') <> 1
-- @@ zero: confirmado sem cobrança quitada
select count(*) from public.pagamentos_informados p join public.cobrancas c on c.id = p.cobranca_id where p.status = 'confirmado' and c.situacao <> 'quitada'
-- @@ zero: aguardando sem informe
select count(*) from public.cobrancas c where situacao = 'aguardando' and not exists (select 1 from public.pagamentos_informados p where p.cobranca_id = c.id and p.status = 'aguardando')
