-- Dados inventados que passam por todas as situações: quitada, rejeitada, desfeita, estornada, corrigida.
set session_replication_role = replica;
insert into auth.users(id, email, encrypted_password, email_confirmed_at) values
 ('00000000-0000-4000-8000-00000000000a','adm.ficticio@exemplo.invalid','$2a$10$ficticioficticioficticioficticioficticioficticioficti','2026-01-01'),
 ('00000000-0000-4000-8000-00000000000b','tes.ficticio@exemplo.invalid','$2a$10$outroficticiooutroficticiooutroficticiooutroficticio0','2026-01-01'),
 ('00000000-0000-4000-8000-00000000000c','dono.ficticio@exemplo.invalid','$2a$10$maisumficticiomaisumficticiomaisumficticiomaisumfic0','2026-01-01')
 on conflict (id) do nothing;
insert into public.profiles(id, email, full_name, role, active) values
 ('00000000-0000-4000-8000-00000000000a','adm.ficticio@exemplo.invalid','Adm Fictício','admin',true),
 ('00000000-0000-4000-8000-00000000000b','tes.ficticio@exemplo.invalid','Tesoureira Fictícia','treasurer',true),
 ('00000000-0000-4000-8000-00000000000c','dono.ficticio@exemplo.invalid','Zulmira Fictícia','associado',true)
 on conflict (id) do update set full_name = excluded.full_name, role = excluded.role, active = true;
insert into public.owners(id, full_name, profile_id, portal_status) values ('00000000-0000-4000-8000-0000000000d1','Zulmira Fictícia da Silva','00000000-0000-4000-8000-00000000000c','liberado'), ('00000000-0000-4000-8000-0000000000d2','Ácaro Ção "Aspas" d''Água',null,'pendente');
insert into public.owner_contacts(owner_id, phone) values ('00000000-0000-4000-8000-0000000000d1','(31) 90000-0001');
insert into public.lots(id, code) select ('00000000-0000-4000-8000-0000000001'||lpad(g::text,2,'0'))::uuid, 'BK-'||g from generate_series(1,20) g;
insert into public.lot_owners(lot_id, owner_id, valid_from, created_by) select id, case when code like '%1' then '00000000-0000-4000-8000-0000000000d1' else '00000000-0000-4000-8000-0000000000d2' end::uuid, '2020-01-01', '00000000-0000-4000-8000-00000000000a' from public.lots where code like 'BK-%';
insert into public.meters(id, lot_id, tipo) select gen_random_uuid(), id, 'agua' from public.lots where code like 'BK-%';
insert into public.competencias(id, ref, status, criada_por, fechada_por, fechada_em) select gen_random_uuid(), d::date, 'fechada', '00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-00000000000b', d from generate_series('2030-01-01'::timestamptz, '2031-12-01', '1 month') d;
insert into public.leituras(meter_id, competencia_id, valor, lida_por) select m.id, k.id, 1000 * extract(month from k.ref) + 0.125, '00000000-0000-4000-8000-00000000000b' from public.meters m, public.competencias k where k.ref >= '2030-01-01';
insert into public.leitura_correcoes(leitura_id, valor_anterior, valor_novo, corrigida_por) select id, 1, valor, '00000000-0000-4000-8000-00000000000a' from public.leituras limit 5;
insert into public.cobrancas(lot_id, codigo_terreno, competencia_id, tipo, valor, vencimento, situacao)
 select l.id, l.code, k.id, 'mensalidade', 35, k.ref + 14, (array['aberta','aguardando','quitada']::public.situacao_cobranca[])[1 + (extract(month from k.ref)::int % 3)] from public.lots l, public.competencias k where l.code like 'BK-%' and k.ref >= '2030-01-01';
insert into public.cobranca_responsaveis select c.id, lo.owner_id from public.cobrancas c join public.lot_owners lo on lo.lot_id = c.lot_id;
insert into public.pagamentos_informados(cobranca_id, owner_id, status, informado_por, conferido_por) select c.id, r.owner_id, case c.situacao when 'quitada' then 'confirmado' else 'aguardando' end::public.status_informe, '00000000-0000-4000-8000-00000000000c', case c.situacao when 'quitada' then '00000000-0000-4000-8000-00000000000b'::uuid end
 from public.cobrancas c join public.cobranca_responsaveis r on r.cobranca_id = c.id where c.situacao <> 'aberta';
insert into public.pagamentos_informados(cobranca_id, owner_id, status, informado_por, conferido_por, motivo_rejeicao) select cobranca_id, owner_id, 'rejeitado', informado_por, '00000000-0000-4000-8000-00000000000b', 'não localizado' from public.pagamentos_informados where status = 'confirmado' limit 7;
-- Cobrança cancelada e refeita: a antiga fica no histórico e a nova ocupa o lugar.
update public.cobrancas set situacao = 'cancelada', cancelada_em = '2030-04-02', motivo_cancelamento = 'Substituída na correção do mês', cancelada_isolada = false where codigo_terreno = 'BK-1' and vencimento = '2030-03-15' and situacao = 'aberta';
with n as (insert into public.cobrancas(lot_id, codigo_terreno, competencia_id, tipo, valor, vencimento) select lot_id, codigo_terreno, competencia_id, tipo, 30, vencimento from public.cobrancas where situacao = 'cancelada' returning id) insert into public.cobranca_responsaveis select id, '00000000-0000-4000-8000-0000000000d1' from n;
insert into public.despesas(data, descricao, categoria_id, valor, status, lancada_por, decidida_por) select '2030-02-10'::date + g, 'Despesa fictícia '||g, (select id from public.despesa_categorias order by nome offset g % 5 limit 1), 10.55 * g, 'aprovada', '00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-00000000000a' from generate_series(1,30) g;
update public.despesas set status = 'estornada', estornada_por = '00000000-0000-4000-8000-00000000000a' where valor < 40;
insert into public.audit_log(user_id, user_email, action, table_name, details) select '00000000-0000-4000-8000-00000000000b', 'tes.ficticio@exemplo.invalid', 'TESTE', 'cobrancas', jsonb_build_object('n', g, 'texto', 'ação nº '||g) from generate_series(1,3000) g;
insert into storage.buckets(id, name) values ('comprovantes-teste', 'comprovantes-teste');
set session_replication_role = origin;
