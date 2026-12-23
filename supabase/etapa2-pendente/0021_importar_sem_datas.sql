-- 0021 (somente no Supabase de TESTES)
-- Importação aceita planilha sem as datas, a pedido do usuário (23/12/2026). Substitui a função da 0020.
--  * "Proprietário desde" vazio: o vínculo recebe 2000-01-01, a mesma marca de "sem data" já usada na 0012. As telas mostram "Não informada".
--    Efeito: a pessoa responde pelas cobranças desde o início do sistema.
--  * "Contribuinte" = Sim sem o mês: o terreno é cadastrado, mas NÃO vira contribuinte (sem mensalidade) até o mês ser informado.
--    A lista desses terrenos fica no aviso e na auditoria (terrenos_contribuintes_sem_mes).
--  * Data preenchida e inválida continua sendo erro.

create or replace function public.importar_cadastros(p_linhas jsonb, p_gravar boolean, p_justificativa text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  erros jsonb := '[]'; avisos jsonb := '[]'; lotes jsonb := '{}'; donos jsonb := '{}'; vinc jsonb := '{}';
  x jsonb; l jsonb; d jsonb; n int; j text; ult date; hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_code text; k text; v_nome text; kn text; v_fone text; v_email text; v_desde date; v_mes date; campo text; r record;
  o_id uuid; o_qtd int; c_email text; c_fone text; v_lot uuid;
  q_novos int := 0; q_exist int := 0; q_vinc int := 0; q_contrib int := 0; q_agua int := 0; q_luz int := 0; q_sem int := 0;
  q_sem_data int := 0; sem_mes text[] := '{}'; sem_info constant date := date '2000-01-01';
  resumo jsonb;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador importa cadastros.');
  if p_gravar then j := public._just(p_justificativa); end if;
  if jsonb_typeof(p_linhas) is distinct from 'array' or jsonb_array_length(p_linhas) = 0 then
    raise exception 'A planilha não tem nenhuma linha preenchida.';
  end if;
  if jsonb_array_length(p_linhas) > 500 then raise exception 'A planilha tem mais de 500 linhas. Divida em partes.'; end if;
  perform pg_advisory_xact_lock(hashtext('importar_cadastros'));
  select max(ref) into ult from public.competencias where status = 'fechada';

  for x in select value from jsonb_array_elements(p_linhas) loop
    n := (x ->> 'linha')::int;
    v_code := regexp_replace(btrim(coalesce(x ->> 'terreno', '')), '\s+', ' ', 'g');
    k := upper(v_code);
    v_nome := regexp_replace(btrim(coalesce(x ->> 'proprietario', '')), '\s+', ' ', 'g');
    kn := lower(v_nome);
    v_fone := regexp_replace(coalesce(x ->> 'telefone', ''), '\D', '', 'g');
    v_email := lower(btrim(coalesce(x ->> 'email', '')));

    if v_code = '' then erros := erros || jsonb_build_object('linha', n, 'texto', 'Falta o código do terreno.'); continue; end if;
    if length(v_code) > 40 then erros := erros || jsonb_build_object('linha', n, 'texto', 'Código do terreno com mais de 40 caracteres.'); continue; end if;

    foreach campo in array array['contribuinte', 'hidrometro', 'energia'] loop
      if coalesce(x ->> campo, '') not in ('', 'sim', 'nao') then
        erros := erros || jsonb_build_object('linha', n, 'texto', format('Em "%s", use Sim ou Não.',
          case campo when 'contribuinte' then 'Contribuinte' when 'hidrometro' then 'Tem hidrômetro' else 'Tem medidor de energia' end));
      end if;
    end loop;

    -- Dados do terreno
    v_mes := public._data_iso(x ->> 'contribuinte_desde');
    if lotes ? k then
      l := lotes -> k;
      foreach campo in array array['descricao', 'contribuinte', 'contribuinte_desde', 'hidrometro', 'hidrometro_numero', 'energia', 'energia_numero'] loop
        if btrim(coalesce(x ->> campo, '')) not in ('', btrim(coalesce(l ->> campo, ''))) then
          erros := erros || jsonb_build_object('linha', n, 'texto', format('O terreno %s já apareceu na linha %s com dados diferentes. Na linha repetida, preencha só o outro proprietário.', v_code, l ->> 'linha'));
          exit;
        end if;
      end loop;
      if v_nome = '' then erros := erros || jsonb_build_object('linha', n, 'texto', format('Terreno %s repetido (já está na linha %s).', v_code, l ->> 'linha')); end if;
    else
      lotes := lotes || jsonb_build_object(k, x || jsonb_build_object('terreno', v_code));
      if exists (select 1 from public.lots where upper(btrim(code)) = k) then
        erros := erros || jsonb_build_object('linha', n, 'texto', format('O terreno %s já está cadastrado. A importação só cria terrenos novos.', v_code));
      end if;
      if length(btrim(coalesce(x ->> 'descricao', ''))) > 200 then erros := erros || jsonb_build_object('linha', n, 'texto', 'Descrição com mais de 200 caracteres.'); end if;
      if x ->> 'contribuinte' = 'sim' then
        if btrim(coalesce(x ->> 'contribuinte_desde', '')) = '' then sem_mes := sem_mes || v_code;
        else q_contrib := q_contrib + 1; end if;
        if btrim(coalesce(x ->> 'contribuinte_desde', '')) <> '' and v_mes is null then
          erros := erros || jsonb_build_object('linha', n, 'texto', 'Em "Contribuinte desde", informe um mês válido (mês/ano) ou deixe vazio.');
        elsif v_mes is not null and ult is not null and date_trunc('month', v_mes)::date <= ult then
          erros := erros || jsonb_build_object('linha', n, 'texto', format('"Contribuinte desde" precisa ser depois de %s, o último mês fechado.', to_char(ult, 'MM/YYYY')));
        end if;
      elsif btrim(coalesce(x ->> 'contribuinte_desde', '')) <> '' then
        erros := erros || jsonb_build_object('linha', n, 'texto', '"Contribuinte desde" preenchido, mas o terreno não está marcado como contribuinte.');
      end if;
      if x ->> 'hidrometro' = 'sim' then q_agua := q_agua + 1;
      elsif btrim(coalesce(x ->> 'hidrometro_numero', '')) <> '' then erros := erros || jsonb_build_object('linha', n, 'texto', 'Há número de hidrômetro, mas "Tem hidrômetro" não está como Sim.'); end if;
      if x ->> 'energia' = 'sim' then q_luz := q_luz + 1;
      elsif btrim(coalesce(x ->> 'energia_numero', '')) <> '' then erros := erros || jsonb_build_object('linha', n, 'texto', 'Há número de medidor de energia, mas "Tem medidor de energia" não está como Sim.'); end if;
      if greatest(length(btrim(coalesce(x ->> 'hidrometro_numero', ''))), length(btrim(coalesce(x ->> 'energia_numero', '')))) > 60 then
        erros := erros || jsonb_build_object('linha', n, 'texto', 'Número de medidor com mais de 60 caracteres.');
      end if;
      if v_nome = '' then
        q_sem := q_sem + 1;
        avisos := avisos || jsonb_build_object('linha', n, 'texto', format('Terreno %s sem proprietário: não terá cobrança até ter um.', v_code));
      end if;
    end if;

    -- Proprietário
    if v_nome = '' then
      if v_fone <> '' or v_email <> '' or btrim(coalesce(x ->> 'desde', '')) <> '' then
        erros := erros || jsonb_build_object('linha', n, 'texto', 'Há telefone, e-mail ou data, mas falta o nome do proprietário.');
      end if;
      continue;
    end if;
    if length(v_nome) < 3 or length(v_nome) > 120 then erros := erros || jsonb_build_object('linha', n, 'texto', 'Nome do proprietário precisa ter de 3 a 120 caracteres.'); end if;
    if btrim(coalesce(x ->> 'telefone', '')) <> '' and v_fone !~ '^\d{10,11}$' then erros := erros || jsonb_build_object('linha', n, 'texto', 'Telefone inválido. Informe DDD e número.'); end if;
    if v_email <> '' and (length(v_email) > 254 or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$') then erros := erros || jsonb_build_object('linha', n, 'texto', 'E-mail inválido.'); end if;
    v_desde := public._data_iso(x ->> 'desde');
    if btrim(coalesce(x ->> 'desde', '')) = '' then v_desde := sem_info; q_sem_data := q_sem_data + 1; end if;
    if v_desde is null then
      erros := erros || jsonb_build_object('linha', n, 'texto', 'Em "Proprietário desde", informe uma data válida (dia/mês/ano) ou deixe vazio.');
    elsif v_desde > hoje or v_desde < date '1950-01-01' then
      erros := erros || jsonb_build_object('linha', n, 'texto', '"Proprietário desde" precisa ser uma data entre 1950 e hoje.');
    end if;

    if vinc ? (k || '|' || kn) then
      erros := erros || jsonb_build_object('linha', n, 'texto', format('%s já está no terreno %s em outra linha.', v_nome, v_code));
    else
      vinc := vinc || jsonb_build_object(k || '|' || kn, jsonb_build_object('lote', k, 'dono', kn, 'desde', v_desde, 'linha', n));
      q_vinc := q_vinc + 1;
    end if;

    if donos ? kn then
      d := donos -> kn;
      if (v_fone <> '' and d ->> 'fone' <> '' and v_fone <> d ->> 'fone') or (v_email <> '' and d ->> 'email' <> '' and v_email <> d ->> 'email') then
        erros := erros || jsonb_build_object('linha', n, 'texto', format('%s já apareceu na linha %s com outro telefone ou e-mail. Se for a mesma pessoa, deixe igual; se forem duas pessoas com o mesmo nome, cadastre uma delas pela tela.', v_nome, d ->> 'linha'));
      end if;
      donos := jsonb_set(jsonb_set(donos, array[kn, 'fone'], to_jsonb(coalesce(nullif(d ->> 'fone', ''), v_fone))), array[kn, 'email'], to_jsonb(coalesce(nullif(d ->> 'email', ''), v_email)));
    else
      select count(*), min(o.id::text)::uuid into o_qtd, o_id from public.owners o
       where o.active and lower(regexp_replace(btrim(o.full_name), '\s+', ' ', 'g')) = kn;
      if o_qtd > 1 then
        erros := erros || jsonb_build_object('linha', n, 'texto', format('Já existem %s proprietários chamados %s. Vincule este terreno pela tela.', o_qtd, v_nome));
      elsif o_qtd = 1 then
        q_exist := q_exist + 1;
        select lower(coalesce(c.email, '')), regexp_replace(coalesce(c.phone, ''), '\D', '', 'g') into c_email, c_fone from public.owner_contacts c where c.owner_id = o_id;
        if (v_fone <> '' and coalesce(c_fone, '') <> '' and v_fone <> c_fone) or (v_email <> '' and coalesce(c_email, '') <> '' and v_email <> c_email) then
          erros := erros || jsonb_build_object('linha', n, 'texto', format('Já existe um proprietário chamado %s com outro telefone ou e-mail. Confira se é a mesma pessoa.', v_nome));
        else
          avisos := avisos || jsonb_build_object('linha', n, 'texto', format('%s já está cadastrado: o terreno será ligado a esse cadastro, sem mudar os dados dele.', v_nome));
        end if;
      else
        q_novos := q_novos + 1;
      end if;
      donos := donos || jsonb_build_object(kn, jsonb_build_object('linha', n, 'nome', v_nome, 'fone', v_fone, 'email', v_email, 'id', o_id));
    end if;
  end loop;

  -- A mensalidade é de quem era dono no último dia do mês anterior: avisa se o 1º mês ficar sem responsável.
  for r in select e.key, e.value v from jsonb_each(lotes) e where e.value ->> 'contribuinte' = 'sim' loop
    v_mes := date_trunc('month', public._data_iso(r.v ->> 'contribuinte_desde'))::date;
    if v_mes is not null and exists (select 1 from jsonb_each(vinc) w where w.value ->> 'lote' = r.key)
       and not exists (select 1 from jsonb_each(vinc) w where w.value ->> 'lote' = r.key and (w.value ->> 'desde')::date < v_mes) then
      avisos := avisos || jsonb_build_object('linha', (r.v ->> 'linha')::int, 'texto', format('Terreno %s: em %s ainda não havia proprietário no mês anterior, então essa mensalidade não será cobrada.', r.v ->> 'terreno', to_char(v_mes, 'MM/YYYY')));
    end if;
  end loop;

  if q_sem_data > 0 then
    avisos := avisos || jsonb_build_object('linha', 0, 'texto', format('%s linha(s) sem "Proprietário desde": a data ficará como não informada, e a pessoa valerá como proprietária desde antes do início do sistema.', q_sem_data));
  end if;
  if cardinality(sem_mes) > 0 then
    avisos := avisos || jsonb_build_object('linha', 0, 'texto', format('%s terreno(s) com Contribuinte = Sim, mas sem o mês. Serão cadastrados SEM mensalidade até o mês ser informado na tela do terreno: %s.', cardinality(sem_mes), array_to_string(sem_mes, ', ')));
  end if;

  resumo := jsonb_build_object('terrenos', (select count(*) from jsonb_object_keys(lotes)), 'proprietarios_novos', q_novos, 'proprietarios_existentes', q_exist,
    'vinculos', q_vinc, 'contribuintes', q_contrib, 'hidrometros', q_agua, 'medidores_energia', q_luz, 'sem_proprietario', q_sem,
    'sem_data', q_sem_data, 'contribuintes_sem_mes', cardinality(sem_mes));

  if p_gravar then
    if jsonb_array_length(erros) > 0 then raise exception 'A planilha tem erros. Nada foi gravado.'; end if;
    for r in select e.key, e.value v from jsonb_each(donos) e order by (e.value ->> 'linha')::int loop
      if r.v ->> 'id' is null then
        donos := jsonb_set(donos, array[r.key, 'id'], to_jsonb(public.cadastrar_proprietario(r.v ->> 'nome', r.v ->> 'email', r.v ->> 'fone')));
      end if;
    end loop;
    for r in select e.key, e.value v from jsonb_each(lotes) e order by (e.value ->> 'linha')::int loop
      v_lot := public.cadastrar_terreno(r.v ->> 'terreno', r.v ->> 'descricao');
      for x in select w.value from jsonb_each(vinc) w where w.value ->> 'lote' = r.key order by (w.value ->> 'linha')::int loop
        perform public.adicionar_proprietario_terreno(v_lot, (donos -> (x ->> 'dono') ->> 'id')::uuid, (x ->> 'desde')::date, j);
      end loop;
      if r.v ->> 'contribuinte' = 'sim' and btrim(coalesce(r.v ->> 'contribuinte_desde', '')) <> '' then perform public.marcar_contribuinte(v_lot, public._data_iso(r.v ->> 'contribuinte_desde'), j); end if;
      if r.v ->> 'hidrometro' = 'sim' then perform public.cadastrar_medidor(v_lot, 'agua', r.v ->> 'hidrometro_numero'); end if;
      if r.v ->> 'energia' = 'sim' then perform public.cadastrar_medidor(v_lot, 'energia', r.v ->> 'energia_numero'); end if;
    end loop;
    perform public._audit('IMPORTACAO_CADASTROS', 'lots', null, resumo || jsonb_build_object('justificativa', j, 'terrenos_contribuintes_sem_mes', to_jsonb(sem_mes)));
  end if;

  return jsonb_build_object('gravado', p_gravar, 'erros', erros, 'avisos', avisos, 'resumo', resumo);
end $$;

revoke all on function public.importar_cadastros(jsonb, boolean, text) from public, anon, authenticated, service_role;
grant execute on function public.importar_cadastros(jsonb, boolean, text) to authenticated;
