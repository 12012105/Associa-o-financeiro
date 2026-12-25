# Consolidação final das regras e plano da Fase 0 e do M1

Associação Estância da Lagoa. Data: 22/12/2026. Para sua conferência.
Nada foi alterado em código, banco, migrações, documentação, commit ou push. Tudo permanece no Supabase de testes e na branch `etapa2-telas`.

## Como conferir
Cada seção traz as regras consolidadas. Marquei **[APROVADA]** o que você já aprovou e **[PADRÃO]** o que adotei por simplicidade e você aceitou o plano simplificado. A seção 3 foi corrigida conforme sua última mensagem.

---

## 1. Perfis e acesso
- **[APROVADA]** Perfis: administrador, tesoureiro, consulta (view), auditor, `leitor` e proprietário.
- **[APROVADA]** `leitor`: só lança leituras de água e energia, em todos os terrenos que tenham o medidor, com autoria. Não vê valores nem funções administrativas.
- **[APROVADA]** Proprietário: cadastro público com aprovação do administrador. Só o proprietário do terreno acessa. Família, cônjuge, morador e inquilino não têm acesso.
- **[APROVADA]** Copropriedade: cada proprietário tem acesso próprio, e os vinculados ao mesmo terreno veem as informações financeiras dele.
- **[APROVADA]** Um acesso vê todos os terrenos do proprietário.
- **[PADRÃO]** O ex-proprietário mantém acesso apenas às cobranças em que ele é o responsável, para vê-las e informar o pagamento.
- **[APROVADA]** Proteção do cadastro público: Cloudflare Turnstile e limite de tentativas.

## 2. Terrenos, contribuinte e titularidade
- **[APROVADA]** Terreno cadastrado não é necessariamente contribuinte. Mensalidade de R$ 35 só para terreno contribuinte. Dois terrenos contribuintes do mesmo dono pagam R$ 70.
- **[PADRÃO]** Só o administrador marca ou desmarca o terreno como contribuinte, informando a competência inicial (e a final, se houver) e a justificativa. A mensalidade vale pelo mês inteiro, sem proporcional. O histórico fica guardado.
- **[APROVADA]** Terreno sem proprietário fica fora da cobrança. **[PADRÃO]** O administrador recebe um aviso de "terreno contribuinte sem proprietário".
- **[APROVADA]** O histórico de titularidade é preservado, e cada cobrança identifica o proprietário responsável.

## 3. Transferência de propriedade (corrigida)

### 3.1 Mensalidade **[APROVADA]**
- No mês da transferência, a mensalidade continua com o proprietário anterior, **qualquer que seja o dia** da transferência.
- O novo proprietário passa a responder pela mensalidade **no mês seguinte**.

### 3.2 Água e energia (regra separada)
- **[APROVADA]** Não se exige leitura na transferência. Não se divide consumo. Não se cria leitura fictícia. Mantém-se a última leitura registrada, e a ausência de leitura na transferência é anotada no histórico do terreno.
- **[APROVADA]** O novo proprietário não herda dívidas. O proprietário anterior continua responsável pelas cobranças geradas antes da transferência.
- **[APROVADA]** Cobranças novas vão para o novo proprietário a partir da data da transferência.
- **[PADRÃO, para sua conferência]** Aplicação prática: a cobrança de água ou energia pertence ao proprietário vigente **na data em que a cobrança é gerada** (fechamento da competência). Uma cobrança já gerada nunca muda de dono.
  - **Efeito a conferir:** se a venda ocorre antes do fechamento, o novo proprietário recebe a cobrança do consumo mais recente, inclusive dos dias do anterior. Isso decorre de "não dividir consumo". O acerto desse período fica entre as partes.

