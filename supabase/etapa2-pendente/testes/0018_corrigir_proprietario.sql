-- Teste da 0018. Somente Supabase de TESTES. Desfaz tudo ao final (termina com exceção 'LOG ...').
-- Usa a proprietária fictícia maria.teste@exemplo.invalid (criada pelo cadastro público em 23/12/2026).
do $$
declare w uuid; o2 uuid; adm uuid; r record; lg text := ''; m text; n int; a0 bigint; login0 text; login1 text; d jsonb;
begin
  select o.id into w from public.owners o join public.profiles p on p.id=o.profile_id where p.email='maria.teste@exemplo.invalid';
  select id into adm from public.profiles where email='demo.admin@exemplo.invalid';
  select u.email into login0 from auth.users u join public.owners o on o.profile_id=u.id where o.id=w;

  -- 1) só o administrador
  for r in select role::text papel, min(id::text)::uuid id from public.profiles where active and role<>'admin' group by role loop
    perform set_config('request.jwt.claims', json_build_object('sub',r.id,'role','authenticated')::text, true);
    set local role authenticated;
    begin perform public.corrigir_proprietario(w,'X Y',null,null,'x'); reset role; lg:=lg||r.papel||' ERRO | ';
    exception when raise_exception then get stacked diagnostics m=message_text; reset role; lg:=lg||r.papel||case when m like 'Somente o administrador%' then ' recusado OK | ' else ' ERRO '||m||' | ' end; end;
  end loop;
  set local role anon;
  begin perform public.corrigir_proprietario(w,'X Y',null,null,'x'); reset role; lg:=lg||'anon ERRO | ';
  exception when insufficient_privilege then reset role; lg:=lg||'anon recusado OK | '; end;

  -- 2) validações
  perform set_config('request.jwt.claims', json_build_object('sub',adm,'role','authenticated')::text, true);
  for r in select * from (values (w,'Maria',null,null,' ','Informe a justificativa%','sem justificativa'),(w,'  ',null,null,'x','Informe o nome%','sem nome'),
     (w,'Maria','abc',null,'x','E-mail inválido%','email'),(w,'Maria',null,'123','x','Telefone inválido%','telefone'),(w,'Maria',null,'abc','x','Telefone inválido%','telefone texto'),
     (gen_random_uuid(),'Maria',null,null,'x','Proprietário não%','inexistente'),
     (w,(select '  '||full_name||' ' from public.owners where id=w),(select email from public.owner_contacts where owner_id=w),(select phone from public.owner_contacts where owner_id=w),'x','Nada a alterar%','igual')) v(id,n,e,t,j,msg,nome) loop
    set local role authenticated;
    begin perform public.corrigir_proprietario(r.id,r.n,r.e,r.t,r.j); reset role; lg:=lg||r.nome||' ERRO | ';
    exception when raise_exception then get stacked diagnostics m=message_text; reset role; lg:=lg||r.nome||case when m like r.msg then ' OK | ' else ' ERRO '||m||' | ' end; end;
  end loop;

  -- 3) correção completa: dados, login, vínculo e auditoria
  select max(id) into a0 from public.audit_log;
  set local role authenticated; perform public.corrigir_proprietario(w,'Maria Teste de Souza','Nova.Maria@Exemplo.invalid','(11) 97777-6666','Nome digitado errado'); reset role;
  select count(*) into n from public.owners o join public.owner_contacts c on c.owner_id=o.id where o.id=w and o.full_name='Maria Teste de Souza' and c.email='nova.maria@exemplo.invalid' and c.phone='11977776666' and o.portal_status='liberado' and o.cpf_last4='4725';
  lg:=lg||'correcao '||case when n=1 then 'OK' else 'ERRO' end||' | ';
  select u.email into login1 from auth.users u join public.owners o on o.profile_id=u.id where o.id=w;
  lg:=lg||'login igual '||case when login0=login1 then 'OK' else 'ERRO' end||' | ';
  select details into d from public.audit_log where id>a0 and action='PROPRIETARIO_CORRIGIDO';
  lg:=lg||'auditoria '||case when d->>'nome_novo'='Maria Teste de Souza' and d ? 'nome_anterior' and d->'campos'='["nome","e-mail","telefone"]' and d->>'justificativa'='Nome digitado errado' then 'OK' else 'ERRO '||coalesce(d::text,'nula') end||' | ';
  select count(*) into n from public.audit_log where id>a0 and (coalesce(old_data::text,'')||coalesce(new_data::text,'')||coalesce(details::text,'')) ~* 'nova.maria|maria.teste@|97777|98888|cpf_hmac';
  lg:=lg||'contatos fora da auditoria '||case when n=0 then 'OK' else 'ERRO' end||' | ';

  -- 4) apagar e incluir contatos
  set local role authenticated; perform public.corrigir_proprietario(w,'Maria Teste de Souza','','','Apagar contatos'); reset role;
  select count(*) into n from public.owner_contacts where owner_id=w and email is null and phone is null; lg:=lg||'apaga contatos '||case when n=1 then 'OK' else 'ERRO' end||' | ';
  select o.id into o2 from public.owners o where active and not exists(select 1 from public.owner_contacts c where c.owner_id=o.id) limit 1;
  set local role authenticated; perform public.corrigir_proprietario(o2,(select full_name from public.owners where id=o2),null,'1133334444','Incluir telefone'); reset role;
  select count(*) into n from public.owner_contacts where owner_id=o2 and phone='1133334444'; lg:=lg||'inclui contato '||case when n=1 then 'OK' else 'ERRO' end;
  raise exception 'LOG %',lg;
end $$;
