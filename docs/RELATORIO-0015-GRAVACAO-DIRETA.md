# Relatório: fechamento da gravação direta nos cadastros (migração 0015)

Data: 23/12/2026. Ambiente: somente o Supabase de TESTES (`uydymhriybxrgdthrekx`) e a branch `etapa2-telas`. Principal, produção e `main` não foram alterados.

## Problema
Na conferência de 23/12, o administrador ainda podia gravar direto, pela API, em algumas colunas de `owners`, `owner_contacts`, `lots`, `access_requests` e `profiles`. A ação era auditada por gatilho, mas não passava pelas funções nem exigia justificativa. O relatório de 22/12 dizia que essa gravação era negada para todos, o que não era exato, e foi corrigido.

Os demais perfis não alteravam nada por esse caminho, porque a RLS os barrava.

## O que mudou
- `0015_fechar_gravacao_direta.sql` retira INSERT, UPDATE, DELETE e TRUNCATE de `anon` e `authenticated` nessas 5 tabelas.
- Dados, funções, gatilhos e políticas RLS não mudaram. A reversão está no cabeçalho do arquivo.
- Nenhuma tela mudou: o código em `src/` não grava direto em tabelas, só chama funções.

## Testes (`testes/0015_gravacao_direta.sql`, tudo desfeito ao final)
360 tentativas: anônimo e os 5 perfis ativos, nas 20 tabelas, com INSERT, UPDATE e DELETE.

| Verificação | Antes | Depois |
|---|---|---|
| Permissões de gravação direta (tabela e operação) | 8 | 0 |
| Tentativas que passavam da permissão | 18 | 0 |
| Administrador cadastra proprietário e terreno e vincula os dois, pelas funções | OK | OK |
| Tesoureiro tenta cadastrar terreno pela função | recusado | recusado |

Contagens depois da migração: 15 proprietários, 12 terrenos, 7 contatos, 7 solicitações, 27 perfis e 62 cobranças, iguais às de antes nas tabelas conferidas.

## Limites e pendências
- Os testes simulam cada perfil no banco. Não houve login pelo navegador nesta rodada.
- Não há função nem tela para corrigir nome e contatos de um proprietário, descrição de um terreno ou dados de uma solicitação. Já não havia tela para isso; a correção terá de ser criada como função, com auditoria.
- No banco principal, a 0015 só entra na implantação, depois da 0014 e com autorização expressa.
- Isolamento entre os dois proprietários: conferido no banco e confirmado pelo responsável no navegador em 23/12. O Proprietário 2 ainda não tem cobranças; o sentido inverso só pode ser testado após o fechamento de fev/2027.
