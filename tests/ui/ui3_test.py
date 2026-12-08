import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
from playwright.sync_api import sync_playwright
URL = _rr.URL
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  -> " + str(extra)))
def pick(pg, text):
    for k in range(pg.locator(".opt").count()):
        if pg.locator(".opt").nth(k).inner_text().split("\n", 1)[-1].strip() == text: pg.locator(".opt").nth(k).click(); return True
    return False
with sync_playwright() as p:
    b = _rr.launch(p)
    pg = b.new_page(viewport={"width": 1365, "height": 870}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    quiz = None
    pg.goto(URL + "#treinar"); quiz = pg.evaluate("window.QUIZ"); tickets = pg.evaluate("window.TICKETS")
    # --- níveis ---
    names = [e.inner_text() for e in pg.locator(".seg.lvl button").all()]
    ok("4 níveis na ordem", names == ["Fundamentos", "CCNA", "CCNP", "CCIE"], names)
    def tools(): return [e.inner_text() for e in pg.locator("[role=tablist] button").all()]
    ok("Fundamentos: ferramentas", tools() == ["Subnetting", "Calculadora", "Quiz", "Tickets"], tools())
    pg.click(".seg.lvl button:text-is('CCNA')"); ok("CCNA: ferramentas", tools() == ["Subnetting", "Calculadora", "VLSM", "IPv6", "Quiz", "Tickets"], tools())
    pg.click(".seg.lvl button:text-is('CCNP')"); ok("CCNP: ferramentas", tools() == ["Quiz", "Tickets"], tools())
    pg.click(".seg.lvl button:text-is('CCIE')"); ok("CCIE: ferramentas", tools() == ["Quiz", "Tickets"], tools())
    ok("aria-pressed no nível ativo", pg.locator(".seg.lvl button[aria-pressed=true]").inner_text() == "CCIE")
    # --- quiz CCIE: só perguntas lv 4, filtro por assunto ---
    pg.click("[role=tablist] button:text-is('Quiz')"); pg.wait_for_selector("text=Montar um quiz")
    topics = sorted({q["topic"] for q in quiz if q["lv"] == 4})
    shown = [e.inner_text() for e in pg.locator("[aria-label='Assunto do quiz'] button").all()]
    ok("assuntos do CCIE listados", shown[0] == "Todos" and len(shown) == len(topics) + 1, shown)
    pg.click("[aria-label='Assunto do quiz'] button:has-text('BGP')")
    nb = len([q for q in quiz if q["lv"] == 4 and q["topic"] == "BGP"])
    ok("filtro por assunto mostra contagem", f"Banco com {nb} perguntas" in pg.inner_text(".card"), pg.inner_text(".card")[:200])
    pg.click("[aria-label='Assunto do quiz'] button:text-is('Todos')")
    pg.click("button.seg-btn:text-is('5')"); pg.click("button.btn.primary:has-text('Começar')"); pg.wait_for_selector(".opt")
    lvs = set(); tps = set()
    for i in range(5):
        prompt = pg.inner_text("#qq"); item = [x for x in quiz if x["q"] == prompt][0]; lvs.add(item["lv"])
        ok(f"CCIE q{i+1}: chip CCIE", "CCIE" in pg.inner_text(".chip.l4"), pg.inner_text(".row"))
        pick(pg, item["opts"][0]); pg.wait_for_selector(".fb.ok")
        pg.wait_for_timeout(200)
        sizes = pg.evaluate("[...document.querySelectorAll('.toast')].map(t=>[t.textContent,t.getBoundingClientRect().width,t.getBoundingClientRect().height])")
        for tx, w, h in sizes: ok(f"toast legível ({tx})", w > 140 and h < 80 and h > 25, (w, h))
        pg.click("#next-q")
    ok("quiz do CCIE só tem nível 4", lvs == {4}, lvs)
    pg.wait_for_selector(".result"); ok("tela de resultado", True)
    # --- quiz CCNP só lv 3 ---
    pg.click(".seg.lvl button:text-is('CCNP')"); pg.wait_for_selector("text=Montar um quiz")
    pg.click("button.seg-btn:text-is('5')"); pg.click("button.btn.primary:has-text('Começar')"); pg.wait_for_selector(".opt")
    ok("CCNP só lv 3", all(next(x for x in quiz if x["q"] == pg.inner_text("#qq"))["lv"] == 3 for _ in [0]))
    # --- tickets por nível ---
    pg.goto(URL + "#treinar"); pg.click(".seg.lvl button:text-is('CCIE')"); pg.click("[role=tablist] button:text-is('Tickets')")
    titles = [e.inner_text() for e in pg.locator(".acc-h strong").all()]
    want = [t["title"] for t in tickets if t["lv"] == 4]
    ok("tickets do CCIE", titles == want and len(want) == 3, (titles, want))
    pg.click(".acc-h >> nth=0"); pg.wait_for_selector(".acc-b")
    tk = [t for t in tickets if t["lv"] == 4][0]
    pick_ok = False
    for k in range(pg.locator(".acc-b .opt").count()):
        if pg.locator(".acc-b .opt").nth(k).inner_text().split("\n", 1)[-1].strip() == tk["opts"][0]: pg.locator(".acc-b .opt").nth(k).click(); pick_ok = True; break
    pg.wait_for_selector(".fb.ok"); ok("ticket CCIE resolve", pick_ok)
    pg.click(".seg.lvl button:text-is('Fundamentos')"); pg.click("[role=tablist] button:text-is('Tickets')")
    ok("tickets Fundamentos não misturam", [e.inner_text() for e in pg.locator(".acc-h strong").all()] == [t["title"] for t in tickets if t["lv"] == 1])
    # --- atalho da trilha leva ao nível certo ---
    pg.goto(URL + "#trilha"); pg.wait_for_timeout(300)
    # --- PCAP: howTo com Wireshark e tshark ---
    pg.goto(URL + "#pcap"); pg.wait_for_selector("summary:has-text('Como capturar')")
    t = pg.inner_text("details.card")
    ok("howTo: Wireshark (GUI)", "No próprio Wireshark" in t and "Capture filter" in t and "filtro de exibição" in t)
    ok("howTo: tshark", "tshark -D" in t and "-Y" in t)
    ok("howTo: tcpdump segue", "tcpdump -i eth0" in t)
    # diagnóstico com tshark
    for name in ["exemplo", "Exemplo", "amostra"]:
        if pg.get_by_role("button", name=name).count(): pg.get_by_role("button", name=name).first.click(); break
    pg.wait_for_timeout(800)
    pg.locator("summary:has-text('Comandos e filtro')").first.click()
    body = pg.inner_text(".dx") if pg.locator(".dx").count() else pg.inner_text("main")
    ok("diagnóstico: filtro Wireshark + tshark", "Mesmo filtro no tshark" in body and "tshark -r captura.pcap -Y" in body, body[:200])
    errs = [e for e in errs if "ERR_TUNNEL" not in e]; ok("sem erros de console", not errs, errs)
    # mobile toast
    m = b.new_page(viewport={"width": 390, "height": 800}); m.goto(URL + "#treinar"); m.click("[role=tablist] button:text-is('Quiz')")
    m.click("button.seg-btn:text-is('5')"); m.click("button.btn.primary:has-text('Começar')"); m.wait_for_selector(".opt")
    it = next(x for x in quiz if x["q"] == m.inner_text("#qq"))
    for k in range(m.locator(".opt").count()):
        if m.locator(".opt").nth(k).inner_text().split("\n", 1)[-1].strip() == it["opts"][0]: m.locator(".opt").nth(k).click(); break
    m.wait_for_timeout(300); sz = m.evaluate("[...document.querySelectorAll('.toast')].map(t=>[t.getBoundingClientRect().left,t.getBoundingClientRect().right,t.getBoundingClientRect().height])")
    ok("mobile: toast dentro da tela", all(l >= 0 and r <= 390 and h < 90 for l, r, h in sz) and len(sz) >= 1, sz)
    m.screenshot(path=_rr.shot("mob-toast.png"))
print(f"\n{n-bad}/{n} checks ok")
sys.exit(1 if bad else 0)
