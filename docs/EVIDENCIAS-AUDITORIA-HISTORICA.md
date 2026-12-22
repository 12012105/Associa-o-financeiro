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
2. Criadas as funções `listar_auditoria(p_limite, p_antes)` e `contar_auditoria()` (a `listar_auditoria` foi refeita na 0010, seção 5), SECURITY DEFINER, `search_path` vazio, que só respondem a admin e auditor e devolvem `old_data`, `new_data` e `details` já mascarados (`mascarar_dados_pessoais`: remove `cpf_hmac` e `cpf_hmacs`, oculta e-mail e telefone dos dados). A coluna `user_email` do autor continua visível (quem fez a ação).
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

## 5. Complemento: e-mail do AUTOR do evento (migração 0010)
Pendência apontada na revisão: `listar_auditoria` devolvia `user_email` sem filtro, e a tela só o exibia. A correção está no SQL, não no React.

**Regra aplicada na função (`listar_auditoria`, migração 0010):**
- Administrador: recebe o e-mail registrado (permitido pela regra de acesso do admin).
- Auditor: recebe `user_email` somente quando o autor tem perfil atual de equipe (admin, tesoureiro, consulta, auditor, leitor) e o e-mail não coincide com o de nenhum associado. Autor associado, autor removido (sem perfil atual) ou não classificável: `NULL`.
- Identificação preservada sem e-mail: `user_id` (uuid) e nova coluna `autor_papel` (`admin`, `treasurer`, `view`, `auditor`, `leitor`, `associado`, `removido` ou `sistema`).
- Dados (`old_data`, `new_data`, `details`): para o auditor, além da máscara por chave da 0008, qualquer texto no formato de e-mail vira `[e-mail oculto]`, mesmo em chaves não previstas (função auxiliar `ocultar_emails_json`, sem permissão de execução para usuários).
- Investigação prévia: nenhuma linha existente tinha autor associado com e-mail (0 casos); 19 linhas têm e-mail de autores que eram equipe e cujo perfil foi apagado (usuários de teste `+http-*`). Pela regra, o auditor passa a ver essas como `removido`, sem e-mail; o admin continua vendo.

**Testes (linhas sintéticas inseridas dentro de transação revertida, fictícias, com autor admin, funcionário, associado, usuário removido e sistema):**
| Autor do evento | Admin recebe | Auditor recebe |
|---|---|---|
| administrador | e-mail | e-mail |
| funcionário (tesoureiro) | e-mail | e-mail |
| associado (e-mail gravado na linha) | e-mail | **NULL** (`autor_papel=associado`) |
| usuário removido | e-mail | **NULL** (`autor_papel=removido`) |
| sistema (sem autor) | NULL | NULL (`autor_papel=sistema`) |
| e-mail de associado dentro de `new_data` | permanece (admin pode ler) | `[e-mail oculto]` |
- Varredura do retorno inteiro (500 linhas): linhas contendo e-mail de algum associado: admin 3 (as linhas de teste, permitido), **auditor 0**.
- Execução: `anon` não executa; `authenticated` executa `listar_auditoria`; a função auxiliar não é executável por usuários; a tabela continua sem SELECT para `authenticated`.

**Tela:** a lista foi extraída para `src/components/ListaAuditoria.tsx` e só exibe o que a função devolve; quando `user_email` vem nulo mostra "Associado (e-mail não exibido)", "Usuário removido (e-mail não exibido)" ou "Sistema". Teste de renderização da tela com os retornos reais da função, importando o próprio `src/components/ListaAuditoria.tsx` (sem cópia; `renderToStaticMarkup`; script versionado em `tests/auditoria/`, executável com `bash tests/auditoria/run.sh`; o teste imprime o SHA-256 do arquivo importado): na visão do auditor, e-mails de associado/removido na tela = 0, rótulos corretos, e-mail de equipe visível, e-mail dentro dos dados oculto; na visão do admin os e-mails aparecem (regra permitida). `tsc` sem erros e `next build` concluído.

**Integridade depois da 0010:** checksum MD5 da auditoria `cf5651dc5ed3995ddc8f0515279fc08f` com 191 linhas, idêntico ao de antes da 0009; as 16 linhas históricas com `cpf_hmacs` seguem intactas. Observação: os testes revertidos consomem números da sequência, então os ids da auditoria têm lacunas (maior id 225 com 191 linhas); isso não indica linha apagada, pois a soma de verificação das linhas existentes não mudou.

**Limite:** a tela foi testada por renderização do componente com os dados reais devolvidos pela função; a página completa com login real não foi exercitada (sem usuários de teste com senha conhecida por mim, decisão D6).

## 6. Fechamento da revisão (22/12/2026)
**Pedido 1, componente real: concluído.** O teste agora importa `src/components/ListaAuditoria.tsx` direto do repositório (esbuild empacota o arquivo real; nenhum arquivo foi copiado). Arquivos novos: `tests/auditoria/render-lista-auditoria.tsx`, `tests/auditoria/retornos-funcao.json` (retornos reais da função, dados fictícios) e `tests/auditoria/run.sh`. Resultado: auditor OK (0 e-mails de associado/removido na tela, rótulos corretos, e-mail de equipe visível, e-mail dentro dos dados oculto); admin OK como controle (os e-mails aparecem, regra permitida). `tsc` sem erros com os arquivos de teste incluídos.

**Pedido 2, teste HTTP autenticado com auditor e administrador: NÃO realizado; limitação mantida para uma etapa posterior.**
- Motivo: não há sessão real disponível para mim. Os 5 usuários `demo.*` têm senhas que só o responsável conhece (regra: senhas fora do chat); os usuários `+http-*` foram apagados; o cadastro público do Auth está desligado nos dois projetos; criar usuário exige a chave de serviço, que ainda não está configurada (decisão D6, opção B, só na Vercel).
- O que já está provado sem sessão: a função só responde a admin e auditor (simulação de perfil com JWT no banco e testes anônimos pela API com a chave pública, todos negados) e o conteúdo devolvido a cada perfil.
- O que falta: login real de admin e de auditor pelo caminho HTTP e pela tela, consultando `listar_auditoria`/`contar_auditoria` e comparando os retornos com a matriz acima.
- Como será feito quando houver usuários de teste: (1) com `SUPABASE_SERVICE_ROLE_KEY` de testes configurada pelo responsável na Vercel (escopo da branch), criar `http-admin` e `http-auditor` fictícios pelo servidor, ou (2) o responsável libera o cadastro público do projeto de TESTES por uma janela curta e depois religa; em ambos, senhas geradas e guardadas em arquivo com permissão restrita, nunca no chat, e usuários removidos ao final. O teste cobre: login, `GET /rest/v1/audit_log` negado, `listar_auditoria` com 0 e-mails de associado para o auditor e e-mail do autor visível para o admin, e a página `/auditoria` renderizada por perfil.
