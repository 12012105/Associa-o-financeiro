-- 0012 Núcleo financeiro (Etapa 3). Aplicada SOMENTE no Supabase de testes.
-- Regras: ver docs/CONSOLIDACAO-FINAL-ETAPA3.md.
-- Toda escrita passa por função SECURITY DEFINER com verificação de perfil e auditoria.
-- As tabelas só têm SELECT para authenticated (via RLS). Nada para anon.

-- ───────────── tipos ─────────────
create type public.tipo_cobranca as enum ('mensalidade', 'agua', 'energia');
create type public.situacao_cobranca as enum ('aberta', 'aguardando', 'quitada');
create type public.status_informe as enum ('aguardando', 'confirmado', 'rejeitado', 'desfeito');
create type public.status_competencia as enum ('em_preparacao', 'fechada');
create type public.status_despesa as enum ('aguardando', 'aprovada', 'rejeitada', 'estornada');

-- ───────────── tabelas ─────────────
create table public.lot_owners (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references public.lots(id),
  owner_id uuid not null references public.owners(id),
  valid_from date not null,
  valid_to date,
  created_by uuid,
  created_at timestamptz not null default now(),
  check (valid_to is null or valid_to >= valid_from)
);
create index lot_owners_lot_idx on public.lot_owners(lot_id);
create index lot_owners_owner_idx on public.lot_owners(owner_id);

create table public.lot_contribuinte (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references public.lots(id),
  comp_inicio date not null check (comp_inicio = date_trunc('month', comp_inicio)::date),
  comp_fim date check (comp_fim is null or (comp_fim = date_trunc('month', comp_fim)::date and comp_fim >= comp_inicio)),
  justificativa text not null check (length(btrim(justificativa)) > 0),
  created_by uuid,
  created_at timestamptz not null default now()
);
create index lot_contribuinte_lot_idx on public.lot_contribuinte(lot_id);

create table public.meters (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references public.lots(id),
  tipo public.tipo_cobranca not null check (tipo <> 'mensalidade'),
  identificacao text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index meters_lot_tipo_ativo on public.meters(lot_id, tipo) where active;

create table public.competencias (
  id uuid primary key default gen_random_uuid(),
  ref date not null unique check (ref = date_trunc('month', ref)::date),
  status public.status_competencia not null default 'em_preparacao',
  criada_por uuid,
  fechada_em timestamptz,
  fechada_por uuid,
  created_at timestamptz not null default now()
);

create table public.parametros_cobranca (
  id uuid primary key default gen_random_uuid(),
  vigencia_inicio date not null unique check (vigencia_inicio = date_trunc('month', vigencia_inicio)::date),
  mensalidade numeric(12,2) not null check (mensalidade >= 0),
  agua_franquia_valor numeric(12,2) not null check (agua_franquia_valor >= 0),
  agua_franquia_litros integer not null check (agua_franquia_litros > 0),
  agua_adicional_valor numeric(12,2) not null check (agua_adicional_valor >= 0),
  agua_intervalo_litros integer not null check (agua_intervalo_litros > 0),
  created_by uuid,
  created_at timestamptz not null default now()
);

create table public.tarifas_energia (
  id uuid primary key default gen_random_uuid(),
  vigencia_inicio date not null unique check (vigencia_inicio = date_trunc('month', vigencia_inicio)::date),
  valor_kwh numeric(14,8) not null check (valor_kwh > 0),
  created_by uuid,
  created_at timestamptz not null default now()
);

create table public.feriados (
  data date primary key,
  descricao text not null
);

create table public.leituras (
  id uuid primary key default gen_random_uuid(),
  meter_id uuid not null references public.meters(id),
  competencia_id uuid not null references public.competencias(id),
  valor numeric(14,3) not null check (valor >= 0),
  lida_em timestamptz not null default now(),
  lida_por uuid not null,
  unique (meter_id, competencia_id)
);

create table public.leitura_correcoes (
  id uuid primary key default gen_random_uuid(),
  leitura_id uuid not null references public.leituras(id),
  valor_anterior numeric(14,3) not null,
  valor_novo numeric(14,3) not null,
  corrigida_por uuid not null,
  corrigida_em timestamptz not null default now()
);

create table public.cobrancas (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references public.lots(id),
  codigo_terreno text not null,
  competencia_id uuid not null references public.competencias(id),
  tipo public.tipo_cobranca not null,
  valor numeric(12,2) not null check (valor >= 0),
  vencimento date not null,
  consumo numeric(14,3),
  meses_cobertos smallint not null default 1,
  situacao public.situacao_cobranca not null default 'aberta',
  created_at timestamptz not null default now(),
  unique (lot_id, competencia_id, tipo)
);
create index cobrancas_comp_idx on public.cobrancas(competencia_id);

create table public.cobranca_responsaveis (
  cobranca_id uuid not null references public.cobrancas(id),
  owner_id uuid not null references public.owners(id),
  primary key (cobranca_id, owner_id)
);
create index cobranca_resp_owner_idx on public.cobranca_responsaveis(owner_id);

create table public.pagamentos_informados (
  id uuid primary key default gen_random_uuid(),
  cobranca_id uuid not null references public.cobrancas(id),
  owner_id uuid not null references public.owners(id),
  status public.status_informe not null default 'aguardando',
  informado_em timestamptz not null default now(),
  informado_por uuid not null,
  conferido_em timestamptz,
  conferido_por uuid,
  motivo_rejeicao text,
  desfeito_em timestamptz,
  desfeito_por uuid,
  motivo_desfazer text
);
create unique index informe_um_aguardando on public.pagamentos_informados(cobranca_id) where status = 'aguardando';
create index informe_cobranca_idx on public.pagamentos_informados(cobranca_id);

create table public.despesa_categorias (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique check (length(btrim(nome)) > 0),
  ativa boolean not null default true
);

create table public.despesas (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  descricao text not null check (length(btrim(descricao)) > 0),
  categoria_id uuid not null references public.despesa_categorias(id),
  valor numeric(12,2) not null check (valor > 0),
  status public.status_despesa not null default 'aguardando',
  lancada_por uuid not null,
  lancada_em timestamptz not null default now(),
  decidida_por uuid,
  decidida_em timestamptz,
  motivo text,
  estornada_por uuid,
  estornada_em timestamptz,
  motivo_estorno text
);

-- ───────────── RLS e permissões ─────────────
do $$
declare t text;
begin
  foreach t in array array['lot_owners','lot_contribuinte','meters','competencias','parametros_cobranca',
    'tarifas_energia','feriados','leituras','leitura_correcoes','cobrancas','cobranca_responsaveis',
    'pagamentos_informados','despesa_categorias','despesas']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated, public', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

create policy lot_owners_select on public.lot_owners for select to authenticated
  using ((select public.app_is_staff()) or owner_id = (select public.app_current_owner_id()));
create policy lot_contribuinte_select on public.lot_contribuinte for select to authenticated
  using ((select public.app_is_staff()));
create policy meters_select on public.meters for select to authenticated
  using ((select public.app_is_staff()) or (select public.app_has_role(array['leitor']::public.app_role[])));
create policy leituras_select on public.leituras for select to authenticated
  using ((select public.app_is_staff()) or (select public.app_has_role(array['leitor']::public.app_role[])));
create policy leitura_correcoes_select on public.leitura_correcoes for select to authenticated
  using ((select public.app_is_staff()));
create policy competencias_select on public.competencias for select to authenticated
  using ((select public.app_is_staff())
         or (select public.app_has_role(array['leitor']::public.app_role[]))
         or (select public.app_current_owner_id()) is not null);
create policy parametros_select on public.parametros_cobranca for select to authenticated
  using ((select public.app_is_staff()));
create policy tarifas_select on public.tarifas_energia for select to authenticated
  using ((select public.app_is_staff()));
create policy feriados_select on public.feriados for select to authenticated
  using ((select public.app_is_staff()));
create policy cobrancas_select on public.cobrancas for select to authenticated
  using ((select public.app_is_staff())
         or exists (select 1 from public.cobranca_responsaveis cr
                    where cr.cobranca_id = cobrancas.id and cr.owner_id = (select public.app_current_owner_id())));
create policy cobranca_resp_select on public.cobranca_responsaveis for select to authenticated
  using ((select public.app_is_staff()) or owner_id = (select public.app_current_owner_id()));
create policy informes_select on public.pagamentos_informados for select to authenticated
  using ((select public.app_is_staff())
         or exists (select 1 from public.cobranca_responsaveis cr
                    where cr.cobranca_id = pagamentos_informados.cobranca_id
                      and cr.owner_id = (select public.app_current_owner_id())));
create policy despesa_cat_select on public.despesa_categorias for select to authenticated
  using ((select public.app_is_staff()));
create policy despesas_select on public.despesas for select to authenticated
  using ((select public.app_is_staff()));

-- ───────────── auxiliares internos ─────────────
create function public._audit(p_action text, p_table text, p_id text, p_details jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (user_id, user_email, action, table_name, record_id, details)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), p_action, p_table, p_id, p_details);
$$;

