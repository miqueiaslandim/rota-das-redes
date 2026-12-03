"""Navegação 0.6: grupos, subnavegação, rotas antigas, rotas inválidas, páginas de trilha e "continue de onde parou".
Verifica:
  - toda rota antiga (#trilha, #treinar, #labs, #noc, #recursos, #comandos, #pcap, #metodo, #sobre) continua abrindo a mesma tela;
  - cada rota marca o grupo certo no menu e, quando há, o item certo da subnavegação;
  - rota desconhecida, malformada ou com HTML cai no Início, sem erro e sem injetar marcação;
  - as quatro páginas de trilha existem e uma trilha desconhecida mostra a visão geral;
  - o grupo lembra a última subpágina visitada;
  - "continue de onde parou" guarda só a rota e a hora, e ignora valores adulterados;
  - sem rolagem lateral de 320 a 1920 px, nos temas claro e escuro.
"""
import json, sys
from playwright.sync_api import sync_playwright
import _rr

checks = []
def ok(name, cond, info=""):
    checks.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  :: " + str(info)[:300]))

ESPERADO = {
    "": ("Início", ""), "#inicio": ("Início", ""), "#trilha": ("Trilhas", ""),
    "#trilha/fundamentos": ("Trilhas", ""), "#trilha/ccna": ("Trilhas", ""), "#trilha/ccnp": ("Trilhas", ""), "#trilha/ccie": ("Trilhas", ""),
    "#treinar": ("Prática", "Quiz e treino"), "#labs": ("Prática", "Laboratórios"), "#noc": ("Prática", "Central de Operações"),
    "#ferramentas": ("Ferramentas", "Calculadoras"), "#comandos": ("Ferramentas", "Comandos"), "#pcap": ("Ferramentas", "Analisador PCAP"),
    "#recursos": ("Recursos", ""), "#metodo": ("Métodos", ""), "#progresso": ("Progresso", "Meu progresso"), "#sobre": ("Sobre", ""),
    "#recursos/provas": ("Recursos", ""), "#conquistas": ("Progresso", "Conquistas"), "#conquistas/rdr-nf": ("Progresso", "Conquistas"), "#conquistas/rdr-nt": ("Progresso", "Conquistas"),
}
TITULO_TRILHA = {"fundamentos": "Fundamentos de Redes", "ccna": "CCNA", "ccnp": "CCNP Enterprise", "ccie": "CCIE Enterprise Infrastructure"}
INVALIDAS = ["#naoexiste", "#trilha/../sobre", "#%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E", "#trilha/%3Cb%3Ex%3C%2Fb%3E", "#__proto__", "#constructor", "#" + "a" * 300, "#%E0%A4%A"]

def estado(pg):
    return pg.evaluate("""() => [ [...document.querySelectorAll('#tabs [aria-current]')].map(e => e.textContent).join('|'),
        [...document.querySelectorAll('.subnav [aria-current]')].map(e => e.textContent).join('|'),
        (document.querySelector('#app h1') || {}).textContent || '' ]""")

