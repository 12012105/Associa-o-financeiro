# Backup e recuperação

Sistema financeiro da Associação Estância da Lagoa. Código em `backup/`, rotinas em `.github/workflows/backup-*.yml`, testes em `tests/backup/`.

> **Situação:** construído e testado com dados fictícios na branch `etapa2-telas`. **Não está ativo.** Só passa a rodar depois da autorização do responsável, da ida para a `main` e do cadastro das credenciais (seção 3).

## 1. Arquitetura

```
Supabase (só leitura) ─► GitHub Actions ─► Cloudflare R2   (cópia 1)
                          │  copia            Google Drive  (cópia 2: sistema.estanciadalagoa@gmail.com)
                          │  restaura num Supabase descartável e compara
                          │  criptografa e confere SHA-256
                          └► relatório e aviso de falha (Issue do GitHub, que manda e-mail)
```

Em cada execução:
1. Abre uma transação **somente leitura** e tira um retrato único do banco. Tudo sai do mesmo instante.
2. Exporta estrutura, dados, usuários e arquivos do Storage.
3. Confere se a auditoria antiga continua idêntica à da última cópia.
4. **Restaura num Supabase vazio** dentro da própria execução e compara tabela por tabela: quantidade, conteúdo, estrutura, permissões, saldos e auditoria. Se algo diferir, descarta e avisa.
5. Criptografa cada componente para **duas** chaves.
6. Envia aos dois destinos, baixa de volta e confere o SHA-256. O manifesto vai por último: **sem manifesto, o conjunto não vale**.
7. Só então aplica a retenção.

### O que é copiado
| Componente | Conteúdo |
|---|---|
| `banco` | Esquema `public` inteiro (tabelas, dados, índices, vínculos, funções, gatilhos, RLS, permissões), histórico de migrações, gatilhos e políticas nossos em `auth` e `storage`, e a ficha de conferência |
| `autenticacao` | `auth.users` (com a senha embaralhada), `auth.identities`, fatores de verificação e histórico de autenticação; lista de baldes |
| `storage` | Todos os arquivos, com nome, tipo e SHA-256. Hoje o sistema não tem nenhum |
| `migracoes` | Arquivos SQL, documentação e o repositório completo com histórico |

**Não entram:** sessões abertas, códigos temporários e qualquer chave ou senha de serviço.

### Pastas (iguais no R2 e no Drive)
```
ASSOCIACAO_ESTANCIA_DA_LAGOA/
  01_PRODUCAO/{BANCO_DE_DADOS,AUTENTICACAO,ARQUIVOS_STORAGE,MIGRACOES}/   última cópia aprovada, para acesso rápido
  02_TESTES/                 mesma organização, para o banco de testes
  03_BACKUPS_DIARIOS/  04_BACKUPS_SEMANAIS/  05_BACKUPS_MENSAIS/
  06_RESTAURACOES_TESTES/  07_RELATORIOS/
```
As pastas nascem quando recebem o primeiro arquivo. Cada backup fica numa pasta com seu identificador, por exemplo `estancia_20270105T061712Z_diario_3f9a1c02`. O `manifesto.json` traz projeto de origem, data, tipo, versão do esquema, resultado da verificação e SHA-256.

### Frequência e retenção
| Tipo | Quando (Brasília) | Guarda | Nunca menos que |
|---|---|---|---|
| Diário | 03:17 | 30 dias | 7 conjuntos |
| Semanal | domingo, 04:37 | 12 semanas | 4 |
| Mensal | dia 1, 05:47 | 12 meses | 3 |

A exclusão só acontece se o backup do momento estiver aprovado **nos dois destinos**, e só alcança conjuntos vencidos. Falha ou suspeita na auditoria suspende tudo.

**A história completa vai em toda cópia.** O sistema não apaga lançamentos nem auditoria, então a cópia de hoje contém tudo desde o primeiro dia. Guardar cópias por 12 meses serve para voltar atrás de um erro percebido tarde.

## 2. Segurança
- O repositório é **público**, e o registro das execuções também. Por isso o programa mostra só etapas e situações. O detalhe técnico vai criptografado, junto do relatório.
- As credenciais ficam em ambientes separados do GitHub: `backup-testes`, `backup-producao` e `backup-restauracao`.
- O programa **recusa** restaurar no banco principal, em banco com dados e em destino igual à origem.
- Duas execuções nunca rodam ao mesmo tempo.
- Qualquer uma das duas chaves abre o backup. Perder uma não perde nada. **Perder as duas torna os backups inúteis.**

## 3. Configuração

