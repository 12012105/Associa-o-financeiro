# Relatório: cadastro público real (M2, migração 0017)

Data: 23/12/2026. Ambiente: somente o Supabase de TESTES e a branch `etapa2-telas`. Principal, produção e `main` não foram alterados.

## Como funciona
1. O proprietário informa nome, CPF, telefone, terreno, e-mail e cria a senha em `/cadastro`.
2. O servidor valida os dados, o antirrobô e o limite de tentativas.
3. É criado um usuário **inativo**, sem acesso a nada, e uma solicitação **pendente**.
4. O administrador confere, vincula ao proprietário e aprova, ou rejeita com motivo. Só então o acesso funciona.

O cadastro público do Supabase Auth continua **desligado**: quem cria o usuário é o servidor do app.

## Proteções
- **CPF:** gravado só como HMAC-SHA256 (chave no servidor) e os 4 últimos dígitos. Formato: `HMAC(chave, "cpf:" + 11 dígitos)`, versão de chave 1.
- **Sem revelar cadastros:** e-mail já usado ou CPF com solicitação aberta recebem a mesma tela de sucesso.
- **Antirrobô:** Cloudflare Turnstile. Fora da produção, sem chaves próprias, usa as chaves públicas de teste da Cloudflare, que **sempre aprovam**. Em produção, sem chaves reais, o formulário fica fechado.
- **Limite (0017):** 20 envios por hora por endereço e 100 por hora no total. Guarda só um código derivado do IP, por até 24 horas ou até o próximo envio.
- **Segredos:** módulos `server-only`; busca nos arquivos do navegador não encontrou nenhum. Sem as variáveis, o formulário fica fechado.
- Se a solicitação falhar, o usuário recém-criado é apagado.

## Testes
- **Banco (tudo desfeito):** anônimo e logado não executam a função do limite; a chave de servidor não lê a tabela; limite de 20 e de 100; linhas antigas apagadas.
- **Formulário no navegador, com Supabase e Cloudflare SIMULADOS (`tests/cadastro/`):** 22 de 22.
- `tsc` e `next build` ok.

## Ainda não provado
- **Integração real no Preview:** depende das variáveis `SUPABASE_SERVICE_ROLE_KEY` e `CPF_HMAC_KEY` no escopo certo (Preview, branch `etapa2-telas`). Em 23/12 elas estavam em Production. Teste: roteiro, seção 8.

## Limites e pendências
- **O e-mail não é verificado**, porque ainda não há SMTP. O administrador deve confirmar a identidade pelo telefone antes de aprovar.
- **Não há "esqueci minha senha"** até existir o SMTP.
- Não há tela para o administrador corrigir CPF, nome ou contato de uma solicitação. Para erro de CPF, a função do banco já existe.
- Antes da produção: chaves reais do Turnstile, chave HMAC própria da produção guardada com segurança, e texto de privacidade revisado pela associação.
