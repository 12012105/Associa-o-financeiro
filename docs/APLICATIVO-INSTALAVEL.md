# Aplicativo instalável

**24/12/2026.** Primeira parte pronta na `etapa2-telas`, só no ambiente de testes. O banco não mudou. Notificações ficam para depois do primeiro mês de cobrança.

## O que foi feito
- **Nome:** "Associação Estância da Lagoa"; embaixo do ícone, "Estância". **Ícone:** casa e lagoa.
- **Instalar:** botão no login e no menu, no Android e no computador. No iPhone, passo a passo, porque a Apple não permite botão.
- **Sem internet:** aviso, valores escondidos e envios travados. Nada fica em fila. O que estava digitado continua na tela.
- **Envio interrompido:** o sistema diz que não sabe se gravou e manda conferir antes de repetir.
- **Dados antigos:** cada tela mostra "Atualizado às". Ao voltar depois de 1 minuto, os valores só aparecem depois de buscados de novo.
- **Versão nova:** atualiza sozinho ao reabrir. Se houver algo digitado, só avisa.
- **Senha após 30 minutos sem uso:** administrador, tesoureiro e auditor. Quem encerra é o servidor. **O operador de leituras ficou de fora**, para não perder números digitados no campo, e ele não vê valores.
- **Endereço antigo** (`associa-o-financeiro-256h.vercel.app`) passa a levar ao oficial.

## O que fica guardado no aparelho
Só a tela "Sem conexão" e o ícone dela, além dos cookies de acesso. Nenhuma página, cobrança ou resposta do sistema.

## Emergência
Em `public/sw.js`, trocar `DESLIGADO = false` por `true` e publicar. O recurso se desliga e se limpa em todos os aparelhos. O site continua funcionando.

## Testes
`tests/aplicativo/testar.py`: 35 de 35, com login e banco simulados, em Chromium. **Falta testar em aparelhos reais:** um Android e um iPhone.

## Roteiro no celular
1. Entrar no endereço de testes e tocar em **Instalar aplicativo**.
2. Abrir pelo ícone: deve abrir sem a barra de endereço.
3. Ligar o modo avião: aviso vermelho e valores escondidos. Desligar: os valores voltam.
4. Sair do aplicativo por 2 minutos e voltar: "Buscando dados atualizados" e depois a hora nova.
