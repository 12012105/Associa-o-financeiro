# Análise técnica das regras financeiras (Etapa 3)

Data: 22/12/2026. Só análise: nenhum código, banco, migração, política, função, configuração, `main` ou produção foi alterado. Fase 0 e M1 não iniciados. Base: regras recebidas do responsável (seções 1 a 8 e 4 dúvidas).

## 1. Regras recebidas, em resumo
1. ~80 terrenos; ~25 podem ter medidores (a conferir). Cada terreno tem dois controles independentes: hidrômetro e medidor de energia. Sem medidor, sem cobrança automática daquele item e sem taxa fixa. Terreno sem proprietário fica fora das cobranças.
2. Água: R$ 60,00 até 10.000 L; acima, R$ 8,00 por intervalo de 1.000 L **iniciado**; sem proporcional. Fórmula: `60 + 8 × teto((consumo − 10.000) / 1.000)` para consumo > 10.000. Conferi os 8 exemplos da tabela: todos coerentes.
3. Energia: consumo do medidor × tarifa em R$/kWh informada pelo tesoureiro; histórico de tarifas com vigência; cobrança fechada nunca muda.
4. Fluxo: operador lança leituras → sistema calcula água → energia aguarda a tarifa → tesoureiro informa a tarifa → sistema calcula energia → finaliza e gera as cobranças. Competência "em preparação" x "fechada" sempre visível.
5. Leituras: uma por medidor por mês; data, hora e usuário automáticos; histórico preservado. Primeira leitura = referência (sem cobrança retroativa). Ausência: nada inventado, cobrança do medidor pendente, tesoureiro avisado. Leitura menor que a anterior: recusada. Correção: antes do fechamento pelo próprio operador, depois só com autorização do administrador; sempre com valor anterior, novo, responsável, data/hora e justificativa; nada se apaga.
6. Competência: cobrança de março usa leituras de fevereiro. Vencimento dia 15, ou próximo dia útil.
7. Pagamentos: proprietário informa o pagamento **integral** de uma cobrança específica; fica "aguardando conferência"; tesoureiro confirma ou rejeita; rejeição não altera o saldo; sem parcial, sem distribuição automática, sem priorizar dívida antiga; só a confirmação quita. Estados: em aberto, aguardando conferência, confirmado, rejeitado, quitado.

## 2. Compatibilidade com a estrutura atual (banco de testes e app)
| Ponto | Situação hoje | Veredito |
|---|---|---|
| Medidores por terreno | `lots` não tem campos de medidor | Falta criar. Recomendo tabela própria de medidores (ver 5), não apenas dois campos |
| Terreno sem proprietário | `lots.owner_id` aceita nulo (1 de 11 no teste) | Compatível |
| Perfil `leitor` | Existe, sem acesso financeiro; `terrenos_para_leitura()` devolve TODOS os terrenos (id, código, ativo) | Compatível; a função precisa passar a listar só terrenos com medidor |
| Escrita pelo proprietário | O associado hoje só LÊ (portal) | Novo: ele passa a gravar "informei pagamento". Exige função própria, restrita às cobranças dele |
| Escrita do tesoureiro | Hoje só lê proprietários/contatos | Novo: tarifa, fechamento, confirmação de pagamento (tabelas novas, sem tocar as atuais) |
| Auditoria | Gatilho padrão + máscara; leitura só por `listar_auditoria` | Reaproveitável; as tabelas novas entram com gatilho e a máscara cobre dados pessoais |
| Telas demo (Cobranças, Pagamentos, Portal, Leituras) | Situações "paga/aberta/vencida"; leitura demo sem valores reais | **Conflito de vocabulário:** os estados novos são outros (ver 4). Telas serão refeitas sobre dados reais |
| Histórico de proprietário do terreno | `owner_since` e `previous_owner_id` (só o anterior) | **Insuficiente** para "dívida do responsável pelo período" e para a regra de transferência; precisa histórico por vigência |
| Dados reais | Proibidos no principal; só fictícios no teste | Cadastro real dos ~25 medidores só depois de autorização separada |

