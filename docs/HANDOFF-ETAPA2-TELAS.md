# Retomada: branch etapa2-telas (no GitHub, Preview da Vercel)

## Estado em 21/12/2026
- Branch `etapa2-telas` publicada. Preview: https://associa-o-financeiro-256h-git-etapa2-telas-associacao-estancia.vercel.app (protegido por login da Vercel).
- Variáveis `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` criadas SÓ para a branch, apontando para o Supabase de TESTES (uydymhriybxrgdthrekx). Produção e Preview das demais branches ainda apontam para o principal (zfvsayvbpgthymmfecxd). Isolamento confirmado em log: o Preview não fala com o principal.
- Telas reais (somente leitura, Etapa 1): Dashboard, Usuários, Auditoria. Telas de demonstração com dados fictícios (src/lib/demo): Proprietários, Terrenos, Solicitações, Visão financeira, Cobranças, Pagamentos, Relatórios, Portal do Associado, Cadastro público (/cadastro), Leituras de água e energia (perfil `leitor`, só lança leituras para alimentar o cálculo das cobranças).
- Usuários de demonstração (criados pelo responsável no Auth do Supabase de testes; funções atribuídas por `alterar_perfil_usuario()` simulando o admin fictício de testes): demo.admin, demo.tesoureiro, demo.consulta, demo.auditor, demo.leitor @exemplo.invalid. Senhas só com o responsável.
- Aprovado pelo responsável: visual das telas e login do operador de leituras.

## Proibido sem autorização expressa e separada
- Aplicar migrações 0002 a 0007 no principal; alterar tabelas/funções/políticas do principal; dados reais; operações financeiras reais; Portal com dados reais.
- Alterar a `main`, produção ou o endereço oficial associa-o-financeiro.vercel.app; mexer em variáveis de produção.
- Expor chaves secretas (service_role, CPF_HMAC_KEY). Segredos só no servidor.
- Inserir usuários por SQL em auth.*; UPDATE direto em profiles.role/active (usar alterar_perfil_usuario).

## Material pendente (não aplicado no principal)
- supabase/etapa2-pendente/: migrações 0002 a 0007, rollback e teste RLS (rls_etapa2_teste.sql).
- docs/prototipo/: protótipo visual original.

## Próximo passo (prioridade 1): validação real de segurança contra o Supabase de TESTES
1. Responsável libera `registry.npmjs.org` e `uydymhriybxrgdthrekx.supabase.co` em Claude > Configurações > Capacidades (NÃO liberar o host do principal) e abre nova conversa.
2. npm install; typecheck e build locais.
3. Rodar o app local apontando para o projeto de testes; testar login, sessão, RLS e RPC pelo caminho HTTP real com os usuários demo; validar HMAC ponta a ponta no servidor (CPF_HMAC_KEY só em ambiente de servidor); revisar Advisors (segurança e desempenho), RLS, funções, triggers e privilégios.
4. Limpeza de resíduos de teste no projeto de testes (funções t_aprovar, t_criar, t_falha, tabela _audit_antes) só após listar e confirmar com o responsável.
5. Relatório final. Integração com o principal só com autorização separada.

## Pendências de segurança conhecidas
- Principal ainda com service_role com TRUNCATE em profiles/audit_log (corrigido pela 0007, não aplicada) e handle_new_user antigo (0004 não aplicada).
- Conferir no painel do Supabase principal: cadastro aberto de usuários desligado; proteção contra senhas vazadas desligada.
- Itens informativos: review_note visível ao solicitante; aviso de CPF duplicado; índices em access_requests.owner_id e lots.previous_owner_id.

## Atualização de 22/12/2026
- Segurança da Etapa 2 fechada no banco de testes: migrações 0008 (máscara de `cpf_hmacs`) e 0009 (leitura da auditoria só por `listar_auditoria`/`contar_auditoria`). Ver `docs/RELATORIO-FINAL-ETAPA2-E-PLANO-ETAPA3.md` e `docs/EVIDENCIAS-AUDITORIA-HISTORICA.md`.
- Etapa 3: plano e decisões em `docs/PROPOSTAS-ETAPA3-DECISOES.md`. NÃO iniciada; aguardando aprovação formal, regras financeiras confirmadas e lista de categorias/relatórios.
- Regra de trabalho: só a branch `etapa2-telas`, só o Supabase de testes, commit e push a cada tarefa, nada na `main`, no principal ou em produção sem autorização expressa.
