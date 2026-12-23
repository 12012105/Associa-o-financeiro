# Relatório: importação de terrenos e proprietários (migração 0020)

Data: 23/12/2026. Ambiente: somente o Supabase de TESTES e a branch `etapa2-telas`. Principal, produção e `main` não foram alterados. Nenhum dado real foi usado.

## Como funciona
Em **Cadastros › Importar planilha** (só administrador): baixar o modelo, preencher, escolher o arquivo, conferir e gravar com justificativa.
- O arquivo é lido no navegador; só as colunas conhecidas vão para o servidor. **CPF não é aceito:** uma coluna a mais é ignorada e não é enviada.
- A mesma função do banco confere e grava, usando as funções já existentes das telas.
- **Tudo ou nada:** com qualquer erro, nada é gravado. Até 500 linhas por arquivo.
- **Só cria.** Terreno existente aparece como erro. Proprietário existente, com o mesmo nome, é reaproveitado sem mudar os dados.

## Padrões adotados (podem ser mudados)
- Mesma pessoa = mesmo nome, sem diferenciar maiúsculas. Nome igual com telefone ou e-mail diferente é erro, para não juntar homônimos.
- "Contribuinte" vazio conta como Não, conforme a regra de que cadastrado não é automaticamente contribuinte.
- Mais de um proprietário: uma linha por pessoa, repetindo o código. O primeiro da planilha fica como proprietário principal do terreno.
- Aviso quando a primeira mensalidade ficaria sem responsável, porque ela pertence a quem era dono no mês anterior.

## Testes
- **Postgres local, com as migrações 0001 a 0020 aplicadas do zero e em ordem:** 36 verificações ok (`testes/0020_importar_cadastros.sql`). 500 linhas em 1,5 segundo.
- **Supabase de testes:** função idêntica à do arquivo; versão reduzida do teste, 9 de 9, desfeita ao final.
- **Tela em navegador, com arquivos .xlsx reais e a função real no Postgres local** (`tests/importacao/navegador.py`): 15 de 15. Só o login foi simulado.
- `tsc` e `next build` ok.

## Dependência nova
`read-excel-file` 9.3.32 (versão fixa), usada só no navegador para ler o .xlsx.

## Limites e pendências
- Falta o teste manual no Preview (roteiro, seção 10).
- Não há botão para desfazer uma importação gravada.
- Não importa leituras, saldos iniciais nem valores antigos em aberto. A primeira leitura de cada medidor é lançada na tela de Leituras.
- **Dados reais:** só no banco principal, na implantação, com backup e autorização expressa. Nunca no banco de testes.

## Atualização: importação sem as datas (migração 0021)
Pedido do usuário em 23/12/2026. Essenciais: terreno, nome do proprietário, telefone, água, luz e se contribui. As datas são opcionais.
- **"Proprietário desde" vazio:** o vínculo recebe 2000-01-01, a mesma marca de "sem data" já usada na 0012, e a tela do terreno mostra "Não informada". Efeito: a pessoa responde pelas cobranças desde o início do sistema.
- **"Contribuinte" = Sim sem o mês:** o terreno é cadastrado **sem mensalidade** até o mês ser informado na tela do terreno. A lista fica no aviso e na auditoria.
- Data preenchida e inválida continua sendo erro.
- Testes: `testes/0021_importar_sem_datas.sql` 9 de 9 e `testes/0020_importar_cadastros.sql` 36 de 36 no Postgres local; tela em navegador 17 de 17. No Supabase de testes, função idêntica à do arquivo (md5) e versão reduzida do teste, desfeita ao final.
- Pendência: ainda não há tela para corrigir depois a data de início do proprietário, nem para marcar o mês de vários terrenos de uma vez.

## Contribuintes em lote (migração 0023, 23/12/2026)
Problema relatado: depois da importação real, a lista mostrava todos os terrenos como "não" contribuintes. Causa: os 47 com Sim entraram sem o primeiro mês, e a tela não dizia isso. A planilha do Drive foi comparada de novo e não mudou desde a importação.
- **Lista de terrenos:** mostra "Sim", "Desde mm/aaaa" (mês futuro), "Sim, falta o mês" ou "não", com aviso e filtro próprios.
- **Tela `/terrenos/contribuintes`** (só administrador): vem com os 47 da planilha marcados; dá para marcar ou desmarcar outros, informar o mês e gravar de uma vez, tudo ou nada, com um registro de auditoria por terreno.
- Testes: banco local 9 de 9 (`testes/0023_contribuintes_em_lote.sql`); navegador 24 de 24 (`tests/terrenos/filtro.py`). Função idêntica no Supabase de testes (md5).
- Publicação no oficial depende de autorização.