## 3. Regras que NÃO vieram neste documento e precisam ser reconfirmadas
Estavam na referência provisória anterior e não foram repetidas: **mensalidade R$ 35 por terreno**, **sem multa, juros ou correção**, **regra da transferência de propriedade** (mensalidade do mês fica com o anterior; o novo responde a partir do mês seguinte), categorias de receita/despesa e relatórios (`docs/PROPOSTAS-ETAPA3-DECISOES.md`) e o domínio do remetente de e-mail. Não vou presumir que continuam valendo: peço confirmação, inclusive se a mensalidade entra na mesma cobrança mensal.

## 4. Regras ainda sem definição (listadas; nenhuma presumida)
| # | Lacuna | Por que importa | Recomendação técnica |
|---|---|---|---|
| L1 | **Unidade da leitura de água** (litros ou m³) e de energia (kWh inteiro ou decimal) | Define tipos numéricos e a validação | Guardar a unidade no medidor; cálculo em inteiros |
| L2 | **Mês de referência da leitura.** Sem data digitada, o mês seria o da data do sistema; uma leitura feita em 2 de março para fevereiro cairia em março | Cobrança errada de competência | O sistema abre a competência de leituras ("Fevereiro/2027") e o operador lança dentro dela; o carimbo de data/hora é só registro |
| L3 | **Consumo acumulado após ausência de leitura.** Se faltar fevereiro e vier março, o consumo cobre 2 meses. A franquia de 10.000 L vale uma vez ou duas? 18.000 L em 2 meses: R$ 124 (1 franquia) ou R$ 120 (2 de 9.000)? | Regra financeira de verdade | Precisa decisão. Sem ela, o item fica pendente e nada é calculado |
| L4 | **Granularidade da cobrança:** uma cobrança por terreno/mês ou por proprietário/mês? Mensalidade, água e energia na mesma cobrança ou separadas? | Define o que o proprietário "seleciona" e paga | Uma cobrança por terreno e competência, com itens (mensalidade, água, energia). Pagamento é da cobrança inteira |
| L5 | **Cobrança complementar** quando a leitura faltante chega depois: vencimento (próximo dia 15 ou imediato?) e competência | Prazo e atraso | Gerar cobrança complementar referenciando a competência original |
| L6 | **Correção após o fechamento:** o valor da cobrança fechada não pode mudar. Como fica o acerto? | Imutabilidade x erro de digitação | Ajuste (débito ou crédito) como lançamento novo e referenciado, autorizado pelo administrador; nunca editar a cobrança fechada |
| L7 | **Dados do pagamento informado:** data paga, forma (PIX, depósito...), número/ID da transação, comprovante anexo? | Conferência pelo tesoureiro | Mínimo: data, forma e referência. Anexo exige armazenamento e regras de privacidade: decidir |
| L8 | **Rejeição:** o proprietário pode reenviar? Vê o motivo? Há limite? Pode haver 2 informes simultâneos da mesma cobrança? | Duplicidade e golpe | Um informe "aguardando" por cobrança; rejeição exige motivo visível ao proprietário; reenvio permitido |
| L9 | **Confirmado x Quitado:** hoje são dois estados. Proposta: *confirmado* é o estado do informe de pagamento; *quitado* é o da cobrança | Evita estado duplicado | Duas máquinas de estado (ver 5) |
| L10 | **Confirmação errada pelo tesoureiro:** existe estorno? Quem faz? | Erro humano | Estorno só pelo administrador, com justificativa, como lançamento compensatório |
| L11 | **Dia útil e feriados:** quais feriados (nacionais, estaduais, municipais)? Quem mantém a lista? | Cálculo do vencimento | Tabela de feriados mantida pelo administrador; vencimento calculado e gravado no fechamento, no fuso America/Sao_Paulo |
| L12 | **Troca ou reinício de medidor:** "avaliado administrativamente" precisa de um fluxo | Leitura menor é recusada | Função do administrador: encerra o medidor, abre outro com leitura inicial e justificativa |
| L13 | **Quem edita a tabela de água** (60 / 10.000 / 8 / 1.000)? Só a energia tem dono (tesoureiro) | Parâmetros fixos no código seriam um risco | Guardar como parâmetros versionados com vigência; edição só pelo administrador, com justificativa |
| L14 | **Arredondamento** da energia (tarifa com várias casas) | Centavos | Cada item arredondado a 2 casas (metade para cima) e o total é a soma; confirmar |
| L15 | **Aviso ao proprietário** quando a cobrança é gerada e quando o pagamento é confirmado ou rejeitado | Experiência e inadimplência | Primeiro só dentro do portal; e-mail depende de SMTP (D4) |
| L16 | **Atraso:** com "sem multa/juros", cobranças vencidas só mudam de situação (derivada da data), sem valor extra? | Rótulo "vencida" | Derivado da data de vencimento, nunca gravado |

