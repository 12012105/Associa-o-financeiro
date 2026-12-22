-- 0008: a auditoria nunca deve guardar HMAC de CPF (regra aprovada: ninguém logado lê o HMAC).
-- Achado na revisão da Etapa 2: access_requests.cpf_hmacs (jsonb) não era removido pela máscara.
-- Mantém a assinatura da função; só passa a remover também 'cpf_hmacs'.
create or replace function public.mascarar_dados_pessoais(j jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case when j is null then null else
    (j - 'cpf_hmac' - 'cpf_hmacs')
    || case when j ? 'email' then jsonb_build_object('email', '[oculto]') else '{}'::jsonb end
    || case when j ? 'phone' then jsonb_build_object('phone', '[oculto]') else '{}'::jsonb end
  end
$$;
-- Linhas antigas da auditoria (imutável) não são reescritas: no banco de testes só há HMACs fictícios.
-- No principal esta migração deve entrar ANTES de qualquer dado real; ele ainda não tem a Etapa 2.
