# Etapa 3: decisões registradas, regras financeiras a confirmar e propostas

Data: 22/12/2026. Nada da Etapa 3 foi iniciado (M1 e demais módulos aguardam aprovação formal).

## 1. Decisões registradas
| Item | Decisão | Efeito |
|---|---|---|
| D3 | Aprovado: limite de tentativas + Cloudflare Turnstile no cadastro público | M2 |
| D4 | Preferência: convite por e-mail do Supabase, se houver remetente adequado (ver abaixo) | M2 |
| D5 | Somente a branch `etapa2-telas` | todos |
| D6 | Opção B: chave de serviço só no ambiente seguro da Vercel, restrita à branch de testes; nunca no navegador nem no GitHub | Fase 0, M2 |
| Fluxo | Commit e push a cada tarefa; informar SHA, arquivos e conclusão do push | todos |

### D4: limites e custos do convite por e-mail (pesquisado na documentação do Supabase)
- O envio de e-mail embutido do Supabase serve só para testes: envia apenas para endereços da equipe do projeto, limite de 2 e-mails por hora e sem garantia de entrega. **Não serve para convidar proprietários.**
- Para convites reais é obrigatório configurar um **SMTP próprio** (Authentication > Emails > SMTP Settings). Com SMTP próprio o limite padrão sobe para 30 e-mails por hora e pode ser ajustado.
- O que isso exige: (a) um serviço de envio de e-mail com SMTP (vários têm plano gratuito, mas as condições mudam; confirmo valores antes de qualquer escolha) e (b) idealmente um **domínio da associação** para o remetente (por exemplo `no-reply@dominio`), com registros SPF/DKIM, para os e-mails não caírem no spam. Sem domínio próprio a entrega fica pouco confiável.
- Custo: domínio e, conforme o volume, o serviço de e-mail. Para algumas dezenas de convites por mês, normalmente cabe em plano gratuito.
- Alternativa sem custo: o administrador gera o acesso e entrega uma senha provisória pelo canal que a associação já usa, com troca obrigatória no primeiro acesso.
- Para testes na Etapa 3 usaremos só endereços fictícios, sem enviar e-mail real. O SMTP real só se configura quando você decidir o remetente, e é uma configuração do painel que fica com você.
- **Preciso saber:** a associação tem (ou quer ter) um domínio próprio para o remetente?

## 2. Regras financeiras: referência provisória (NÃO implementada)
Valores informados por você, apenas como referência:
- Mensalidade: R$ 35 por terreno.
- Água: R$ 60 até 10.000 litros; R$ 8 por 1.000 litros excedentes.
- Energia: R$ 1,13935192 por kWh.
- Sem multa, juros ou correção. Pagamentos parciais permitidos.
- Dívida atribuída ao proprietário responsável pelo período.
- Mensalidade do mês da transferência fica com o proprietário anterior; o novo responde a partir do mês seguinte.

### Pontos que precisam da sua confirmação antes de qualquer cálculo
1. **Água, litros excedentes:** cobra proporcional ao consumo ou por bloco de 1.000 L iniciado? Exemplo: 12.500 L = R$ 60 + 2,5 × 8 = **R$ 80,00** (proporcional) ou R$ 60 + 3 × 8 = **R$ 84,00** (bloco iniciado)? E consumo de 1.000 L cheios, vale 1 bloco?
2. **Medição:** há um hidrômetro e um medidor de energia por terreno? Consumo = leitura atual menos anterior, em qual dia do mês? Como tratar troca de medidor, virada do contador e leitura que falta (estimar, repetir a anterior, cobrar só depois)?
3. **Energia:** o valor por kWh é o mesmo para todos? Existe taxa fixa ou rateio de área comum? Quando a tarifa mudar, vale a partir de qual competência? (Proposta: tarifas com data de vigência; cobranças já emitidas nunca mudam.)
4. **Arredondamento:** cada componente (mensalidade, água, energia) é arredondado a 2 casas, para cima na metade (padrão), e o total é a soma?
5. **Competência e vencimento:** a cobrança do mês M usa as leituras de qual período? Qual o dia de vencimento? Como fica a primeira cobrança de um terreno novo?
6. **Terreno sem proprietário ou inativo:** cobra mensalidade? Há isenções?
7. **Pagamento parcial:** o abatimento vai primeiro para a dívida mais antiga e dentro dela em qual ordem (mensalidade, água, energia)? Pagamento maior que o devido vira crédito, ou é recusado?
8. **Forma de pagamento:** quais formas registrar (dinheiro, PIX, transferência, depósito)? Quem dá baixa (tesoureiro e admin)? Comprovante é anexado?
9. **Transferência de propriedade:** as leituras de água e energia do mês da transferência ficam com o proprietário anterior também? A data efetiva é a do ato ou o primeiro dia do mês seguinte? Observação: a transferência proporcional por mês (A4) estava fora de escopo; esta regra agora a traz para o módulo de cobranças, então confirme se entra na Etapa 3.
10. **Correções:** cobrança emitida errada: cancela e reemite (com justificativa e auditoria) ou lança ajuste? Proposta: nunca apagar; estorno e novo lançamento.
11. **Valores históricos:** existem débitos antigos a migrar? (Fora do escopo agora; só para saber.)

