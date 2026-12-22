import json, re, urllib.request
from playwright.sync_api import sync_playwright
exec(open("testar.py").read().split("res=[]")[0])
BASE="http://localhost:3100"
res=[]
def reg(n,ok,d=""): res.append(ok); print(("APROVADO " if ok else "FALHOU   ")+n+(" | "+d if d else ""))
_,tadm=login("admin")
s,pf=http("GET","/rest/v1/profiles?select=email&role=eq.associado&limit=500",tadm); assoc={r["email"].lower() for r in pf if r.get("email")}
EMAILRE=re.compile(r"[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}")
def entrar(b,n,w=1280):
    ctx=b.new_context(viewport={"width":w,"height":800}); pg=ctx.new_page(); erros=[]; pg.on("pageerror",lambda e: erros.append(str(e)))
    pg.goto(BASE+"/login"); pg.fill("#email",EM[n]); pg.fill("#senha",open(f"pw_{n}.txt").read().strip()); pg.click("button[type=submit]"); pg.wait_for_timeout(3000)
    return ctx,pg,erros
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    for n in ["auditor","admin"]:
        ctx,pg,erros=entrar(b,n)
        reg(f"{n}: login pela tela e cai no painel", "/painel" in pg.url, pg.url.replace(BASE,""))
        painel=pg.inner_text("body")
        m=re.search(r"Registros de auditoria\s*\n?\s*(\d+)",painel)
        reg(f"{n}: painel mostra contador de auditoria (via contar_auditoria)", bool(m) and int(m.group(1))>=201, f"contador={m.group(1) if m else '-'}")
        pg.goto(BASE+"/auditoria"); pg.wait_for_timeout(2000)
        reg(f"{n}: abre /auditoria", pg.url.endswith("/auditoria"), pg.url.replace(BASE,""))
        for d in pg.query_selector_all("details"): d.evaluate("e=>e.open=true")
        txt=pg.inner_text("body"); html=pg.content().lower()
        cards=len(pg.query_selector_all(".list .card"))
        reg(f"{n}: lista carregada sem erro", "Não foi possível carregar" not in txt and cards>0, f"registros na tela={cards}")
        vaza=[e for e in assoc if e in html]
        reg(f"{n}: nenhum e-mail de associado em qualquer parte da página (HTML inclui dados ocultos)", not vaza, f"associados verificados={len(assoc)}")
        reg(f"{n}: sem cpf_hmac na página", "cpf_hmac" not in html and not re.search(r"[0-9a-f]{64}",html), "")
        if n=="auditor":
            reg("auditor: banner 'Visão do auditor' presente", "Visão do auditor" in txt, "")
            reg("auditor: autor associado aparece como 'Associado (e-mail não exibido)'", "Associado (e-mail não exibido)" in txt, f"ocorrências={txt.count('Associado (e-mail não exibido)')}")
            reg("auditor: e-mail do admin de teste (equipe) visível como autor", EM["admin"].lower() in html, "")
            livres=[e for e in EMAILRE.findall(re.sub(r"\[e-mail oculto\]","",html)) if e.endswith("gmail.com") or "example.invalid" in e or "exemplo.invalid" in e]
            reg("auditor: e-mails exibidos são só de equipe (autor), nunca dentro dos dados", all(e.split("+")[0].startswith("associacaoestancia25") or e.startswith("t-") or e.startswith("demo.") for e in livres), f"e-mails distintos na tela={len(set(livres))}")
        else:
            reg("admin: link 'Usuários e permissões' e 'Auditoria' no menu", "Usuários e permissões" in txt and "Auditoria" in txt, "")
        reg(f"{n}: sem erros de JavaScript", not erros, "; ".join(erros)[:80])
        ctx.close()
    ctx,pg,erros=entrar(b,"assoc")
    reg("associado (inativo): não entra", "/login" in pg.url, pg.url.replace(BASE,""))
    pg.goto(BASE+"/auditoria"); pg.wait_for_timeout(1500)
    reg("associado: /auditoria redireciona para o login", "/login" in pg.url, pg.url.replace(BASE,""))
    b.close()
print(f"\nRESUMO TELA: {sum(res)} de {len(res)} aprovadas")
