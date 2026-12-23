-- 0022: o administrador pode gerar um link para uma pessoa da equipe criar a senha.
-- Esta função autoriza e registra na auditoria ANTES de o servidor gerar o link; o link em si nunca passa pelo banco.
-- Só equipe ativa (nunca proprietário nem o próprio administrador que está pedindo).
create function public.autorizar_link_senha(p_user uuid, p_justificativa text)
returns text language plpgsql security definer set search_path = '' as $$
declare p public.profiles%rowtype; j text;
begin
  perform public._exigir_papel(array['admin']::public.app_role[], 'Somente o administrador gera link de senha.');
  j := public._just(p_justificativa);
  if p_user is null or p_user = (select auth.uid()) then raise exception 'Para a sua própria senha, use "Esqueci minha senha".'; end if;
  select * into p from public.profiles where id = p_user;
  if not found then raise exception 'Usuário não encontrado.'; end if;
  if p.role not in ('admin', 'treasurer', 'auditor', 'leitor') or exists (select 1 from public.owners where profile_id = p_user) then
    raise exception 'O link é só para usuários da equipe.';
  end if;
  if not p.active then raise exception 'O usuário está inativo.'; end if;
  perform public._audit('LINK_SENHA_GERADO', 'profiles', p_user::text, jsonb_build_object('justificativa', j));
  return p.email;
end $$;
revoke all on function public.autorizar_link_senha(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.autorizar_link_senha(uuid, text) to authenticated;
