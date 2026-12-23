-- Teste da 0015. Somente Supabase de TESTES. Desfaz tudo ao final (termina com exceção 'LOG ...').
-- Para cada perfil: tenta INSERT, UPDATE e DELETE direto em TODAS as tabelas do schema public (esperado: negado).
-- INSERT barrado só pela RLS também conta como negado; por isso as permissões são conferidas à parte (privilegios).
-- Depois confere que as funções de cadastro continuam funcionando para o administrador.
do $$
declare
  r record; t record; col text; op text; cmd text; abertos text := ''; n int := 0; sem text := ''; v uuid; w uuid;
  ok text := ''; priv text;
begin
  select string_agg(c.relname || ':' || g || ':' || x, ' ' order by c.relname) into priv
    from pg_class c, unnest(array['anon','authenticated']) g, unnest(array['INSERT','UPDATE']) x
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and has_any_column_privilege(g, c.oid, x);

  for r in
    select * from (values ('anon', null::uuid)) a(papel, id)
    union all
    select * from (select distinct on (role) role::text, id from public.profiles where active order by role, id) p
  loop
    for t in select c.oid, c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' loop
      select quote_ident(attname) into col from pg_attribute
       where attrelid = t.oid and attnum > 0 and not attisdropped and attgenerated = '' and attidentity = '' 
         and attname in ('full_name','description','email','valor','nome','descricao','action','status','active','justificativa','owner_id','ref','mensalidade','valor_kwh','identificacao','valor_novo')
       order by attnum limit 1;
      if col is null then sem := sem || t.relname || ' '; continue; end if;
      foreach op in array array['insert','update','delete'] loop
        cmd := case op when 'insert' then format('insert into public.%I (%s) values (default)', t.relname, col)
                       when 'update' then format('update public.%I set %s = null where false', t.relname, col)
                       else format('delete from public.%I where false', t.relname) end;
        n := n + 1;
        perform set_config('request.jwt.claims', case when r.id is null then '{"role":"anon"}' else json_build_object('sub', r.id, 'role', 'authenticated')::text end, true);
        execute format('set local role %I', case when r.id is null then 'anon' else 'authenticated' end);
        begin
          execute cmd;
          reset role;
          abertos := abertos || r.papel || ':' || t.relname || ':' || op || ' ';
        exception
          when insufficient_privilege then reset role;          -- negado pela permissão (ou pela RLS)
          when others then reset role;                          -- passou da permissão e parou em outra regra
            abertos := abertos || r.papel || ':' || t.relname || ':' || op || ' ';
        end;
      end loop;
    end loop;
  end loop;

  -- funções oficiais continuam funcionando para o administrador
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from public.profiles where role = 'admin' and active order by id limit 1), 'role', 'authenticated')::text, true);
  set local role authenticated;
  v := public.cadastrar_proprietario('Teste 0015', 't0015@exemplo.invalid', null);
  w := public.cadastrar_terreno('TESTE-0015', 'Teste 0015');
  perform public.adicionar_proprietario_terreno(w, v, current_date, 'Teste 0015');
  reset role;
  if exists (select 1 from public.lots where id = w and owner_id = v) then ok := 'funcoes de cadastro do admin OK'; end if;

  -- e continuam negadas para o tesoureiro
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from public.profiles where role = 'treasurer' and active order by id limit 1), 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.cadastrar_terreno('TESTE-0015B', null);
    reset role; ok := ok || '; ERRO: tesoureiro cadastrou terreno';
  exception when raise_exception then reset role; ok := ok || '; tesoureiro recusado OK';
  end;

  raise exception 'LOG privilegios=[%] | tentativas=% | abertos=[%] | tabelas sem coluna de teste=[%] | %', coalesce(priv, ''), n, abertos, sem, ok;
end $$;
