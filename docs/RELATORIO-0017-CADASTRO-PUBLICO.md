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
- **Formulário no navegador, com Supabase e Cloudflare SIMULADOS (`tests/cadastro/`):** 24 de 24, incluindo página aberta de uma versão anterior.
- `tsc` e `next build` ok.
- **Falha achada no Preview (23/12) e corrigida:** enviar o formulário de uma página aberta antes de uma nova publicação derrubava a tela com erro técnico. Agora há um aviso com botão para atualizar, em todo o sistema.

## Integração real no Preview (23/12/2026)
Feita pelo responsável, com a pessoa fictícia "Maria Teste da Silva", e conferida no banco de testes:
- E-mail já cadastrado: mesma tela de sucesso, sem criar nada.
- Envio válido: solicitação pendente, usuário inativo e sem vínculo, CPF só em HMAC e final.
- Aprovação sem terreno vinculado: recusada. Com terreno: aprovada, com justificativa na auditoria.
- Login depois da aprovação: entrou no portal. No banco, o acesso dela enxerga só o próprio cadastro e o terreno `TESTE-CAD`.
- Auditoria do fluxo: sem CPF e sem HMAC.
- Login **antes** da aprovação: recusado, conferido depois com outra pessoa fictícia (ver `docs/RELATORIO-0019-EMAILS.md`).

## Limites e pendências
- **Antes de dados reais:** concluir a troca das chaves secretas do Supabase de testes, apagando a chave `default`, que o app não usa.
- Verificação de e-mail e "esqueci minha senha": criadas na 0019; dependem do SMTP configurado no painel. O administrador continua confirmando a identidade por telefone antes de aprovar.
- Não há tela para corrigir o CPF de uma solicitação; a função do banco já existe. Nome e contatos do proprietário: resolvido na 0018.
- Antes da produção: chaves reais do Turnstile, chave HMAC própria da produção guardada com segurança, e texto de privacidade revisado pela associação.
