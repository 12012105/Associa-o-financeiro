# Roteiro de testes manuais no Preview

**Endereço fixo da branch:** https://associa-o-financeiro-256h-git-etapa2-telas-associacao-estancia.vercel.app
(acesso pela conta da Vercel da equipe; ambiente de TESTES, dados fictícios, faixa "AMBIENTE DE TESTES" no topo)

## Senhas
Eu não tenho nem guardo as senhas. Elas são as que você definiu no Supabase de testes. Não as envie por aqui.
Se esquecer alguma: no painel do Supabase de testes (Authentication, Users) apague e recrie o usuário com "Add user", marcando "Auto Confirm User", e me avise. Eu refaço o perfil e o vínculo.

## Usuários
| Perfil | Usuário | Entra em |
|---|---|---|
| Administrador | demo.admin@exemplo.invalid | Dashboard |
| Tesoureiro | demo.tesoureiro@exemplo.invalid | Dashboard |
| Leitor | demo.leitor@exemplo.invalid | Leituras (direto) |
| Auditor | demo.auditor@exemplo.invalid | Dashboard |
| Proprietário 1 | demo.proprietario@exemplo.invalid | Portal |
| Proprietário 2 | demo.proprietario2@exemplo.invalid | Portal (sem cobranças ainda) |

**Ordem sugerida:** Leitor, Tesoureiro, Proprietário, Tesoureiro de novo, Administrador, Auditor.
Fechar a competência é permanente no teste. Faça isso só no passo indicado.

## 1. Leitor
| Testar | Esperado |
|---|---|
| Entrar | Vai direto para Leituras. Menu só com Leituras |
| Ver a tabela | Água em litros, energia em kWh. Nenhum valor em reais, nenhum proprietário |
| Lançar leitura maior que a anterior | "Leituras salvas" |
| Lançar leitura menor que a anterior | Recusa: "A leitura é menor que a anterior" |
| Deixar um medidor vazio e salvar | Salva os outros; o vazio fica "pendente" |
| Digitar /cobrancas, /terrenos ou /usuarios na barra | Volta ao painel/leituras, sem dados |

## 2. Tesoureiro
| Testar | Esperado |
|---|---|
| Menu | Sem "Usuários" e sem "Auditoria" |
| Leituras | Só visualiza, sem campo para digitar |
| Valores e tarifas | Mensalidade e água só leitura; pode informar tarifa de energia |
| Fechamento do mês | Prévia com valores e pendências (ex.: terreno sem proprietário, medidor sem leitura) |
| Fechar sem marcar "fechar mesmo com pendências" | Recusa informando o número de pendências |
| Fechar marcando a caixa (**permanente**) | Cobranças geradas; competência "Fechada"; depois dá para abrir só o mês seguinte |
| Pagamentos: rejeitar sem motivo | Recusa: "Informe a justificativa" |
| Pagamentos: confirmar ou rejeitar com motivo | Confirma (cobrança Quitada) ou rejeita (volta Em aberto) |
| Pagamentos: "Registrar pagamento sem portal", escolher TESTE-A | Lista só as cobranças em aberto do terreno, sem as que aguardam conferência |
| Registrar sem justificativa | O navegador não envia |
| Registrar uma cobrança com justificativa | "Pagamento registrado. Cobrança quitada."; no histórico aparece "Registrado pelo tesoureiro" |
| Entrar como administrador e abrir Pagamentos | Não há o quadro de registro; pode desfazer com justificativa |
| Despesas: lançar | Fica "Aguardando"; não há botão Aprovar |
| Digitar /usuarios ou /auditoria | Volta ao painel com aviso de sem permissão |