### 3.1 Chaves de criptografia
1. Abra **gerador de chaves do backup.html** num computador, clique em gerar e **imprima**.
2. Principal: com o responsável. Emergência: com a segunda pessoa, em outro endereço.
3. Copie só as **públicas** para a variável `AGE_RECIPIENTS`.

Alternativa: `age-keygen`, do programa livre [age](https://github.com/FiloSottile/age).

### 3.2 Cloudflare R2
1. Em [dash.cloudflare.com](https://dash.cloudflare.com), abra **R2** e crie o balde `estancia-backup`, **sem** acesso público.
2. Em **Manage R2 API Tokens**, crie um token **Object Read & Write**, limitado a esse balde.
3. Guarde Access Key ID, Secret Access Key e o endereço S3 (`https://<conta>.r2.cloudflarestorage.com`).
4. Em **Settings › Bucket lock rules**, crie três regras contra exclusão, um pouco menores que a retenção:

| Prefixo | Prazo |
|---|---|
| `ASSOCIACAO_ESTANCIA_DA_LAGOA/03_BACKUPS_DIARIOS/` | 29 dias |
| `ASSOCIACAO_ESTANCIA_DA_LAGOA/04_BACKUPS_SEMANAIS/` | 80 dias |
| `ASSOCIACAO_ESTANCIA_DA_LAGOA/05_BACKUPS_MENSAIS/` | 360 dias |

A trava impede a rotina, ou quem roubar o token, de apagar. Quem administra a conta Cloudflare ainda consegue remover a regra.

### 3.3 Google Drive (sistema.estanciadalagoa@gmail.com)
1. Em [console.cloud.google.com](https://console.cloud.google.com), com essa conta, crie o projeto `estancia-backup` e ative a **Google Drive API**.
2. Em **Google Auth Platform**, configure o app como **Externo**, com o escopo `.../auth/drive.file`, e **publique** (situação "Em produção"). **Se ficar em "Teste", a autorização vence em 7 dias e o backup para.**
3. Crie um cliente OAuth do tipo **Aplicativo da Web**, com o URI de redirecionamento `https://developers.google.com/oauthplayground`.
4. Abra o [OAuth Playground](https://developers.google.com/oauthplayground). Na engrenagem, marque **Use your own OAuth credentials** e informe o cliente e o segredo.
5. No campo de escopo, digite `https://www.googleapis.com/auth/drive.file`, autorize com a conta do backup e troque o código pelos tokens. Guarde o **Refresh token**.

Com esse escopo, a rotina só enxerga os arquivos que ela mesma criou.

### 3.4 Banco
No Supabase: **Connect › Session pooler** (porta 5432), acrescentando `?sslmode=require`. A conexão direta não serve, porque o GitHub não usa IPv6.

### 3.5 GitHub (Settings)
**Variáveis do repositório**
| Nome | Valor |
|---|---|
| `BACKUP_ATIVO` | `sim` liga as rotinas. Sem ela, nada roda |
| `BACKUP_AMBIENTE` | `testes` no começo; depois `producao` |
| `AGE_RECIPIENTS` | As duas chaves públicas, separadas por espaço |
| `BACKUP_DESTINO_UNICO` | `sim` permite rodar só com o Google Drive, enquanto o R2 não existe |

**Secrets.** Os do R2 e do Drive podem ser do repositório. `BACKUP_DB_URL` fica em cada ambiente (`backup-testes` e `backup-producao`), para os bancos nunca se misturarem
| Nome | O que é |
|---|---|
| `BACKUP_DB_URL` | Endereço da seção 3.4, do banco daquele ambiente |
| `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Seção 3.2 |
| `DRIVE_CLIENT_ID`, `DRIVE_CLIENT_SECRET`, `DRIVE_REFRESH_TOKEN` | Seção 3.3 |
| `BACKUP_SUPABASE_URL`, `BACKUP_SUPABASE_SERVICE_KEY` | Só quando houver arquivos no Storage |

O ambiente `backup-restauracao` recebe, **só durante um simulado**, `AGE_CHAVE_PRIVADA`. Exija aprovação manual nesse ambiente e apague a chave no fim.

## 4. Uso no dia a dia
- **Backup manual:** GitHub › Actions › *Backup diário* › **Run workflow**. Faça depois de cada fechamento.
- **Relatórios:** pasta `07_RELATORIOS`. O `.md` é legível; o `.log.age` é técnico e criptografado.
- **Avisos:** uma falha abre uma Issue. A rotina *Vigia* avisa se passar de 30 horas sem backup aprovado em qualquer destino.
- **Conferir à mão:** baixe a pasta do backup e rode `sha256sum -c SHA256SUMS`.
- **Simulado:** Actions › *Simulado de restauração*. Faça a cada 6 meses.

## 5. Recuperação de emergência

**Não restaure para corrigir um lançamento errado:** use estorno ou correção no sistema. Se o defeito for só nas telas, volte a publicação anterior na Vercel.

- [ ] 1. Avisar a equipe e parar os lançamentos. Anotar a hora.
- [ ] 2. Se o banco antigo abrir, rodar um backup manual.
- [ ] 3. Escolher o backup aprovado anterior ao problema, no R2 ou no Drive.
- [ ] 4. Criar um projeto **novo** no Supabase, com a mesma versão do PostgreSQL. No plano gratuito cabem dois ativos: pausar o de testes.
- [ ] 5. Num computador com PostgreSQL 17, age, rclone e Python, configurar `RESTAURA_DB_URL` (projeto novo) e os destinos, e rodar:
  ```
  python backup/estancia_backup.py restaurar --id ultimo --de r2 --ambiente producao --chave chave.txt --confirmo BANCO-ISOLADO
  ```
- [ ] 6. Continuar só se o resultado for **aprovado**. O programa compara registros, vínculos, saldos, permissões e auditoria.
- [ ] 7. Refazer no Supabase o que não vai no backup: endereço do site, e-mail de envio, modelos de mensagem e cadastro público desligado (`docs/EMAILS-SUPABASE.md`).
- [ ] 8. Atualizar na Vercel `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`. **`CPF_HMAC_KEY` tem de ser a mesma de antes.** Publicar.
- [ ] 9. Testar a entrada de um administrador, um tesoureiro e um proprietário. As senhas são as mesmas.
- [ ] 10. Relançar o que foi feito depois da cópia, pelos recibos e extrato.
- [ ] 11. Apontar o backup para o projeto novo e rodar um.
- [ ] 12. Guardar o projeto antigo por 90 dias. Registrar o que houve.

### Usuários depois de restaurar
Voltam com o mesmo código, a mesma senha, a mesma função e os mesmos vínculos. Todos precisam entrar de novo. Links de senha enviados antes deixam de valer.

## 6. Guardar fora do GitHub
| Item | Se perder |
|---|---|
| Chaves secretas (principal e emergência) | As duas: **backups inúteis** |
| `CPF_HMAC_KEY` do oficial | **CPFs deixam de ser reconhecidos.** Não está em nenhum backup, de propósito |
| Acesso às contas GitHub, Cloudflare, Google, Supabase e Vercel, com códigos de recuperação | Pode perder a conta |

### Trocar uma chave
Gere um novo par, atualize `AGE_RECIPIENTS` e rode um backup. **Guarde as chaves antigas** até o último backup feito com elas vencer (12 meses).

## 7. Custos (consultados em 24/12/2026)
| Serviço | Gratuito | Uso estimado |
|---|---|---|
| GitHub Actions | Sem limite de minutos em repositório público | ~35 execuções por mês |
| Cloudflare R2 | 10 GB, 1 milhão de gravações e 10 milhões de leituras por mês; sem cobrança de saída | Menos de 1 GB e poucas mil operações |
| Google Drive | 15 GB, somados ao Gmail da conta | Menos de 1 GB |

Acima de 10 GB, o R2 cobra cerca de US$ 0,02 por GB ao mês. **A Cloudflare pode pedir um cartão para ativar o R2, mesmo no gratuito.** Se o repositório virar privado, o GitHub passa a contar 2.000 minutos por mês.

## 8. Limitações
- **Pode-se perder até 24 horas de lançamentos**, o intervalo entre cópias diárias.
- Agendamento só funciona na `main`, pode atrasar e pode pular em horário de pico. Por isso existe a vigia.
- O GitHub desliga agendamentos de repositório público parado há 60 dias. A vigia tenta mantê-los ligados; confira uma vez por mês.
- Se o GitHub inteiro parar, não há backup nem aviso.
- Durante alguns minutos, os dados passam por uma máquina temporária do GitHub.
- O Drive não tem trava contra exclusão. O R2 tem. **Só com o Drive, a associação fica com uma única cópia:** quem entrar na conta apaga tudo. Nesse caso, copie todo mês a pasta de um backup para um pendrive.
- Configurações do painel do Supabase e da Vercel não vão no backup: estão descritas aqui.
- Mudar o nome ou o tipo de uma coluna da auditoria dispara o alerta de adulteração uma vez.
