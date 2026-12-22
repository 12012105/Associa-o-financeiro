-- =====================================================================
-- 0005 - Solicitações de cadastro (cadastro público) e aprovação
-- Cria tabela NOVA. Não altera nada existente. Pré-requisitos: 0002 a 0004.
--
-- Fluxo: o interessado preenche o formulário público. O SERVIDOR da
-- aplicação (nunca o navegador) valida os dados, calcula os HMACs do CPF
-- (um por versão de chave ativa) e chama criar_solicitacao_acesso(). O
-- usuário nasce associado e INATIVO (0004) e a solicitação fica PENDENTE.
-- Só um administrador aprova (aprovar_solicitacao), escolhendo o
-- proprietário correto. Informar o número de um terreno não dá acesso a nada:
-- o número é apenas uma informação para o administrador conferir.
--
-- Rejeição: a pessoa NÃO pode abrir outra solicitação com o mesmo usuário
-- (user_id é único). A solicitação original é preservada. Somente o
-- administrador pode reabri-la (reabrir_solicitacao), com justificativa
-- obrigatória. Rejeitar, aprovar e reabrir registram a justificativa na
-- auditoria.
--
-- CPF: nenhuma coluna de CPF é gravável por usuários logados. Criação só
-- pelo servidor (service_role); correção só pelo administrador logado, por função.
-- =====================================================================

create type public.solicitacao_status as enum ('pendente', 'aprovada', 'rejeitada');

create table public.access_requests (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null unique references public.profiles (id) on delete restrict,
  full_name            text not null,
  email                text not null,
  phone                text,
  cpf_hmac             text not null,
  cpf_last4            text not null,
  cpf_key_version      smallint not null,
  -- HMAC do mesmo CPF em todas as versões de chave ativas na criação:
  -- {"1": "...", "2": "..."}. Serve para comparar com proprietários cujo CPF
  -- foi gravado em outra versão da chave (rotação).
  cpf_hmacs            jsonb not null,
  lot_code_informed    text,
  status               public.solicitacao_status not null default 'pendente',
  owner_id             uuid references public.owners (id) on delete restrict,
  reviewed_by          uuid,
  reviewed_at          timestamptz,
  review_note          text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint access_requests_nome_preenchido check (length(btrim(full_name)) > 0),
  constraint access_requests_cpf_formato
    check (cpf_hmac ~ '^[0-9a-f]{64}$' and cpf_last4 ~ '^[0-9]{4}$'),
  constraint access_requests_mapa_valido check (public.cpf_mapa_valido(cpf_hmacs)),
  constraint access_requests_mapa_coerente check (cpf_hmacs ->> cpf_key_version::text = cpf_hmac),
  constraint access_requests_aprovada_exige_owner
    check (status <> 'aprovada' or owner_id is not null)
);

-- Uma única solicitação em aberto por CPF (mesma versão de chave).
-- Entre versões diferentes, criar_solicitacao_acesso confere pelo mapa.
create unique index access_requests_cpf_pendente_unico
  on public.access_requests (cpf_hmac) where status = 'pendente';

create trigger access_requests_set_updated_at
  before update on public.access_requests
  for each row execute function public.set_updated_at();

create trigger access_requests_auditoria
  after insert or update or delete on public.access_requests
  for each row execute function public.audit_trigger_dados_pessoais();