## 3. Proprietário (ciclo de pagamento)
| Testar | Esperado |
|---|---|
| Entrar | Vai ao Portal; menu só do portal (Painel, Cobranças, Pagamentos informados, Pendências, Situação por terreno) |
| Cobranças | Apenas as do próprio terreno (mensalidades em aberto) |
| "Informei o pagamento" em uma cobrança | Passa a "Aguardando conferência"; o botão some |
| Depois de rejeitada pelo tesoureiro | Volta "Em aberto" mostrando o motivo; o botão volta |
| Informar de novo e o tesoureiro confirmar | "Quitada"; sem novo informe |
| Digitar /painel, /terrenos, /pagamentos | Volta ao portal |
| Pendências / Situação por terreno | Sem multa nem juros; "Em dia" ou "Com atraso" |

Repita o passo 2 (Pagamentos) logo depois do informe do proprietário.

## 4. Administrador
| Testar | Esperado |
|---|---|
| Dashboard | Totais em aberto, vencido, aguardando conferência, quitado |
| Terrenos, abrir TESTE-A | Proprietários com histórico, contribuinte, medidores; formulários de trocar/adicionar |
| Cadastrar terreno "ZZ-TESTE" e repetir o mesmo código | Cria; na repetição: "Já existe um terreno com esse código" |
| Proprietários: cadastrar "Teste Roteiro" | Aparece na lista |
| Proprietários, "Corrigir dados": mudar o telefone com justificativa | "Dados corrigidos."; na Auditoria aparece "Dados do proprietário corrigidos", sem o telefone |
| Corrigir com telefone 123 | Recusa: "Telefone inválido" |
| Bloquear/liberar acesso sem justificativa | Recusa |
| Valores: novos valores para um mês já fechado | Recusa: "só valem a partir de uma competência ainda não fechada" |
| Abrir competência pulando um mês | Recusa: "deve ser o mês seguinte à última" |
| Despesas: aprovar a do tesoureiro | Fica "Aprovada" |
| Despesas: lançar uma sua e tentar aprovar | Recusa: administrador não decide a própria despesa |
| Estornar despesa aprovada sem justificativa | Recusa; com justificativa: "Estornada" |
| Pagamentos: desfazer confirmação sem justificativa | Recusa; com justificativa: cobrança volta Em aberto, histórico preservado |
| Solicitações | Lista; aprovar exige vincular ao proprietário e justificar |
| Usuários | Lista com funções; alterar exige justificativa (**não altere o próprio admin**) |
| Relatórios: cada um dos 6, depois "Imprimir / salvar PDF" | Mostra a tabela; o PDF sai sem menu lateral, com cabeçalho provisório da associação |
| Auditoria | Cada ação acima aparece com nome legível e justificativa |

## 5. Perfil Consulta (descontinuado)
O perfil Consulta foi retirado. Os usuários `demo.consulta` e `t-consulta` estão inativos e não entram mais. A transparência agora fica no portal (item 7).

## 6. Auditor
| Testar | Esperado |
|---|---|
| Percorrer todas as telas do menu | Tudo visível, nenhum botão ou formulário de gravação |
| Auditoria | Acessa; registros com ação, data e justificativa |
| E-mails na auditoria | Ocultos para proprietários; sem CPF completo em nenhum registro |
| /usuarios | Volta ao painel com aviso |

## 7. Portal: Minha situação e Transparência
| Testar | Esperado |
|---|---|
| Entrar como Proprietário 1, abrir o Painel | Botão "Ver minhas cobranças"; menu com "Minha situação" e "Transparência da associação" |
| Extrato | Todas as cobranças, inclusive quitadas, com data da confirmação |
| Resumo financeiro | Só totais (arrecadado, despesas, saldo, em aberto, vencido, % inadimplência, evolução mensal); sem terrenos, nomes ou quem deve |
| Entrar como Proprietário 2 | Vê o mesmo resumo e nenhuma cobrança do Proprietário 1 |
| Administrador em "Portal" | Painel só mostra "Visualização somente leitura", sem informar pagamento |

## 8. Cadastro público
Use dados fictícios. CPF de teste: 529.982.247-25. E-mail terminado em `.invalid`.

