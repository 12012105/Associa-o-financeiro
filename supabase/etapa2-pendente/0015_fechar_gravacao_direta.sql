-- 0015 (somente no Supabase de TESTES)
-- Fecha a gravação direta que ainda existia nos cadastros. Até aqui o ADMINISTRADOR podia
-- inserir/alterar algumas colunas de owners, owner_contacts, lots, access_requests e profiles
-- direto pela API, sem passar pelas funções (com auditoria por gatilho, mas sem justificativa).
-- As telas não usam esse caminho: toda gravação já passa pelas funções do sistema.
--
-- Nenhum dado, função, gatilho ou política RLS é alterado. As políticas de escrita permanecem
-- como segunda barreira, sem efeito enquanto não houver permissão de gravação.
-- No PostgreSQL, revogar no nível da tabela também retira as permissões por coluna.
--
-- Reversão (devolve exatamente o que existia):
--   grant insert (full_name, active), update (full_name, active) on public.owners to authenticated;
--   grant insert (owner_id, email, phone), update (email, phone) on public.owner_contacts to authenticated;
--   grant insert (code, description, owner_id, owner_since, active), update (code, description, active)
--     on public.lots to authenticated;
--   grant update (full_name, email, phone, lot_code_informed) on public.access_requests to authenticated;
--   grant update (full_name) on public.profiles to authenticated;

revoke insert, update, delete, truncate
  on public.owners, public.owner_contacts, public.lots, public.access_requests, public.profiles
  from anon, authenticated;
