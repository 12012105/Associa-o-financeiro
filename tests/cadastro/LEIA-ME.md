# Teste do cadastro público (sem tocar em nenhum banco)

`simulado.py` abre o app compilado num navegador e troca o Supabase e a Cloudflare por servidores simulados.
Só usa dados fictícios. Não prova a integração real: essa parte é o teste manual no Preview.

    npm install && NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4010 NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx next build
    python3 tests/cadastro/simulado.py
