-- 0017 (somente no Supabase de TESTES)
-- Limite de tentativas do cadastro público (decisão D3). Guarda só um código derivado do IP (HMAC feito
-- no servidor do app; nunca o IP) e o horário. Linhas com mais de 24 horas são apagadas a cada uso.
-- Limites: 20 por hora do mesmo endereço (permite cadastrar várias pessoas numa reunião, no mesmo wi-fi)
-- e 100 por hora no total.

create table public.cadastro_tentativas (
  id bigint generated always as identity primary key,
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  em timestamptz not null default now()
);
create index cadastro_tentativas_em_idx on public.cadastro_tentativas (em);

-- Sem políticas: ninguém lê nem grava direto, só a função abaixo.
alter table public.cadastro_tentativas enable row level security;
revoke all on public.cadastro_tentativas from public, anon, authenticated, service_role;

create function public.permitir_tentativa_cadastro(p_ip_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('cadastro_tentativas'));
  delete from public.cadastro_tentativas where em < now() - interval '24 hours';
  if (select count(*) from public.cadastro_tentativas where ip_hash = p_ip_hash and em > now() - interval '1 hour') >= 20
     or (select count(*) from public.cadastro_tentativas where em > now() - interval '1 hour') >= 100 then
    return false;
  end if;
  insert into public.cadastro_tentativas (ip_hash) values (p_ip_hash);
  return true;
end $$;

revoke all on function public.permitir_tentativa_cadastro(text) from public, anon, authenticated, service_role;
grant execute on function public.permitir_tentativa_cadastro(text) to service_role;
