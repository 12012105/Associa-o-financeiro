-- 0013 (somente no Supabase de TESTES): a competência nova deve ser o mês seguinte à última.
-- Evita pular meses (que ficariam sem mensalidade, água e energia).
create or replace function public.abrir_competencia(p_ref date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare r date; v uuid; ultima date;
begin
  perform public._exigir_papel(array['admin','treasurer']::public.app_role[], 'Somente administrador ou tesoureiro abrem a competência.');
  if p_ref is null then raise exception 'Informe o mês.'; end if;
  r := date_trunc('month', p_ref)::date;
  if exists (select 1 from public.competencias where status = 'em_preparacao') then
    raise exception 'Já existe uma competência em preparação. Feche-a antes de abrir outra.';
  end if;
  select max(ref) into ultima from public.competencias;
  if ultima is not null and r <> (ultima + interval '1 month')::date then
    raise exception 'A próxima competência deve ser o mês seguinte à última (%).', to_char((ultima + interval '1 month')::date, 'MM/YYYY');
  end if;
  insert into public.competencias (ref, criada_por) values (r, (select auth.uid())) returning id into v;
  perform public._audit('COMPETENCIA_ABERTA', 'competencias', v::text, jsonb_build_object('ref', r));
  return v;
end $$;