| Testar | Esperado |
|---|---|
| Sair do sistema e abrir "/cadastro" pela tela de login | Formulário com o aviso "Ambiente de testes" |
| CPF 111.111.111-11 | Recusa: "CPF inválido" |
| Enviar com dados válidos | "Solicitação recebida" |
| Tentar entrar com o e-mail e a senha criados | Recusa: acesso não liberado |
| Enviar de novo com o mesmo e-mail | A mesma tela de "Solicitação recebida"; não aparece solicitação nova |
| Administrador, Solicitações | A solicitação aparece "Pendente", com e-mail, telefone e só o final do CPF |
| Aprovar vinculando a um proprietário com terreno, com justificativa | "Solicitação aprovada" |
| Entrar com o e-mail e a senha criados | Vai ao portal e vê só os terrenos daquele proprietário |

## 9. E-mails (depois de configurar `docs/EMAILS-SUPABASE.md`)
Use um e-mail seu de verdade que ainda não tenha cadastro no banco de testes. CPF e nome fictícios.

| Testar | Esperado |
|---|---|
| Enviar um cadastro novo | "Falta confirmar seu e-mail" e a mensagem chega na caixa ou no spam |
| Entrar antes de confirmar | "Confirme seu e-mail pelo link que enviamos antes de entrar" |
| Administrador, Solicitações | "Aguardando a pessoa confirmar o e-mail", sem o botão Aprovar |
| Abrir o link e clicar em "Confirmar meu e-mail" | "E-mail confirmado."; em Solicitações aparece o botão Aprovar |
| Login, "Esqueci minha senha" | A mensagem chega; o link abre a tela de senha nova |
| Salvar a senha nova | Volta ao login com "Senha alterada"; a antiga não funciona mais |

## 10. Importar planilha
Só dados fictícios. Entrar como administrador.

| Testar | Esperado |
|---|---|
| Cadastros, Importar planilha, "Baixar planilha-modelo" | Baixa o arquivo com as abas Cadastro, Exemplo e Instruções |
| Escolher uma planilha com erros | Lista os erros com o número da linha; não há botão de gravar |
| Escolher uma planilha certa | Mostra os totais e o botão "Gravar" |
| Gravar com justificativa | "Importação concluída"; os terrenos aparecem em Terrenos |
| Escolher a mesma planilha de novo | Acusa que os terrenos já estão cadastrados |

## Como anotar
Para cada falha, mande: perfil, tela, o que fez, o que apareceu e o que esperava (uma foto da tela basta). Eu corrijo na `etapa2-telas` e confirmo.

---

# Depois dos testes: pendências para produção (nesta ordem)

| # | Pendência | O que eu faço (só em teste) | O que preciso de você |
|---|---|---|---|
| 1 | Cadastro público real | Formulário gravando solicitação, CPF em HMAC no servidor, limite de tentativas, proteção contra robôs (Turnstile) | Criar o Turnstile (chaves) e decidir os campos exigidos |
| 2 | Segurança e variáveis no Vercel | Lista exata das variáveis; checagem de que nada secreto vai ao navegador | Cadastrar `SUPABASE_SERVICE_ROLE_KEY` e `CPF_HMAC_KEY` direto no Vercel (escopo da branch de teste); nunca pelo chat |
| 3 | E-mail próprio | Roteiro de configuração e textos dos e-mails | Escolher o provedor SMTP e o endereço remetente |
| 4 | Importação de terrenos e proprietários | Modelo de planilha, validação e carga em lote só no teste, com relatório de erros | A planilha real (terrenos, proprietários, datas, medidores, leituras de referência) |
| 5 | Relatórios oficiais | Cabeçalho e rodapé com os dados da associação | Nome, CNPJ, endereço, logo; decidir se PDF no servidor é necessário |
| 6 | Implantação no Supabase principal | Plano passo a passo: backup, ordem das migrações 0002 a 0020, verificação, retorno | **Sua autorização expressa antes de qualquer alteração** |
