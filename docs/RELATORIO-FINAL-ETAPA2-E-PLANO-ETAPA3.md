# Relatório final de segurança da Etapa 2 e planejamento técnico da Etapa 3

Data: 22/12/2026. Ambiente: Supabase de TESTES (uydymhriybxrgdthrekx), branch `etapa2-telas`.
Nada foi aplicado no Supabase principal, na `main`, nas variáveis de produção ou no domínio oficial.

---

## PARTE 1 — Pendências de segurança da Etapa 2

### 1. Privacidade de e-mail e dados sensíveis na auditoria
Evidências (consultas ao banco de testes):
- E-mail e telefone de proprietários são gravados como `[oculto]` na auditoria (função `mascarar_dados_pessoais`). Conferido nas linhas de `owners`, `owner_contacts` e `access_requests`.
- Perfis de associados não aparecem para o auditor (A1): na matriz abaixo o auditor lê 12 perfis (equipe) e 0 contatos.
- **ACHADO NOVO e corrigido:** a máscara removia `cpf_hmac`, mas NÃO `cpf_hmacs` (jsonb de `access_requests`). 16 linhas da auditoria guardavam esse campo, visíveis para admin e auditor. Isso contrariava a regra aprovada "ninguém logado lê o HMAC".
  - Correção: migração `0008_mascarar_cpf_hmacs_auditoria` (aplicada só no banco de testes; arquivo em `supabase/etapa2-pendente/`). A função passa a remover também `cpf_hmacs`.
  - Teste: dentro de uma transação revertida, atualizei uma solicitação com HMAC; a nova linha de auditoria saiu com 0 ocorrências de `cpf_hmacs` ou de sequência de 64 caracteres hexadecimais.
  - Limite: a auditoria é imutável, então as 16 linhas antigas continuam no banco de testes. Os valores são fictícios (ex.: "1111…"). No principal não existem, pois a Etapa 2 ainda não foi aplicada lá; a 0008 deve entrar junto com as demais, antes de qualquer dado real.
- O e-mail do administrador real aparece no registro de criação do perfil (Etapa 1). É dado de equipe, visível só para quem já lê a auditoria (admin e auditor). Mantido; informado para decisão.
- Observação do meu teste anterior: a verificação "sem HMAC em claro na auditoria" era fraca e não detectou esse vazamento. Foi substituída pela busca direta por `cpf_hmacs` e por sequências de 64 hexadecimais.

### 2. Privilégios de service_role
Evidências:
- `service_role` ignora RLS por natureza (`rolbypassrls = true`), mas neste banco NÃO tem permissão direta em nenhuma tabela do schema public (SELECT/INSERT/UPDATE/DELETE todos negados), e não lê nem altera `cpf_hmac`, `cpf_hmacs`, `role` nem `active`.
- `service_role` só pode executar `criar_solicitacao_acesso` e `proprietario_por_cpf` (as funções que o servidor precisa), além de helpers e gatilhos.
- `anon` e o grupo PUBLIC não executam nenhuma função SECURITY DEFINER e não têm permissão em nenhuma tabela.
- Busca no código: nenhuma referência a `service_role` ou à chave dentro de `src/`; só consta em documentação. Nenhuma variável pública (`NEXT_PUBLIC_*`) carrega segredo.
- **Risco para a Etapa 3:** o Supabase concede, por padrão, todos os privilégios a `anon`, `authenticated` e `service_role` em tabelas NOVAS do schema public. Toda migração nova precisa revogar explicitamente (padrão já usado nas 0002–0007). Proposta: migração 0011 que remove esses privilégios padrão para objetos futuros e um teste automático que falha se uma tabela nova ficar aberta.
- Regras para a Etapa 3: a chave `SUPABASE_SERVICE_ROLE_KEY` só em módulo de servidor com `import "server-only"`, nunca em componente de cliente, nunca em variável `NEXT_PUBLIC_`; só usada para criar solicitações, buscar por CPF (HMAC) e criar usuários no Auth. `CPF_HMAC_KEY` idem, com chave de TESTE diferente da futura chave de produção.

