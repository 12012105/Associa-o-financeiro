# Relatório: implantação no sistema oficial

Data: 23/12/2026. Autorizada pelo responsável no chat ("já aprovar as telas e já colocar o sistema pra rodar"). Substitui os avisos de "só no banco de testes" dos documentos anteriores para as migrações 0002 a 0021.

## O que foi feito
1. **Ensaio** num Postgres local com a mesma situação do principal (0001 e um administrador): 0002 a 0021 sem erro; planilha real importada e desfeita.
2. **Backup** no próprio banco principal, no esquema fechado `backup_20261223` (perfis, auditoria e definições). Não havia dados financeiros.
3. **Migrações** no principal: 0002 sozinha; 0003 a 0021 numa única transação, lidas do commit `111b257` com conferência de SHA-256. A extensão `http`, usada só para isso, foi removida.
4. **Publicação:** `main` avançou, sem forçar, de `3239727` para `111b257`. Produção READY.

## Conferência
- 67 funções iguais às do repositório. Colunas, políticas, privilégios de tabelas e gatilhos iguais aos do banco de testes. As permissões da `service_role` em algumas funções internas são mais restritas no principal; o sistema não as usa.
- Administrador preservado e ativo. Nenhum proprietário ou terreno cadastrado ainda.
- Páginas `/login` e `/cadastro` respondem; `/importar` sem login volta ao login; nenhum erro registrado.
- **Não conferido:** login real do administrador na versão nova.

## Pendente
- Importação dos dados reais, pelo administrador, na tela.
- Cadastro público e "Esqueci minha senha": aparecem como indisponíveis até configurar, em Production na Vercel, `SUPABASE_SERVICE_ROLE_KEY`, `CPF_HMAC_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY`, e os e-mails no Supabase principal (`EMAILS-SUPABASE.md`, com o endereço oficial).
- Valores de mensalidade, água e energia, mês inicial dos contribuintes, leituras iniciais e saldo inicial.
- Rotina de backup: o plano Free do Supabase não faz backup automático.

## Como voltar
Na Vercel, promover a publicação anterior (`3239727`). O banco novo mantém as tabelas da versão antiga; o esquema de backup guarda o estado anterior.

## Depois da implantação (23/12/2026)
- **Importação real concluída** às 19:02 pelo administrador: 86 terrenos, 75 proprietários, 24 hidrômetros, 19 medidores de energia. Conferida com a planilha, terreno por terreno, sem diferenças. O login do administrador na versão nova ficou confirmado.
- **Filtro na tela Terrenos:** busca por lote ou nome, letra do lote e situação (água, luz, contribuintes, sem proprietário). Lista em ordem de letra e número.
- **Correção:** a faixa "Ambiente de testes · dados fictícios" e a frase do relatório eram fixas e apareciam também no sistema oficial. Agora só aparecem fora da produção.
- Testes: `tests/terrenos/filtro.py`, 17 de 17 como teste e 17 de 17 como oficial. Sem mudança no banco.
- Estas mudanças estão na `etapa2-telas`; a publicação na `main` depende de autorização.

## Endereço oficial (23/12/2026)
A pedido do usuário, o domínio `estanciadalagoa.vercel.app` foi adicionado ao projeto na Vercel e já abre o sistema oficial. O endereço anterior continua funcionando. O nome do projeto não mudou, para não alterar os endereços de Preview. Usar o endereço novo no Turnstile e no "Site URL" do Supabase principal. Quem estava logado no endereço antigo precisa entrar de novo no novo.

## Aplicativo e cadastro dos proprietários no oficial (25/12/2026)
- **Aplicativo instalável** publicado (`9952108`), sem mudança no banco.
- **Cadastro público e "Esqueci minha senha" ligados.** Cloudflare Turnstile, `CPF_HMAC_KEY` e SMTP do Gmail configurados pelo responsável.
- **Primeiro cadastro real** recebido, com e-mail confirmado, aprovado e vinculado a um proprietário.
- **Achado:** a primeira confirmação levou a `localhost:3000`, porque o Site URL e os modelos de e-mail ainda eram os padrões do Supabase. O responsável informou a correção.
- **A conferir antes de divulgar:** link do "Esqueci minha senha" com os modelos novos; chave do CPF do papel igual à do sistema; entrada do proprietário aprovado no portal. Os e-mails têm caído no spam.

## Troca de senha mais simples (25/12/2026, publicada em `f54c888`)
- **Pedido do responsável:** se a senha fosse recusada, o link se perdia. Acontecia quando a senha nova era igual à atual ou fraca: o Supabase só avisa depois de usar o link.
- **Agora** a pessoa corrige na mesma tela, ou abre o mesmo link de novo no mesmo aparelho, por até 30 minutos. A autorização fica num cookie protegido, só dessa página, apagado depois da troca.
- As regras aparecem na tela e são marcadas enquanto a pessoa digita, com opção de mostrar a senha. Vale também para o cadastro.
- **Testes:** `tests/acesso/simulado.py` 33 de 33; `tests/cadastro/simulado.py` 25 de 25.
- **Conferido no oficial:** o link do e-mail abre a tela certa. O backup automático de 25/12 foi aprovado.
- **Tamanho da senha, escolhido pelo responsável:** 8 caracteres para proprietários e 10 para a equipe, sempre com letra e número. As senhas já criadas continuam valendo.
