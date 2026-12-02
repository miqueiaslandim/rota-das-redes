"""Aparência (0.6): tema sistema/claro/escuro/alto contraste e redução de animações.
Verifica escolha pelo menu, persistência só no navegador, valores adulterados ignorados, "seguir o aparelho"
respeitando o modo do sistema, teclado (Esc fecha) e que a redução de animações desliga transições e confete."""
import sys
from playwright.sync_api import sync_playwright
import _rr

checks = []
def ok(name, cond, info=""):
    checks.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  :: " + str(info)[:300]))

with sync_playwright() as p:
    b = _rr.launch(p)
    for esquema in ["light", "dark"]:
        c = b.new_context(viewport={"width": 1280, "height": 900}, color_scheme=esquema); pg = c.new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(_rr.URL + "#inicio"); pg.wait_for_selector(".aparencia")
        bg = pg.evaluate("getComputedStyle(document.body).backgroundColor")
        ok("sistema %s: sem atributo e cor do sistema" % esquema, pg.evaluate("document.documentElement.getAttribute('data-theme')") is None and (bg == "rgb(12, 18, 25)") == (esquema == "dark"), bg)
        pg.click(".aparencia summary"); ok("menu abre", pg.locator(".ap-pop").is_visible())
        ok("opção atual marcada (sistema)", pg.is_checked("#ap-sistema"))
        for k, attr, cor in [("claro", "light", "rgb(241, 243, 246)"), ("escuro", "dark", "rgb(12, 18, 25)"), ("contraste", "contrast", "rgb(0, 0, 0)")]:
            pg.check("#ap-" + k)
            ok("%s → %s" % (k, attr), pg.evaluate("document.documentElement.getAttribute('data-theme')") == attr and pg.evaluate("getComputedStyle(document.body).backgroundColor") == cor)
        pg.reload(); pg.wait_for_selector(".aparencia")
        ok("escolha lembrada depois de recarregar", pg.evaluate("document.documentElement.getAttribute('data-theme')") == "contrast")
        ok("só a chave de tema no armazenamento", pg.evaluate("localStorage.getItem('rota-das-redes:tema')") == "contraste")
        pg.click(".aparencia summary"); pg.keyboard.press("Escape")
        ok("Esc fecha o menu e devolve o foco", not pg.locator(".ap-pop").is_visible() and pg.evaluate("document.activeElement && document.activeElement.tagName") == "SUMMARY")
        pg.evaluate("localStorage.setItem('rota-das-redes:tema', '<script>')"); pg.reload(); pg.wait_for_selector(".aparencia")
        ok("valor adulterado é ignorado (volta ao sistema)", pg.evaluate("document.documentElement.getAttribute('data-theme')") is None)
        pg.click(".aparencia summary"); pg.check("#ap-mov")
        ok("reduzir animações marca o documento", pg.evaluate("document.documentElement.getAttribute('data-motion')") == "reduce")
        ok("transições desligadas", pg.evaluate("getComputedStyle(document.querySelector('.btn')).transitionDuration") in ("0s", "0s, 0s, 0s"))
        ok("confete não aparece com animações reduzidas", pg.evaluate("window.RRTema.movimentoReduzido()") is True)
        pg.uncheck("#ap-mov"); ok("desmarcar volta a seguir o sistema", pg.evaluate("document.documentElement.getAttribute('data-motion')") is None and pg.evaluate("localStorage.getItem('rota-das-redes:movimento')") == "sistema")
        ok("sem erros de script (%s)" % esquema, not errs, errs)
        c.close()
    # tema aplicado antes da primeira pintura: o atributo já existe quando o corpo começa
    c = b.new_context(color_scheme="light"); pg = c.new_page()
    pg.add_init_script("try{localStorage.setItem('rota-das-redes:tema','escuro')}catch(e){}; document.addEventListener('readystatechange', () => { if (document.readyState === 'interactive' && !window.__t) window.__t = document.documentElement.getAttribute('data-theme'); });")
    pg.goto(_rr.URL + "#inicio"); pg.wait_for_selector("#app h1")
    ok("tema aplicado já no carregamento (sem piscar)", pg.evaluate("window.__t") == "dark", pg.evaluate("window.__t"))
    c.close()
    b.close()

fails = [x for x in checks if not x[1]]
print("\n%d verificações, %d falhas" % (len(checks), len(fails)))
sys.exit(1 if fails else 0)
