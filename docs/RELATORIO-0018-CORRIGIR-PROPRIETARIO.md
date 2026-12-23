# Relatório: correção dos dados do proprietário (migração 0018)

Data: 23/12/2026. Ambiente: somente o Supabase de TESTES e a branch `etapa2-telas`. Principal, produção e `main` não foram alterados.

## O que faz
Em **Proprietários › Corrigir dados**, o administrador corrige nome, e-mail de contato e telefone, com justificativa.
- Só o administrador. Os demais perfis não veem o link e são recusados no banco.
- A auditoria guarda o nome anterior e o novo. De e-mail e telefone registra só que mudaram, nunca o conteúdo.
- O e-mail de **login** do portal não muda.
- E-mail ou telefone em branco apaga aquele contato.
- Serve para a mesma pessoa. Venda de terreno continua na troca de proprietário.

A lista de proprietários passou a mostrar e-mail e telefone juntos (só para administrador e tesoureiro). A Auditoria ganhou nomes legíveis para cadastros de proprietário e terreno.

## Testes
- **Banco (`testes/0018_corrigir_proprietario.sql`, tudo desfeito):** 18 de 18.
- **Tela em navegador, com Supabase simulado:** abrir, salvar, mostrar erro do banco e barrar o tesoureiro.
- `tsc` e `next build` ok.

## Limites
- A tela ainda não foi usada com login real no Preview (roteiro, seção 4).
- Trocar o nome por outra pessoa é tecnicamente possível; o controle é o aviso na tela, a justificativa e a auditoria.
