# Retomada: branch etapa2-telas (local, não enviada ao GitHub)

Estado: nenhum código de tela portado ainda. Esta branch guarda o material para retomar.

## Conteúdo
- supabase/etapa2-pendente/: migrações 0002 a 0007, rollback e teste RLS. NÃO aplicadas no Supabase principal (proibido até autorização expressa). Fora de supabase/migrations de propósito, para nenhuma ferramenta aplicá-las sem querer.
- docs/prototipo/prototipo-associacao.html: protótipo visual com dados fictícios.

## Regras vigentes
- Não aplicar 0002 a 0007 no principal (zfvsayvbpgthymmfecxd). Testes só no projeto de testes (uydymhriybxrgdthrekx).
- Não enviar a branch ao GitHub nem criar Preview (o Preview usa o Supabase principal). Sem alterar Vercel.
- Sem dados financeiros reais. Segredos só no servidor, nunca no chat ou no navegador.
- Usuários de teste criados pelo Supabase Auth, não por SQL em tabelas auth.*.

## Próximos passos
1. Liberar registry.npmjs.org e o host do projeto de testes em Claude > Configurações > Capacidades. Nova conversa.
2. npm install, portar telas (Dashboard, Usuários, Auditoria reais e somente leitura; demais como prévia fictícia).
3. typecheck e build local; testes de login, sessão, RLS e RPC por HTTP contra o projeto de testes.
4. Relatório final. Integração com o principal só com autorização separada.
