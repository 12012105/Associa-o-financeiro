# Relatório: Transparência no portal e fim do perfil Consulta

Ambiente: somente banco de testes e branch `etapa2-telas`. Principal, produção e `main` intocados.

## O que mudou
- Banco (migração `0014`): `app_is_staff()` agora é só administrador, tesoureiro e auditor; `alterar_perfil_usuario` recusa o perfil Consulta; nova função `transparencia_financeira()` (apenas totais).
- Usuários `demo.consulta` e `t-consulta` desativados, de forma reversível, com justificativa na auditoria. Nada apagado.
- Portal: seções "Minha situação" (inclui novo Extrato) e "Transparência da associação" (Resumo financeiro). Botão do painel ajustado; a equipe em "ver como" só vê "Visualização somente leitura".
- Segundo proprietário de teste: `demo.proprietario2` vinculado ao proprietário fictício a07, com um terreno fictício novo (TESTE-P2, contribuinte a partir de fev/2027).

## Privacidade da transparência
- Sem despesas por categoria; só o total.
- Grupos de 1 a 4 cobranças aparecem como "Oculto (poucos registros)".
- Resposta varrida: nenhum código de terreno, nome, e-mail ou CPF.

## Testes (SQL com rollback)
- Resultado idêntico para os dois proprietários, tesoureiro, administrador e auditor.
- Negado: anônimo, leitor, Consulta.
- Totais conferem com somas diretas (arrecadado oculto por ter 3 quitadas; em aberto R$ 7.238,48 em 59; vencido R$ 2.784,83 em 40; despesas aprovadas R$ 2.042,80).
- Matrizes de leitura e escrita de administrador, tesoureiro, leitor, auditor e proprietários idênticas às de antes. Consulta passou a ver 0 linhas.
- `tsc` e `next build` ok.

## Pendências
- Testar no navegador com os dois proprietários (roteiro, item 7).
- Proprietário 2 só terá cobranças após o fechamento de fev/2027.