## 4. Cobranças e valores
- **[APROVADA]** Mensalidade R$ 35. Água: R$ 60 até 10.000 L, mais R$ 8 por 1.000 L iniciados acima, sem proporcional. Energia: kWh × tarifa informada (hoje R$ 1,13935192), com histórico de vigência.
- **[APROVADA]** Sem medidor, não há cobrança automática daquele item. Sem multa nem juros. O sistema acompanha os dias em atraso, e o valor original permanece.
- **[APROVADA]** Cobranças do mês M usam as leituras de M-1. Vencimento no dia 15, ou no próximo dia útil. Cobrança fechada só muda por cancelamento ou reabertura do mês.
- **[PADRÃO]** Mensalidade do mês M vence no dia 15 de M, junto com água e energia.
- **[PADRÃO]** Uma cobrança por tipo (mensalidade, água, energia), agrupadas por terreno e mês na tela. Cada uma é confirmada individualmente.
- **[PADRÃO]** Arredondamento a 2 casas, meio para cima, uma vez por cobrança.
- **[PADRÃO]** Alterações de valor só valem a partir de competência em aberto ou futura. O administrador edita mensalidade e água. O tesoureiro informa a tarifa de energia. Tudo audita.
- **[APROVADA em 25/12/2026]** Correção depois de fechar: o administrador cancela uma ou várias cobranças, ou reabre o último mês fechado, sempre com justificativa. Nada é apagado. Detalhes em `CANCELAR-E-REABRIR.md`. Substitui a regra anterior de ajuste na próxima cobrança.

## 5. Leituras
- **[APROVADA]** Uma leitura por medidor por mês. Data, hora e autor automáticos. A primeira leitura é só referência. Leitura menor que a anterior é recusada. Falta de leitura fica pendente, nunca inventada, e o tesoureiro é avisado.
- **[APROVADA]** Fluxo: o leitor lança, a água é calculada, a energia aguarda a tarifa, depois fecha-se a competência e geram-se as cobranças. A competência em preparação ou fechada fica sempre visível.
- **[PADRÃO]** Falta de leitura: o terreno não recebe água naquele mês. Na leitura seguinte, uma única cobrança com o consumo acumulado, no ciclo normal. A franquia de R$ 60 e o limite de 10.000 L são multiplicados pelo número de meses cobertos. Energia: kWh acumulados × tarifa da competência da cobrança.
- **[PADRÃO]** Troca de medidor: função do administrador, com leitura final do antigo e inicial do novo.
- **[PADRÃO]** Água digitada como o hidrômetro mostra, guardada em litros. A unidade exata dos medidores será confirmada quando o módulo de leituras começar.

## 6. Pagamentos **[APROVADA]**
- Integral, por cobrança. O proprietário só informa "paguei" ou não informa. Sem valor, parcial ou forma de pagamento.
- Estados: em aberto, aguardando conferência, quitada, rejeitada. Não informado, a cobrança continua em aberto.
- O tesoureiro confirma (quitada) ou rejeita (volta a em aberto), com motivo obrigatório. O proprietário pode informar de novo depois da rejeição.
- Sem novo informe enquanto aguardando conferência ou após quitada.
- Desfazer uma confirmação: só o administrador, com justificativa e auditoria. A cobrança volta a "em aberto", e nada é apagado.
- Comprovante opcional. Todo o histórico é preservado.
- **[APROVADA em 23/12/2026]** Se o proprietário pagou e não usa o portal, o tesoureiro pode registrar o pagamento por ele: sempre integral, por cobrança, com justificativa obrigatória e auditoria. Só cobrança em aberto; se já houver informe aguardando, confere-se o informe. Desfazer continua sendo só do administrador.

## 7. Despesas
- **[APROVADA]** O tesoureiro lança, o administrador aprova.
- **[PADRÃO]** O administrador pode rejeitar, com motivo, e o tesoureiro corrige e reenvia. Despesa aprovada não se edita, e o erro se corrige por estorno do administrador. Só despesa aprovada entra nos relatórios.
- **[PADRÃO]** Comece com 11 categorias, ajustáveis pelo administrador (inativar, nunca excluir).

## 8. Anexos **[PADRÃO]**
- JPG, PNG ou PDF, até 5 MB. Armazenamento privado, acesso por link temporário, sem exclusão.
- Opcionais: comprovante de pagamento, comprovante de despesa e foto do medidor.

## 9. Relatórios **[APROVADA]**
Seis PDFs: mensal, anual, inadimplência, extrato por proprietário, extrato por terreno e prestação de contas, com identificação da associação e período. Sem CPF. Fora do escopo: recibos em PDF, representantes, cobrança de manutenção, PIX e integração bancária, app nativo. A planilha antiga é só referência, sem importação definitiva.

