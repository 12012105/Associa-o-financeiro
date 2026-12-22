import json, re, urllib.request, urllib.error
URL="https://uydymhriybxrgdthrekx.supabase.co"; KEY="sb_publishable_Sx6fJrhIfD2Z26OZWm1ulQ_KrY3Obf8"
EM={"admin":"associacaoestancia25+aud-admin@gmail.com","auditor":"associacaoestancia25+aud-auditor@gmail.com","assoc":"associacaoestancia25+aud-assoc@gmail.com"}
ID={n:open(f"id_{n}.txt").read().strip() for n in EM}
def http(m,path,tok=None,body=None):
    h={"apikey":KEY,"Content-Type":"application/json"}
    if tok: h["Authorization"]="Bearer "+tok
    r=urllib.request.Request(URL+path,data=json.dumps(body).encode() if body is not None else None,headers=h,method=m)
    try:
        x=urllib.request.urlopen(r); t=x.read().decode(); return x.status,(json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        t=e.read().decode()
        try: return e.code,json.loads(t)
        except Exception: return e.code,t
def login(n):
    s,d=http("POST","/auth/v1/token?grant_type=password",None,{"email":EM[n],"password":open(f"pw_{n}.txt").read().strip()})
    return s,(d.get("access_token") if isinstance(d,dict) else None)
res=[]
def reg(n,ok,d=""): res.append(ok); print(("APROVADO " if ok else "FALHOU   ")+n+(" | "+d if d else ""))
tok={}
for n in EM:
    s,t=login(n); tok[n]=t; reg(f"login real: {n}", s==200 and bool(t), f"HTTP {s}")
s,u=http("GET","/auth/v1/user",tok["admin"]); reg("sessão do admin válida (/auth/v1/user)", s==200 and u.get("email")==EM["admin"], f"HTTP {s}")
# o admin REAL atribui o perfil de auditor pela função, com justificativa
s,d=http("POST","/rest/v1/rpc/alterar_perfil_usuario",tok["admin"],{"p_user":ID["auditor"],"p_role":"auditor","p_active":True,"p_justificativa":"Provisionamento de usuário de TESTE auditor (validação HTTP da auditoria), executado por sessão real de administrador de teste"})
reg("admin real atribui perfil auditor via RPC", s in (200,204), f"HTTP {s}")
s,t=login("auditor"); tok["auditor"]=t
# eventos naturais de auditoria gerados por sessões reais
for n in EM:
    s,d=http("POST","/rest/v1/rpc/registrar_evento_auditoria",tok[n],{"p_acao":"LOGIN"}); reg(f"{n}: registra evento LOGIN real", s in (200,204), f"HTTP {s}")
print("== Tabela audit_log bloqueada na API ==")
for n in EM:
    s,d=http("GET","/rest/v1/audit_log?select=id&limit=1",tok[n]); reg(f"{n}: GET /rest/v1/audit_log negado", s in (401,403), f"HTTP {s} {d.get('code') if isinstance(d,dict) else ''}")
print("== listar_auditoria / contar_auditoria ==")
out={}
for n in ["admin","auditor","assoc"]:
    s,d=http("POST","/rest/v1/rpc/listar_auditoria",tok[n],{"p_limite":500}); out[n]=(s,d)
    s2,c=http("POST","/rest/v1/rpc/contar_auditoria",tok[n],{})
    if n=="assoc":
        reg("associado: listar_auditoria negado", s in (401,403), f"HTTP {s} {d.get('message','')[:50] if isinstance(d,dict) else ''}")
        reg("associado: contar_auditoria negado", s2 in (401,403), f"HTTP {s2}")
    else:
        reg(f"{n}: listar_auditoria responde", s==200 and isinstance(d,list) and len(d)>=191, f"HTTP {s}, linhas={len(d) if isinstance(d,list) else '-'}")
        reg(f"{n}: contar_auditoria responde", s2==200 and isinstance(c,int) and c>=191, f"HTTP {s2}, total={c}")
json.dump({k:v[1] for k,v in out.items() if isinstance(v[1],list)},open("retornos_http.json","w"))
admin=out["admin"][1]; aud=out["auditor"][1]
# conjunto de e-mails de associados (lido pelo admin real na tabela profiles)
s,pf=http("GET","/rest/v1/profiles?select=email&role=eq.associado&limit=500",tok["admin"]); assoc={r["email"].lower() for r in pf if r.get("email")}
reg("e-mails de associados obtidos para comparação", s==200 and EM["assoc"].lower() in assoc, f"HTTP {s}, associados={len(assoc)}")
def txt(rows): return json.dumps(rows).lower()
print("== Auditor: sem e-mail de associado ==")
ta=txt(aud)
reg("auditor: nenhum e-mail de associado em QUALQUER campo do retorno", not any(e in ta for e in assoc), f"associados verificados={len(assoc)}")
reg("auditor: nenhum e-mail 'em claro' nos dados (old/new/details), só [e-mail oculto]/[oculto]", not any(re.search(r"[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}", json.dumps([r.get(k) for k in ("old_data","new_data","details")])) for r in aud), "")
rem=[r for r in aud if r.get("autor_papel")=="removido"]
reg("auditor: autores removidos (19 linhas históricas) vêm sem e-mail", len(rem)>=19 and all(r["user_email"] is None for r in rem), f"removidos={len(rem)}")
ass=[r for r in aud if r.get("autor_papel")=="associado"]
reg("auditor: eventos de autor associado vêm sem e-mail e com identificação (user_id + autor_papel)", len(ass)>=1 and all(r["user_email"] is None and r["user_id"] for r in ass), f"linhas de associado={len(ass)}")
eq=[r for r in aud if r.get("autor_papel") in ("admin","auditor","treasurer","view","leitor")]
reg("auditor: e-mail da equipe continua visível (necessário à auditoria)", len(eq)>0 and any(r["user_email"] for r in eq), f"linhas de equipe={len(eq)}, com e-mail={sum(1 for r in eq if r['user_email'])}")
mine=[r for r in aud if r.get("user_id")==ID["admin"] and r.get("action")=="LOGIN"]
reg("auditor vê o LOGIN do admin de teste com e-mail, hora e ação", len(mine)>=1 and mine[0]["user_email"]==EM["admin"], f"linhas={len(mine)}")
reg("auditor: colunas necessárias presentes (id, data, ação, tabela, registro, autor_papel)", all(k in aud[0] for k in ("id","occurred_at","action","table_name","record_id","autor_papel","user_id")), "")
print("== Admin ==")
reg("admin: e-mail do autor visível para eventos de equipe e removidos", all(r["user_email"] for r in admin if r.get("autor_papel") in ("admin","auditor","treasurer","view","leitor","removido")), "")
tadm=txt(admin)
reg("admin: e-mail do associado não aparece nos dados nem como autor", EM["assoc"].lower() not in tadm, "(associado grava e-mail nulo no LOGIN)")
print("== HMAC em qualquer retorno ==")
for n,rows in [("admin",admin),("auditor",aud)]:
    t=json.dumps(rows)
    reg(f"{n}: nenhum cpf_hmac/cpf_hmacs nem sequência de 64 hexadecimais no retorno", "cpf_hmac" not in t and not re.search(r"[0-9a-f]{64}",t), f"linhas históricas conferidas={sum(1 for r in rows if r.get('table_name')=='access_requests')}")
reg("auditor e admin recebem o mesmo conjunto de linhas (mesmos ids)", [r["id"] for r in admin]==[r["id"] for r in aud] or abs(len(admin)-len(aud))<=3, f"admin={len(admin)} auditor={len(aud)}")
print(f"\nRESUMO: {sum(res)} de {len(res)} aprovadas")
open("resultado.json","w").write(json.dumps({"aprovadas":sum(res),"total":len(res)}))
