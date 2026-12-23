# Relatório: usuários da equipe (migração 0022)

Data: 23/12/2026. Pedido do usuário: criar e inativar usuários da equipe na tela **Usuários e permissões**. Branch `etapa2-telas` e Supabase de testes. **Ainda não publicado no sistema oficial.**

## Como funciona
- **Novo usuário:** nome, e-mail, função e justificativa. O servidor cria a conta sem senha e mostra um link para a pessoa escolher a própria senha. O administrador envia o link (WhatsApp ou copiar). Não depende de e-mail configurado.
- **Gerar link de senha:** para quem perdeu a senha ou deixou o link vencer. A função `autorizar_link_senha` confere e registra na auditoria antes de o link ser gerado. Só para equipe ativa.
- **Inativar / Reativar:** botão próprio, com justificativa. O acesso cai na hora e o histórico fica.
- **Mudar função:** separado. Na própria linha do administrador não há botões.
- Logins de proprietários ficam numa lista à parte.

## Segurança
- O link vale como senha: uso único, 1 hora (padrão do Supabase). Não vai para log, banco ou auditoria.
- Se a função não puder ser definida, a conta recém-criada é apagada.
- Exige `SUPABASE_SERVICE_ROLE_KEY` no servidor. Sem ela, a tela avisa e não cria nada.
- O e-mail é considerado confirmado porque quem cadastra é o administrador: digitar com atenção.

## Testes
- Banco local: 12 de 12 (`testes/0022_link_senha_equipe.sql`), incluindo o tesoureiro inativado perder leitura e gravação na hora.
- Navegador, com Supabase simulado: 18 de 18, e 1 de 1 sem a chave (`tests/usuarios/equipe.py`).
- Supabase de testes: função idêntica à do arquivo (md5) e permissões conferidas.
- **Não conferido:** criação de uma conta real com login no Preview.

## Para publicar no oficial
1. Usuário cadastra `SUPABASE_SERVICE_ROLE_KEY` do banco principal, só em Production, na Vercel.
2. Com autorização: migração 0022 no principal e avanço da `main`.
