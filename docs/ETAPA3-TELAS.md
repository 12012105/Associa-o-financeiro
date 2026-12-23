# Etapa 3 — telas conectadas ao banco de testes

Ambiente: Supabase de TESTES (`uydymhriybxrgdthrekx`), dados fictícios. O Supabase principal e a `main` não foram alterados.

## Banco (somente no projeto de testes)
- `supabase/etapa2-pendente/0011_base_segura.sql`: remove privilégios padrão de novos objetos.
- `supabase/etapa2-pendente/0012_financeiro.sql`: terrenos por vigência, contribuinte, medidores, leituras, competências, cobranças, pagamentos informados, despesas, funções de escrita (únicos caminhos de gravação) e auditoria.
- `supabase/etapa2-pendente/0013_competencia_sequencial.sql`: a próxima competência deve ser o mês seguinte à última.
- `supabase/etapa2-pendente/0014_transparencia_e_fim_consulta.sql`: transparência no portal e fim do perfil Consulta.
- `supabase/etapa2-pendente/0015_fechar_gravacao_direta.sql`: cadastros só são gravados pelas funções do sistema.
- `supabase/etapa2-pendente/0016_pagamento_registrado_pelo_tesoureiro.sql`: o tesoureiro registra o pagamento de quem não usa o portal.
- `supabase/etapa2-pendente/0017_limite_cadastro_publico.sql`: limite de tentativas do cadastro público.
- `supabase/etapa2-pendente/0018_corrigir_proprietario.sql`: correção de nome e contatos do proprietário (tela `/proprietarios/[id]`, só administrador).
- `supabase/etapa2-pendente/0019_confirmacao_email.sql`: aprovação só com e-mail confirmado (telas `/confirmar`, `/esqueci-senha` e `/nova-senha`).
- `supabase/etapa2-pendente/0020_importar_cadastros.sql`: importação de terrenos e proprietários por planilha (tela `/importar`, só administrador).
- `supabase/etapa2-pendente/0021_importar_sem_datas.sql`: a importação aceita planilha sem as datas.
- `supabase/etapa2-pendente/seed_teste_financeiro.sql`: dados fictícios (29 cobranças, 22 leituras, 5 informes, 4 despesas).
- Não aplicar 0002 a 0021 no principal sem autorização expressa.

## Telas
| Tela | Quem acessa | Função |
|---|---|---|
| /painel | equipe | indicadores reais |
| /proprietarios, /terrenos, /terrenos/[id] | equipe (admin edita) | cadastros, transferência, copropriedade, contribuinte, medidores |
| /solicitacoes, /usuarios | admin altera | aprovação/rejeição, funções |
| /leituras | admin, leitor lançam | leituras água (L) e energia (kWh) |
| /competencias | admin, tesoureiro | abrir, prévia, fechar |
| /valores | admin (valores), tesoureiro (tarifa) | mensalidade, água, energia, feriados |
| /cobrancas, /pagamentos, /despesas | equipe | cobranças, conferência, despesas |
| /financeiro, /relatorios | equipe | visão e 6 relatórios imprimíveis |
| /portal/* | proprietário (equipe vê como) | cobranças, informar pagamento |

## Pendente
Bateria de testes por perfil, anexos, PDFs oficiais (dados da associação), SMTP.

## Cores do menu (23/12/2026)
Cada seção do menu da administração tem uma cor: Cadastros azul, Mês roxo, Financeiro verde (escolha do usuário), Controle marrom. O item aberto usa a cor da seção. Texto branco com contraste mínimo de 5,4:1. Definidas em `globals.css` (`.sc-*`). O menu do portal não mudou.
