# Uso: python3 tests/terrenos/filtro.py [production]
# Filtro da lista de terrenos num navegador, com dados fictícios. Login e banco simulados; nada sai da máquina.
import base64, json, os, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
U = "00000000-0000-4000-8000-000000000001"
def lote(c, n, tipos=(), contrib=False):
    return {"id": c, "code": c, "active": True, "lot_owners": [{"valid_from": "2000-01-01", "valid_to": None, "owners": {"full_name": n}}] if n else [],
            "lot_contribuinte": [{"comp_inicio": "2020-01-01", "comp_fim": None}] if contrib else [], "meters": [{"tipo": t, "active": True} for t in tipos]}
LOTES = [lote("1", "Zeca Fictício"), lote("10A", "José da Silva Exemplo", ["agua"]), lote("1A", "Ana Exemplo", ["agua", "energia"], True), lote("2A", "Bia Teste"), lote("2B", None), lote("1B", "Ana Exemplo", ["energia"])]
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        o = {"id": U, "email": "a@b.invalid", "full_name": "Adm", "role": "admin", "active": True}
        if "/auth/v1/user" in self.path: r = {"id": U, "aud": "authenticated", "role": "authenticated", "email": "a@b.invalid", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"}
        elif "/profiles" in self.path: r = o if "vnd.pgrst.object" in (self.headers.get("accept") or "") else [o]
        else: r = LOTES if "/lots" in self.path else []
        b = json.dumps(r).encode(); self.send_response(200); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        o = json.loads(self.rfile.read(int(self.headers.get("content-length") or 0)) or b"{}"); ped.append((self.path, o))
        r = pend if "contribuintes_da_planilha" in self.path else 2
        b = json.dumps(r).encode(); self.send_response(200); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
pend = []; ped = []
threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 4010), H).serve_forever, daemon=True).start()
srv = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-p", "4017"], env={**os.environ, "VERCEL_ENV": sys.argv[1] if len(sys.argv) > 1 else "", "NEXT_PUBLIC_SUPABASE_URL": "http://127.0.0.1:4010", "NEXT_PUBLIC_SUPABASE_ANON_KEY": "x"}, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
exp = int(time.time()) + 3600; tok = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": U, "exp": exp, "role": "authenticated"}) + ".x"
ck = "base64-" + b64({"access_token": tok, "refresh_token": "r", "token_type": "bearer", "expires_in": 3600, "expires_at": exp, "user": {"id": U}})
res = []
def ok(n, a, b): res.append(a == b); print("OK  " if a == b else "ERRO", n, "" if a == b else a)
try:
    time.sleep(4)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-proxy-server"]); c = b.new_context(viewport={"width": 390, "height": 844})
        c.add_cookies([{"name": "sb-127-auth-token", "value": ck, "url": "http://127.0.0.1:4017"}]); g = c.new_page()
        cods = lambda: [x.strip() for x in g.locator("tbody tr td:first-child b").all_inner_texts()]
        def filtra(q="", letra="", ver=""):
            g.goto("http://127.0.0.1:4017/terrenos"); g.fill("input[name=q]", q); g.select_option("select[name=letra]", letra); g.select_option("select[name=ver]", ver)
            g.get_by_role("button", name="Filtrar").click(); g.get_by_text("Limpar").wait_for(); return cods()
        g.goto("http://127.0.0.1:4017/terrenos"); ok("ordem por letra e número", cods(), ["1A", "2A", "10A", "1B", "2B", "1"])
        ok("lote exato, minúsculo", filtra("1a"), ["1A"]); ok("lote pelo começo", filtra("1"), ["1A", "10A", "1B", "1"])
        ok("nome sem acento e fora de ordem", filtra("exemplo jose"), ["10A"]); ok("nome em dois terrenos", filtra("ana ex"), ["1A", "1B"])
        ok("letra", filtra(letra="B"), ["1B", "2B"]); ok("sem letra", filtra(letra="sem"), ["1"])
        ok("com água", filtra(ver="agua"), ["1A", "10A"]); ok("com luz", filtra(ver="luz"), ["1A", "1B"])
        ok("contribuintes", filtra(ver="contribuinte"), ["1A"]); ok("sem proprietário", filtra(ver="sem-dono"), ["2B"])
        ok("combinado", filtra("ana", "B", "luz"), ["1B"]); ok("contagem na tela", g.get_by_text("1 de 6 terrenos").count(), 1)
        g.screenshot(path="/tmp/filtro.png")
        ok("nada encontrado", (filtra("xyz"), g.get_by_text("Nenhum terreno encontrado").count()), ([], 1))
        g.get_by_text("Limpar").click(); g.wait_for_url("**/terrenos"); g.get_by_text("Limpar").wait_for(state="detached"); ok("limpar", len(cods()), 6)
        oficial = sys.argv[1:] == ["production"]
        ok("faixa de testes só fora do oficial", g.get_by_text("AMBIENTE DE TESTES").count(), 0 if oficial else 1)
        g.goto("http://127.0.0.1:4017/relatorios"); ok("relatório sem aviso de teste no oficial", (g.get_by_text("Sem multa ou juros").count(), g.get_by_text("Dados de teste").count()), (1, 0 if oficial else 1))
        pend[:] = ["2A", "10A"]; LOTES[-1]["lot_contribuinte"] = [{"comp_inicio": "2099-01-01", "comp_fim": None}]
        g.goto("http://127.0.0.1:4017/terrenos"); linha = lambda c: g.locator("tbody tr", has=g.locator("b", has_text=c)).first.inner_text()
        ok("mostra em vigor, futuro, falta o mês e não", ("Sim" in linha("1A"), "Desde 01/2099" in linha("1B"), "falta o mês" in linha("2A"), "não" in linha("2B")), (True,) * 4)
        ok("filtro contribuintes inclui os futuros", filtra(ver="contribuinte"), ["1A", "1B"]); ok("filtro sem o mês", filtra(ver="sem-mes"), ["2A", "10A"])
        ok("filtro não contribuintes", filtra(ver="nao-contribuinte"), ["2B", "1"])
        g.screenshot(path="/tmp/terr.png"); g.get_by_text("Informar o mês").click(); g.wait_for_url("**/contribuintes"); g.get_by_text("Vieram como SIM na planilha (2)").wait_for()
        ok("vêm marcados só os da planilha", g.eval_on_selector_all("input[name=lot]:checked", "e => e.map(x => x.value)"), ["2A", "10A"])
        g.get_by_text("Zeca Fictício").click(); g.fill("#mc-mes", "2027-01"); g.fill("#mc-just", "início"); g.screenshot(path="/tmp/marcar.png", full_page=True)
        g.get_by_role("button", name="Marcar 3 terreno(s)").click(); g.get_by_text("3 terreno(s) marcados").wait_for()
        ok("grava os escolhidos, o mês e a justificativa", [x[1] for x in ped if "marcar_contribuintes" in x[0]], [{"p_lots": ["2A", "10A", "1"], "p_comp_inicio": "2027-01-01", "p_justificativa": "início"}])
        g.goto("http://127.0.0.1:4017/terrenos"); g.get_by_role("button", name="Abrir ou fechar o menu").click(); g.wait_for_timeout(400)
        cor = g.eval_on_selector_all("nav.side .sep", "e => e.map(x => [x.textContent, getComputedStyle(x).backgroundColor])")
        ok("menu: 4 seções com 4 cores", (len(cor), len({c for _, c in cor})), (4, 4)); g.set_viewport_size({"width": 390, "height": 1010}); g.screenshot(path="/tmp/menu.png")
        b.close()
finally: srv.kill()
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)
