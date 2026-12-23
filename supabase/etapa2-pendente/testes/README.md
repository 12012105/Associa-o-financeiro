# Bateria de testes SQL (somente Supabase de TESTES)

Todos os testes rodam dentro de um bloco `DO` que simula cada perfil com `set_config('request.jwt.claims', ...)` + `set local role authenticated` e termina com `raise exception 'LOG ...'`, o que **desfaz tudo** (nada é gravado).

1. Matriz de leitura: `select count(*)` de cada tabela por perfil (admin, tesoureiro, consulta, auditor, leitor, proprietário).
2. Matriz de escrita: chamada de cada função de gravação por perfil (esperado: só o perfil autorizado executa).
3. Gravação direta (`insert/update/delete`) nas tabelas e em `audit_log`: esperado NEGADO para todos.
4. Fluxo financeiro: leituras (menor que a anterior, correção), fechamento (pendência exige confirmação), fórmulas de água/energia, informe, rejeição com motivo, nova informe, confirmação, desfazer, despesas (aprova, rejeita, reenvia, estorna, não decide a própria), transferência de proprietário.
5. Validações: valores negativos/zero, vigência em mês fechado, duplicidade, competência pulando mês (0013).

6. Gravação direta por perfil em todas as tabelas, com conferência de permissões: `0015_gravacao_direta.sql` (executável, desfaz tudo ao final).
7. Pagamento registrado pelo tesoureiro: `0016_pagamento_tesoureiro.sql` (executável, desfaz tudo ao final).
8. Correção de dados do proprietário: `0018_corrigir_proprietario.sql` (executável, desfaz tudo ao final).
9. Confirmação de e-mail: `0019_confirmacao_email.sql` (executável, desfaz tudo ao final).
10. Importação de cadastros: `0020_importar_cadastros.sql` e `0021_importar_sem_datas.sql` (executáveis com a 0021 aplicada; desfazem tudo ao final).

Resultados: ver `docs/RELATORIO-REVISAO-FINAL-ETAPA3.md`.
