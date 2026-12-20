# Financeiro da Associação

Sistema financeiro online para associação de proprietários de terrenos.

Stack: Next.js (App Router), React, TypeScript, Tailwind CSS, Supabase (Postgres + Auth).

## Etapas

1. Fundação: login, perfis, permissões (RLS), auditoria  ← atual
2. Cadastros: proprietários, terrenos, titularidade, gestão de usuários
3. Tarifas, leituras de água e luz, geração de cobranças
4. Recebimentos, despesas, caixa
5. Inadimplência e relatórios em PDF
6. Auditoria completa, ajustes finais

## Configuração

1. No Supabase, execute os arquivos de `supabase/migrations/` na ordem, no SQL Editor.
2. Em Authentication, desative o cadastro público de usuários.
3. Crie o primeiro administrador (Authentication > Users > Add user).
4. Configure as variáveis de `.env.example` na Vercel (e em `.env.local`, se rodar localmente).

## Segurança

- Permissões aplicadas no banco (RLS) e conferidas no servidor em cada página.
- Nunca publique a chave `service_role` / secret. O app usa apenas a chave pública.
- Regras financeiras aprovadas: veja `docs/REGRAS-FINANCEIRAS.md`.