-- ---------- Criação da solicitação (somente o servidor da aplicação) ----------
-- Executável APENAS pela chave de servidor (service_role). Não é acessível
-- pelo navegador, nem por usuários logados, nem por visitantes.
create or replace function public.criar_solicitacao_acesso(
  p_user_id uuid,
  p_full_name text,
  p_email text,
  p_phone text,
  p_cpf_hmacs jsonb,
  p_cpf_key_version smallint,
  p_cpf_last4 text,
  p_lot_code text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth_email text;
  v_role public.app_role;
  v_ativo boolean;
  v_hmac text;
  v_id uuid;
begin
  -- 1) o usuário existe no Auth
  select u.email into v_auth_email from auth.users u where u.id = p_user_id;
  if not found then
    raise exception 'Usuário não encontrado.';
  end if;

  -- 2) o e-mail informado é o do usuário
  if lower(btrim(coalesce(p_email, ''))) <> lower(coalesce(v_auth_email, '')) then
    raise exception 'O e-mail informado não corresponde ao usuário.';
  end if;

  -- 3) perfil existe, é associado e está inativo
  select p.role, p.active into v_role, v_ativo from public.profiles p where p.id = p_user_id;
  if not found then
    raise exception 'Perfil do usuário não encontrado.';
  end if;
  if v_role <> 'associado' then
    raise exception 'O usuário não tem o perfil Associado.';
  end if;
  if v_ativo then
    raise exception 'O usuário já está ativo.';
  end if;

  -- 4) sem vínculo anterior com proprietário
  if exists (select 1 from public.owners o where o.profile_id = p_user_id) then
    raise exception 'O usuário já está vinculado a um proprietário.';
  end if;

  -- 5) sem solicitação anterior do mesmo usuário
  if exists (select 1 from public.access_requests r where r.user_id = p_user_id) then
    raise exception 'Este usuário já possui uma solicitação.' using errcode = '23505';
  end if;

  -- 6) CPF: mapa válido, coerente com a versão atual e sem duplicidade em
  --    solicitação pendente em nenhuma das versões
  if not public.cpf_mapa_valido(p_cpf_hmacs) then
    raise exception 'Mapa de HMAC do CPF inválido.';
  end if;
  v_hmac := p_cpf_hmacs ->> p_cpf_key_version::text;
  if v_hmac is null then
    raise exception 'A versão da chave não consta no mapa de HMAC.';
  end if;
  if p_cpf_last4 is null or p_cpf_last4 !~ '^[0-9]{4}$' then
    raise exception 'Últimos 4 dígitos inválidos.';
  end if;
  if exists (
    select 1 from public.access_requests r
    where r.status = 'pendente'
      and exists (
        select 1 from jsonb_each_text(p_cpf_hmacs) e
        where r.cpf_hmacs ->> e.key = e.value
      )
  ) then
    raise exception 'Já existe uma solicitação em aberto para este CPF.' using errcode = '23505';
  end if;

  insert into public.access_requests
    (user_id, full_name, email, phone, cpf_hmac, cpf_last4, cpf_key_version, cpf_hmacs, lot_code_informed)
  values
    (p_user_id, btrim(p_full_name), lower(btrim(p_email)), nullif(btrim(p_phone), ''),
     v_hmac, p_cpf_last4, p_cpf_key_version, p_cpf_hmacs, nullif(btrim(p_lot_code), ''))
  returning id into v_id;

  return v_id;
end;
$$;

