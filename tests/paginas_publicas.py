# Páginas públicas abrem sem login e as internas não. Supabase simulado (sem sessão). Precisa do build pronto.
import os, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self): self.send_response(401); self.end_headers()
threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 4010), H).serve_forever, daemon=True).start()
s = subprocess.Popen(["node", "node_modules/next/dist/bin/next", "start", "-p", "4017"], env={**os.environ, "NEXT_PUBLIC_SUPABASE_URL": "http://127.0.0.1:4010", "NEXT_PUBLIC_SUPABASE_ANON_KEY": "x", "VERCEL_ENV": "production"}, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
res = []
def ok(n, c): res.append(bool(c)); print("OK  " if c else "ERRO", n)
try:
    time.sleep(4)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-proxy-server"]); g = b.new_page(viewport={"width": 390, "height": 844}); W = "http://127.0.0.1:4017"
        r = g.goto(W + "/privacidade"); ok("privacidade abre sem login", r.status == 200 and g.url.endswith("/privacidade") and g.get_by_role("heading", name="Política de privacidade").count() == 1)
        ok("cabe na tela do celular", g.evaluate("document.documentElement.scrollWidth") <= 390); g.screenshot(path="/tmp/priv.png", full_page=True)
        for t in ("/login", "/cadastro"): g.goto(W + t); g.get_by_role("link", name="Política de privacidade").click(); g.wait_for_url("**/privacidade"); ok(f"link em {t}", True)
        for t in ("/painel", "/terrenos", "/portal"): g.goto(W + t); ok(f"{t} continua exigindo login", g.url.endswith("/login"))
        b.close()
finally: s.kill()
print(f"{sum(res)} de {len(res)}"); sys.exit(0 if all(res) else 1)
