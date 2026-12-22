-- =====================================================================
-- 0003 - Proprietários, terrenos e vínculo com o Portal do Associado
-- Cria tabelas NOVAS. Não altera nenhuma tabela, dado ou permissão
-- existente. Pré-requisito: 0002 já aplicado.
--
-- Decisões:
--  * Terreno tem UM proprietário atual (sem histórico complexo).
--    O terreno pode ser cadastrado SEM proprietário identificado
--    (owner_id vazio = "pendente"), sem criar proprietário fictício.
--  * Ao trocar de proprietário, o sistema guarda apenas o proprietário
--    IMEDIATAMENTE anterior (previous_owner_id) e exige a data da
--    transferência (owner_since). Isso permite cumprir a regra:
--    a mensalidade do mês da transferência é do proprietário anterior.
--    O histórico completo continua na auditoria.
--  * O proprietário pode existir sem acesso ao portal. O acesso fica
--    "pendente" até o administrador vincular um usuário e liberar.
--  * Cobranças (Etapa 3) guardarão o proprietário responsável no
--    momento da geração; por isso não dependem do terreno atual.
--  * Somente o ADMINISTRADOR cadastra, altera ou corrige proprietários,
--    contatos e terrenos. O tesoureiro consulta (e usa nas operações
--    financeiras).
--  * E-mail e telefone ficam em tabela própria (owner_contacts): só
--    administrador e tesoureiro consultam; consulta e auditor não; o
--    associado vê só o próprio. A auditoria mascara esses dados.
--  * CPF nunca é guardado: só o HMAC (calculado no servidor) e os 4
--    últimos dígitos. Ninguém logado lê o HMAC e ninguém logado grava as
--    colunas de CPF diretamente: só funções protegidas.
--  * Justificativa OBRIGATÓRIA (e auditoria) para: liberar ou bloquear acesso ao
--    portal (alterar_acesso_portal), trocar/identificar o proprietário de um
--    terreno (trocar_proprietario_terreno), definir CPF (definir_cpf_proprietario)
--    e, em 0005, aprovar, rejeitar, reabrir e corrigir CPF de solicitações.
--    Edição de contatos: auditada (dados mascarados), sem justificativa.
--  * Liberar acesso (função acima e aprovação em 0005) exige ao menos um terreno
--    ATIVO vinculado ao proprietário.
--  * A chave service_role NÃO executa as funções de definir/corrigir CPF.
--  * Leitor (leituras de água e energia) NÃO lê a tabela de terrenos: usa a
--    função terrenos_para_leitura(), que devolve apenas id, código e situação.
-- =====================================================================

create type public.portal_status as enum ('pendente', 'liberado', 'bloqueado');

-- ---------- Proprietários ----------
create table public.owners (
  id                        uuid primary key default gen_random_uuid(),
  full_name                 text not null,
  active                    boolean not null default true,
  -- Vínculo com o login do portal (opcional). Um login = um proprietário.
  profile_id                uuid unique references public.profiles (id) on delete restrict,
  portal_status             public.portal_status not null default 'pendente',
  portal_status_changed_by  uuid,
  portal_status_changed_at  timestamptz,
  -- CPF NUNCA é guardado. Só o HMAC (calculado no servidor da aplicação com
  -- chave secreta que o banco não conhece) e os 4 últimos dígitos.
  cpf_hmac                  text,
  cpf_last4                 text,
  cpf_key_version           smallint,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  constraint owners_nome_preenchido check (length(btrim(full_name)) > 0),
  constraint owners_cpf_formato
    check (
      (cpf_hmac is null and cpf_last4 is null and cpf_key_version is null)
      or (cpf_hmac ~ '^[0-9a-f]{64}$' and cpf_last4 ~ '^[0-9]{4}$' and cpf_key_version is not null)
    ),
  constraint owners_liberado_exige_usuario
    check (portal_status <> 'liberado' or profile_id is not null)
);

