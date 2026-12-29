# Aviso de tela com erro (Áureo)

Quando uma página quebra, ou um defeito do programa aparece no navegador, o sistema avisa o Áureo, que avisa o Elieser no Telegram.

- O que vai: o nome do sistema e uma palavra (`pagina`, `navegador` ou `versao`). Nunca vai texto do erro, endereço, nome, valor ou dado de quem estava usando.
- Caminho: navegador → `/api/tela` do próprio site → Áureo. O Áureo só vê o servidor do site, não a pessoa.
- Só o endereço oficial avisa. Prévia e teste ficam calados.
- Queda de internet da pessoa não conta. `versao` é página que ficou aberta durante uma atualização: conta, mas não gera aviso.
- Se o Áureo estiver fora, nada muda para quem usa.
- Limite: não pega erro que o sistema já trata com mensagem própria, nem falha na estrutura geral da página ou falta total de JavaScript.
- Não precisa de chave, banco nem migração. Para desligar: tirar `<VigiaDeTela />` do layout e a chamada de `avisarTela` em `error.tsx`.
- Arquivos: `src/lib/tela.ts`, `src/components/VigiaDeTela.tsx`, `src/app/api/tela/route.ts`, `src/app/error.tsx`.

Testado em 29/12/2026 no Chrome, com cópia descartável e um Áureo de mentira. Ainda não publicado.
