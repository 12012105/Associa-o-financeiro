# Revisão final de funcionamento e segurança — Etapa 3

Data: 22/12/2026 · Ambiente: Supabase de TESTES (`uydymhriybxrgdthrekx`) e Preview da branch `etapa2-telas`. Dados fictícios. Principal e `main` não foram tocados.

## O que foi testado
Todos os testes de banco rodaram simulando cada perfil e foram desfeitos ao final (nenhum dado de teste novo ficou gravado).

| # | Área | Como |
|---|---|---|
| 1 | Perfis (admin, tesoureiro, consulta, auditor, leitor, proprietário) | leitura de 19 tabelas e chamada de 20 funções de gravação por perfil |
| 2 | Proteção dos dados | gravação direta em tabelas e em `audit_log`; contatos; isolamento do proprietário |
| 3 | Proprietários e solicitações | funções de cadastro, aprovação, rejeição, reabertura, acesso ao portal |
| 4 | Leituras e fechamento | leitura menor que a anterior, correção, fechamento com pendência, leitura após fechar |
| 5 | Cobranças | fórmulas de água e energia, acúmulo de meses sem leitura, duplicidade, responsáveis, regra de transferência |
| 6 | Pagamentos | informe, duplicado, de outro proprietário, rejeição sem/com motivo, novo informe, confirmação, após quitada, desfazer |
| 7 | Despesas | lançar, aprovar, rejeitar com motivo, reenviar, editar aprovada, aprovar a própria, estornar, estorno duplo |
| 8 | Relatórios / PDF | revisão do código e do build; PDF por impressão do navegador |
| 9 | Portal | consultas do proprietário e "ver como" (revisão de código e RLS) |
| 10 | Auditoria | 24 registros gerados na bateria, conteúdo e tela |
| + | Consultas das telas | todas as colunas e relações usadas existem; guarda de acesso em todas as páginas |
| + | Advisors do Supabase | segurança e desempenho |

## O que funcionou
- **Permissões:** nenhum perfil leu ou gravou além do que as regras permitem. Leitor vê só medidores, leituras e competências; consulta e auditor leem mas não gravam; contatos só para admin e tesoureiro; auditoria só para admin e auditor; proprietário vê só as próprias cobranças e terrenos.
- **Gravação direta negada** para todos os perfis nas tabelas financeiras e em `audit_log` (imutável). **CORREÇÃO (23/12/2026):** nesta revisão, o administrador ainda podia gravar direto em algumas colunas de `owners`, `owner_contacts`, `lots`, `access_requests` e `profiles` (com auditoria por gatilho). Fechado no banco de testes pela migração `0015`; ver `docs/RELATORIO-0015-GRAVACAO-DIRETA.md`.
- **Leituras:** menor que a anterior é recusada; correção só pelo autor ou admin; após o fechamento é recusada.
- **Fechamento:** com pendência exige confirmação; leitor não fecha; sem duplicidade; todas as cobranças têm responsável.
- **Fórmulas:** água (R$ 60 + R$ 8 por 1.000 L excedentes, franquia × meses) e energia (kWh × tarifa) conferem em todas as cobranças geradas; meses sem leitura acumulam (ex.: 2 meses, 9.500 L = R$ 120).
- **Transferência:** mensalidade do mês da transferência fica com o dono anterior e o novo paga a partir do mês seguinte; histórico preservado; só o admin transfere.
- **Pagamentos:** todas as regras (informe só da própria cobrança, sem duplicar, rejeição com motivo, nova tentativa, confirmação quita, nada após quitada, só admin desfaz com justificativa, histórico preservado).
- **Despesas:** todas as regras (admin não decide a própria, aprovada não se edita, estorno com justificativa, uma vez só).
- **Auditoria:** cada operação gera registro com autor, data e justificativa; e-mails e CPF ficam mascarados para o auditor.
- Validações do banco recusam valores negativos/zero, vigência em mês fechado, terreno duplicado.

