# Evidências: HMACs históricos na auditoria (banco de testes)

Data: 22/12/2026. Projeto de testes uydymhriybxrgdthrekx. Nada no principal, na `main` ou em produção.

## 1. Investigação
- 16 linhas históricas da `audit_log` (ids 87, 88, 89, 93, 95, 97, 99, 101, 102, 103, 107, 112, 114, 116, 117, 122) guardam `access_requests.cpf_hmacs`. Os valores são fictícios (dados de teste), mas o mecanismo seria o mesmo com dados reais.
- ANTES da correção, lendo como usuário autenticado (simulação de perfil): admin leu 16 linhas com HMAC; auditor leu 16; tesoureiro 0; consulta 0 (RLS já os bloqueava).
- Outras vias verificadas: não há views nem materialized views em `public`; `supabase_realtime` não publica `audit_log`; todas as demais funções que citam `audit_log` são gatilhos/funções de escrita ou de registro, nenhuma devolve linhas da tabela; `anon` não tinha acesso.
- Vias de leitura que existiam: API REST (`/rest/v1/audit_log`), consulta direta como `authenticated` e a tela de Auditoria (que consultava a tabela com `old_data` e `new_data` brutos).

## 2. Solução aplicada (migração 0009, só no banco de testes)
Sem alterar nem apagar nenhuma linha:
1. `authenticated`, `anon` e PUBLIC perderam SELECT na tabela `audit_log` (REST e consulta direta passam a negar).
2. Criadas as funções `listar_auditoria(p_limite, p_antes)` e `contar_auditoria()`, SECURITY DEFINER, `search_path` vazio, que só respondem a admin e auditor e devolvem `old_data`, `new_data` e `details` já mascarados (`mascarar_dados_pessoais`: remove `cpf_hmac` e `cpf_hmacs`, oculta e-mail e telefone dos dados). A coluna `user_email` do autor continua visível (quem fez a ação).
3. Execução das funções: só `authenticated` (revogado de anon e PUBLIC).
4. A política RLS `audit_log_select` e os gatilhos de imutabilidade ficam como defesa adicional.
5. App: a tela Auditoria e o contador do Painel passaram a usar essas funções.

## 3. Evidências depois da correção (simulação por perfil, transação revertida)
| Perfil | Tabela audit_log | `listar_auditoria` | Linhas com HMAC no retorno | `contar_auditoria` |
|---|---|---|---|---|
| anônimo | NEGADO | NEGADO | n/a | n/a |
| admin | NEGADO | 191 linhas | 0 | 191 |
| auditor | NEGADO | 191 linhas | 0 | 191 |
| tesoureiro | NEGADO | NEGADO (mensagem de regra) | n/a | NEGADO |
| consulta, leitor, associado | NEGADO | NEGADO | n/a | NEGADO |

- Admin: 0 e-mails ou telefones em claro dentro de `old_data`/`new_data`; paginação por `p_antes` correta.
- Integridade: checksum MD5 de todas as linhas (`audit_log` ordenada por id) ANTES `cf5651dc5ed3995ddc8f0515279fc08f` com 191 linhas e DEPOIS `cf5651dc5ed3995ddc8f0515279fc08f` com 191 linhas: idênticos.
- Imutabilidade: DELETE, UPDATE e TRUNCATE na tabela continuam bloqueados pelos gatilhos.
- API real com a chave pública (sem login): `GET /rest/v1/audit_log` e as duas funções respondem 42501 "permission denied". A tabela `profiles` idem.
- Compilação: `tsc` sem erros e `next build` concluído.

## 4. Limites
- Não repeti o teste com login real por HTTP (não há usuários de teste com senha conhecida por mim; ver decisão D6). A prova com sessão autenticada é a simulação de perfil no banco, que é o mesmo mecanismo de RLS e permissões.
- As 16 linhas antigas continuam existindo no banco de testes (a auditoria é imutável). Elas não são mais alcançáveis por nenhum perfil de aplicação. Quem tem acesso administrativo ao banco (painel Supabase / chave de proprietário) ainda as enxerga; como são valores fictícios, não há ação necessária. Se quiser removê-las no banco de testes, apresento antes uma proposta técnica e só executo com sua autorização.
- No principal: a 0008 e a 0009 devem entrar junto com a Etapa 2, antes de qualquer dado real, e passam por autorização separada.
