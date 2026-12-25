# Acesso rápido: lote e PIN

**25/12/2026.** Para proprietários com dificuldade com e-mail e senha. Testado pelo responsável no ambiente de testes e **publicado no sistema oficial** (`f54c888`), com a migração 0024 aplicada nos dois bancos.

## Como usar (administrador)
1. **Proprietários › Dados e acesso rápido.**
2. Escreva a justificativa e toque em **Criar acesso rápido**.
3. Imprima o cartão ou envie pelo WhatsApp. **O PIN só aparece nessa hora.**

| Situação | O que fazer |
|---|---|
| Esqueceu o PIN | **Gerar outro PIN** |
| Travou após 5 erros | Fale com a pessoa e toque em **Destravar** |
| Perdeu o celular | **Desligar** (corta o aparelho na hora) e criar outro |
| Quer passar a usar e-mail | **Desligar** e pedir que faça o cadastro normal |

## Como a pessoa entra
Na tela de login, **Entrar com lote e PIN**. Continua conectada no aparelho dela.

## Segurança
- Vê só o próprio cadastro e as próprias cobranças.
- Trava após 5 erros seguidos, proteção contra robôs e limite de tentativas por hora.
- A resposta é a mesma para lote sem acesso, PIN errado e acesso travado.
- O PIN não fica no banco nem na auditoria: só um código que não permite lê-lo, feito com a `CPF_HMAC_KEY`. Se essa chave for trocada, é preciso gerar PINs novos.
- A conta não tem senha. Só o servidor abre a sessão, depois de o banco aprovar o PIN.
- Um PIN de 4 números é mais fraco que uma senha: por isso não serve para a equipe.

## Testes
Banco: `supabase/etapa2-pendente/testes/0024_acesso_rapido.sql` (24 verificações). Telas: `tests/acesso/rapido.py` (21 de 21). Login de verdade, em Supabase isolado: ensaio do GitHub (15 de 15).
