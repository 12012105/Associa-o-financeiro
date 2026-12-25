-- 0026: o coproprietário vê o próprio terreno no portal (antes, só o proprietário principal via).
-- Vale só para vínculo atual. Quem já saiu do terreno e os demais proprietários continuam sem ver.
alter policy lots_select on public.lots using (
  (select public.app_is_staff())
  or owner_id = (select public.app_current_owner_id())
  or id in (select lo.lot_id from public.lot_owners lo
            where lo.owner_id = (select public.app_current_owner_id()) and lo.valid_to is null));