-- ---------- Aprovar / rejeitar / reabrir / corrigir CPF (administrador) ----------
-- Aprovação. Regras de CPF:
--  * Exige ao menos um terreno ATIVO vinculado ao proprietário escolhido.
--  * Proprietário SEM CPF: grava o CPF da solicitação, desde que nenhum OUTRO
--    proprietário use o mesmo CPF em qualquer versão de chave.
--  * Proprietário COM CPF em versão que consta no mapa da solicitação: o HMAC
--    precisa coincidir; se não coincidir, recusa.
--  * Proprietário COM CPF em versão que NÃO consta no mapa (chave antiga ou
--    desconhecida): o banco não consegue comparar. A aprovação só é aceita com
--    validação administrativa explícita (p_validacao_identidade = true); a
--    justificativa é sempre obrigatória e fica registrada na auditoria.
create or replace function public.aprovar_solicitacao(
  p_solicitacao uuid,
  p_owner uuid,
  p_justificativa text,
  p_validacao_identidade boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.access_requests%rowtype;
  o public.owners%rowtype;
  v_incomparavel boolean := false;
  v_outro uuid;
begin
  if not public.app_is_admin() then
    raise exception 'Somente o administrador pode aprovar solicitações.';
  end if;
  if length(btrim(coalesce(p_justificativa, ''))) = 0 then
    raise exception 'Informe a justificativa da aprovação.';
  end if;

  select * into r from public.access_requests where id = p_solicitacao for update;
  if not found then raise exception 'Solicitação não encontrada.'; end if;
  if r.status <> 'pendente' then raise exception 'Solicitação já foi analisada.'; end if;

  select * into o from public.owners where id = p_owner for update;
  if not found then raise exception 'Proprietário não encontrado.'; end if;
  if not o.active then raise exception 'Proprietário inativo.'; end if;
  if not exists (select 1 from public.lots where owner_id = o.id and active) then
    raise exception 'O proprietário precisa ter ao menos um terreno ativo vinculado para aprovar o acesso.';
  end if;
  if o.profile_id is not null and o.profile_id <> r.user_id then
    raise exception 'Este proprietário já está vinculado a outro usuário.';
  end if;
  if not exists (select 1 from public.profiles where id = r.user_id and role = 'associado') then
    raise exception 'O usuário da solicitação precisa ter o perfil Associado.';
  end if;

  -- Duplicidade: nenhum OUTRO proprietário com o mesmo CPF, em qualquer versão.
  select o2.id into v_outro from public.owners o2
   where o2.id <> o.id
     and exists (
       select 1 from jsonb_each_text(r.cpf_hmacs) e
       where o2.cpf_key_version::text = e.key and o2.cpf_hmac = e.value
     )
   limit 1;
  if v_outro is not null then
    raise exception 'Este CPF já está cadastrado em outro proprietário.' using errcode = '23505';
  end if;

  -- Conferência com o CPF do proprietário escolhido.
  if o.cpf_hmac is not null then
    if r.cpf_hmacs ? (o.cpf_key_version::text) then
      if r.cpf_hmacs ->> o.cpf_key_version::text <> o.cpf_hmac then
        raise exception 'O CPF da solicitação não confere com o CPF do proprietário.';
      end if;
    else
      v_incomparavel := true;
      if not coalesce(p_validacao_identidade, false) then
        raise exception 'Não é possível comparar o CPF (chave de versão diferente). Confirme a validação administrativa da identidade.';
      end if;
    end if;
  end if;

  -- Vincula, grava o CPF protegido no proprietário se ainda não houver, libera.
  update public.owners
     set profile_id = r.user_id,
         portal_status = 'liberado',
         cpf_hmac = coalesce(o.cpf_hmac, r.cpf_hmac),
         cpf_last4 = coalesce(o.cpf_last4, r.cpf_last4),
         cpf_key_version = coalesce(o.cpf_key_version, r.cpf_key_version)
   where id = o.id;

  -- Contato do proprietário: usa o da solicitação se ainda não houver.
  insert into public.owner_contacts (owner_id, email, phone)
  values (o.id, r.email, r.phone)
  on conflict (owner_id) do nothing;

  update public.profiles set active = true where id = r.user_id;

  update public.access_requests
     set status = 'aprovada', owner_id = o.id,
         reviewed_by = (select auth.uid()), reviewed_at = now()
   where id = r.id;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, details)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), 'SOLICITACAO_APROVADA',
          'access_requests', r.id::text,
          jsonb_build_object('owner_id', o.id,
                             'justificativa', btrim(p_justificativa),
                             'cpf_nao_comparavel', v_incomparavel,
                             'validacao_administrativa_identidade', v_incomparavel and coalesce(p_validacao_identidade, false)));
end;
$$;

create or replace function public.rejeitar_solicitacao(p_solicitacao uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.app_is_admin() then
    raise exception 'Somente o administrador pode rejeitar solicitações.';
  end if;
  if length(btrim(coalesce(p_motivo, ''))) = 0 then
    raise exception 'Informe a justificativa da rejeição.';
  end if;

  update public.access_requests
     set status = 'rejeitada', review_note = btrim(p_motivo),
         reviewed_by = (select auth.uid()), reviewed_at = now()
   where id = p_solicitacao and status = 'pendente';

  if not found then
    raise exception 'Solicitação não encontrada ou já analisada.';
  end if;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, details)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), 'SOLICITACAO_REJEITADA',
          'access_requests', p_solicitacao::text, jsonb_build_object('justificativa', btrim(p_motivo)));
end;
$$;

-- Reabrir uma solicitação rejeitada (volta a PENDENTE). A solicitação original
-- é a mesma linha; o conteúdo anterior fica na auditoria. Justificativa obrigatória.
create or replace function public.reabrir_solicitacao(p_solicitacao uuid, p_justificativa text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.app_is_admin() then
    raise exception 'Somente o administrador pode reabrir solicitações.';
  end if;
  if length(btrim(coalesce(p_justificativa, ''))) = 0 then
    raise exception 'Informe a justificativa para reabrir a solicitação.';
  end if;

  update public.access_requests
     set status = 'pendente', reviewed_by = null, reviewed_at = null
   where id = p_solicitacao and status = 'rejeitada';

  if not found then
    raise exception 'Somente solicitações rejeitadas podem ser reabertas.';
  end if;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, details)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), 'SOLICITACAO_REABERTA',
          'access_requests', p_solicitacao::text, jsonb_build_object('justificativa', btrim(p_justificativa)));
end;
$$;

