import json, secrets, urllib.request, urllib.error
URL="https://uydymhriybxrgdthrekx.supabase.co"; KEY="sb_publishable_Sx6fJrhIfD2Z26OZWm1ulQ_KrY3Obf8"
for nome in ["admin","auditor","assoc"]:
    email=f"associacaoestancia25+aud-{nome}@gmail.com"; pw=secrets.token_urlsafe(18)+"Aa1!"
    open(f"pw_{nome}.txt","w").write(pw)
    req=urllib.request.Request(URL+"/auth/v1/signup",data=json.dumps({"email":email,"password":pw}).encode(),headers={"apikey":KEY,"Content-Type":"application/json"},method="POST")
    try:
        r=urllib.request.urlopen(req); d=json.load(r); uid=(d.get("user") or d).get("id"); open(f"id_{nome}.txt","w").write(uid or ""); print(nome,"HTTP",r.status,"id_ok=",bool(uid),"sessao=",bool(d.get("access_token")))
    except urllib.error.HTTPError as e:
        print(nome,"ERRO",e.code,e.read().decode()[:120])