create function public.proximo_dia_util(p_data date)
returns date language plpgsql stable security definer set search_path = '' as $$
declare d date := p_data;
begin
  while extract(isodow from d) in (6, 7) or exists (select 1 from public.feriados f where f.data = d) loop
    d := d + 1;
  end loop;
  return d;
end $$;

create function public._exigir_papel(p_papeis public.app_role[], p_msg text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.app_has_role(p_papeis) then
    raise exception '%', p_msg;
  end if;
end $$;

create function public._just(p text)
returns text language plpgsql stable set search_path = '' as $$
begin
  if length(btrim(coalesce(p, ''))) = 0 then raise exception 'Informe a justificativa.'; end if;
  return btrim(p);
end $$;

-- ───────────── terrenos, proprietários, contribuinte, medidores ─────────────
create function public.cadastrar_proprietario(p_nome text, p_email text, p_phone text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador cadastra proprietários.');
  if length(btrim(coalesce(p_nome, ''))) = 0 then raise exception 'Informe o nome.'; end if;
  insert into public.owners (full_name) values (btrim(p_nome)) returning id into v;
  if length(btrim(coalesce(p_email, ''))) > 0 or length(btrim(coalesce(p_phone, ''))) > 0 then
    insert into public.owner_contacts (owner_id, email, phone)
    values (v, nullif(btrim(p_email), ''), nullif(btrim(p_phone), ''));
  end if;
  perform public._audit('PROPRIETARIO_CADASTRADO', 'owners', v::text, jsonb_build_object('nome', btrim(p_nome)));
  return v;
end $$;

create function public.cadastrar_terreno(p_code text, p_description text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador cadastra terrenos.');
  if length(btrim(coalesce(p_code, ''))) = 0 then raise exception 'Informe o código do terreno.'; end if;
  if exists (select 1 from public.lots where upper(code) = upper(btrim(p_code))) then
    raise exception 'Já existe um terreno com esse código.';
  end if;
  insert into public.lots (code, description) values (btrim(p_code), nullif(btrim(p_description), '')) returning id into v;
  perform public._audit('TERRENO_CADASTRADO', 'lots', v::text, jsonb_build_object('codigo', btrim(p_code)));
  return v;
end $$;

create function public.adicionar_proprietario_terreno(p_lot uuid, p_owner uuid, p_data date, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.lots%rowtype; j text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador altera a titularidade.');
  j := public._just(p_justificativa);
  if p_data is null then raise exception 'Informe a data de início.'; end if;
  select * into l from public.lots where id = p_lot for update;
  if not found then raise exception 'Terreno não encontrado.'; end if;
  if not exists (select 1 from public.owners where id = p_owner and active) then raise exception 'Proprietário não encontrado ou inativo.'; end if;
  if exists (select 1 from public.lot_owners where lot_id = p_lot and owner_id = p_owner and valid_to is null) then
    raise exception 'Esse proprietário já está vinculado ao terreno.';
  end if;
  insert into public.lot_owners (lot_id, owner_id, valid_from, created_by) values (p_lot, p_owner, p_data, (select auth.uid()));
  if l.owner_id is null then
    update public.lots set owner_id = p_owner, owner_since = p_data where id = p_lot;
  end if;
  perform public._audit('TERRENO_PROPRIETARIO_ADICIONADO', 'lots', p_lot::text,
    jsonb_build_object('owner', p_owner, 'data', p_data, 'justificativa', j));
end $$;

create function public.remover_coproprietario(p_lot uuid, p_owner uuid, p_data date, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.lots%rowtype; j text; outro uuid;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador altera a titularidade.');
  j := public._just(p_justificativa);
  if p_data is null then raise exception 'Informe a data.'; end if;
  select * into l from public.lots where id = p_lot for update;
  if not found then raise exception 'Terreno não encontrado.'; end if;
  if (select count(*) from public.lot_owners where lot_id = p_lot and valid_to is null) < 2 then
    raise exception 'O terreno precisa manter ao menos um proprietário. Use a troca de proprietário.';
  end if;
  update public.lot_owners set valid_to = p_data - 1
   where lot_id = p_lot and owner_id = p_owner and valid_to is null and valid_from < p_data;
  if not found then raise exception 'Vínculo não encontrado ou data anterior ao início do vínculo.'; end if;
  if l.owner_id = p_owner then
    select owner_id into outro from public.lot_owners where lot_id = p_lot and valid_to is null order by valid_from limit 1;
    update public.lots set owner_id = outro, owner_since = p_data where id = p_lot;
  end if;
  perform public._audit('TERRENO_PROPRIETARIO_REMOVIDO', 'lots', p_lot::text,
    jsonb_build_object('owner', p_owner, 'data', p_data, 'justificativa', j));
end $$;

create or replace function public.trocar_proprietario_terreno(p_lot uuid, p_novo_owner uuid, p_data date, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.lots%rowtype; j text; antigos uuid[];
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador pode trocar o proprietário do terreno.');
  j := public._just(p_justificativa);
  if p_novo_owner is null then raise exception 'Informe o novo proprietário.'; end if;
  if p_data is null then raise exception 'Informe a data da transferência.'; end if;
  select * into l from public.lots where id = p_lot for update;
  if not found then raise exception 'Terreno não encontrado.'; end if;
  if not exists (select 1 from public.owners where id = p_novo_owner and active) then
    raise exception 'Proprietário não encontrado ou inativo.';
  end if;
  select coalesce(array_agg(owner_id), '{}') into antigos from public.lot_owners where lot_id = p_lot and valid_to is null;
  if antigos = array[p_novo_owner] then raise exception 'O proprietário informado já é o atual.'; end if;
  if exists (select 1 from public.lot_owners where lot_id = p_lot and valid_to is null and valid_from >= p_data) then
    raise exception 'A data da transferência deve ser posterior ao início da titularidade atual.';
  end if;
  update public.lot_owners set valid_to = p_data - 1 where lot_id = p_lot and valid_to is null;
  insert into public.lot_owners (lot_id, owner_id, valid_from, created_by) values (p_lot, p_novo_owner, p_data, (select auth.uid()));
  update public.lots set owner_id = p_novo_owner, owner_since = p_data where id = p_lot;
  perform public._audit('TERRENO_PROPRIETARIO_ALTERADO', 'lots', p_lot::text,
    jsonb_build_object('de', antigos, 'para', p_novo_owner, 'data_transferencia', p_data, 'justificativa', j,
                       'leitura_na_transferencia', 'não exigida; última leitura mantida; consumo não dividido'));
end $$;

create function public.marcar_contribuinte(p_lot uuid, p_comp_inicio date, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare ini date; j text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador marca terreno contribuinte.');
  j := public._just(p_justificativa);
  if p_comp_inicio is null then raise exception 'Informe a competência inicial.'; end if;
  ini := date_trunc('month', p_comp_inicio)::date;
  if not exists (select 1 from public.lots where id = p_lot) then raise exception 'Terreno não encontrado.'; end if;
  if exists (select 1 from public.competencias where status = 'fechada' and ref >= ini) then
    raise exception 'A competência inicial deve ser posterior à última competência fechada.';
  end if;
  if exists (select 1 from public.lot_contribuinte where lot_id = p_lot and comp_fim is null) then
    raise exception 'O terreno já é contribuinte. Encerre o período atual antes.';
  end if;
  insert into public.lot_contribuinte (lot_id, comp_inicio, justificativa, created_by)
  values (p_lot, ini, j, (select auth.uid()));
  perform public._audit('CONTRIBUINTE_MARCADO', 'lots', p_lot::text, jsonb_build_object('inicio', ini, 'justificativa', j));
end $$;

create function public.encerrar_contribuinte(p_lot uuid, p_comp_fim date, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare fim date; j text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador altera terreno contribuinte.');
  j := public._just(p_justificativa);
  if p_comp_fim is null then raise exception 'Informe a última competência.'; end if;
  fim := date_trunc('month', p_comp_fim)::date;
  if exists (select 1 from public.competencias where status = 'fechada' and ref >= fim) then
    raise exception 'A competência final deve ser posterior à última competência fechada.';
  end if;
  update public.lot_contribuinte set comp_fim = fim where lot_id = p_lot and comp_fim is null and comp_inicio <= fim;
  if not found then raise exception 'Não há período contribuinte aberto para esse terreno (ou a data é anterior ao início).'; end if;
  perform public._audit('CONTRIBUINTE_ENCERRADO', 'lots', p_lot::text, jsonb_build_object('fim', fim, 'justificativa', j));
end $$;

create function public.cadastrar_medidor(p_lot uuid, p_tipo public.tipo_cobranca, p_identificacao text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador cadastra medidores.');
  if p_tipo = 'mensalidade' then raise exception 'Tipo de medidor inválido.'; end if;
  if not exists (select 1 from public.lots where id = p_lot) then raise exception 'Terreno não encontrado.'; end if;
  if exists (select 1 from public.meters where lot_id = p_lot and tipo = p_tipo and active) then
    raise exception 'Esse terreno já tem medidor ativo desse tipo.';
  end if;
  insert into public.meters (lot_id, tipo, identificacao) values (p_lot, p_tipo, nullif(btrim(p_identificacao), '')) returning id into v;
  perform public._audit('MEDIDOR_CADASTRADO', 'meters', v::text, jsonb_build_object('terreno', p_lot, 'tipo', p_tipo));
  return v;
end $$;

create function public.inativar_medidor(p_meter uuid, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare j text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador altera medidores.');
  j := public._just(p_justificativa);
  update public.meters set active = false where id = p_meter and active;
  if not found then raise exception 'Medidor não encontrado ou já inativo.'; end if;
  perform public._audit('MEDIDOR_INATIVADO', 'meters', p_meter::text, jsonb_build_object('justificativa', j));
end $$;

-- ───────────── valores e tarifas ─────────────
create function public.definir_parametros(p_vigencia date, p_mensalidade numeric, p_franquia_valor numeric,
  p_franquia_litros integer, p_adicional_valor numeric, p_intervalo_litros integer)
returns void language plpgsql security definer set search_path = '' as $$
declare ini date;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador altera mensalidade e água.');
  if p_vigencia is null then raise exception 'Informe a competência de início.'; end if;
  ini := date_trunc('month', p_vigencia)::date;
  if exists (select 1 from public.competencias where status = 'fechada' and ref >= ini) then
    raise exception 'Os novos valores só valem a partir de uma competência ainda não fechada.';
  end if;
  insert into public.parametros_cobranca (vigencia_inicio, mensalidade, agua_franquia_valor, agua_franquia_litros,
    agua_adicional_valor, agua_intervalo_litros, created_by)
  values (ini, p_mensalidade, p_franquia_valor, p_franquia_litros, p_adicional_valor, p_intervalo_litros, (select auth.uid()))
  on conflict (vigencia_inicio) do update set mensalidade = excluded.mensalidade,
    agua_franquia_valor = excluded.agua_franquia_valor, agua_franquia_litros = excluded.agua_franquia_litros,
    agua_adicional_valor = excluded.agua_adicional_valor, agua_intervalo_litros = excluded.agua_intervalo_litros,
    created_by = excluded.created_by;
  perform public._audit('PARAMETROS_DEFINIDOS', 'parametros_cobranca', ini::text,
    jsonb_build_object('mensalidade', p_mensalidade, 'franquia_valor', p_franquia_valor, 'franquia_litros', p_franquia_litros,
                       'adicional_valor', p_adicional_valor, 'intervalo_litros', p_intervalo_litros));
end $$;

create function public.definir_tarifa_energia(p_vigencia date, p_valor numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare ini date;
begin
  perform public._exigir_papel(array['admin','treasurer']::public.app_role[], 'Somente tesoureiro ou administrador informam a tarifa de energia.');
  if p_vigencia is null then raise exception 'Informe a competência de início.'; end if;
  ini := date_trunc('month', p_vigencia)::date;
  if exists (select 1 from public.competencias where status = 'fechada' and ref >= ini) then
    raise exception 'A nova tarifa só vale a partir de uma competência ainda não fechada.';
  end if;
  insert into public.tarifas_energia (vigencia_inicio, valor_kwh, created_by)
  values (ini, p_valor, (select auth.uid()))
  on conflict (vigencia_inicio) do update set valor_kwh = excluded.valor_kwh, created_by = excluded.created_by;
  perform public._audit('TARIFA_ENERGIA_DEFINIDA', 'tarifas_energia', ini::text, jsonb_build_object('valor_kwh', p_valor));
end $$;

create function public.cadastrar_feriado(p_data date, p_descricao text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador mantém os feriados.');
  if p_data is null or length(btrim(coalesce(p_descricao, ''))) = 0 then raise exception 'Informe data e descrição.'; end if;
  insert into public.feriados (data, descricao) values (p_data, btrim(p_descricao))
  on conflict (data) do update set descricao = excluded.descricao;
  perform public._audit('FERIADO_DEFINIDO', 'feriados', p_data::text, jsonb_build_object('descricao', btrim(p_descricao)));
end $$;

-- ───────────── competências e leituras ─────────────
create function public.abrir_competencia(p_ref date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare r date; v uuid;
begin
  perform public._exigir_papel(array['admin','treasurer']::public.app_role[], 'Somente administrador ou tesoureiro abrem a competência.');
  if p_ref is null then raise exception 'Informe o mês.'; end if;
  r := date_trunc('month', p_ref)::date;
  if exists (select 1 from public.competencias where status = 'em_preparacao') then
    raise exception 'Já existe uma competência em preparação. Feche-a antes de abrir outra.';
  end if;
  if exists (select 1 from public.competencias where ref >= r) then
    raise exception 'A competência deve ser posterior às já existentes.';
  end if;
  insert into public.competencias (ref, criada_por) values (r, (select auth.uid())) returning id into v;
  perform public._audit('COMPETENCIA_ABERTA', 'competencias', v::text, jsonb_build_object('ref', r));
  return v;
end $$;

create function public.painel_leituras(p_comp uuid)
returns table(meter_id uuid, codigo text, tipo public.tipo_cobranca, identificacao text, anterior numeric,
              anterior_ref date, atual numeric, lida_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare cref date;
begin
  if not (public.app_is_staff() or public.app_has_role(array['leitor']::public.app_role[])) then
    raise exception 'Sem permissão para consultar leituras.';
  end if;
  select c.ref into cref from public.competencias c where c.id = p_comp;
  return query
  select m.id, l.code, m.tipo, m.identificacao,
    (select r.valor from public.leituras r join public.competencias k on k.id = r.competencia_id
      where r.meter_id = m.id and k.ref < cref order by k.ref desc limit 1),
    (select k.ref from public.leituras r join public.competencias k on k.id = r.competencia_id
      where r.meter_id = m.id and k.ref < cref order by k.ref desc limit 1),
    (select r.valor from public.leituras r where r.meter_id = m.id and r.competencia_id = p_comp),
    (select r.lida_em from public.leituras r where r.meter_id = m.id and r.competencia_id = p_comp)
  from public.meters m join public.lots l on l.id = m.lot_id
  where m.active and l.active
  order by l.code, m.tipo;
end $$;

create function public.lancar_leitura(p_meter uuid, p_comp uuid, p_valor numeric)
returns text language plpgsql security definer set search_path = '' as $$
declare c public.competencias%rowtype; prev numeric; ex public.leituras%rowtype; uid uuid := (select auth.uid());
begin
  perform public._exigir_papel(array['admin','leitor']::public.app_role[], 'Somente o operador de leituras ou o administrador lançam leituras.');
  if p_valor is null or p_valor < 0 then raise exception 'Informe um valor válido.'; end if;
  select * into c from public.competencias where id = p_comp for update;
  if not found then raise exception 'Competência não encontrada.'; end if;
  if c.status <> 'em_preparacao' then raise exception 'A competência está fechada. Correção depois do fechamento é feita pelo administrador como ajuste.'; end if;
  if not exists (select 1 from public.meters where id = p_meter and active) then raise exception 'Medidor não encontrado ou inativo.'; end if;
  select r.valor into prev from public.leituras r join public.competencias k on k.id = r.competencia_id
   where r.meter_id = p_meter and k.ref < c.ref order by k.ref desc limit 1;
  if prev is not null and p_valor < prev then
    raise exception 'A leitura é menor que a anterior (%).', prev;
  end if;
  select * into ex from public.leituras where meter_id = p_meter and competencia_id = p_comp;
  if found then
    if ex.valor = p_valor then return 'igual'; end if;
    if ex.lida_por <> uid and not public.app_is_admin() then
      raise exception 'Só quem lançou a leitura ou o administrador pode corrigi-la.';
    end if;
    insert into public.leitura_correcoes (leitura_id, valor_anterior, valor_novo, corrigida_por) values (ex.id, ex.valor, p_valor, uid);
    update public.leituras set valor = p_valor where id = ex.id;
    perform public._audit('LEITURA_CORRIGIDA', 'leituras', ex.id::text, jsonb_build_object('de', ex.valor, 'para', p_valor));
    return 'corrigida';
  end if;
  insert into public.leituras (meter_id, competencia_id, valor, lida_por) values (p_meter, p_comp, p_valor, uid);
  perform public._audit('LEITURA_LANCADA', 'leituras', p_meter::text, jsonb_build_object('competencia', c.ref, 'valor', p_valor));
  return 'lancada';
end $$;

-- ───────────── cálculo e fechamento ─────────────
create function public.calcular_competencia(p_comp uuid)
returns table(lot_id uuid, codigo text, tipo public.tipo_cobranca, valor numeric, consumo numeric, meses integer,
              vencimento date, owner_ids uuid[], pendencia text)
language plpgsql stable security definer set search_path = '' as $$
declare
  c public.competencias%rowtype;
  par public.parametros_cobranca%rowtype;
  tar numeric;
  venc date;
  l record;
  m record;
  cur numeric;
  prev numeric;
  prev_ref date;
  v_owners uuid[];
  hoje date := current_date;
begin
  if not public.app_is_staff() then raise exception 'Sem permissão.'; end if;
  select * into c from public.competencias k where k.id = p_comp;
  if not found then raise exception 'Competência não encontrada.'; end if;
  if c.status <> 'em_preparacao' then raise exception 'A competência já está fechada.'; end if;
  select * into par from public.parametros_cobranca pc where pc.vigencia_inicio <= c.ref order by pc.vigencia_inicio desc limit 1;
  if not found then raise exception 'Defina os valores de mensalidade e água para esta competência.'; end if;
  select t.valor_kwh into tar from public.tarifas_energia t where t.vigencia_inicio <= c.ref order by t.vigencia_inicio desc limit 1;
  venc := public.proximo_dia_util(c.ref + 14);

  for l in select x.id, x.code from public.lots x where x.active order by x.code loop
    -- mensalidade: responsável = quem era proprietário no último dia do mês anterior
    if exists (select 1 from public.lot_contribuinte lc
               where lc.lot_id = l.id and lc.comp_inicio <= c.ref and (lc.comp_fim is null or lc.comp_fim >= c.ref)) then
      select coalesce(array_agg(lo.owner_id), '{}') into v_owners from public.lot_owners lo
       where lo.lot_id = l.id and lo.valid_from <= c.ref - 1 and (lo.valid_to is null or lo.valid_to >= c.ref - 1);
      lot_id := l.id; codigo := l.code; tipo := 'mensalidade'; consumo := null; meses := 1; vencimento := venc; owner_ids := v_owners;
      if cardinality(v_owners) = 0 then valor := null; pendencia := 'Sem proprietário na competência';
      else valor := par.mensalidade; pendencia := null; end if;
      return next;
    end if;

    -- água e energia: responsável = proprietário vigente na data em que a cobrança é gerada
    select coalesce(array_agg(lo.owner_id), '{}') into v_owners from public.lot_owners lo
     where lo.lot_id = l.id and lo.valid_from <= hoje and (lo.valid_to is null or lo.valid_to >= hoje);
    for m in select mm.id, mm.tipo from public.meters mm where mm.lot_id = l.id and mm.active order by mm.tipo loop
      lot_id := l.id; codigo := l.code; tipo := m.tipo; consumo := null; meses := null; vencimento := venc; owner_ids := v_owners; valor := null;
      select r.valor into cur from public.leituras r where r.meter_id = m.id and r.competencia_id = c.id;
      if cur is null then pendencia := 'Sem leitura'; return next; continue; end if;
      select r.valor, k.ref into prev, prev_ref from public.leituras r join public.competencias k on k.id = r.competencia_id
       where r.meter_id = m.id and k.ref < c.ref order by k.ref desc limit 1;
      if prev is null then pendencia := 'Leitura de referência (primeira)'; return next; continue; end if;
      consumo := cur - prev;
      meses := (extract(year from c.ref)::int - extract(year from prev_ref)::int) * 12
             + (extract(month from c.ref)::int - extract(month from prev_ref)::int);
      if cardinality(v_owners) = 0 then pendencia := 'Sem proprietário'; return next; continue; end if;
      if m.tipo = 'agua' then
        valor := meses * par.agua_franquia_valor
               + par.agua_adicional_valor * ceil(greatest(0, consumo - par.agua_franquia_litros * meses) / par.agua_intervalo_litros);
        pendencia := null;
      else
        if tar is null then pendencia := 'Sem tarifa de energia';
        else valor := round(consumo * tar, 2); pendencia := null; end if;
      end if;
      return next;
    end loop;
  end loop;
end $$;

create function public.fechar_competencia(p_comp uuid, p_aceitar_pendencias boolean default false)
returns integer language plpgsql security definer set search_path = '' as $$
declare c public.competencias%rowtype; r record; cid uuid; n integer := 0; pend integer; sem_tarifa integer;
begin
  perform public._exigir_papel(array['admin','treasurer']::public.app_role[], 'Somente administrador ou tesoureiro fecham a competência.');
  select * into c from public.competencias where id = p_comp for update;
  if not found then raise exception 'Competência não encontrada.'; end if;
  if c.status <> 'em_preparacao' then raise exception 'A competência já está fechada.'; end if;
  select count(*) filter (where x.pendencia = 'Sem tarifa de energia'),
         count(*) filter (where x.pendencia in ('Sem leitura', 'Sem proprietário', 'Sem proprietário na competência'))
    into sem_tarifa, pend from public.calcular_competencia(p_comp) x;
  if sem_tarifa > 0 then raise exception 'A energia aguarda a tarifa. Informe a tarifa de energia antes de fechar.'; end if;
  if pend > 0 and not p_aceitar_pendencias then
    raise exception 'Há % pendência(s). Confirme para fechar mesmo assim.', pend;
  end if;
  for r in select * from public.calcular_competencia(p_comp) x where x.valor is not null loop
    insert into public.cobrancas (lot_id, codigo_terreno, competencia_id, tipo, valor, vencimento, consumo, meses_cobertos)
    values (r.lot_id, r.codigo, p_comp, r.tipo, r.valor, r.vencimento, r.consumo, coalesce(r.meses, 1))
    returning id into cid;
    insert into public.cobranca_responsaveis (cobranca_id, owner_id) select cid, unnest(r.owner_ids);
    n := n + 1;
  end loop;
  update public.competencias set status = 'fechada', fechada_em = now(), fechada_por = (select auth.uid()) where id = p_comp;
  perform public._audit('COMPETENCIA_FECHADA', 'competencias', p_comp::text,
    jsonb_build_object('ref', c.ref, 'cobrancas_geradas', n, 'pendencias_aceitas', pend));
  return n;
end $$;

-- ───────────── pagamentos ─────────────
create function public.informar_pagamento(p_cobranca uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_owner uuid := public.app_current_owner_id(); cb public.cobrancas%rowtype; v uuid;
begin
  if v_owner is null then raise exception 'Somente o proprietário com acesso liberado informa pagamento.'; end if;
  select * into cb from public.cobrancas where id = p_cobranca for update;
  if not found then raise exception 'Cobrança não encontrada.'; end if;
  if not exists (select 1 from public.cobranca_responsaveis where cobranca_id = p_cobranca and owner_id = v_owner) then
    raise exception 'Essa cobrança não pertence ao seu acesso.';
  end if;
  if cb.situacao = 'quitada' then raise exception 'Essa cobrança já está quitada.'; end if;
  if cb.situacao = 'aguardando' then raise exception 'Já existe um informe aguardando conferência.'; end if;
  insert into public.pagamentos_informados (cobranca_id, owner_id, informado_por)
  values (p_cobranca, v_owner, (select auth.uid())) returning id into v;
  update public.cobrancas set situacao = 'aguardando' where id = p_cobranca;
  perform public._audit('PAGAMENTO_INFORMADO', 'pagamentos_informados', v::text, jsonb_build_object('cobranca', p_cobranca));
  return v;
end $$;

create function public.conferir_pagamento(p_informe uuid, p_confirmar boolean, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare i public.pagamentos_informados%rowtype; m text;
begin
  perform public._exigir_papel(array['admin','treasurer']::public.app_role[], 'Somente o tesoureiro (ou administrador) confere pagamentos.');
  select * into i from public.pagamentos_informados where id = p_informe for update;
  if not found then raise exception 'Informe não encontrado.'; end if;
  if i.status <> 'aguardando' then raise exception 'Esse informe já foi conferido.'; end if;
  if p_confirmar then
    update public.pagamentos_informados set status = 'confirmado', conferido_em = now(), conferido_por = (select auth.uid()) where id = p_informe;
    update public.cobrancas set situacao = 'quitada' where id = i.cobranca_id;
    perform public._audit('PAGAMENTO_CONFIRMADO', 'pagamentos_informados', p_informe::text, jsonb_build_object('cobranca', i.cobranca_id));
  else
    m := public._just(p_motivo);
    update public.pagamentos_informados set status = 'rejeitado', conferido_em = now(), conferido_por = (select auth.uid()), motivo_rejeicao = m where id = p_informe;
    update public.cobrancas set situacao = 'aberta' where id = i.cobranca_id;
    perform public._audit('PAGAMENTO_REJEITADO', 'pagamentos_informados', p_informe::text, jsonb_build_object('cobranca', i.cobranca_id, 'motivo', m));
  end if;
end $$;

create function public.desfazer_confirmacao(p_informe uuid, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare i public.pagamentos_informados%rowtype; j text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador desfaz uma confirmação.');
  j := public._just(p_justificativa);
  select * into i from public.pagamentos_informados where id = p_informe for update;
  if not found then raise exception 'Informe não encontrado.'; end if;
  if i.status <> 'confirmado' then raise exception 'Só é possível desfazer uma confirmação.'; end if;
  update public.pagamentos_informados set status = 'desfeito', desfeito_em = now(), desfeito_por = (select auth.uid()), motivo_desfazer = j where id = p_informe;
  update public.cobrancas set situacao = 'aberta' where id = i.cobranca_id;
  perform public._audit('CONFIRMACAO_DESFEITA', 'pagamentos_informados', p_informe::text, jsonb_build_object('cobranca', i.cobranca_id, 'justificativa', j));
end $$;

-- ───────────── despesas ─────────────
create function public.lancar_despesa(p_data date, p_descricao text, p_categoria uuid, p_valor numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform public._exigir_papel(array['admin','treasurer']::public.app_role[], 'Somente o tesoureiro (ou administrador) lança despesas.');
  if p_data is null then raise exception 'Informe a data.'; end if;
  if not exists (select 1 from public.despesa_categorias where id = p_categoria and ativa) then raise exception 'Categoria inválida.'; end if;
  insert into public.despesas (data, descricao, categoria_id, valor, lancada_por)
  values (p_data, btrim(p_descricao), p_categoria, p_valor, (select auth.uid())) returning id into v;
  perform public._audit('DESPESA_LANCADA', 'despesas', v::text, jsonb_build_object('valor', p_valor));
  return v;
end $$;

create function public.reenviar_despesa(p_id uuid, p_data date, p_descricao text, p_categoria uuid, p_valor numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare d public.despesas%rowtype;
begin
  perform public._exigir_papel(array['admin','treasurer']::public.app_role[], 'Sem permissão.');
  select * into d from public.despesas where id = p_id for update;
  if not found then raise exception 'Despesa não encontrada.'; end if;
  if d.status <> 'rejeitada' then raise exception 'Só despesa rejeitada pode ser corrigida e reenviada.'; end if;
  if d.lancada_por <> (select auth.uid()) then raise exception 'Só quem lançou a despesa pode reenviá-la.'; end if;
  if not exists (select 1 from public.despesa_categorias where id = p_categoria and ativa) then raise exception 'Categoria inválida.'; end if;
  update public.despesas set data = p_data, descricao = btrim(p_descricao), categoria_id = p_categoria, valor = p_valor,
    status = 'aguardando', decidida_por = null, decidida_em = null where id = p_id;
  perform public._audit('DESPESA_REENVIADA', 'despesas', p_id::text,
    jsonb_build_object('antes', jsonb_build_object('valor', d.valor, 'descricao', d.descricao, 'motivo_rejeicao', d.motivo), 'depois_valor', p_valor));
end $$;

create function public.decidir_despesa(p_id uuid, p_aprovar boolean, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare d public.despesas%rowtype; m text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador aprova ou rejeita despesas.');
  select * into d from public.despesas where id = p_id for update;
  if not found then raise exception 'Despesa não encontrada.'; end if;
  if d.status <> 'aguardando' then raise exception 'Essa despesa já foi decidida.'; end if;
  if d.lancada_por = (select auth.uid()) then raise exception 'O administrador não decide a própria despesa.'; end if;
  if p_aprovar then
    update public.despesas set status = 'aprovada', decidida_por = (select auth.uid()), decidida_em = now(), motivo = null where id = p_id;
    perform public._audit('DESPESA_APROVADA', 'despesas', p_id::text, jsonb_build_object('valor', d.valor));
  else
    m := public._just(p_motivo);
    update public.despesas set status = 'rejeitada', decidida_por = (select auth.uid()), decidida_em = now(), motivo = m where id = p_id;
    perform public._audit('DESPESA_REJEITADA', 'despesas', p_id::text, jsonb_build_object('motivo', m));
  end if;
end $$;

create function public.estornar_despesa(p_id uuid, p_justificativa text)
returns void language plpgsql security definer set search_path = '' as $$
declare j text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador estorna despesas.');
  j := public._just(p_justificativa);
  update public.despesas set status = 'estornada', estornada_por = (select auth.uid()), estornada_em = now(), motivo_estorno = j
   where id = p_id and status = 'aprovada';
  if not found then raise exception 'Só despesa aprovada pode ser estornada.'; end if;
  perform public._audit('DESPESA_ESTORNADA', 'despesas', p_id::text, jsonb_build_object('justificativa', j));
end $$;

create function public.salvar_categoria(p_id uuid, p_nome text, p_ativa boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador mantém as categorias.');
  if length(btrim(coalesce(p_nome, ''))) = 0 then raise exception 'Informe o nome.'; end if;
  if p_id is null then
    insert into public.despesa_categorias (nome, ativa) values (btrim(p_nome), coalesce(p_ativa, true));
  else
    update public.despesa_categorias set nome = btrim(p_nome), ativa = coalesce(p_ativa, true) where id = p_id;
  end if;
  perform public._audit('CATEGORIA_DESPESA_SALVA', 'despesa_categorias', coalesce(p_id::text, btrim(p_nome)), jsonb_build_object('ativa', p_ativa));
end $$;

-- ───────────── portal do proprietário ─────────────
create function public.meus_terrenos()
returns table(lot_id uuid, codigo text, desde date, contribuinte boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_owner uuid := public.app_current_owner_id(); mes date := date_trunc('month', current_date)::date;
begin
  if v_owner is null then raise exception 'Sem acesso ao portal.'; end if;
  return query
  select l.id, l.code, lo.valid_from,
         exists (select 1 from public.lot_contribuinte lc where lc.lot_id = l.id and lc.comp_inicio <= mes and (lc.comp_fim is null or lc.comp_fim >= mes))
  from public.lot_owners lo join public.lots l on l.id = lo.lot_id
  where lo.owner_id = v_owner and (lo.valid_to is null or lo.valid_to >= current_date)
  order by l.code;
end $$;

-- ───────────── permissões das funções ─────────────
revoke all on function public._audit(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.proximo_dia_util(date) from public, anon, authenticated;
revoke all on function public._exigir_papel(public.app_role[], text) from public, anon, authenticated;
revoke all on function public._just(text) from public, anon, authenticated;

do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname = any (array['cadastrar_proprietario','cadastrar_terreno','adicionar_proprietario_terreno',
        'remover_coproprietario','trocar_proprietario_terreno','marcar_contribuinte','encerrar_contribuinte',
        'cadastrar_medidor','inativar_medidor','definir_parametros','definir_tarifa_energia','cadastrar_feriado',
        'abrir_competencia','painel_leituras','lancar_leitura','calcular_competencia','fechar_competencia',
        'informar_pagamento','conferir_pagamento','desfazer_confirmacao','lancar_despesa','reenviar_despesa',
        'decidir_despesa','estornar_despesa','salvar_categoria','meus_terrenos'])
  loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;

-- ───────────── dados de partida ─────────────
-- Titularidade atual a partir do cadastro existente (data de início: owner_since ou 2000-01-01).
insert into public.lot_owners (lot_id, owner_id, valid_from)
select id, owner_id, coalesce(owner_since, date '2000-01-01') from public.lots where owner_id is not null;

insert into public.despesa_categorias (nome) values
  ('Energia elétrica das áreas comuns'), ('Água das áreas comuns'), ('Manutenção e reparos'),
  ('Limpeza e jardinagem'), ('Segurança'), ('Material de consumo'), ('Serviços de terceiros'),
  ('Taxas e tarifas'), ('Impostos e contribuições'), ('Eventos e confraternizações'), ('Outras');

insert into public.feriados (data, descricao) values
  ('2026-01-01','Confraternização Universal'), ('2026-04-03','Sexta-feira Santa'), ('2026-04-21','Tiradentes'),
  ('2026-05-01','Dia do Trabalho'), ('2026-09-07','Independência'), ('2026-10-12','Nossa Senhora Aparecida'),
  ('2026-11-02','Finados'), ('2026-11-15','Proclamação da República'), ('2026-11-20','Consciência Negra'),
  ('2026-12-25','Natal'),
  ('2027-01-01','Confraternização Universal'), ('2027-03-26','Sexta-feira Santa'), ('2027-04-21','Tiradentes'),
  ('2027-05-01','Dia do Trabalho'), ('2027-09-07','Independência'), ('2027-10-12','Nossa Senhora Aparecida'),
  ('2027-11-02','Finados'), ('2027-11-15','Proclamação da República'), ('2027-11-20','Consciência Negra'),
  ('2027-12-25','Natal');