Enquanto você não confirmar, o sistema continua sem nenhum cálculo real.

## 3. Proposta de categorias (para ajustar e aprovar)
**Receitas**
1. Mensalidades
2. Água (consumo cobrado dos proprietários)
3. Energia (consumo cobrado dos proprietários)
4. Taxas extras e rateios aprovados em assembleia
5. Recuperação de dívidas anteriores (pagamento de competências em atraso)
6. Receitas financeiras (rendimentos)
7. Doações e outras receitas

**Despesas**
1. Água (conta da companhia ou custo de captação)
2. Energia elétrica (conta da concessionária)
3. Pessoal e serviços (portaria, zeladoria, limpeza)
4. Manutenção (vias, redes, bombas, equipamentos)
5. Áreas verdes (jardinagem, roçagem)
6. Segurança
7. Administrativas (contabilidade, tarifas bancárias, cartório, materiais)
8. Seguros, impostos e taxas
9. Obras e investimentos (inclui reserva)
10. Eventos e assembleias
11. Outras despesas

Cada lançamento terá: competência, data, categoria, valor, forma de pagamento, descrição, anexo opcional e autor. Despesas só por admin e tesoureiro; todo ajuste com justificativa e auditoria; nada é apagado.

## 4. Proposta de relatórios (prestação de contas da diretoria)
| # | Relatório | Conteúdo | Quem vê |
|---|---|---|---|
| 1 | Balancete mensal | Saldo inicial, receitas e despesas por categoria, saldo final | admin, tesoureiro, consulta, auditor |
| 2 | Prestação de contas anual | Consolidado por mês e categoria, comparativo com o ano anterior, para assembleia | idem |
| 3 | Previsto x realizado | Cobrado x recebido por competência | idem |
| 4 | Inadimplência | Por proprietário e terreno, com tempo de atraso e total em aberto | admin, tesoureiro, auditor (consulta só totais) |
| 5 | Extrato do proprietário | Cobranças, pagamentos e saldo de um proprietário | admin, tesoureiro, auditor; o próprio proprietário vê o seu no Portal |
| 6 | Recebimentos | Pagamentos por dia e forma, para conferência de caixa | admin, tesoureiro, auditor |
| 7 | Consumo de água e energia | Consumo por terreno e total medido x conta da concessionária (perdas) | admin, tesoureiro, consulta, auditor, leitor (só leituras) |
| 8 | Fluxo de caixa | Entradas e saídas por período | admin, tesoureiro, consulta, auditor |
| 9 | Transferências de propriedade | Histórico por terreno | admin, tesoureiro, auditor |
| 10 | Relatório de auditoria | Alterações sensíveis, acessos e justificativas | admin, auditor |

Contatos (e-mail e telefone) nunca aparecem em relatórios para consulta e auditor. Exportação em CSV/PDF só para perfis autorizados. Todos os totais serão conferidos nos testes contra dados fictícios com soma conhecida.

## 5. Próximos passos (só depois da sua aprovação formal)
1. Você confirma as regras da seção 2, a lista das seções 3 e 4 e a pergunta do domínio.
2. Eu inicio a Fase 0 (migração 0010 de privilégios padrão, camada de servidor segura) e depois o M1, com commit e push por tarefa e relatório por módulo.
