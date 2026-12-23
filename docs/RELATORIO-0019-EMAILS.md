# Relatório: confirmação automática de e-mail e nova senha (migração 0019)

Data: 23/12/2026. Ambiente: somente o Supabase de TESTES e a branch `etapa2-telas`. Principal, produção e `main` não foram alterados.

## O que faz
- **Confirmação automática:** o cadastro público envia um link. Ao confirmar, a solicitação fica pronta para aprovação. O administrador não confere e-mail de ninguém; só vê a situação. Sem confirmação, o banco recusa a aprovação.
- **Esqueci minha senha:** link por e-mail, tela de senha nova e encerramento dos acessos abertos com a senha antiga.
- **Pedir outro link** em `/confirmar`, e aviso no login para quem não confirmou.
- **Auditoria:** "E-mail confirmado" e "Senha redefinida pelo link do e-mail", sem o e-mail do proprietário.

## Cuidados
- A resposta é igual, exista ou não o cadastro. Antirrobô e limite de tentativas valem também aqui.
- Abrir o link não o gasta: só o clique no botão. Senha inválida é recusada antes de gastar o link.
- Confirmar o e-mail não prova que a pessoa é dona do terreno. **Ao aprovar, confira a identidade pelo telefone que a associação já tem**, não só pelo informado no pedido.

## Testes
- Banco (`testes/0019_confirmacao_email.sql`, tudo desfeito, sem alterar usuários do Auth): 11 de 11.
- Telas em navegador, com Supabase e Cloudflare SIMULADOS: 22 de 22 (`tests/acesso`) e 25 de 25 (`tests/cadastro`).
- `tsc` e `next build` ok. As 3 funções do banco conferem com o arquivo.

## Envio real no Preview (23/12/2026)
Feito pelo responsável, com um e-mail verdadeiro e a pessoa fictícia "João Teste de Souza". Envio pelo Gmail do sistema (SMTP próprio no Supabase de testes). Conferido no banco e nos registros:
- Cadastro às 17:09: solicitação pendente, usuário inativo, link enviado em seguida.
- Confirmação pela tela do sistema às 17:10, com "E-mail confirmado" na auditoria, sem o endereço.
- "Esqueci minha senha": link às 17:14 e senha trocada às 17:15, com registro na auditoria.
- Login com a senha nova às 17:16: a senha foi aceita, e o sistema encerrou o acesso na hora, porque a pessoa não foi aprovada. Nenhuma sessão ficou aberta.
- No banco, esse usuário enxerga zero proprietários, terrenos, cobranças, pagamentos, despesas, leituras e contatos.

## Observado no teste
- Depois de confirmar o e-mail, "Ir para o login" abriu o portal do `demo.proprietario`, que continuava logado naquele celular. Não é falha de permissão. Melhoria aprovada e feita em 23/12: ao confirmar o e-mail ou trocar a senha, o acesso aberto naquele aparelho é encerrado, com registro de saída na auditoria. Um link vencido não desconecta ninguém.

## Pendente
- O Supabase avisa que o Gmail é voltado a mensagens pessoais: parte dos e-mails pode cair no spam. Reavaliar antes da produção.
- Não conferido: tentativa de login com a senha antiga depois da troca.
- As duas solicitações fictícias antigas pendentes não têm e-mail confirmado e não podem ser aprovadas. É o esperado.
