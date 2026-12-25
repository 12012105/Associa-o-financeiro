# Roteiro para começar os lançamentos

Sistema: https://estanciadalagoa.vercel.app

**A regra que explica tudo:** o mês aberto no sistema é o mês da **cobrança**, e usa as leituras do mês **anterior**. A cobrança de janeiro usa a leitura do fim de dezembro.

| Mês no sistema | Leitura usada | O que é cobrado | Vence |
|---|---|---|---|
| Janeiro/2027 | Fim de dezembro (1ª) | Só a mensalidade, de quem estiver marcado | 15/01 |
| Fevereiro/2027 | Fim de janeiro (2ª) | Mensalidade + água e energia de janeiro | 15/02 |

O vencimento é dia 15 ou o próximo dia útil. O consumo até a 1ª leitura fica com o controle antigo.

## Etapa 1: ler os relógios (fim de dezembro ou primeiros dias de janeiro)
- [ ] Ler todos no mesmo dia, ou em dias seguidos: 24 hidrômetros e 19 medidores de energia.
- [ ] Anotar terreno, número e data. **Tirar foto de cada relógio.**
- [ ] Conferir em um hidrômetro se o número está em **m³** ou em **litros**.

## Etapa 2: abrir o mês
Quem faz: administrador ou tesoureiro.
- [ ] Menu **Fechamento do mês**.
- [ ] No campo do mês, escolher **janeiro de 2027**. **Atenção: ele vem preenchido com janeiro de 2026. Troque o ano.** Depois de aberto, não dá para desfazer pela tela, e os meses seguem em ordem.
- [ ] Tocar em **Abrir competência**.

Um aviso pedindo os valores de mensalidade e água é normal nesta fase.

## Etapa 3: lançar a 1ª leitura
Quem faz: administrador ou operador de leituras. O tesoureiro não lança.
- [ ] Menu **Leituras**. No alto deve aparecer: cobrança de janeiro, leituras de dezembro.
- [ ] Digitar cada número na coluna **Atual** e tocar em **Salvar leituras**. Pode salvar aos poucos.
- [ ] Conferir a lista com as anotações.

**Como digitar:**
- **Sem ponto de milhar:** `123456`, nunca `123.456`, que o sistema entende como 123 vírgula 456.
- **Água sempre em litros.** Se o relógio mostra m³, multiplique por 1.000: 123 m³ = `123000`.
- **Energia em kWh**, como aparece no medidor.

Errou? Digite o número certo e salve de novo, enquanto o mês estiver aberto. A correção fica registrada.

**Pode parar aqui.** Com o mês aberto, nenhuma cobrança é gerada.

## Etapa 4: preparar o financeiro (antes de fechar janeiro)
Quem faz: administrador.
- [ ] **Valores e tarifas › Definir novos valores:** a partir de janeiro/2027. Conferir mensalidade R$ 35, água R$ 60 até 10.000 L e R$ 8 a cada 1.000 L iniciado.
- [ ] **Valores e tarifas › Informar tarifa:** energia, a partir de janeiro/2027. Só é exigida a partir da cobrança de fevereiro.
- [ ] **Terrenos › Marcar vários de uma vez:** marcar quem paga mensalidade e o primeiro mês.
- [ ] Conferir o terreno 12D, já marcado a partir de dezembro/2026. Como o sistema começa em janeiro, dezembro não será cobrado.

## Etapa 5: fechar janeiro
Quem faz: administrador ou tesoureiro. Para cobrar em janeiro, feche antes do dia 15.
- [ ] **Fechamento do mês:** conferir a prévia, terreno por terreno.
- [ ] Tocar em **Fechar e gerar cobranças**. **Depois disso, o mês não muda mais.**

Fechar cobra a mensalidade de todos os marcados em janeiro. Se a mensalidade só deve começar em fevereiro, marque os terrenos a partir de fevereiro. Fevereiro só abre depois que janeiro for fechado.

## Etapa 6: 2ª leitura (fim de janeiro ou começo de fevereiro)
- [ ] Abrir **fevereiro de 2027**.
- [ ] Lançar as leituras. A coluna **Consumo** passa a mostrar a diferença.
- [ ] Desconfiar de consumo zero ou muito alto e conferir com a foto antes de fechar.
- [ ] Fechar antes de 15/02. Aqui saem as primeiras cobranças de água e energia.

## Todo mês, daí em diante
1. Ler os relógios no fim do mês.
2. Abrir o mês seguinte e lançar as leituras.
3. Conferir a prévia e fechar antes do dia 15.
4. Confirmar os pagamentos em **Pagamentos** e lançar as **Despesas**.

O backup roda sozinho toda madrugada. Depois de fechar o mês, vale rodar um backup manual no GitHub.

## Correções prontas, ainda só no ambiente de testes
- O mês já vem sugerido certo (janeiro de 2027), com aviso para conferir o ano.
- Leitura digitada com ponto é recusada com aviso, em vez de virar um número errado.

Enquanto não forem para o sistema oficial, valem os cuidados das etapas 2 e 3.