## 5. Respostas às 4 dúvidas
**1. Operador de leitura sem ver valores em reais.** Garantia em camadas, todas no banco:
- Separar os dados: leituras e consumo em tabelas próprias, **sem nenhuma coluna de valor**. Tarifas, itens, cobranças e pagamentos em tabelas financeiras, sem nenhuma permissão para o `leitor`.
- O cálculo do valor roda só em função de fechamento (SECURITY DEFINER) chamada por tesoureiro/administrador e grava nas tabelas financeiras.
- O `leitor` usa funções específicas: listar medidores e última leitura/consumo; lançar leitura (devolve só "aceita" ou o motivo da recusa e o consumo). Nenhuma devolve campo monetário.
- Teste de aceite: matriz por perfil com 0 linhas e negação nas tabelas financeiras para o leitor, e varredura dos retornos das funções do leitor procurando qualquer campo de valor. Auditoria de tabelas financeiras já é negada ao leitor.
- Observação: o consumo permite a quem conhece a regra estimar o valor; a regra impede só a visualização de valores no sistema.

**2. Quem fecha a competência.** Recomendação: **tesoureiro**, porque a tarifa é dele e é quem confere pagamentos. Mitigações para concentração de funções (tarifa, fechamento e conferência na mesma pessoa): tudo auditado e legível pelo auditor; administrador com permissão de contingência, com justificativa; administrador autoriza correções pós-fechamento (já previsto); opcional de dupla aprovação no fechamento, a decidir. **Não** haver reabertura de competência: acertos por ajuste.

**3. Terreno sem leitura no fechamento.** Recomendação: o fechamento não é bloqueado nem gera estimativa. A tela de fechamento lista os medidores sem leitura e exige confirmação explícita do tesoureiro. Geram-se as cobranças dos itens prontos (inclusive mensalidade). O item faltante fica "pendente de leitura", visível ao tesoureiro, e **nunca** entra em cobrança com valor zero ou estimado. Quando a leitura entra, o sistema calcula e gera a cobrança complementar (L3 e L5 precisam de decisão antes). Alternativa mais rígida: impedir o fechamento até haver leitura ou dispensa registrada pelo administrador.

**4. Primeira leitura.** Confirmo: é só referência e não gera cobrança; a primeira cobrança de consumo ocorre após a segunda leitura; o terreno aparece como "aguardando primeira leitura". Efeito a decidir (L2/L3): como a leitura pertence a uma competência explícita, o intervalo entre a primeira e a segunda leitura pode não ser de um mês exato; a regra segue a competência, não os dias.

## 6. Modelo técnico proposto (para aprovação, nada criado)
**Tabelas novas (migrações 0012+, todas com RLS, sem privilégios padrão, gatilho de auditoria, escrita só por função):**
- `meters` (medidor: terreno, tipo água/energia, unidade, ativo, instalado em, leitura inicial opcional). Cada terreno terá no máximo 1 ativo por tipo. "Possui hidrômetro/energia" = existe medidor ativo daquele tipo; trocas preservam o histórico.
- `competencias` (mês de cobrança e mês das leituras, estado: leituras abertas, em preparação, fechada; vencimento calculado).
- `leituras` e `leitura_correcoes` (valor, usuário, data/hora do sistema; correções com valor anterior, novo, autor, justificativa; sem UPDATE/DELETE).
- `tarifas_energia` e `parametros_agua` (versionados com vigência).
- `cobrancas` e `cobranca_itens` (itens gravam parâmetros e tarifa usados no fechamento, para nunca dependerem do valor atual).
- `pagamentos_informados` (estado: aguardando, confirmado, rejeitado; autor, conferente, datas, motivo).
- `ajustes`, `feriados`, `proprietarios_do_terreno` (histórico por vigência).
**Estados:** cobrança = em aberto, quitado (vencida derivada da data). Pagamento informado = aguardando conferência, confirmado, rejeitado. Só `confirmado` faz a cobrança passar a `quitado`.
**Funções (RPC):** lançar/corrigir leitura, abrir/preparar/fechar competência, definir tarifa, informar pagamento (proprietário), confirmar/rejeitar (tesoureiro), ajuste/estorno (administrador). Cálculos em inteiros no banco, idempotentes, em transação com bloqueio da competência.