-- ---------- Terrenos ----------
create table public.lots (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null,
  description        text,
  -- Proprietário atual. Vazio = pendente de identificação.
  owner_id           uuid references public.owners (id) on delete restrict,
  owner_pendente     boolean generated always as (owner_id is null) stored,
  -- Proprietário imediatamente anterior (preenchido automaticamente).
  previous_owner_id  uuid references public.owners (id) on delete restrict,
  -- Data em que o proprietário atual assumiu o terreno.
  owner_since        date,
  active             boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint lots_codigo_preenchido check (length(btrim(code)) > 0)
);

-- Impede o mesmo CPF em dois proprietários (sem expor o CPF).
create unique index owners_cpf_hmac_unico on public.owners (cpf_hmac) where cpf_hmac is not null;

create unique index lots_code_unico on public.lots (lower(btrim(code)));
create index lots_owner_id_idx on public.lots (owner_id);

-- ---------- Contatos dos proprietários (e-mail e telefone) ----------
-- Separados do cadastro para que só administrador e tesoureiro os consultem
-- (consulta e auditor veem o cadastro sem dados de contato). O associado
-- vê apenas o próprio contato.
create table public.owner_contacts (
  owner_id    uuid primary key references public.owners (id) on delete restrict,
  email       text,
  phone       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- Funções de permissão ----------
-- Equipe interna: admin, treasurer, view, auditor (usuário ATIVO).
create or replace function public.app_is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.app_has_role(array['admin', 'treasurer', 'view', 'auditor']::public.app_role[])
$$;

-- Proprietário do usuário logado. Só devolve valor se:
-- perfil ativo + perfil "associado" + proprietário ativo + acesso LIBERADO.
-- Acesso pendente ou bloqueado => null => o usuário não enxerga nada.
create or replace function public.app_current_owner_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select o.id
  from public.owners o
  join public.profiles p on p.id = o.profile_id
  where o.profile_id = (select auth.uid())
    and o.portal_status = 'liberado'
    and o.active
    and p.active
    and p.role = 'associado'
  limit 1
$$;

revoke all on function public.app_is_staff() from public, anon, authenticated, service_role;
revoke all on function public.app_current_owner_id() from public, anon, authenticated, service_role;
grant execute on function public.app_is_staff() to authenticated;
grant execute on function public.app_current_owner_id() to authenticated;

-- ---------- Triggers de proteção ----------
-- Somente o administrador vincula usuário e libera/bloqueia o acesso.
-- (Conexões diretas do banco e do servidor de confiança não passam por
-- esta trava; usuários logados passam.)
create or replace function public.owners_protege_acesso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario_logado boolean := coalesce((select auth.role()), '') = 'authenticated';
  v_acesso_mudou   boolean;
begin
  if tg_op = 'INSERT' then
    v_acesso_mudou := new.profile_id is not null or new.portal_status <> 'pendente';
  else
    v_acesso_mudou := new.profile_id is distinct from old.profile_id
                      or new.portal_status is distinct from old.portal_status;
  end if;

  if v_acesso_mudou then
    if v_usuario_logado and not public.app_is_admin() then
      raise exception 'Somente o administrador pode vincular usuário ou liberar/bloquear o acesso ao portal.';
    end if;

    new.portal_status_changed_by := (select auth.uid());
    new.portal_status_changed_at := now();

    if new.profile_id is not null
       and not exists (
         select 1 from public.profiles p
         where p.id = new.profile_id and p.role = 'associado'
       ) then
      raise exception 'O usuário vinculado precisa ter o perfil Associado.';
    end if;
  end if;

  return new;
end;
$$;

-- Controle de troca de proprietário do terreno:
--  * Identificar o proprietário de um terreno pendente: livre (não é transferência).
--  * Trocar de um proprietário para outro: exige data da transferência
--    (owner_since) e guarda o proprietário anterior automaticamente.
--  * Remover o proprietário de um terreno que já tem dono: não permitido.
create or replace function public.lots_controla_troca_proprietario()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_id is distinct from old.owner_id and old.owner_id is not null then
    if new.owner_id is null then
      raise exception 'Não é possível remover o proprietário de um terreno. Informe o novo proprietário.';
    end if;
    if new.owner_since is null or new.owner_since is not distinct from old.owner_since then
      raise exception 'Ao trocar o proprietário do terreno, informe a data da transferência (owner_since).';
    end if;
    new.previous_owner_id := old.owner_id;
  end if;
  return new;
end;
$$;

-- Máscara de dados pessoais para o registro de auditoria: remove o HMAC do
-- CPF e troca e-mail e telefone por "[oculto]". O auditor vê QUE houve a
-- operação (quem, quando, qual registro), sem ver os dados pessoais.
create or replace function public.mascarar_dados_pessoais(j jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case when j is null then null else
    (j - 'cpf_hmac')
    || case when j ? 'email' then jsonb_build_object('email', '[oculto]') else '{}'::jsonb end
    || case when j ? 'phone' then jsonb_build_object('phone', '[oculto]') else '{}'::jsonb end
  end
$$;

-- Igual ao audit_trigger existente, porém com os dados pessoais mascarados.
create or replace function public.audit_trigger_dados_pessoais()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_id  text;
begin
  if tg_op = 'INSERT' then
    v_new := public.mascarar_dados_pessoais(to_jsonb(new));
    v_id  := v_new ->> 'id';
  elsif tg_op = 'UPDATE' then
    v_old := public.mascarar_dados_pessoais(to_jsonb(old));
    v_new := public.mascarar_dados_pessoais(to_jsonb(new));
    v_id  := v_new ->> 'id';
  else
    v_old := public.mascarar_dados_pessoais(to_jsonb(old));
    v_id  := v_old ->> 'id';
  end if;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, old_data, new_data)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), tg_op, tg_table_name, v_id, v_old, v_new);

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.mascarar_dados_pessoais(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.audit_trigger_dados_pessoais() from public, anon, authenticated, service_role;
revoke all on function public.owners_protege_acesso() from public, anon, authenticated, service_role;
revoke all on function public.lots_controla_troca_proprietario() from public, anon, authenticated, service_role;

create trigger owners_protege_acesso
  before insert or update on public.owners
  for each row execute function public.owners_protege_acesso();

create trigger owners_set_updated_at
  before update on public.owners
  for each row execute function public.set_updated_at();

create trigger owners_auditoria
  after insert or update or delete on public.owners
  for each row execute function public.audit_trigger_dados_pessoais();

create trigger owner_contacts_set_updated_at
  before update on public.owner_contacts
  for each row execute function public.set_updated_at();

create trigger owner_contacts_auditoria
  after insert or update or delete on public.owner_contacts
  for each row execute function public.audit_trigger_dados_pessoais();

create trigger lots_controla_troca_proprietario
  before update on public.lots
  for each row execute function public.lots_controla_troca_proprietario();

create trigger lots_set_updated_at
  before update on public.lots
  for each row execute function public.set_updated_at();

create trigger lots_auditoria
  after insert or update or delete on public.lots
  for each row execute function public.audit_trigger();

-- ---------- RLS ----------
alter table public.owners enable row level security;
alter table public.lots enable row level security;
alter table public.owner_contacts enable row level security;

-- Leitura: equipe interna vê tudo; associado vê SOMENTE o próprio cadastro/terrenos.
-- (Terreno sem proprietário nunca aparece para associado.)
create policy owners_select on public.owners for select to authenticated
  using (
    (select public.app_is_staff())
    or id = (select public.app_current_owner_id())
  );

create policy lots_select on public.lots for select to authenticated
  using (
    (select public.app_is_staff())
    or owner_id = (select public.app_current_owner_id())
  );

-- Contatos: administrador e tesoureiro leem; associado lê só o próprio.
create policy owner_contacts_select on public.owner_contacts for select to authenticated
  using (
    (select public.app_has_role(array['admin', 'treasurer']::public.app_role[]))
    or owner_id = (select public.app_current_owner_id())
  );

-- Escrita (cadastro base): SOMENTE o administrador. O tesoureiro consulta e
-- usa os cadastros nas operações financeiras, mas não altera a base cadastral.
-- Não existe política de exclusão (use active = false).
create policy owners_insert on public.owners for insert to authenticated
  with check ((select public.app_is_admin()));

create policy owners_update on public.owners for update to authenticated
  using ((select public.app_is_admin()))
  with check ((select public.app_is_admin()));

create policy lots_insert on public.lots for insert to authenticated
  with check ((select public.app_is_admin()));

create policy lots_update on public.lots for update to authenticated
  using ((select public.app_is_admin()))
  with check ((select public.app_is_admin()));

create policy owner_contacts_insert on public.owner_contacts for insert to authenticated
  with check ((select public.app_is_admin()));

create policy owner_contacts_update on public.owner_contacts for update to authenticated
  using ((select public.app_is_admin()))
  with check ((select public.app_is_admin()));

-- ---------- Privilégios mínimos ----------
-- (previous_owner_id e owner_pendente NÃO são graváveis por usuários:
--  só o sistema preenche.)
-- A chave service_role não recebe acesso a estas tabelas: ela será usada
-- apenas para criar/convidar usuários no Auth (Etapa 2, opção A).
revoke all on public.owners from anon, authenticated, service_role;
revoke all on public.lots from anon, authenticated, service_role;
revoke all on public.owner_contacts from anon, authenticated, service_role;
grant select on public.owner_contacts to authenticated;
grant insert (owner_id, email, phone) on public.owner_contacts to authenticated;
grant update (email, phone) on public.owner_contacts to authenticated;

-- Escrita do cadastro: administrador (política). Colunas abaixo valem para a
-- sessão "authenticated"; a política de linha restringe a quem pode usá-las.
-- cpf_hmac NÃO é legível por ninguém (nem pelo administrador): só é gravado
-- e comparado pelo banco (índice único). Aplicação lista as colunas
-- (não usa "select *").
grant select (id, full_name, active, profile_id, portal_status,
              portal_status_changed_by, portal_status_changed_at,
              cpf_last4, cpf_key_version, created_at, updated_at)
  on public.owners to authenticated;
-- As colunas de CPF (cpf_hmac, cpf_last4, cpf_key_version) NÃO são graváveis
-- por usuários logados: só pelas funções protegidas definir_cpf_proprietario
-- (administrador) e aprovar_solicitacao.
-- profile_id e portal_status também NÃO são graváveis direto: vincular, liberar
-- e bloquear o acesso ao portal só pela função alterar_acesso_portal (com
-- justificativa obrigatória e auditoria).
grant insert (full_name, active) on public.owners to authenticated;
grant update (full_name, active) on public.owners to authenticated;

grant select on public.lots to authenticated;
grant insert (code, description, owner_id, owner_since, active) on public.lots to authenticated;
-- owner_id e owner_since NÃO são alteráveis direto depois do cadastro: identificar
-- ou trocar o proprietário só pela função trocar_proprietario_terreno (com
-- data da transferência e justificativa obrigatórias, e auditoria).
grant update (code, description, active) on public.lots to authenticated;

-- ---------- CPF: funções protegidas ----------
-- O servidor da aplicação calcula, para o MESMO CPF, o HMAC de cada versão de
-- chave ativa e envia um mapa JSON {"versão": "hmac"}, por exemplo
-- {"1": "ab12...", "2": "cd34..."}. O banco nunca vê o CPF nem a chave.

-- Valida o formato do mapa: objeto não vazio, chaves numéricas, valores com
-- 64 caracteres hexadecimais.
create or replace function public.cpf_mapa_valido(j jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select j is not null
     and jsonb_typeof(j) = 'object'
     and j <> '{}'::jsonb
     and not exists (
       select 1 from jsonb_each(j) e
       where e.key !~ '^[0-9]{1,4}$'
          or jsonb_typeof(e.value) <> 'string'
          or (e.value #>> '{}') !~ '^[0-9a-f]{64}$'
     )
$$;

-- Devolve o proprietário que já usa algum dos HMACs do mapa (comparando
-- versão por versão), ou nulo. Uso: administrador ou servidor (service_role).
create or replace function public.proprietario_por_cpf(p_cpf_hmacs jsonb)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (coalesce((select auth.role()), '') = 'service_role' or public.app_is_admin()) then
    raise exception 'Sem permissão para consultar CPF.';
  end if;
  if not public.cpf_mapa_valido(p_cpf_hmacs) then
    raise exception 'Mapa de HMAC inválido.';
  end if;
  return (
    select o.id from public.owners o
    where exists (
      select 1 from jsonb_each_text(p_cpf_hmacs) e
      where o.cpf_key_version::text = e.key and o.cpf_hmac = e.value
    )
    limit 1
  );
end;
$$;

-- Grava (ou troca, por exemplo após rotação de chave) o CPF protegido de um
-- proprietário. SOMENTE o administrador logado (o servidor calcula o HMAC e chama
-- a função com a sessão do administrador; a chave de servidor service_role NÃO
-- executa esta função, para que a auditoria sempre tenha o autor). Recusa se
-- outro proprietário já usa o mesmo CPF em QUALQUER versão do mapa. Registra na
-- auditoria, sem o HMAC.
create or replace function public.definir_cpf_proprietario(
  p_owner uuid,
  p_cpf_hmacs jsonb,
  p_version smallint,
  p_last4 text,
  p_justificativa text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hmac text;
  v_outro uuid;
begin
  if not public.app_is_admin() then
    raise exception 'Somente o administrador pode definir o CPF do proprietário.';
  end if;
  if length(btrim(coalesce(p_justificativa, ''))) = 0 then
    raise exception 'Informe a justificativa.';
  end if;
  if not public.cpf_mapa_valido(p_cpf_hmacs) then
    raise exception 'Mapa de HMAC inválido.';
  end if;
  if p_last4 is null or p_last4 !~ '^[0-9]{4}$' then
    raise exception 'Últimos 4 dígitos inválidos.';
  end if;
  v_hmac := p_cpf_hmacs ->> p_version::text;
  if v_hmac is null then
    raise exception 'A versão informada não consta no mapa de HMAC.';
  end if;
  if not exists (select 1 from public.owners where id = p_owner) then
    raise exception 'Proprietário não encontrado.';
  end if;

  select o.id into v_outro from public.owners o
   where o.id <> p_owner
     and exists (
       select 1 from jsonb_each_text(p_cpf_hmacs) e
       where o.cpf_key_version::text = e.key and o.cpf_hmac = e.value
     )
   limit 1;
  if v_outro is not null then
    raise exception 'Este CPF já está cadastrado em outro proprietário.' using errcode = '23505';
  end if;

  update public.owners
     set cpf_hmac = v_hmac, cpf_last4 = p_last4, cpf_key_version = p_version
   where id = p_owner;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, details)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), 'CPF_PROPRIETARIO_DEFINIDO',
          'owners', p_owner::text,
          jsonb_build_object('versao_chave', p_version, 'ultimos4', p_last4,
                             'justificativa', btrim(p_justificativa)));
end;
$$;

-- ---------- Leitor: terrenos só com o necessário ----------
-- A tabela de terrenos NÃO é legível pelo leitor. Esta função devolve apenas
-- id, código e situação (sem proprietário atual, anterior ou datas).
create or replace function public.terrenos_para_leitura()
returns table (id uuid, code text, active boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.app_is_staff()
          or public.app_has_role(array['leitor']::public.app_role[])) then
    raise exception 'Sem permissão para consultar terrenos.';
  end if;
  return query select l.id, l.code, l.active from public.lots l order by l.code;
end;
$$;

revoke all on function public.cpf_mapa_valido(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.proprietario_por_cpf(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.definir_cpf_proprietario(uuid, jsonb, smallint, text, text) from public, anon, authenticated, service_role;
revoke all on function public.terrenos_para_leitura() from public, anon, authenticated, service_role;
grant execute on function public.cpf_mapa_valido(jsonb) to authenticated, service_role;
grant execute on function public.proprietario_por_cpf(jsonb) to authenticated, service_role;
grant execute on function public.definir_cpf_proprietario(uuid, jsonb, smallint, text, text) to authenticated;
grant execute on function public.terrenos_para_leitura() to authenticated;

-- ---------- Acesso ao portal: liberar / bloquear (administrador) ----------
-- Único caminho para vincular um usuário a um proprietário e liberar ou bloquear
-- o acesso (fora da aprovação de solicitações). Justificativa obrigatória.
--  * 'liberado': exige usuário com perfil Associado e ao menos um terreno ATIVO
--    vinculado ao proprietário; ativa o usuário.
--  * 'bloqueado': corta o acesso na hora e DESATIVA o usuário (perfil Associado).
create or replace function public.alterar_acesso_portal(
  p_owner uuid,
  p_status public.portal_status,
  p_justificativa text,
  p_profile uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.owners%rowtype;
  v_profile uuid;
begin
  if not public.app_is_admin() then
    raise exception 'Somente o administrador pode liberar ou bloquear o acesso.';
  end if;
  if length(btrim(coalesce(p_justificativa, ''))) = 0 then
    raise exception 'Informe a justificativa.';
  end if;
  if p_status not in ('liberado', 'bloqueado') then
    raise exception 'Situação inválida: use liberado ou bloqueado.';
  end if;

  select * into o from public.owners where id = p_owner for update;
  if not found then raise exception 'Proprietário não encontrado.'; end if;

  v_profile := coalesce(p_profile, o.profile_id);
  if p_profile is not null and o.profile_id is not null and p_profile <> o.profile_id then
    raise exception 'Este proprietário já está vinculado a outro usuário.';
  end if;

  if p_status = 'liberado' then
    if v_profile is null then raise exception 'Informe o usuário a vincular.'; end if;
    if not o.active then raise exception 'Proprietário inativo.'; end if;
    if not exists (select 1 from public.lots where owner_id = o.id and active) then
      raise exception 'O proprietário precisa ter ao menos um terreno ativo vinculado para liberar o acesso.';
    end if;
    if not exists (select 1 from public.profiles where id = v_profile and role = 'associado') then
      raise exception 'O usuário vinculado precisa ter o perfil Associado.';
    end if;
    update public.owners set profile_id = v_profile, portal_status = 'liberado' where id = o.id;
    update public.profiles set active = true where id = v_profile;
  else
    update public.owners set portal_status = 'bloqueado' where id = o.id;
    update public.profiles set active = false
     where id = o.profile_id and role = 'associado';
  end if;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, details)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'),
          case when p_status = 'liberado' then 'ACESSO_PORTAL_LIBERADO' else 'ACESSO_PORTAL_BLOQUEADO' end,
          'owners', o.id::text,
          jsonb_build_object('usuario', v_profile, 'justificativa', btrim(p_justificativa)));
end;
$$;

-- ---------- Terreno: identificar / trocar proprietário (administrador) ----------
-- Data da transferência e justificativa obrigatórias. O proprietário anterior é
-- guardado automaticamente (gatilho) quando já havia um.
create or replace function public.trocar_proprietario_terreno(
  p_lot uuid,
  p_novo_owner uuid,
  p_data date,
  p_justificativa text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.lots%rowtype;
begin
  if not public.app_is_admin() then
    raise exception 'Somente o administrador pode trocar o proprietário do terreno.';
  end if;
  if length(btrim(coalesce(p_justificativa, ''))) = 0 then
    raise exception 'Informe a justificativa.';
  end if;
  if p_novo_owner is null then
    raise exception 'Informe o novo proprietário.';
  end if;
  if p_data is null then
    raise exception 'Informe a data da transferência.';
  end if;

  select * into l from public.lots where id = p_lot for update;
  if not found then raise exception 'Terreno não encontrado.'; end if;
  if l.owner_id = p_novo_owner then
    raise exception 'O proprietário informado já é o atual.';
  end if;
  if not exists (select 1 from public.owners where id = p_novo_owner and active) then
    raise exception 'Proprietário não encontrado ou inativo.';
  end if;

  update public.lots set owner_id = p_novo_owner, owner_since = p_data where id = l.id;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, details)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), 'TERRENO_PROPRIETARIO_ALTERADO',
          'lots', l.id::text,
          jsonb_build_object('de', l.owner_id, 'para', p_novo_owner, 'data_transferencia', p_data,
                             'justificativa', btrim(p_justificativa)));
end;
$$;

revoke all on function public.alterar_acesso_portal(uuid, public.portal_status, text, uuid) from public, anon, authenticated, service_role;
revoke all on function public.trocar_proprietario_terreno(uuid, uuid, date, text) from public, anon, authenticated, service_role;
grant execute on function public.alterar_acesso_portal(uuid, public.portal_status, text, uuid) to authenticated;
grant execute on function public.trocar_proprietario_terreno(uuid, uuid, date, text) to authenticated;