## 10. Segurança e limites de trabalho **[APROVADA]**
- Só o Supabase de testes e a branch `etapa2-telas`. Nada na `main`, no Supabase principal nem na produção. Dados fictícios.
- Segredos só em ambiente seguro de servidor. A chave de serviço e a chave do HMAC do CPF serão registradas por você na Vercel (escopo de teste) quando o M2 chegar.
- Histórico de auditoria intacto, em especial as 16 linhas históricas com `cpf_hmacs`.
- Commit e push a cada etapa, com SHA, arquivos, testes e confirmação do push.

## 11. Fica para depois (não bloqueia nada)
Avisos por e-mail, SMTP próprio (só antes de uso real), dados e logo definitivos para os PDFs, calendário de feriados locais, e acabamentos de tela.

---

## 12. Planejamento da Fase 0 (somente plano, sem execução)

**Objetivo.** Deixar a base segura antes de qualquer módulo.

**Escopo.**
1. **Migração 0011 (base segura, só no teste):** o Supabase concede, por padrão, todos os privilégios a tabelas novas. A migração remove esse padrão, de modo que toda tabela nova nasça sem acesso até receber permissão explícita.
2. **Teste automático de privilégios:** um script que falha se qualquer tabela ou função nova ficar acessível a quem não deve (anônimo, associado, `leitor` etc.).
3. **Esqueleto de testes por perfil:** matriz de perfis reutilizável pelos módulos.
4. **Padrão de auditoria:** gancho de auditoria e máscara de dados pessoais para toda tabela nova.

**Fora da Fase 0.** Armazenamento de anexos (entra quando um módulo precisar), tela de configuração da associação, qualquer regra de cobrança.

**Critério de aprovação.** Testes de Fase 0 passando. As suítes já existentes (30 verificações de API e 21 de tela) continuam passando. O verificador de segurança do Supabase não acusa nada novo. Relatório entregue.

## 13. Planejamento do M1: proprietários, terrenos, contribuinte e titularidade (somente plano)

**Antes de tudo:** revisar o que a migração 0003 já cria e só complementar, sem refazer.

**Entregas.**
1. **Titularidade por vigência:** vínculo proprietário–terreno com data de início e fim, e copropriedade.
2. **Contribuinte por vigência:** competência inicial e final, justificativa e autor.
3. **Função de transferência (só administrador):** encerra a titularidade anterior, abre a nova, registra a data e anota no histórico do terreno que não houve leitura na transferência. Nunca apaga histórico.
4. **Regras de responsabilidade como funções do banco:** "quem responde pela mensalidade da competência X" (regra 3.1) e "quem responde pela cobrança gerada em Y" (regra 3.2). Esses cálculos nascem testados aqui, antes de haver cobrança.
5. **Telas Proprietários e Terrenos ligadas aos dados reais de teste**, incluindo histórico, contribuinte e avisos.
6. **Permissões:** o administrador escreve. Tesoureiro, consulta e auditor só leem. O `leitor` vê apenas a identificação dos terrenos, sem dados pessoais. Todas as escritas por função, com auditoria.

**Testes previstos.**
- Matriz de permissões por perfil.
- Transferência no meio, no primeiro e no último dia do mês (mensalidade sempre fica com o anterior no mês da transferência).
- Responsável por cobrança gerada antes e depois da transferência.
- Copropriedade e proprietário com dois terrenos.
- Terreno contribuinte sem proprietário.
- Histórico imutável e registros de auditoria.
- Regressão das suítes existentes.

**Critério de aprovação.** Todos os testes passam. Relatório do módulo com o que foi implementado, arquivos, tabelas e funções criadas ou alteradas, testes, resultados e pendências.

---

## 14. Documentos que serão atualizados após a sua aprovação
- `docs/ANALISE-REGRAS-FINANCEIRAS-ETAPA3.md`
- `docs/PROPOSTAS-ETAPA3-DECISOES.md` (corrige a lista de 10 relatórios e a regra de pagamento integral)
- `docs/RELATORIO-FINAL-ETAPA2-E-PLANO-ETAPA3.md` (plano de fases)
- `docs/HANDOFF-ETAPA2-TELAS.md`

Depois disso: commit e push na `etapa2-telas`, com SHA, arquivos e confirmação do push. Só então a Fase 0 começa.

## 15. O que preciso de você agora
Conferir esta consolidação. Se estiver correta, responda "aprovo a consolidação". Em particular, confira o item **3.2**, que é a única regra de dinheiro desta lista que foi reescrita nesta rodada.
