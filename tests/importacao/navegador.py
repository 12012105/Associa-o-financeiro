# Tela de importação num navegador, com planilhas .xlsx reais e a função importar_cadastros REAL num Postgres LOCAL
# (todas as migrações aplicadas). Só o login é simulado. Nunca aponte PG para um banco do Supabase.
import base64, json, os, subprocess, sys, threading, time
from datetime import date, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from openpyxl import Workbook, load_workbook
from playwright.sync_api import sync_playwright

PG = ["psql", "-h", "/tmp", "-p", "5544", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1"]
def sql(q): 
    r = subprocess.run(PG, input=q, capture_output=True, text=True); return r.returncode, r.stdout.strip(), r.stderr
U = sql("select id from profiles where role='admin' limit 1")[1]; papel = ["admin"]; corpos = []

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def r(self, o, c=200):
        b = json.dumps(o).encode(); self.send_response(c); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if "/auth/v1/user" in self.path: return self.r({"id": U, "aud": "authenticated", "role": "authenticated", "email": "a@b.invalid", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"})
        o = {"id": U, "email": "a@b.invalid", "full_name": "Adm", "role": papel[0], "active": True}
        if "/profiles" in self.path: return self.r(o if "vnd.pgrst.object" in (self.headers.get("accept") or "") else [o])
        self.r([])
    def do_POST(self):
        t = self.rfile.read(int(self.headers.get("content-length") or 0)).decode(); b = json.loads(t or "{}")
        if "importar_cadastros" not in self.path: return self.r(None)
        corpos.append(t); q = lambda s: "$zz$" + str(s) + "$zz$"
        c, o, e = sql(f"begin; select set_config('request.jwt.claims', '{json.dumps({'sub': U, 'role': 'authenticated'})}', true) \\g /dev/null\nset local role authenticated; select 'R'||public.importar_cadastros({q(json.dumps(b['p_linhas']))}::jsonb, {b['p_gravar']}, {q(b['p_justificativa'])})::text; commit;")
        if c: return self.r({"code": "P0001", "message": e.split("ERROR:")[1].split("\n")[0].strip()}, 400)
        self.r(json.loads(next(l for l in o.splitlines() if l.startswith("R"))[1:]))

threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 4010), H).serve_forever, daemon=True).start()
srv = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-p", "4017"], env={**os.environ, "NEXT_PUBLIC_SUPABASE_URL": "http://127.0.0.1:4010", "NEXT_PUBLIC_SUPABASE_ANON_KEY": "x"}, stdout=open("/tmp/imp.log", "w"), stderr=subprocess.STDOUT)
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
exp = int(time.time()) + 3600; tok = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": U, "exp": exp, "role": "authenticated"}) + ".x"
ck = "base64-" + b64({"access_token": tok, "refresh_token": "r", "token_type": "bearer", "expires_in": 3600, "expires_at": exp, "user": {"id": U}})

def planilha(nome, linhas, antes=None):
    wb = load_workbook("public/modelos/modelo-importacao.xlsx"); ws = wb["Cadastro"]
    for r, ln in enumerate(linhas, 2):
        for i, v in enumerate(ln, 1):
            if v is not None: ws.cell(r, i).value = v
    if antes: antes(ws)
    wb.save(nome); return nome
hoje = date.today(); mes = date(hoje.year + (hoje.month == 12), hoje.month % 12 + 1, 1); T = str(int(time.time()))[-6:]
A, B = f"NAV{T}-1", f"NAV{T}-2"
BOA = [[A, "Esquina", f"Ana Nav {T}", 11900000001, "ana@exemplo.invalid", datetime(2020, 5, 10), "Sim", datetime(mes.year, mes.month, 1), "Sim", "H-1", "Não", None],
       [A, None, f"Bruno Nav {T}", "(11) 90000-0002", None, "01/01/2021"], [B, None, f"ana  nav {T}", None, None, datetime(2022, 2, 2), "s", f"{mes:%m/%Y}", None, None, "SIM", 123], None or [], [f"NAV{T}-3"]]