-- Correção do CPF de uma solicitação pendente ou rejeitada: SOMENTE o administrador
-- logado (o servidor recalcula os HMACs e chama a função com a sessão do
-- administrador; service_role não executa). Justificativa obrigatória.
create or replace function public.corrigir_cpf_solicitacao(
  p_solicitacao uuid,
  p_cpf_hmacs jsonb,
  p_cpf_key_version smallint,
  p_cpf_last4 text,
  p_justificativa text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hmac text;
begin
  if not public.app_is_admin() then
    raise exception 'Somente o administrador pode corrigir o CPF.';
  end if;
  if length(btrim(coalesce(p_justificativa, ''))) = 0 then
    raise exception 'Informe a justificativa.';
  end if;
  if not public.cpf_mapa_valido(p_cpf_hmacs) then
    raise exception 'Mapa de HMAC inválido.';
  end if;
  v_hmac := p_cpf_hmacs ->> p_cpf_key_version::text;
  if v_hmac is null then
    raise exception 'A versão da chave não consta no mapa de HMAC.';
  end if;
  if p_cpf_last4 is null or p_cpf_last4 !~ '^[0-9]{4}$' then
    raise exception 'Últimos 4 dígitos inválidos.';
  end if;
  if exists (
    select 1 from public.access_requests r
    where r.id <> p_solicitacao and r.status = 'pendente'
      and exists (
        select 1 from jsonb_each_text(p_cpf_hmacs) e where r.cpf_hmacs ->> e.key = e.value)
  ) then
    raise exception 'Já existe outra solicitação em aberto para este CPF.' using errcode = '23505';
  end if;

  update public.access_requests
     set cpf_hmac = v_hmac, cpf_last4 = p_cpf_last4,
         cpf_key_version = p_cpf_key_version, cpf_hmacs = p_cpf_hmacs
   where id = p_solicitacao and status in ('pendente', 'rejeitada');

  if not found then
    raise exception 'Solicitação não encontrada ou já aprovada.';
  end if;

  insert into public.audit_log (user_id, user_email, action, table_name, record_id, details)
  values ((select auth.uid()), (select auth.jwt() ->> 'email'), 'SOLICITACAO_CPF_CORRIGIDO',
          'access_requests', p_solicitacao::text,
          jsonb_build_object('versao_chave', p_cpf_key_version, 'ultimos4', p_cpf_last4,
                             'justificativa', btrim(p_justificativa)));
end;
$$;

revoke all on function public.criar_solicitacao_acesso(uuid, text, text, text, jsonb, smallint, text, text) from public, anon, authenticated, service_role;
revoke all on function public.aprovar_solicitacao(uuid, uuid, text, boolean) from public, anon, authenticated, service_role;
revoke all on function public.rejeitar_solicitacao(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.reabrir_solicitacao(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.corrigir_cpf_solicitacao(uuid, jsonb, smallint, text, text) from public, anon, authenticated, service_role;
grant execute on function public.criar_solicitacao_acesso(uuid, text, text, text, jsonb, smallint, text, text) to service_role;
grant execute on function public.aprovar_solicitacao(uuid, uuid, text, boolean) to authenticated;
grant execute on function public.rejeitar_solicitacao(uuid, text) to authenticated;
grant execute on function public.reabrir_solicitacao(uuid, text) to authenticated;
grant execute on function public.corrigir_cpf_solicitacao(uuid, jsonb, smallint, text, text) to authenticated;

-- ---------- RLS ----------
alter table public.access_requests enable row level security;

-- Administração (admin e tesoureiro) vê tudo; o solicitante vê só a própria.
create policy access_requests_select on public.access_requests for select to authenticated
  using (
    (select public.app_has_role(array['admin', 'treasurer']::public.app_role[]))
    or user_id = (select auth.uid())
  );

-- Correção de contato: somente administrador. Não há política de INSERT nem
-- DELETE: criação só pela função do servidor; aprovação, rejeição e reabertura
-- só pelas funções.
create policy access_requests_update on public.access_requests for update to authenticated
  using ((select public.app_is_admin()))
  with check ((select public.app_is_admin()));

-- ---------- Privilégios mínimos ----------
revoke all on public.access_requests from anon, authenticated, service_role;
-- Leitura: sem cpf_hmac e sem cpf_hmacs (nunca legíveis).
grant select (id, user_id, full_name, email, phone, cpf_last4, cpf_key_version,
              lot_code_informed, status, owner_id, reviewed_by, reviewed_at,
              review_note, created_at, updated_at)
  on public.access_requests to authenticated;
-- Correções diretas: apenas contato e terreno informado (administrador, pela
-- política). Colunas de CPF, situação e vínculo NÃO são graváveis por usuários
-- logados: só pelas funções acima.
grant update (full_name, email, phone, lot_code_informed) on public.access_requests to authenticated;
