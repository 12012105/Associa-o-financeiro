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
