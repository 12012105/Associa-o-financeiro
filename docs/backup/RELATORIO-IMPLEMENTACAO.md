# Relatório da ordem de serviço: backup e restauração

24/12/2026. Branch `etapa2-telas`. **Construído e testado com dados fictícios. Não ativo.** `main`, produção e banco principal não foram alterados. Nenhum dado real foi usado.

## 1. O que foi implementado
Backup criptografado do banco, usuários, arquivos e código, com cópia no Cloudflare R2 e no Google Drive; restauração automática de conferência em toda execução; retenção; vigia; aviso de falha; simulado de restauração. Descrição em `BACKUP-E-RECUPERACAO.md`.

## 2. Arquivos
- `backup/estancia_backup.py`, `backup/sql/{estrutura,conferencias}.sql`, `backup/banco_descartavel.sh`, `backup/avisar.sh`, `backup/ferramentas/gerador-de-chaves.html`
- `tests/backup/` (dados fictícios e testes), `docs/backup/`
- Modificado: `.gitignore`. Nenhum arquivo do sistema mudou.

## 3. Rotinas
`backup-diario`, `backup-semanal`, `backup-mensal`, `backup-executar` (comum às três), `backup-vigia`, `backup-simulado` (restauração manual) e `backup-ensaio` (testes a cada mudança).

## 4. Secrets a cadastrar pelo responsável
Lista e passo a passo na seção 3 do guia. Nenhum foi cadastrado.

## 5. Serviços que exigem autorização
Cloudflare R2 (conta e, possivelmente, cartão), Google Cloud com a conta sistema.estanciadalagoa@gmail.com, GitHub (variáveis, secrets e ida para a `main`).

## 6. Custos
Previsto US$ 0 no volume atual. Limites na seção 7 do guia.

## 7. Resultado dos testes
| Pedido | Resultado |
|---|---|
| Backup manual, com restauração conferida | Aprovado, em Supabase real isolado |
| Hashes | Conferidos após reler as duas cópias |
| Falha de conexão e falha de envio | Detectadas; nada é apagado |
| Aviso de falha | Testado no GitHub: abre, não repete, encerra |
| Retenção | Apaga só o vencido; mantém o mínimo; suspende em falha |
| Arquivo corrompido, chave errada, destino proibido | Recusados |
| Auditoria antiga adulterada | Detectada |
| Registro público | Sem dados pessoais nem segredos |

Total: **37 de 37** (PostgreSQL 16 local e 17 no GitHub) e **10 de 10** no ciclo com Supabase. O R2 foi imitado por um servidor compatível e o Drive, por uma pasta.

## 8. Resultado da restauração
Em Supabase novo, a partir da cópia "Drive" e com a chave de emergência: registros, estrutura, permissões, saldos e auditoria idênticos; login com a mesma senha para administrador, tesoureiro e proprietário; anônimo não lê nada; proprietário vê só o que é dele; arquivos iguais; o sistema continua registrando auditoria sem repetir número.

**Problema encontrado e corrigido:** um projeto Supabase novo dá acesso amplo a toda tabela criada. Sem tratamento, o banco restaurado ficaria mais aberto que o original. A restauração agora retira esse padrão antes, e a conferência compara as permissões.

## 9. Critérios de aprovação
- [ ] Backup automático funcionando: depende da `main`
- [ ] Cópia no Google Drive real: depende das credenciais
- [ ] Cópia no R2 real: depende das credenciais
- [x] Criptografia
- [x] Hashes conferidos
- [x] Retenção
- [x] Relatórios
- [x] Avisos de falha
- [x] Restauração em ambiente isolado
- [x] Banco restaurado com integridade
- [x] Autenticação e arquivos verificados (dados fictícios)
- [x] Documentação

**A ordem de serviço ainda não está concluída.** Outras pendências: uso das telas do sistema ligadas ao banco restaurado (testado só pela API) e tempo de recuperação com o banco oficial.

## 10. Para ativar
1. Chaves, R2, Drive e GitHub (seção 3 do guia), com `BACKUP_AMBIENTE=testes`.
2. Com autorização, levar para a `main`, ligar `BACKUP_ATIVO=sim` e rodar um backup do banco de testes.
3. Fazer o simulado com essa cópia.
4. Com nova autorização, cadastrar o ambiente `backup-producao`, trocar para `producao`, rodar e fazer o simulado.

## Página de privacidade (24/12/2026)
Para publicar o aplicativo que envia a cópia ao Google Drive, o Google pede uma página inicial e uma política de privacidade públicas. Criada `/privacidade`, aberta sem login, com link no login e no cadastro. Teste: `tests/paginas_publicas.py` (7 de 7, Supabase simulado). O texto ainda deve ser revisado pela associação. Fora da `main` e da produção até autorização.

## Correção das portas do banco descartável (24/12/2026)
No ensaio do commit `a219473`, um dos testes nem começou: a porta 55322 já estava ocupada na máquina do GitHub. Ela ficava na faixa que o Linux usa ao acaso (32768 a 60999), então o backup diário poderia falhar de vez em quando. As portas passaram para 15322, 16322, 17322 e 18322.

## Primeira execução com o banco de testes na nuvem (24/12/2026, 21:56)
A conexão e a exportação funcionaram; a restauração de conferência falhou e nada foi enviado ao Drive. Causa: a tabela `storage.buckets` da nuvem tem três colunas que o banco descartável ainda não tem. Correção: colunas de `auth` e `storage` vazias em todas as linhas deixam de ser exigidas no destino. Se uma coluna nova tiver conteúdo, o backup falha e diz qual é, para nada se perder em silêncio. O ensaio passou a imitar a nuvem nesse ponto.

## Backup ativado (24/12/2026, 23:08)
- **Banco de testes:** aprovado e enviado ao Drive. Simulado de restauração a partir do Drive aprovado, com a chave de emergência. A chave principal ainda não foi testada.
- **Client secret do Google** trocado e o antigo desativado; o backup passou só com o novo.
- **Banco oficial:** ligado pelo responsável (`BACKUP_AMBIENTE=producao`). Primeira cópia `estancia_20261225T020718Z_diario_e2c0df77` aprovada: restaurada num banco descartável, idêntica à origem, criptografada, enviada ao Drive e relida.
- **Pendências:** segunda cópia independente (R2 ou pendrive mensal), teste da chave principal e simulado com a cópia do banco oficial, que depende de nova autorização.