with sync_playwright() as p:
    b = _rr.launch(p)
    ctx = b.new_context(viewport={"width": 1280, "height": 900}); pg = ctx.new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    dialogs = []; pg.on("dialog", lambda d: (dialogs.append(d.message), d.dismiss()))
    pg.goto(_rr.URL); pg.wait_for_selector("#app h1")
    pg.evaluate("localStorage.clear()")

    for rota, (grupo, sub) in ESPERADO.items():
        pg.goto(_rr.URL + rota); pg.wait_for_timeout(120)
        g, s, h1 = estado(pg)
        ok("rota %r marca o grupo %s" % (rota or "/", grupo), g == grupo, (g, s, h1))
        ok("rota %r marca a subpágina %r" % (rota or "/", sub), s == sub, (g, s, h1))
        ok("rota %r tem título" % (rota or "/"), len(h1.strip()) > 0, h1)
    for slug, nome in TITULO_TRILHA.items():
        pg.goto(_rr.URL + "#trilha/" + slug); pg.wait_for_selector(".track-head h1")
        ok("página da trilha " + slug, pg.inner_text(".track-head h1") == nome and pg.locator(".station").count() > 0)
        ok("trilha %s: cobertura declarada" % slug, pg.locator(".track-grid .tagc").count() >= 1)
    pg.goto(_rr.URL + "#trilha/xyz"); pg.wait_for_timeout(150)
    ok("trilha desconhecida mostra a visão geral", pg.locator(".tracks .track-card").count() == 4)

    for rota in INVALIDAS:
        pg.goto(_rr.URL + rota); pg.wait_for_timeout(150)
        g, s, h1 = estado(pg)
        ok("rota inválida %r cai no Início" % rota[:40], g == "Início" and h1.startswith("Estude redes"), (g, h1))
    ok("rotas inválidas não injetam marcação", pg.locator("#app img[src=x], #app b:text-is('x')").count() == 0 and not dialogs, dialogs)

    # grupo lembra a última subpágina
    pg.goto(_rr.URL + "#pcap"); pg.wait_for_timeout(120)
    pg.click("button.tab:has-text('Início')"); pg.wait_for_timeout(120)
    pg.click("button.tab:has-text('Ferramentas')"); pg.wait_for_timeout(150)
    ok("grupo Ferramentas volta para a última subpágina (PCAP)", pg.evaluate("location.hash") == "#pcap")
    pg.click(".subnav a:has-text('Calculadoras')"); pg.wait_for_timeout(150)
    ok("subnavegação troca a página", pg.evaluate("location.hash") == "#ferramentas" and pg.locator(".seg-btn:has-text('Calculadora IPv4')").count() == 1)

    # teclado: Tab chega ao menu e Enter abre o grupo
    pg.goto(_rr.URL + "#inicio"); pg.wait_for_timeout(100)
    pg.focus("button.tab:has-text('Trilhas')"); pg.keyboard.press("Enter"); pg.wait_for_timeout(150)
    ok("Enter no menu abre Trilhas", pg.evaluate("location.hash") == "#trilha")

    # continue de onde parou: só rota e hora
    pg.evaluate("localStorage.clear()"); pg.goto(_rr.URL + "#inicio"); pg.wait_for_timeout(100)
    ok("sem progresso: Início mostra o guia de escolha", pg.locator(".home-start").count() == 1 and pg.locator(".home-continue").count() == 0)
    pg.goto(_rr.URL + "#labs"); pg.wait_for_timeout(120)
    raw = pg.evaluate("localStorage.getItem('rota-das-redes:ultima')")
    try: v = json.loads(raw)
    except Exception: v = None
    ok("última atividade guarda só rota e hora", isinstance(v, dict) and sorted(v.keys()) == ["r", "t"] and v["r"] == "labs", raw)
    pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('rota-das-redes:v1') || '{}'); s.qh = Object.assign(s.qh || {}, { q1: 1 }); localStorage.setItem('rota-das-redes:v1', JSON.stringify(s)); }""")
    pg.goto(_rr.URL + "#inicio"); pg.reload(); pg.wait_for_selector(".home-continue")
    ok("com progresso: Início oferece continuar", "Laboratórios" in pg.inner_text(".home-continue") and pg.locator(".home-continue a[href='#labs']").count() == 1)
    for ruim in ['{"r":"javascript:alert(1)","t":1}', '{"r":"<img src=x>","t":1}', '"labs"', '{"r":"sobre/../../x","t":"a"}', '[1,2]', '{']:
        pg.evaluate("v => localStorage.setItem('rota-das-redes:ultima', v)", ruim)
        pg.goto(_rr.URL + "#inicio"); pg.reload(); pg.wait_for_selector("#app h1")
        hrefs = pg.eval_on_selector_all(".home-continue a", "els => els.map(e => e.getAttribute('href'))")
        ok("última atividade adulterada é ignorada: " + ruim[:30], all(h in ("#progresso",) for h in hrefs) and not dialogs, hrefs)
    nomes = pg.evaluate("Object.keys(localStorage)")
    ok("nenhuma chave nova além das já documentadas", all(k.startswith("rota-das-redes:") for k in nomes), nomes)

    # larguras e temas
    for tema in ["light", "dark"]:
        for w in [320, 375, 768, 1024, 1440, 1920]:
            c = b.new_context(viewport={"width": w, "height": 900}, color_scheme=tema); m = c.new_page()
            m.on("pageerror", lambda e: errs.append(str(e)))
            for rota in ["#inicio", "#trilha", "#trilha/ccnp", "#noc", "#ferramentas", "#progresso", "#conquistas", "#conquistas/rdr-an", "#sobre"]:
                m.goto(_rr.URL + rota); m.wait_for_selector("#app h1")
                wd = m.evaluate("[document.documentElement.scrollWidth, innerWidth]")
                ok("%s %dpx %s sem rolagem lateral" % (tema, w, rota), wd[0] <= wd[1], wd)
            if w == 375:
                m.goto(_rr.URL + "#inicio"); m.wait_for_selector(".home-track"); m.screenshot(path=_rr.shot("nav-inicio-%s-375.png" % tema), full_page=True)
            if w == 1440:
                m.goto(_rr.URL + "#trilha/ccna"); m.wait_for_selector(".track-head"); m.screenshot(path=_rr.shot("nav-ccna-%s-1440.png" % tema))
            c.close()
    ok("sem erros de script", not errs, errs)
    b.close()

fails = [c for c in checks if not c[1]]
print("\n%d verificações, %d falhas" % (len(checks), len(fails)))
sys.exit(1 if fails else 0)
