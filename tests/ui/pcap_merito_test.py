"""Captura vazia válida, análise com conteúdo e recompensa idempotente."""
from playwright.sync_api import sync_playwright
import _rr

CHECKS = []

def ok(title, condition):
    CHECKS.append(bool(condition))
    print(("PASS " if condition else "FAIL ") + title)

def read(pg, name):
    pg.locator("#pc-file").set_input_files(_rr.FIX_BASIC + name)
    pg.locator("#pc-result h2").filter(has_text=name).wait_for(timeout=5000)

def wait_saved(pg, count):
    pg.wait_for_function("""count =>
      JSON.parse(localStorage.getItem('rota-das-redes:v2') || 'null')?.data.pcapN === count
    """, arg=count)

def state(pg):
    return pg.evaluate("""() => {
      const p = JSON.parse(localStorage.getItem('rota-das-redes:v2') || 'null')?.data;
      return {xp: p?.gm.xp || 0, real: p?.gm.pcaps || 0, pratica: p?.pcapN || 0,
        pcxp: Boolean(p?.gm.once.pcap)};
    }""")

with sync_playwright() as p:
    browser = _rr.launch(p)
    page = browser.new_page()
    page.goto(_rr.URL + "#pcap")
    before = state(page)
    read(page, "empty-valid.pcap")
    ok("arquivo válido vazio mantém resumo e explica ausência de atividade", "Nenhum pacote" in page.locator("#pc-result").inner_text())
    ok("arquivo válido vazio não acrescenta XP, contador ou medalha de prática", state(page) == before)
    page.evaluate("""() => {
      navigator.locks.request('rota-das-redes:progresso', () => new Promise(resolve => {
        window.releaseProgressLock = resolve;
      }));
    }""")
    page.wait_for_function("typeof window.releaseProgressLock === 'function'")
    read(page, "clean.pcap")
    read(page, "clean-be.pcap")
    ok("cada resultado aparece enquanto a gravação aguarda liberação", state(page) == before)
    page.evaluate("window.releaseProgressLock()")
    wait_saved(page, 2)
    first = state(page)
    ok("as duas capturas válidas são registradas e rendem o primeiro bônus uma vez", first == {"xp": 30, "real": 2, "pratica": 2, "pcxp": True})
    read(page, "clean.pcap")
    wait_saved(page, 3)
    ok("nova análise não duplica bônus direto", state(page)["xp"] == first["xp"] == 30)
    browser.close()
print(f"{sum(CHECKS)}/{len(CHECKS)}")
raise SystemExit(0 if all(CHECKS) else 1)