## O que apresentou problemas
| # | Problema | Gravidade |
|---|---|---|
| P1 | Era possível abrir uma competência pulando meses (ex.: abrir junho logo após janeiro), deixando meses sem cobrança | alta |
| P2 | A tela de Auditoria não mostrava a justificativa e exibia os códigos técnicos das ações novas | média |
| P3 | Erros do banco (valor inválido, duplicidade) apareciam em texto técnico | baixa |
| P4 | Datas com hora (solicitações, conferência) podiam aparecer com um dia de diferença | baixa |
| P5 | "Situação por terreno" do proprietário mostrava "Quitada" para quem só estava em dia | baixa |
| P6 | Mensagem do portal confusa quando o acesso não está liberado | baixa |

## O que foi corrigido (branch `etapa2-telas`)
- P1: migração `0013_competencia_sequencial.sql` (aplicada **só no teste**): a próxima competência tem de ser o mês seguinte à última. Testado: pular é recusado, o mês seguinte abre.
- P2: Auditoria mostra nomes legíveis das ações e a justificativa de cada registro.
- P3 a P6: mensagens amigáveis, data no horário de Brasília, rótulos "Em dia"/"Com atraso", texto do portal.

## Limitações desta revisão
- **Telas via navegador com login não foram exercitadas por mim**: não tenho as senhas de teste. A cobertura é de banco (por perfil), código das telas e build. O percurso visual com cada login precisa ser feito por você no Preview (roteiro abaixo).
- **PDF:** os 6 relatórios são imprimíveis e salvam como PDF pelo navegador ("Imprimir / salvar PDF"). Não há geração de PDF no servidor nem cabeçalho oficial da associação.
- Cadastro público (`/cadastro`) é só demonstração: não grava nada.

## Roteiro rápido para você no Preview
1. Admin: Terrenos → abrir um terreno; Fechamento do mês → prévia; Valores; Despesas (aprovar uma).
2. Leitor: só Leituras; tentar `/cobrancas` deve voltar ao painel/leituras.
3. Tesoureiro: Pagamentos (rejeitar sem motivo deve recusar); Valores (tarifa).
4. Consulta e Auditor: nenhum botão de gravação; auditor vê Auditoria.
5. Proprietário (`demo.proprietario@exemplo.invalid`): Cobranças → "Informei o pagamento"; depois o tesoureiro confirma.
6. Relatórios → Imprimir / salvar PDF.

## O que ainda falta antes do uso real
**Obrigatório**
1. Aplicar 0002 a 0017 no Supabase principal, **com sua autorização expressa**, em ordem e com backup (hoje o principal só tem a Etapa 1).
2. Cadastro público real com CPF criptografado (HMAC no servidor), antispam (Turnstile) e limite de tentativas; configurar `SUPABASE_SERVICE_ROLE_KEY` e `CPF_HMAC_KEY` no Vercel (segredos só no servidor).
3. E-mail (SMTP próprio) para confirmação e recuperação de senha.
4. Ativar proteção contra senhas vazadas no Auth (alerta do Supabase) e confirmar que o cadastro público do Auth está fechado no principal.
5. Carga real: proprietários, terrenos (com proprietários e datas), contribuintes, medidores com a leitura de referência, parâmetros, tarifa, feriados locais.
6. Dados oficiais da associação (nome, CNPJ, endereço, logo) para os relatórios; decidir se PDF no servidor é necessário.
7. Rodar a bateria de percurso completo no Preview por cada perfil (roteiro acima) e repetir após qualquer mudança.
8. Plano de produção: apontar o Vercel de produção ao principal só após os itens acima; cópia de segurança e plano de retorno.

**Pode ficar para depois:** anexos (comprovantes, foto de medidor), ajustes após fechamento (L6), troca de medidor pela tela, índices de desempenho (6 avisos informativos), PDFs oficiais.

## Observações de segurança dos advisors
- 43 avisos "função SECURITY DEFINER executável por usuário logado": esperados; todas as funções validam o perfil por dentro (comprovado pela matriz) e a API não expõe escrita direta nas tabelas.
- 1 aviso de senhas vazadas desativado no Auth (item 4 acima).
- 6 avisos informativos de índice em chaves estrangeiras (sem impacto no volume atual).
