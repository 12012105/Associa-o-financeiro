# Abertura do mês e lançamento de leitura no navegador. Login e banco simulados. Precisa do build pronto com a URL http://127.0.0.1:4010.
import base64, json, os, subprocess, sys, threading, time, urllib.parse
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
U = "00000000-0000-4000-8000-000000000001"; comps = []; venc = []; ped = []; res = []
MED = [{"meter_id": "m1", "codigo": "1A", "tipo": "agua", "identificacao": None, "anterior": None, "anterior_ref": None, "atual": None, "lida_em": None}, {"meter_id": "m2", "codigo": "2B", "tipo": "energia", "identificacao": None, "anterior": None, "anterior_ref": None, "atual": None, "lida_em": None}]
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def sai(self, r):
        b = json.dumps(r).encode(); self.send_response(200); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        o = {"id": U, "email": "a@b.invalid", "full_name": "Adm", "role": "admin", "active": True}; um = "vnd.pgrst.object" in (self.headers.get("accept") or "")
        if "/auth/v1/user" in self.path: self.sai({"id": U, "aud": "authenticated", "role": "authenticated", "email": "a@b.invalid", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"})
        elif "/profiles" in self.path: self.sai(o if um else [o])
        elif "/cobrancas" in self.path and "vencimento=gte" in self.path: self.sai(venc)
        elif "/competencias" in self.path: self.sai(comps[0] if um and comps else comps)
        else: self.sai([])
    def do_POST(self):
        o = json.loads(self.rfile.read(int(self.headers.get("content-length") or 0)) or b"{}"); ped.append((self.path.split("/")[-1], o))
        self.sai(MED if "painel_leituras" in self.path else "lancada" if "lancar" in self.path else [])
threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 4010), H).serve_forever, daemon=True).start()
srv = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-p", "4017"], env={**os.environ, "NEXT_PUBLIC_SUPABASE_URL": "http://127.0.0.1:4010", "NEXT_PUBLIC_SUPABASE_ANON_KEY": "x"}, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
exp = int(time.time()) + 3600; tok = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": U, "exp": exp, "role": "authenticated"}) + ".x"
ck = "base64-" + b64({"access_token": tok, "refresh_token": "r", "token_type": "bearer", "expires_in": 3600, "expires_at": exp, "user": {"id": U}})
def ok(n, c, x=""): res.append(bool(c)); print("OK  " if c else "ERRO", n, "" if c else x)
try:
    time.sleep(4)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-proxy-server"]); c = b.new_context(viewport={"width": 390, "height": 844}); W = "http://127.0.0.1:4017"
        c.add_cookies([{"name": "sb-127-auth-token", "value": ck, "url": W}]); g = c.new_page()
        h = datetime.now(timezone(timedelta(hours=-3))); a, m = (h.year, h.month) if h.day <= 15 else (h.year + h.month // 12, h.month % 12 + 1)
        g.goto(W + "/competencias"); v = g.input_value("input[name=mes]"); ok(f"primeiro mês sugerido: {v}", v == f"{a}-{m:02d}"); ok("aviso para conferir o ano", g.get_by_text("Confira o mês e o ano").count() == 1)
        comps[:] = [{"id": "c1", "ref": "2027-01-01", "status": "fechada"}]; g.goto(W + "/competencias"); ok("depois do primeiro, sugere o mês seguinte", g.input_value("input[name=mes]") == "2027-02")
        comps[0]["status"] = "em_preparacao"; g.goto(W + "/leituras"); g.fill("input[name=m_m1]", "123.456"); g.fill("input[name=m_m2]", "7890"); ped.clear(); g.get_by_role("button", name="Salvar leituras").click(); g.get_by_text("1 salva(s). 1A água: digite sem ponto").wait_for()
        l = [o for n, o in ped if n == "lancar_leitura"]; ok("número com ponto é recusado e o certo é salvo", [(o["p_meter"], o["p_valor"]) for o in l] == [("m2", 7890)] and g.get_by_text("1 salva(s)").count() == 1, l)
        comps[0]["status"] = "fechada"; g.goto(W + "/competencias"); ok("mês fechado sem cobrança a vencer: sem aviso ao grupo", g.get_by_text("Avisar os proprietários").count() == 0)
        venc.append({"vencimento": "2027-01-15"}); g.goto(W + "/competencias"); t = g.get_by_label("Mensagem para o grupo").input_value(); z = lambda: urllib.parse.unquote(g.get_by_role("link", name="Enviar pelo WhatsApp").get_attribute("href"))
        ok("aviso ao grupo: mês, vencimento e endereço oficial, sem valores", "15/01/2027" in t and "cobranças de janeiro de 2027 da Associação" in t and "https://estanciadalagoa.vercel.app" in t and "R$" not in t and z() == "https://wa.me/?text=" + t, t); g.screenshot(path="/tmp/aviso.png")
        g.get_by_label("Mensagem para o grupo").fill("Outro texto"); ok("mensagem editada é a que vai para o WhatsApp", z().endswith("text=Outro texto"))
        b.close()
finally: srv.kill()
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if res and all(res) else 1)
