-- =====================================================================
-- 0002 - Novos perfis: "associado" (Portal do Associado) e
--        "leitor" (responsável por leituras de água e energia)
-- Somente ACRESCENTA valores ao tipo de perfis. Nenhum dado é alterado.
-- Os perfis admin, treasurer, view e auditor continuam iguais.
--
-- IMPORTANTE: este arquivo precisa ser aplicado SOZINHO, antes do 0003.
-- (O PostgreSQL só permite usar um valor novo de enum depois que a
-- alteração foi concluída.)
-- =====================================================================

alter type public.app_role add value if not exists 'associado';
alter type public.app_role add value if not exists 'leitor';
