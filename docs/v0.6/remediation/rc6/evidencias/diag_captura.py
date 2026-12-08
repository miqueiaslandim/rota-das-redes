# Experimento mínimo: um listener 'storage' registrado ANTES (fase normal) roda mesmo com outro listener em captura
# chamando stopImmediatePropagation, quando o evento vem de outra aba?
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    c = b.new_context(); a1, a2 = c.new_page(), c.new_page()
    for pg in (a1, a2): pg.goto("http://127.0.0.1:8001/index.html")
    a1.evaluate("() => { window.__n = 0; window.addEventListener('storage', () => window.__n++); }")
    a1.evaluate("window.addEventListener('storage', e => e.stopImmediatePropagation(), true)")
    a2.evaluate("() => localStorage.setItem('x-diag', String(Date.now()))"); a1.wait_for_timeout(800)
    print("chrome", b.version, "listener anterior executado:", a1.evaluate("() => window.__n"), "vez(es)")
    b.close()
