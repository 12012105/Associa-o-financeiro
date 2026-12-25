# Cancelar cobrança e reabrir o mês

Regras aprovadas pelo responsável em 25/12/2026. Só o administrador, sempre com justificativa. **Publicado no sistema oficial em 25/12/2026** (`4f31f25`), com a migração 0025 nos bancos de testes e oficial. Junto foi a mensagem para o grupo do WhatsApp.

| | Cancelar cobrança (tela Cobranças) | Reabrir o mês (tela Fechamento do mês) |
|---|---|---|
| Para quê | Tirar uma ou várias cobranças | Corrigir leitura, valor ou tarifa |
| Alcance | Qualquer mês | Só o último mês, antes de abrir o seguinte |
| Leituras, valores e pagamentos | Permanecem | Permanecem e podem ser corrigidos |

- **Nada é apagado.** A cobrança fica "cancelada", fora de dívidas, relatórios e totais, com autor, data e motivo. O proprietário vê a cancelada e o motivo no histórico.
- **Paga ou com pagamento a conferir** não é cancelada. Antes, desfazer a confirmação ou conferir, em Pagamentos.
- **Novo fechamento:** o que não mudou fica, inclusive pago. O que mudou é cancelado e refeito. Se uma cobrança paga mudaria, o fechamento para e diz qual é.
- **Mudou o consumo, mas não o valor** (dentro da franquia): a cobrança é a mesma, com o consumo corrigido.
- **Cancelada uma a uma não volta sozinha** no novo fechamento. O administrador marca se quiser cobrar de novo.
- **Mês reaberto:** o proprietário vê "em revisão" e ninguém informa nem registra pagamento até fechar.
- **Venda do terreno depois do primeiro fechamento** não muda o responsável de água e energia daquele mês.
- **Vencimento:** a cobrança refeita mantém o vencimento do mês, mesmo se o dia já passou. Não há multa nem juros.
- **Consumo de cobrança cancelada** não é cobrado no mês seguinte.

Banco: `supabase/etapa2-pendente/0025_cancelar_e_reabrir.sql`. Testes: `testes/0025_cancelar_e_reabrir.sql` (41 verificações), `tests/cobrancas/tela.py` (23) e o ensaio com Supabase isolado.