### 3. Limpeza dos resíduos de teste (feita, com sua autorização)
- Removidos do banco de testes: funções `t_aprovar`, `t_criar`, `t_falha` e tabela `_audit_antes`.
- Seus 6 usuários `+http-*` foram apagados por você no painel. Os 5 usuários `demo.*` e os 19 perfis fictícios `t-*` continuam.
- Advisors depois da limpeza: sumiram o ERRO de RLS e os 3 avisos de `search_path`. Restam: 16 avisos intencionais (funções administrativas executáveis por usuários logados, cada uma com checagem interna de perfil) e "proteção contra senhas vazadas" desligada (recomendado ligar antes de dados reais, se o plano permitir).
- Cadastro público do Auth: **CORREÇÃO (22/12):** a afirmação de que estava desligado nos dois projetos não havia sido verificada; a configuração pública do projeto de testes mostrou o cadastro ABERTO. Fechado em 22/12 e verificado (`disable_signup = true`, "Confirm email" ligado; ver `docs/EVIDENCIAS-AUDITORIA-HISTORICA.md`, seções 7 e 8). O principal não pode ser consultado desta máquina; o responsável informou ter conferido no painel.

### 4. Repetição dos testes de segurança e permissões
Método: simulação de cada perfil no banco (JWT + papel `authenticated`/`anon`) com os perfis fictícios, tudo dentro de transação revertida. Os testes HTTP completos da rodada anterior (52 verificações) e os 47 testes de navegador continuam válidos para o que não mudou. As senhas dos usuários HTTP foram descartadas e os usuários apagados, então nesta rodada não repeti login real por HTTP; ver "Limites".

Resultado (contagens de linhas visíveis; "NEGADO" = bloqueado pelo banco):

| Perfil | profiles | audit_log | owners | lots | contatos | solicitações | HMAC (owners e req.) | UPDATE role/active | DELETE audit/lots | RPC alterar perfil |
|---|---|---|---|---|---|---|---|---|---|---|
| anônimo | NEGADO | NEGADO | NEGADO | NEGADO | NEGADO | NEGADO | NEGADO | NEGADO | NEGADO | NEGADO |
| admin | 25 | 191 | 15 | 11 | 7 (com e-mail) | 7 | NEGADO | NEGADO | NEGADO | exige regras (recusou alvo vinculado a proprietário) |
| tesoureiro | 1 | 0 | 15* | 11 | 7 (com e-mail) | 7 | NEGADO | NEGADO | NEGADO | NEGADO |
| consulta | 1 | 0 | 15* | 11 | 0 | 0 | NEGADO | NEGADO | NEGADO | NEGADO |
| auditor | 12 | 191* | 15* | 11 | 0 | 0 | NEGADO | NEGADO | NEGADO | NEGADO |
| leitor | 1 | 0 | 0 | 0 | 0 | 0 | NEGADO | NEGADO | NEGADO | NEGADO |
| associado | 1 | 0 | 1 (o seu) | 3 (os seus) | 1 (o seu) | 0 | NEGADO | NEGADO | NEGADO | NEGADO |

(*) O teste do admin inseriu um proprietário de prova dentro da transação, e as linhas seguintes o enxergaram (16 em vez de 15; e linhas de auditoria criadas pelo próprio teste). Tudo foi revertido ao final: o banco continua com 15 proprietários. O admin consegue inserir proprietário (regra aprovada: só o admin cadastra); os demais perfis, não.
Integridade após os testes: 11 terrenos, 15 proprietários, 7 contatos, 7 solicitações e a mesma auditoria.

### 5. Limites e pendências abertas
- HMAC de ponta a ponta com servidor: não validado (o app ainda não calcula HMAC). Entra na Etapa 3, módulo 2.
- Login real por HTTP/navegador não foi repetido nesta rodada (usuários de teste descartados). Para a Etapa 3 preciso definir como autenticar nos testes (decisão D6 abaixo).
- Proteção contra senhas vazadas: ligar quando possível.
- O banco principal continua só com a Etapa 1; tudo acima vale para o ambiente de testes.

