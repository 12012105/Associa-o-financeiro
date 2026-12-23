-- 0023: marcar vários terrenos como contribuintes de uma vez (tudo ou nada) e saber quais vieram da planilha sem o mês.
create function public.contribuintes_da_planilha()
returns setof uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.app_is_staff() then raise exception 'Sem permissão.'; end if;
  return query
  select l.id from public.lots l
   where l.active
     and not exists (select 1 from public.lot_contribuinte c where c.lot_id = l.id)
     and exists (select 1 from public.audit_log a where a.action = 'IMPORTACAO_CADASTROS' and a.details -> 'terrenos_contribuintes_sem_mes' ? l.code);
end $$;

create function public.marcar_contribuintes(p_lots uuid[], p_comp_inicio date, p_justificativa text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v uuid; n int := 0; c text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador marca terreno contribuinte.');
  if coalesce(cardinality(p_lots), 0) = 0 then raise exception 'Selecione ao menos um terreno.'; end if;
  if cardinality(p_lots) > 500 then raise exception 'Selecione até 500 terrenos por vez.'; end if;
  for v in select distinct x from unnest(p_lots) x loop
    begin
      perform public.marcar_contribuinte(v, p_comp_inicio, p_justificativa);
    exception when raise_exception then
      select code into c from public.lots where id = v;
      raise exception 'Terreno %: % Nada foi gravado.', coalesce(c, '?'), sqlerrm;
    end;
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.contribuintes_da_planilha() from public, anon, authenticated, service_role;
revoke all on function public.marcar_contribuintes(uuid[], date, text) from public, anon, authenticated, service_role;
grant execute on function public.contribuintes_da_planilha() to authenticated;
grant execute on function public.marcar_contribuintes(uuid[], date, text) to authenticated;