res = []
def ok(n, c): res.append(bool(c)); print("OK  " if c else "ERRO", n)
def conta(q): return int(sql(q)[1])
try:
    time.sleep(4)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-proxy-server"]); c = b.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
        c.add_cookies([{"name": "sb-127-auth-token", "value": ck, "url": "http://127.0.0.1:4017"}]); g = c.new_page()
        def abrir(f): g.goto("http://127.0.0.1:4017/importar"); g.set_input_files("input[type=file]", f)
        def espera(t): g.get_by_text(t).first.wait_for(timeout=15000); return True
        g.goto("http://127.0.0.1:4017/importar")
        with g.expect_download() as d: g.get_by_text("Baixar planilha-modelo").click()
        ok("modelo baixa inteiro", open(d.value.path(), "rb").read() == open("public/modelos/modelo-importacao.xlsx", "rb").read())
        abrir("public/modelos/modelo-importacao.xlsx"); ok("modelo vazio: a aba Exemplo não é importada", espera("não tem nenhuma linha preenchida"))
        n0 = conta("select count(*) from lots")
        ruim = planilha("/tmp/ruim.xlsx", [[A, None, "Ana", "123", "abc", "não sei", "talvez"], [None, "x"], [datetime(2026, 2, 1), None]])
        abrir(ruim); espera("para corrigir na planilha"); t = g.inner_text("main") if g.locator("main").count() else g.inner_text("body")
        ok("erros com o número da linha do Excel", all(x in t for x in ["Linha 2: Telefone inválido", "Linha 2: E-mail inválido", "Linha 2: Em \"Proprietário desde\"", "Linha 2: Em \"Contribuinte\"", "Linha 3: Falta o código", "Linha 4: O Excel transformou"]))
        ok("com erro não há botão de gravar", g.get_by_role("button", name="Gravar").count() == 0 and conta("select count(*) from lots") == n0)
        g.screenshot(path="/tmp/imp-erros.png", full_page=True)
        corpos.clear(); cpf = planilha("/tmp/cpf.xlsx", BOA, lambda ws: (ws.cell(1, 13, "CPF"), ws.cell(2, 13, "529.982.247-25")))
        abrir(cpf); ok("coluna CPF: ignorada e nunca enviada", espera("Colunas ignoradas, não foram enviadas: CPF") and "529" not in "".join(corpos))
        abrir(planilha("/tmp/tit.xlsx", BOA, lambda ws: ws.cell(1, 6, "Data"))); ok("título mudado: explica", espera("Faltam colunas na planilha: Proprietário desde"))
        open("/tmp/falsa.xlsx", "w").write("nada"); abrir("/tmp/falsa.xlsx"); ok("arquivo inválido: explica", espera("Não consegui abrir o arquivo"))
        open("/tmp/x.csv", "w").write("a"); abrir("/tmp/x.csv"); ok("csv: explica", espera("Escolha um arquivo .xlsx"))
        boa = planilha("/tmp/boa.xlsx", BOA); abrir(boa); espera("Gravar 3 terreno(s)")
        ok("conferência não grava", conta("select count(*) from lots") == n0); g.screenshot(path="/tmp/imp-ok.png", full_page=True)
        g.get_by_role("button", name="Gravar").click(); ok("sem justificativa: não grava", espera("Informe a justificativa") and conta("select count(*) from lots") == n0)
        g.fill("#just", "Carga de teste"); g.get_by_role("button", name="Gravar").click(); ok("gravou", espera("Importação concluída"))
        ok("datas e donos certos", sql(f"select string_agg(l.code||'/'||o.full_name||'/'||lo.valid_from, ',' order by l.code, lo.valid_from) from lot_owners lo join lots l on l.id=lo.lot_id join owners o on o.id=lo.owner_id where l.code like 'NAV{T}%'")[1] == f"{A}/Ana Nav {T}/2020-05-10,{A}/Bruno Nav {T}/2021-01-01,{B}/Ana Nav {T}/2022-02-02")
        ok("telefone numérico, mês em texto e medidores certos", sql(f"select (select phone from owner_contacts c join owners o on o.id=c.owner_id where o.full_name='Ana Nav {T}')||(select string_agg(l.code||k.comp_inicio, ',' order by l.code) from lot_contribuinte k join lots l on l.id=k.lot_id where l.code like 'NAV{T}%')||(select string_agg(l.code||m.tipo||m.identificacao, ',' order by l.code) from meters m join lots l on l.id=m.lot_id where l.code like 'NAV{T}%')")[1] == f"11900000001{A}{mes},{B}{mes}{A}aguaH-1,{B}energia123")
        abrir(boa); ok("mesma planilha de novo: acusa os 3 terrenos", espera("3 erro(s) para corrigir"))
        SD = f"NAV{T}-9"; abrir(planilha("/tmp/semdata.xlsx", [[SD, None, f"Caio Nav {T}", None, None, None, "Sim"]])); espera("Gravar 1 terreno(s)"); t = g.inner_text("body")
        ok("sem datas: avisa, sem 'Linha 0', e deixa gravar", "1 linha(s) sem" in t and "sem o mês" in t and SD in t and "Linha 0" not in t)
        g.fill("#just", "Carga sem datas"); g.get_by_role("button", name="Gravar").click(); espera("Importação concluída")
        ok("sem datas: data não informada e sem mensalidade", sql(f"select lo.valid_from||'/'||(select count(*) from lot_contribuinte k where k.lot_id=l.id) from lot_owners lo join lots l on l.id=lo.lot_id where l.code='{SD}'")[1] == "2000-01-01/0")
        papel[0] = "treasurer"; g.goto("http://127.0.0.1:4017/importar"); ok("tesoureiro não abre a tela", "/painel" in g.url and g.get_by_text("Importar planilha").count() == 0)
        b.close()
finally: srv.kill()
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)
