# Proposta: transparência financeira no Portal e retirada do perfil Consulta

Status: **somente análise. Nada foi alterado** (código, banco, usuários, vínculos). Aguardando aprovação.

## O que os testes mostraram
- O Consulta enxerga dados individuais (terrenos, cobranças, valores por terreno) porque foi construído como perfil "equipe somente leitura". Isso contraria a regra nova.
- O botão "Ver todas e informar pagamento" aparece no painel do portal para quem usa "Ver como" (inclusive Consulta e Auditor). Deveria aparecer só ao proprietário.
- No banco de testes há 3 usuários com a função Consulta: `demo.consulta` (ativo), `t-consulta` (ativo, fictício antigo) e `t-novo5-consulta` (inativo).
- Todo o acesso do Consulta passa por **um único ponto**: a função `app_is_staff()` (usada por 16 políticas de leitura). Também é citado em `listar_auditoria` e `alterar_perfil_usuario`.

## 1. Telas a ajustar
| Tela | Ajuste |
|---|---|
| Portal, painel (`/portal`) | Texto do botão: proprietário vê "Ver minhas cobranças"; quem usa "Ver como" vê só "Visualização somente leitura", sem menção a informar pagamento |
| Portal, cobranças (`/portal/cobrancas`) | Botão "Informei o pagamento" continua só para o proprietário (já é) |
| **Nova:** `/portal/transparencia` | Indicadores agregados da associação |
| **Nova (pequena):** `/portal/extrato` | Histórico individual: cobranças quitadas com data da confirmação, por terreno |
| Menu e papéis (`papeis.ts`) | Remove Consulta de `PAPEIS`, `PAPEIS_EQUIPE` e do menu |
| Usuários (`/usuarios`) | Opção "Consulta" sai da lista de funções; tabela "O que cada função enxerga" sem a linha Consulta |
| Roteiro e relatório de testes | Seção Consulta removida; novos testes de privacidade |
Telas administrativas, leituras, fechamento, pagamentos, despesas e relatórios não mudam.

## 2. Navegação do Portal do Proprietário
**Minha situação**
- Painel (resumo do próprio proprietário)
- Cobranças (com "Informei o pagamento")
- Pagamentos informados
- Pendências
- Situação por terreno
- Extrato (novo)

**Transparência da associação**
- Resumo financeiro (novo)

A equipe (admin, tesoureiro, auditor) continua vendo o portal em "Ver como", somente leitura. A área de transparência mostra os mesmos números a todos.

### Conteúdo da Transparência (somente números agregados)
- Total arrecadado (cobranças quitadas), total de despesas aprovadas e saldo.
- Em aberto: valor e quantidade de cobranças.
- Vencido: valor e quantidade de cobranças.
- Indicadores de inadimplência: % do valor cobrado que está vencido e % das cobranças vencidas.
- Evolução mensal (cobrado, arrecadado, despesas, em aberto) sem qualquer identificação.
Sem: códigos de terreno, nomes, CPF, telefone, e-mail, lista de devedores, número de proprietários inadimplentes.

## 3. Retirada do Consulta (sem apagar nada)
Não vamos apagar o valor "Consulta" do banco nem excluir usuários: o histórico e as auditorias antigas dependem dele. Plano reversível:
1. **Migração 0014 (só no teste):** `app_is_staff()` passa a ser admin, tesoureiro e auditor. Isso tira o acesso do Consulta às 16 tabelas de uma vez, sem mexer nas políticas dos outros perfis.
2. `alterar_perfil_usuario` passa a recusar atribuir a função Consulta (usuários antigos ficam preservados no histórico).
3. Interface sem a função (item 1).

**Impacto nos usuários existentes (aguardo sua escolha):**
| Usuário | Hoje | Proposta |
|---|---|---|
| `demo.consulta` | Consulta ativo | Desativar (reversível). Quem entrar cai em "sem permissão" |
| `t-consulta` | Consulta ativo (antigo) | Desativar |
| `t-novo5-consulta` | inativo | Nada |
Para testar a transparência com um **segundo proprietário** (verificar que um não vê o outro), sugiro você criar `demo.proprietario2@exemplo.invalid` no Auth (como fez antes) e eu o vinculo ao "Teste Proprietario B". Não converto o `demo.consulta`, porque a função oficial não permite trocar usuário da equipe para proprietário.

## 4. Proteção das informações individuais
1. **Os números são calculados no banco**, por uma função única (`transparencia_financeira`) que devolve só totais. O app não consulta tabelas para isso.
2. A função **não aceita filtro** por terreno ou proprietário e não devolve identificadores, nomes nem listas. Não é possível "afunilar" até uma pessoa.
3. **Regra de grupo mínimo:** onde um total vier de menos de 5 cobranças, a tela mostra "menos de 5" em vez do número (evita identificar alguém quando há poucos casos, por exemplo no primeiro mês).
4. Liberada só para proprietário ativo com portal liberado, administrador, tesoureiro e auditor. Fechada para anônimo, leitor e Consulta.
5. Nenhuma tabela ganha permissão nova: o proprietário continua vendo só as próprias cobranças, pagamentos e terrenos.
6. Sem dados dos demais na página (nada vai ao navegador além dos totais).

## 5. Testes que serão feitos
**Banco (cada um desfeito ao final):**
- Dois proprietários diferentes chamam a transparência e recebem os mesmos números; os números batem com a soma feita direto nas tabelas (arrecadado, despesas só aprovadas, saldo, em aberto, vencido).
- A resposta não contém código de terreno, nome, e-mail nem CPF (varredura do texto devolvido).
- Cada proprietário continua enxergando só o próprio (cobranças, terrenos, informes, contatos): repetido com dois proprietários.
- Regra do grupo mínimo com cenário de poucas cobranças vencidas.
- Anônimo, leitor e Consulta são negados; usuário inativo e proprietário bloqueado também.
- **Regressão:** repetir as matrizes de leitura e escrita de admin, tesoureiro, leitor, auditor e proprietário e comparar com o resultado de hoje (deve ser idêntico). O Consulta passa a ter 0 linhas em todas as tabelas.
- Tentativa de atribuir a função Consulta é recusada.
**Telas / manual:**
- Proprietário 1 e 2 veem "Minha situação" diferentes e a mesma "Transparência".
- "Ver como" (admin, tesoureiro, auditor) não mostra botões de pagamento nem texto de informar.
- Consulta desativado não acessa nada.
- `tsc` e build; roteiro manual atualizado.

## Decisões que preciso de você (simples)
1. Desativar `demo.consulta` e `t-consulta`? (recomendo sim)
2. Mostrar também despesas por categoria na transparência? (recomendo não, só total; categorias podem identificar um fornecedor ou ocorrência)
3. Regra "menos de 5" para grupos pequenos: ok?
4. Criar `demo.proprietario2` para o teste de isolamento?

Depois do seu "ok" eu implemento na `etapa2-telas`, só no banco de testes, e reporto commit, testes e resultados.