**Matriz de permissões (proposta):**
| Ação | admin | tesoureiro | consulta | auditor | leitor | associado |
|---|---|---|---|---|---|---|
| Lançar/corrigir leitura (antes de fechar) | sim | não | não | não | só as suas | não |
| Corrigir leitura após fechamento | autoriza | não | não | não | não | não |
| Tarifa de energia | não (contingência) | sim | não | não | não | não |
| Parâmetros de água | sim | não | não | não | não | não |
| Fechar competência | contingência | sim | não | não | não | não |
| Ver cobranças | todas | todas | todas | todas | **nenhuma** | só as suas |
| Informar pagamento | não | não | não | não | não | só as suas |
| Confirmar/rejeitar | contingência | sim | não | não | não | não |
| Estorno/ajuste | sim | não | não | não | não | não |

## 7. Riscos
**Financeiros:** arredondamento e ponto flutuante nas bordas (10.000/10.001 L); leitura atribuída ao mês errado (L2); consumo acumulado (L3); pagamento duplicado ou fora de valor; confirmação errada; mudança de tarifa depois de gerar cobrança (resolvido com instantâneo no fechamento); troca de proprietário no meio do período (histórico insuficiente hoje); feriado errado muda o vencimento.
**Técnicos:** fechamento concorrente (duas pessoas ao mesmo tempo) exige bloqueio e idempotência; recálculo ao vivo da água na leitura deve ser só prévia até o fechamento; fuso horário (America/Sao_Paulo) em datas e vencimento; migração de dados reais dos ~25 medidores; telas demo hoje usam outro vocabulário.
**Segurança:** associado gravando dados (nova superfície): função só aceita cobrança do próprio proprietário, com portal liberado e ativo, valor integral definido pelo servidor, nunca pelo cliente; leitor isolado das tabelas e dos retornos financeiros; comprovantes (se houver) exigem armazenamento privado e URL assinada; limite de tentativas no informe de pagamento; a regra "associado não vê e-mail de outros" se mantém.
**Auditoria:** toda transição (leitura, correção, tarifa, fechamento, informe, confirmação, rejeição, estorno) auditada com autor, data/hora e justificativa quando sensível; auditoria já mascara dados pessoais; concentração de funções do tesoureiro compensada por leitura do auditor e relatório de divergências; sequência de ids com lacunas por testes revertidos não indica perda (aviso para o auditor).

## 8. Proposta de implementação da Etapa 3 (ordem ajustada)
Dependências e portões de aprovação iguais aos do plano, com um desdobramento do financeiro:
- **Fase 0:** base segura (migração 0011), camada de servidor, padrão de ação e matriz de testes.
- **M1** Proprietários e terrenos (+ medidores e histórico de proprietário por vigência).
- **M2** Cadastro público e solicitações (Turnstile e limite de tentativas já aprovados).
- **M3** Portal do proprietário, parte cadastral.
- **M4** Leituras, tarifas e competência (operador, leitura única, correções, estados).
- **M5** Fechamento e cobranças (cálculo, itens, vencimento, pendências).
- **M6** Pagamentos (informe do proprietário, conferência do tesoureiro, estorno) e Portal financeiro.
- **M7** Relatórios.
Critérios de aceite do financeiro: os 8 exemplos de água e os limites 10.000/10.001 L como testes automáticos; casos de energia com arredondamento; leitura recusada; correção antes e depois do fechamento; cobrança fechada imutável diante de nova tarifa; leitor sem valores; associado só vê e paga o que é seu; matriz por perfil e verificação de auditoria em cada módulo; nada de dados reais.

## 9. O que preciso do responsável antes de qualquer implementação
Decisões **L1 a L16** (as mais bloqueantes: L2, L3, L4, L6, L7), a reconfirmação da seção 3, a resposta às recomendações da seção 5 e a autorização formal de início. Segue valendo: só a branch `etapa2-telas`, só o Supabase de testes, sem `main`, sem o principal, sem produção.
