-- 0016 (somente no Supabase de TESTES)
-- Regra aprovada em 23/12/2026: quando o proprietário paga e não usa o portal, o TESOUREIRO pode
-- registrar o pagamento por ele. Sempre integral, por cobrança, com justificativa obrigatória e auditoria.
--
--  * Só o perfil tesoureiro registra. Desfazer continua sendo só do administrador (desfazer_confirmacao).
--  * Só cobrança "aberta". Se há informe aguardando, o caminho é conferir o informe existente.
--  * Não se atribui o informe a um proprietário que não informou: owner_id fica nulo e origem = 'tesoureiro'.
--    Os responsáveis continuam identificados em cobranca_responsaveis.
--  * Os registros existentes ficam como origem = 'proprietario', sem outra mudança.

alter table public.pagamentos_informados
  add column origem text not null default 'proprietario',
  add column justificativa_registro text;

alter table public.pagamentos_informados alter column owner_id drop not null;

alter table public.pagamentos_informados add constraint pagamentos_informados_origem_check check (
  (origem = 'proprietario' and owner_id is not null and justificativa_registro is null)
  or (origem = 'tesoureiro' and owner_id is null
      and length(btrim(coalesce(justificativa_registro, ''))) > 0)
);

create function public.registrar_pagamento_tesoureiro(p_cobranca uuid, p_justificativa text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare cb public.cobrancas%rowtype; j text; v uuid; uid uuid := (select auth.uid());
begin
  perform public._exigir_papel(array['treasurer']::public.app_role[], 'Somente o tesoureiro registra pagamento em nome do proprietário.');
  j := public._just(p_justificativa);
  select * into cb from public.cobrancas where id = p_cobranca for update;
  if not found then raise exception 'Cobrança não encontrada.'; end if;
  if cb.situacao = 'quitada' then raise exception 'Essa cobrança já está quitada.'; end if;
  if cb.situacao = 'aguardando' then
    raise exception 'O proprietário já informou esse pagamento. Confirme ou rejeite o informe que aguarda conferência.';
  end if;
  insert into public.pagamentos_informados
    (cobranca_id, owner_id, status, informado_por, conferido_em, conferido_por, origem, justificativa_registro)
  values (p_cobranca, null, 'confirmado', uid, now(), uid, 'tesoureiro', j) returning id into v;
  update public.cobrancas set situacao = 'quitada' where id = p_cobranca;
  perform public._audit('PAGAMENTO_REGISTRADO_TESOUREIRO', 'pagamentos_informados', v::text,
    jsonb_build_object('cobranca', p_cobranca, 'terreno', cb.codigo_terreno, 'tipo', cb.tipo, 'valor', cb.valor, 'justificativa', j));
  return v;
end $$;

revoke all on function public.registrar_pagamento_tesoureiro(uuid, text) from public, anon, authenticated;
grant execute on function public.registrar_pagamento_tesoureiro(uuid, text) to authenticated;
