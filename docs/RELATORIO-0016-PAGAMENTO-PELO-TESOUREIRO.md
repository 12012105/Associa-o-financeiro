# Relatório: pagamento registrado pelo tesoureiro (migração 0016)

Data: 23/12/2026. Ambiente: somente o Supabase de TESTES e a branch `etapa2-telas`. Principal, produção e `main` não foram alterados.

## Regra aprovada
Se o proprietário pagou e não usa o portal, o tesoureiro pode registrar o pagamento por ele: integral, por cobrança, com justificativa obrigatória e auditoria.

## O que mudou
- **Banco:** função `registrar_pagamento_tesoureiro`, só para o perfil tesoureiro. `pagamentos_informados` ganhou `origem` e `justificativa_registro`, e `owner_id` passou a aceitar nulo só nesses registros: o sistema não atribui o informe a um proprietário que não informou. Os registros anteriores ficaram como `origem = 'proprietario'`.
- **Pagamentos:** o tesoureiro escolhe o terreno, vê as cobranças em aberto e registra. O histórico mostra "Registrado pelo tesoureiro" e a justificativa.
- **Portal:** Pagamentos e Extrato mostram também esses registros. No Extrato, a data da confirmação aparece ainda que o informe tenha sido feito por um coproprietário.
- **Auditoria:** ação "Pagamento registrado pelo tesoureiro", com terreno, tipo, valor e justificativa.

## Testes no banco (`testes/0016_pagamento_tesoureiro.sql`): 19 de 19, tudo desfeito ao final
- Recusados: administrador, leitor, proprietário, auditor e anônimo.
- Recusas ao tesoureiro: sem justificativa, cobrança aguardando conferência, já quitada e inexistente.
- Registro válido: cobrança quitada, valor inalterado, total arrecadado aumenta só nesse valor, registro e auditoria corretos.
- Proprietário 1 vê o registro e não consegue informar de novo; Proprietário 2 não vê.
- Tesoureiro não desfaz; administrador desfaz e a cobrança volta a "em aberto".
- O fluxo normal pelo portal continua igual.

`tsc` e `next build` ok. As consultas das telas foram validadas na API sem login (relações reconhecidas, leitura negada ao anônimo).

## Limites e pontos de atenção
- As telas novas não foram abertas com login. Falta o teste manual no Preview (roteiro, seção 2).
- Nesse caminho a mesma pessoa registra e confirma. O controle é a justificativa, a auditoria e o fato de só o administrador poder desfazer.
- O proprietário pode ler a justificativa; a tela avisa o tesoureiro.
- `docs/REGRAS-FINANCEIRAS.md` continua com regras antigas (pagamento parcial, perfil Consulta, associados sem acesso). A atualização aguarda aprovação do responsável; valem as regras de `docs/ETAPA3-REGRAS-CONSOLIDADAS.md` e as decisões posteriores.