---

## PARTE 2 — Planejamento técnico da Etapa 3 (aguardando sua avaliação; nada iniciado)

Regras mantidas: só branch `etapa2-telas` (ou branch nova derivada dela, se preferir), só Supabase de testes, `main`/principal/produção intactos, dados fictícios, permissões e auditoria preservadas, migrações nunca no principal, cada módulo só avança depois de testado e aprovado por você.

### Ordem de execução e dependências
```
Fase 0  Base segura  ──►  M1 Proprietários e terrenos  ──►  M2 Cadastro público e solicitações
                                   │                                  │
                                   └──────────────► M3 Portal do proprietário (parte cadastral)
M0 + M1 ──► M4 Financeiro (base: competências, tarifas, leituras, despesas) ──► M5 Cobranças e pagamentos ──► M6 Relatórios
M5 ──► M3 (Portal: cobranças, pagamentos, pendências)
```

**Fase 0 — Base segura (antes de qualquer módulo)**
- Migração 0011 (a 0009 e a 0010 passaram a ser a leitura mascarada da auditoria e a regra do e-mail do autor, ver docs/EVIDENCIAS-AUDITORIA-HISTORICA.md): revogar privilégios padrão para objetos futuros + teste que falha se tabela nova ficar aberta.
- Camada de servidor: módulo `server-only` para chave de serviço e HMAC; leitura/escrita com a sessão do usuário (RLS) por padrão.
- Padrão único de ação de servidor: valida perfil, exige justificativa nas operações sensíveis, chama função do banco (nunca escreve tabela sensível direto), registra auditoria, devolve erro claro.
- Modelo de testes: script SQL de matriz por perfil reutilizável + testes de interface por módulo.
- Segredos: você cadastra `SUPABASE_SERVICE_ROLE_KEY` (do projeto de TESTES) e `CPF_HMAC_KEY` (chave de teste) direto na Vercel, só no escopo da branch. Nada pelo chat.
- Aprovação: Advisors sem ERRO; matriz da Parte 1 repetida passando; busca no código sem segredo no cliente.

**M1 — Proprietários e terrenos** (tabelas e funções da 0003 já existem)
- Listas e detalhe lendo do banco com o menu de permissões atual (contatos só admin/tesoureiro).
- Admin: cadastrar/editar proprietário, contatos e terreno; trocar proprietário do terreno (função `trocar_proprietario_terreno`, sem a parte A4 de proporcionalidade por mês); definir CPF por HMAC no servidor (`definir_cpf_proprietario`); liberar/bloquear acesso ao portal; justificativa obrigatória; auditoria.
- Possíveis novas funções/migração: funções de edição com justificativa se as colunas atuais não bastarem (será confirmado ao ler o schema; nada criado sem listar antes para você).
- Testes: matriz por perfil, tentativas proibidas, mascaramento na auditoria, interface por perfil, CPF nunca retornado ao navegador.
- Aprovação: todos passam e o relatório do módulo é entregue.

**M2 — Cadastro público e solicitações**
- Formulário público grava SOLICITAÇÃO PENDENTE via servidor (`criar_solicitacao_acesso`, HMAC no servidor, sem criar usuário). Proteções: limite de tentativas e anti-robô (ver D3), validação de CPF e mensagens que não revelam se um CPF existe.
- Admin: aprovar (com checagem de identidade), rejeitar, reabrir, corrigir CPF; ao aprovar, o servidor cria o usuário no Auth e vincula ao proprietário (cadastro aberto continua desligado).
- Testes: fluxo completo, CPF duplicado, abuso do formulário, anônimo sem leitura, HMAC ponta a ponta, auditoria sem dados sensíveis.
- Depende de: Fase 0, M1, decisão D4 (como o novo usuário recebe acesso).

