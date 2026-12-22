# Validação real de Auth, sessão, RLS e RPC (21-22/12/2026)

Ambiente: Supabase de TESTES (uydymhriybxrgdthrekx). Nada foi feito no principal. Caminho HTTP real (Supabase Auth + PostgREST) e app Next.js local com navegador real.
Usuários de teste (criados pelo cadastro do Auth, senhas geradas e descartadas): +http-admin, -tesoureiro, -consulta, -auditor, -leitor, -inativo (alias do Gmail do responsável).

## Resultados
- typecheck e build: sem erros.
- API (22 + 30 verificações, todas aprovadas): login dos 6 usuários; sessão e token inválido (403); administrador autenticado de verdade atribuiu 4 funções via RPC (HTTP 204); recusas: autoalteração, justificativa em branco, função 'associado', UPDATE direto de role e active (403 até para admin); visitante anônimo sem leitura nem escrita em nenhuma tabela; tesoureiro e admin leem contatos, consulta/auditor/leitor/inativo não; ninguém lê cpf_hmac; INSERT em owners negado (42501) para não administradores; RPCs administrativas recusadas com a mensagem da regra; auditor sem e-mails de associados na auditoria (A1); auditoria sem e-mail/telefone/HMAC expostos.
- App (46 de 47, a falha era do teste: coluna Contato oculta em 390px; reconferido no desktop: aprovado): entrada por perfil, menu exato por perfil, páginas proibidas redirecionam, leitor só vê Leituras, inativo barrado, Sair e sessão encerrada, sem erros de JavaScript, sem rolagem horizontal no celular.
- Integridade após os testes: lots 11, owners 15, owner_contacts 7, access_requests 7 (iguais); nenhuma alteração fora do esperado.

## Limites desta validação
- HMAC de ponta a ponta com o servidor da aplicação NÃO validado: o app ainda não tem código de servidor que calcule o HMAC (cadastro público é demonstração).
- Os testes provam o ambiente de testes; o principal só tem a Etapa 1.
- Advisors (segurança) sem mudança: 16 avisos intencionais de SECURITY DEFINER executável por authenticated; 3 funções de teste (t_falha, t_criar, t_aprovar) com search_path mutável e tabela _audit_antes sem RLS (resíduos de teste); proteção contra senhas vazadas desligada.
- Achado: o cadastro público do Auth estava aberto no projeto de testes; confirmar que está FECHADO no principal.


Atualização 22/12/2026: a validação HTTP autenticada da auditoria (admin e auditor) foi concluída; ver `docs/EVIDENCIAS-AUDITORIA-HISTORICA.md`, seção 7.
