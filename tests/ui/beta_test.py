"""Identificação da versão beta e caminhos de opinião/relato.

Verifica:
  - selo "beta" único, ao lado da marca, sem empurrar a navegação nem criar rolagem lateral (320, 375 e 1280 px);
  - o selo leva (mouse e teclado) à seção "Versão beta" em Sobre, visível abaixo do topo fixo;
  - a seção mostra a versão, o aviso de progresso separado e o caminho sem conta no GitHub;
  - o link de relato abre o GitHub com título e corpo preenchidos (versão incluída), em nova aba;
  - nenhum link vazio (formulário só aparece quando configurado);
  - "Copiar dados técnicos" responde (e, no Chromium, copia a versão);
  - nada disso faz requisição de rede: o relato só sai quando a pessoa clica e envia.
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)) if extra and not cond else ""))

import re, pathlib
APP = (_rr.ROOT / "js" / "app.js").read_text(encoding="utf-8")
# 0.6: a versão vem de js/config.js (gerado por ambiente no empacotamento)
# Lê o js/config.js efetivamente servido (repositório ou pacote) e decide o canal como o site (js/app.js, CANAL):
# vale o booleano beta da configuração; só sem ele o sufixo -rc/-beta da versão decide.
if _rr.URL.startswith("http"):
    import urllib.request, urllib.parse   # urljoin: vale para ".../" e para ".../index.html"
    CONFIG = urllib.request.urlopen(urllib.parse.urljoin(_rr.URL.split("#")[0], "js/config.js")).read().decode("utf-8")
else:
    CONFIG = (_rr.ROOT / "js" / "config.js").read_text(encoding="utf-8")
VERSAO = re.search(r"versao: '([^']+)'", CONFIG).group(1)
FORM = re.search(r"formulario: '([^']*)'", CONFIG).group(1)
_cfg_beta = re.search(r"^\s*beta:\s*(true|false)", CONFIG, re.M)
CANAL_BETA = (_cfg_beta.group(1) == "true") if _cfg_beta else bool(re.search(r"-(rc|beta)\b", VERSAO))
if not CANAL_BETA:
    # canal oficial (produção): o selo e a seção beta não podem aparecer
    with sync_playwright() as p:
        b = _rr.launch(p); pg = b.new_page(); pg.goto(_rr.URL + "#sobre"); pg.wait_for_selector("#versao")
        ok("canal oficial %s: sem selo beta" % VERSAO, pg.locator(".beta-tag").count() == 0)
        ok("canal oficial %s: sem seção beta" % VERSAO, pg.locator("#beta").count() == 0)
        b.close()
    print("%d verificações, %d falhas" % (n, bad)); sys.exit(1 if bad else 0)

with sync_playwright() as p:
    b = _rr.launch(p)
    for w, hh in [(1280, 800), (375, 740), (320, 640)]:
        tag = "%dpx" % w
        ctx = b.new_context(viewport={"width": w, "height": hh})
        if _rr.BROWSER == "chromium":
            ctx.grant_permissions(["clipboard-read", "clipboard-write"])
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(_rr.URL + "#trilha")
        pg.wait_for_selector(".beta-tag")
        pg.wait_for_timeout(300)
        # o rótulo segue o ambiente configurado na página servida: DEV no repositório, BETA no pacote beta
        amb = pg.evaluate("window.RR_CONFIG.ambiente")
        ROTULO = {"desenvolvimento": "dev", "beta": "beta"}.get(amb)
        ok(tag + ": ambiente com selo conhecido (" + str(amb) + ")", ROTULO is not None, amb)
        reqs = []
        ctx.on("request", lambda r: reqs.append(r.method + " " + r.url))

        ok(tag + ": um único selo beta", pg.locator(".beta-tag").count() == 1)
        ok(tag + ": selo visível com o texto do ambiente (" + str(ROTULO) + ")", pg.locator(".beta-tag").is_visible() and pg.inner_text(".beta-tag").strip().lower() == ROTULO, pg.inner_text(".beta-tag"))
        ok(tag + ": selo logo depois da marca", pg.evaluate("document.querySelector('.topbar .brand').nextElementSibling === document.querySelector('.beta-tag')"))
        ok(tag + ": rótulo acessível com a versão", VERSAO in (pg.get_attribute(".beta-tag", "aria-label") or ""))
        ok(tag + ": sem rolagem lateral", pg.evaluate("document.documentElement.scrollWidth <= innerWidth"),
           pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"))
        sobrepoe = pg.evaluate("""(() => { const a = document.querySelector('.beta-tag').getBoundingClientRect(),
            n = document.querySelector('#tabs').getBoundingClientRect(); return a.right > n.left + 1 && a.left < n.right && a.bottom > n.top && a.top < n.bottom; })()""")
        ok(tag + ": selo não fica por cima das abas", not sobrepoe)

        # navegar por várias abas não duplica o selo
        for t in ["treinar", "noc", "sobre", "trilha"]:
            pg.evaluate("location.hash='#%s'" % t); pg.wait_for_timeout(150)
        ok(tag + ": continua um único selo após navegar", pg.locator(".beta-tag").count() == 1)

        # mouse: leva à seção beta, visível abaixo do topo fixo
        pg.click(".beta-tag"); pg.wait_for_timeout(500)
        ok(tag + ": clique leva a Sobre", pg.evaluate("location.hash") == "#sobre")
        pos = pg.evaluate("""(() => { const s = document.querySelector('#beta').getBoundingClientRect(),
            t = document.querySelector('.topbar').getBoundingClientRect(); return [s.top, t.bottom, innerHeight]; })()""")
        ok(tag + ": seção beta visível abaixo do topo fixo", pos[0] >= pos[1] - 1 and pos[0] < pos[2] * 0.6, pos)
        txt = pg.inner_text("#beta")
        ok(tag + ": título com a versão", ("Versão beta " + VERSAO) in txt)
        ok(tag + ": avisa que o progresso é separado do site oficial", "separado do site oficial" in txt)
        ok(tag + ": caminho para quem não tem conta no GitHub", "Sem conta no GitHub" in txt)
        ok(tag + ": diz que nada é enviado automaticamente", "Nada é enviado automaticamente" in txt)
        ok(tag + ": linha da versão marca (beta)", (VERSAO + " (beta)") in pg.inner_text("#versao"))

        # links: nenhum vazio; relato no GitHub preenchido e em nova aba
        hrefs = pg.eval_on_selector_all("#beta a", "els => els.map(e => [e.textContent, e.getAttribute('href') || '', e.target, e.rel])")
        # externos só em https; internos só para rotas conhecidas do próprio site (0.6: "#progresso" para backup)
        ok(tag + ": nenhum link vazio na seção", all(h[1].startswith("https://") or h[1] in ("#progresso", "#sobre") for h in hrefs) and len(hrefs) > 0, hrefs)
        gh = [h for h in hrefs if "GitHub" in h[0]]
        ok(tag + ": há link de relato no GitHub", len(gh) == 1)
        if gh:
            u = urlparse(gh[0][1]); q = parse_qs(u.query)
            ok(tag + ": relato aponta para issues/new do repositório", u.netloc == "github.com" and u.path == "/miqueiaslandim/rota-das-redes/issues/new", gh[0][1][:90])
            ok(tag + ": título começa com [Beta]", q.get("title", [""])[0].startswith("[Beta]"))
            corpo = q.get("body", [""])[0]
            ok(tag + ": corpo traz roteiro e versão", "O que aconteceu" in corpo and "Passos para repetir" in corpo and VERSAO in corpo, corpo[:200])
            ok(tag + ": abre em nova aba sem opener", gh[0][2] == "_blank" and "noopener" in gh[0][3])
            ok(tag + ": URL de relato com tamanho seguro", len(gh[0][1]) < 6000, len(gh[0][1]))
        form = [h for h in hrefs if "opinião" in h[0]]
        ok(tag + ": formulário só aparece com endereço https", all(h[1].startswith("https://") for h in form))
        if FORM:
            ok(tag + ": botão Dar minha opinião aponta para o formulário oficial", len(form) == 1 and form[0][1] == FORM, form)
            ok(tag + ": formulário abre em nova aba sem opener", form and form[0][2] == "_blank" and "noopener" in form[0][3])
            ok(tag + ": texto do formulário coerente com ele (8 perguntas, sem identificação)", "8 perguntas" in txt and "não pede identificação" in txt)
        else:
            ok(tag + ": sem formulário configurado, sem botão", not form)

        # copiar dados técnicos
        btn = pg.locator("#beta button:has-text('Copiar dados técnicos')")
        ok(tag + ": botão copiar presente", btn.count() == 1)
        btn.click(); pg.wait_for_timeout(250)
        ok(tag + ": botão copiar responde", btn.count() == 0 or pg.locator("#beta button:has-text('Copiado'), #beta button:has-text('Selecione e copie')").count() == 1)
        if _rr.BROWSER == "chromium":
            clip = pg.evaluate("navigator.clipboard.readText()")
            ok(tag + ": dados copiados trazem versão e canal", (VERSAO + " (beta)") in clip, clip[:120])
        else:
            print("SKIP " + tag + ": conteúdo da área de transferência só é lido no Chromium (conferir manualmente)")

        # teclado: Tab chega ao selo e Enter leva à seção
        pg.evaluate("location.hash='#trilha'"); pg.wait_for_timeout(250)
        pg.focus(".beta-tag"); pg.keyboard.press("Enter"); pg.wait_for_timeout(400)
        ok(tag + ": Enter no selo leva a Sobre", pg.evaluate("location.hash") == "#sobre")

        ok(tag + ": nenhuma requisição de rede ao usar o selo e a seção", not reqs, reqs[:5])
        ok(tag + ": sem erros de script", not errs, errs)
        if w == 375: pg.screenshot(path=_rr.shot("beta-375.png"))
        ctx.close()
    b.close()

print("%d verificações, %d falhas" % (n, bad))
sys.exit(1 if bad else 0)