**M3 — Portal do proprietário**
- Parte cadastral: identificação, terrenos e situação, só dados do próprio proprietário (RLS já existente). Parte financeira (cobranças, pagamentos, pendências) liga depois do M5.
- Testes: associado A não vê dados de B, associado sem vínculo ou bloqueado, e-mail/CPF mascarados.

**M4 — Módulo financeiro (base)** — exige decisões D1 e D2
- Novas tabelas (migração 0012+): competências/períodos, tarifas, leituras de água e energia (alimentadas pelo operador de leituras), despesas e categorias. Todas com RLS, sem privilégios padrão, auditoria por gatilho e escrita só por função.
- Leitor lança leituras (valida contra leitura anterior); tesoureiro e admin gerem tarifas e despesas; consulta e auditor só leem.

**M5 — Cobranças e pagamentos**
- Geração de cobranças por competência a partir de regras aprovadas (D1), baixa manual de pagamento, estorno por lançamento compensatório (nunca apagar), situação (aberta, paga, atrasada), tudo por funções com justificativa e auditoria. Sem gateway e sem cobrança real.
- Testes: cálculo contra casos fictícios com resultado conhecido, idempotência da geração, permissões por perfil, imutabilidade dos lançamentos.

**M6 — Relatórios**
- Consultas agregadas por competência, inadimplência, receita x despesa e posição por proprietário, respeitando perfil (auditor lê tudo exceto contatos; consulta sem contatos). Exportação CSV na tela só para perfis autorizados.
- Testes: totais conferidos contra dados fictícios com soma conhecida; permissões.

### Entrega por módulo (modelo fixo)
Para cada módulo, um bloco com: o que foi implementado; arquivos alterados; tabelas e funções criadas ou alteradas; testes executados; resultados; pendências. Um módulo só começa depois do seu "aprovado" no anterior.

### Critérios gerais de aprovação
1. `tsc` e `next build` sem erros.
2. Matriz por perfil do módulo passando (anônimo, admin, tesoureiro, consulta, auditor, leitor, associado).
3. Nenhum dado sensível (CPF, HMAC, e-mail/telefone) em resposta ao navegador ou na auditoria, quando a regra proíbe.
4. Toda escrita sensível com justificativa e linha de auditoria.
5. Advisors do Supabase de testes sem ERRO novo.
6. Nada no principal, na `main` ou em produção.

### Decisões que preciso de você antes de começar
- **D1 (bloqueia M4/M5):** regras de cálculo das cobranças: o que compõe a cobrança mensal (taxa fixa, água, luz, rateios), como se divide água e luz (por leitura individual ou rateio), vencimento, multa e juros, como tratar saldo e pagamento parcial.
- **D2 (bloqueia M4):** categorias de despesa e quais relatórios a diretoria usa hoje.
- **D3 (M2):** proteção do formulário público: limite de tentativas por IP e anti-robô (por exemplo Cloudflare Turnstile, gratuito) — ok adotar?
- **D4 (M2):** como o aprovado recebe acesso: e-mail de convite do Supabase (precisa de remetente configurado) ou senha provisória entregue pelo administrador fora do sistema.
- **D5:** manter a Etapa 3 na mesma branch `etapa2-telas` ou criar `etapa3-funcionalidades` a partir dela (recomendo criar, para o histórico ficar limpo; as variáveis de Preview teriam de ser repetidas para a nova branch).
- **D6 (testes):** como autenticar nos testes de navegador/HTTP: (a) você libera o cadastro público do projeto de TESTES por uma janela curta e eu crio e depois removo usuários `http-*` (como fiz antes), ou (b) você cadastra a chave de serviço de testes só na Vercel e testamos pela Preview. Recomendo (a) para os testes automatizados e (b) apenas para HMAC e criação de usuário.

### Fora do escopo desta etapa
Transferência proporcional de propriedade por mês (A4), cobrança real, gateway de pagamento, dados reais, qualquer alteração no principal, na `main` ou em produção. A passagem do ambiente de testes para o principal será um plano separado, com backup e rollback, que você autoriza à parte.
