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
- Telas em navegador, com Supabase e Cloudflare SIMULADOS: 19 de 19 (`tests/acesso`) e 25 de 25 (`tests/cadastro`).
- `tsc` e `next build` ok. As 3 funções do banco conferem com o arquivo.

## Pendente
- **Envio real:** depende da configuração em `docs/EMAILS-SUPABASE.md`. Até lá, novos cadastros ficam sem o link e não podem ser aprovados.
- As duas solicitações fictícias antigas pendentes não têm e-mail confirmado e não podem ser aprovadas. É o esperado.
