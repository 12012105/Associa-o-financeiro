# Configuração dos e-mails no Supabase (banco de TESTES)

Quem configura é o responsável, no painel. A senha de app do Gmail vai **só** no painel: nunca no chat, no GitHub ou na Vercel.

## 1. Endereço do sistema: Authentication › URL Configuration
**Site URL:** `https://associa-o-financeiro-256h-git-etapa2-telas-associacao-estancia.vercel.app` (sem barra no final)

## 2. Envio: Authentication › Emails › SMTP Settings
| Campo | Valor |
|---|---|
| Enable custom SMTP | ligado |
| Sender email | o Gmail do sistema |
| Sender name | Associação Estância da Lagoa |
| Host | `smtp.gmail.com` |
| Port | `465` |
| Username | o mesmo Gmail |
| Password | senha de app de 16 letras, sem espaços |

## 3. Modelos: Authentication › Emails › Templates
### Confirm sign up
Assunto: `Confirme seu e-mail - Associação Estância da Lagoa`

```html
<h2>Confirme seu e-mail</h2>
<p>Recebemos um pedido de cadastro no portal da Associação Estância da Lagoa com este e-mail.</p>
<p><a href="{{ .SiteURL }}/confirmar?token_hash={{ .TokenHash }}&type=email">Confirmar meu e-mail</a></p>
<p>Depois da confirmação, a administração confere seus dados e libera o acesso.</p>
<p>Se não foi você que pediu, <b>não clique</b> e ignore esta mensagem.</p>
```

### Reset password
Assunto: `Criar nova senha - Associação Estância da Lagoa`

```html
<h2>Criar nova senha</h2>
<p>Recebemos um pedido para trocar a senha do seu acesso ao portal da Associação Estância da Lagoa.</p>
<p><a href="{{ .SiteURL }}/nova-senha?token_hash={{ .TokenHash }}&type=recovery">Criar nova senha</a></p>
<p>Se não foi você que pediu, ignore esta mensagem. Sua senha continua a mesma.</p>
```

Os links precisam ser exatamente estes: o padrão do Supabase não abre as telas do sistema.
"Confirm email" continua **ligado** e "Allow new users to sign up" continua **desligado**.

## Sistema oficial
Mesma configuração no projeto oficial, com **Site URL** `https://estanciadalagoa.vercel.app`. Depois de salvar, atualize a página para confirmar: com o Site URL padrão (`http://localhost:3000`), o link do e-mail não abre.
