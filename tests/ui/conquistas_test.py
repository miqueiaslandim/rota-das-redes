"""Conquistas e reconhecimentos RDR (0.6).
Verifica:
  - a área Conquistas lista os quatro RDR com critérios e o aviso de que não é certificação;
  - cada RDR tem página pública de critérios (#conquistas/rdr-xx) com versão;
  - sem os critérios cumpridos não há selo; com eles (estado sintético), o selo PNG é gerado localmente;
  - o nome opcional NUNCA vai para o armazenamento, para o nome do arquivo, para a URL, para o console ou para a rede;
  - o PDF fica desligado pela configuração;
  - nenhuma palavra "Certified" e nenhuma equivalência com certificação Cisco;
  - axe (WCAG 2.2 AA) nos temas claro, escuro e alto contraste.
Dados: estado sintético, sem dados pessoais reais. Nome fictício."""
import json, sys
from playwright.sync_api import sync_playwright
import _rr

axe = open(str(_rr.ROOT / 'node_modules' / 'axe-core' / 'axe.min.js')).read()
checks = []
def ok(name, cond, info=""):
    checks.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  :: " + str(info)[:300]))

NOME = "Ana Fictícia de Teste"
SPY = """(() => { window.__rede = []; const reg = (k, u) => window.__rede.push(k + ' ' + String(u));
  const f = window.fetch; window.fetch = function (u) { reg('fetch', u); return f.apply(this, arguments); };
  const o = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { reg('xhr', u); return o.apply(this, arguments); };
  if (navigator.sendBeacon) { const b = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = function (u) { reg('beacon', u); return b.apply(null, arguments); }; }
  window.__console = []; ['log', 'info', 'warn', 'error', 'debug'].forEach(k => { const c = console[k].bind(console); console[k] = function () { window.__console.push([].slice.call(arguments).join(' ')); return c.apply(null, arguments); }; }); })();"""

def estado_nf(pg, desafio=True):
    """estado sintético do RDR-NF: pré-requisitos (quiz de Fundamentos, treino, labs e tickets do nível 1) e,
    com desafio=True, uma tentativa encerrada e aprovada no desafio final (critérios v1.2)"""
    return pg.evaluate("""(desafio) => { const S = { labs: { lab1: true, lab2: true }, tickets: {}, qh: {}, trlv: { 1: 30, 2: 30 }, pcapN: 1, noc: {}, desafios: {},
        trainer: { answered: 40, correct: 40, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: { xp: 500, badges: {}, once: {}, pcaps: 1 } };
      window.QUIZ.filter(q => q.lv === 1).forEach(q => S.qh[q.id] = 1); window.TICKETS.filter(t => t.lv === 1).forEach(t => S.tickets[t.id] = true);
      if (desafio) { const ids = window.RDR_DESAFIOS['rdr-nf'].banco.map(q => q.id);
        S.desafios['rdr-nf'] = { tentativas: { 'tentativa-teste-1': { v: '1.2', ids, resp: ids.map(() => 0), ini: 1700000000000, fim: 1700000600000 } } }; }
      localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S)); return true; }""", desafio)

def axe_run(pg, label):
    if not pg.evaluate("typeof axe !== 'undefined'"): pg.add_script_tag(content=axe)
    r = pg.evaluate("axe.run({exclude:[['#toasts']]},{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})")
    ok("axe sem violações: " + label, not r['violations'], [(v['id'], v['nodes'][0]['html'][:120]) for v in r['violations']])

with sync_playwright() as p:
    b = _rr.launch(p)
    ctx = b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True); pg = ctx.new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    reqs = []; ctx.on("request", lambda r: reqs.append(r.url))
    pg.add_init_script(SPY)
    pg.goto(_rr.URL + "#conquistas"); pg.wait_for_selector(".rdr-card")
    pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_selector(".rdr-card")
    t = pg.inner_text("#app")
    ok("quatro reconhecimentos RDR", pg.locator(".rdr-card").count() == 4 and all(k in t for k in ["RDR-NF", "RDR-NP", "RDR-AN", "RDR-NT"]))
    ok("aviso: não é certificação nem equivale a certificação de fabricante", "Não é certificação" in t and "não equivale" in t)
    ok("sem a palavra Certified", "certified" not in pg.content().lower())
    ok("medalhas continuam na área Conquistas", pg.locator(".conq .bd").count() == 16)
    ok("menu: Conquistas dentro de Progresso", pg.locator("button.tab[aria-current]").inner_text() == "Progresso" and pg.locator(".subnav a[aria-current]").inner_text() == "Conquistas")
    for rid in ["rdr-nf", "rdr-np", "rdr-an", "rdr-nt"]:
        pg.goto(_rr.URL + "#conquistas/" + rid); pg.wait_for_selector(".rdr-crit")
        tt = pg.inner_text("#app")
        ok("página pública de critérios " + rid, "critérios v1.2" in tt and pg.locator(".rdr-crit li").count() >= 3 and pg.locator("#rdr-desafio").count() == 1)
        ok(rid + ": sem selo antes de cumprir os critérios", pg.locator("#rdr-nome").count() == 0 and "Faltam" in tt)
    pg.evaluate("""() => { const S = { gm: { xp: 999999, badges: {}, once: {} } }; localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S)); }""")
    pg.goto(_rr.URL + "#conquistas"); pg.reload(); pg.wait_for_selector(".rdr-card")
    ok("muito XP sem atividades não cumpre nenhum RDR", pg.locator(".rdr-card .tagc.good").count() == 0)

    # ---------- pré-requisitos sem desafio final: sem selo (v1.2) ----------
    estado_nf(pg, False); pg.goto(_rr.URL + "#conquistas/rdr-nf"); pg.reload(); pg.wait_for_selector("#rdr-desafio")
    ok("RDR-NF: pré-requisitos cumpridos sem desafio não liberam o selo", pg.locator("#rdr-nome").count() == 0 and "Desafio final disponível" in pg.inner_text("#rdr-desafio"), pg.inner_text("#rdr-desafio")[:200])

    # ---------- estado que cumpre o RDR-NF (pré-requisitos e desafio final aprovado) ----------
    estado_nf(pg); pg.goto(_rr.URL + "#conquistas/rdr-nf"); pg.reload(); pg.wait_for_selector("#rdr-nome")
    ok("RDR-NF: estado reconhecimento obtido", "Reconhecimento obtido" in pg.inner_text("#rdr-desafio"))
    ok("RDR-NF: todos os critérios cumpridos", pg.locator(".rdr-crit li.ok").count() == 4)
    ok("PDF desligado pela configuração", pg.locator("button:has-text('PDF')").count() == 0 and pg.evaluate("window.RR_CONFIG.pdf") is False)
    ok("campo de nome sem autocompletar e sem atributo name", pg.get_attribute("#rdr-nome", "autocomplete") == "off" and pg.get_attribute("#rdr-nome", "name") is None)
    pg.fill("#rdr-nome", NOME)
    with pg.expect_download() as d: pg.click("button:has-text('Baixar selo (PNG)')")
    dl = d.value; path = dl.path()
    data = open(path, "rb").read()
    ok("selo baixado em PNG", data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) > 10000, len(data))
    ok("nome do arquivo sem o nome da pessoa", dl.suggested_filename == "rota-das-redes-rdr-nf.png", dl.suggested_filename)
    import struct
    w, h = struct.unpack(">II", data[16:24]); ok("selo 1080 × 1080", (w, h) == (1080, 1080), (w, h))
    dl.save_as(str(_rr.shot("rdr-nf-selo.png")))
    pg.click("text=Ver o texto"); share = pg.inner_text("section:has(#rdr-gerar) details p")
    ok("texto de compartilhamento sem nome e com o aviso", NOME not in share and "sem verificação independente" in share and "não é certificação" in share)
    url_pub = pg.evaluate("window.RR_CONFIG.urlPublica")
    if url_pub: ok("com endereço público configurado, o texto cita a página de critérios", share.endswith(url_pub + "/#conquistas/rdr-nf"), share[-80:])
    else: ok("sem URL pública quando a configuração não tem endereço", "http" not in share)
    pg.click("button:has-text('Copiar texto para compartilhar')"); pg.wait_for_timeout(200)
    # ---------- privacidade do nome ----------
    storage = pg.evaluate("JSON.stringify(Object.assign({}, localStorage)) + JSON.stringify(Object.assign({}, sessionStorage))")
    ok("nome não vai para localStorage nem sessionStorage", NOME not in storage and "Fictícia" not in storage)
    ok("nome não vai para a URL", NOME not in pg.url and "Fict" not in pg.url)
    ok("nome não vai para o console", not any("Fict" in x for x in pg.evaluate("window.__console")))
    ok("nenhuma chamada de rede da página", pg.evaluate("window.__rede") == [], pg.evaluate("window.__rede"))
    ok("nenhuma requisição com o nome", not any("Fict" in u or "Ana%20" in u for u in reqs))
    idb = pg.evaluate("indexedDB.databases ? indexedDB.databases().then(l => l.map(x => x.name)) : []")
    ok("nenhum banco IndexedDB criado", idb == [], idb)
    pg.goto(_rr.URL + "#inicio"); pg.goto(_rr.URL + "#conquistas/rdr-nf"); pg.wait_for_selector("#rdr-nome")
    ok("ao voltar à página, o campo de nome está vazio", pg.input_value("#rdr-nome") == "")
    pg.reload(); pg.wait_for_selector("#rdr-nome"); ok("ao recarregar, o campo de nome está vazio", pg.input_value("#rdr-nome") == "")
    # backup exportado também não tem o nome
    pg.goto(_rr.URL + "#progresso"); pg.wait_for_selector("#meu-progresso")
    with pg.expect_download() as d2: pg.click("button:has-text('Baixar meu progresso')")
    ok("backup sem o nome", NOME not in open(d2.value.path(), encoding="utf-8").read())
    ok("Meu progresso mostra a contagem de RDR", "reconhecimentos RDR obtidos (critérios v1.2): 1 de 4" in pg.inner_text("#app"), pg.inner_text("#pg-conq") if pg.locator("#pg-conq").count() else "")
    ok("sem erros de script", not errs, errs)
    ctx.close()

    # ---------- acessibilidade nos três temas e no celular ----------
    for tema, vp in [("light", (1280, 900)), ("dark", (390, 844)), ("contrast", (1280, 900))]:
        c = b.new_context(viewport={"width": vp[0], "height": vp[1]}, color_scheme="dark" if tema == "contrast" else tema); q = c.new_page()
        if tema == "contrast": q.add_init_script("try{localStorage.setItem('rota-das-redes:tema','contraste')}catch(e){}")
        q.goto(_rr.URL + "#conquistas"); q.wait_for_selector(".rdr-card"); axe_run(q, "conquistas " + tema + " " + str(vp[0]))
        estado_nf(q); q.goto(_rr.URL + "#conquistas/rdr-nf"); q.reload(); q.wait_for_selector("#rdr-nome"); axe_run(q, "rdr-nf elegível " + tema + " " + str(vp[0]))
        q.goto(_rr.URL + "#progresso"); q.wait_for_selector("#pg-ativ"); axe_run(q, "meu progresso " + tema + " " + str(vp[0]))
        ok("sem rolagem lateral (%s %d)" % (tema, vp[0]), q.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        c.close()
    b.close()

fails = [c for c in checks if not c[1]]
print("\n%d verificações, %d falhas" % (len(checks), len(fails)))
sys.exit(1 if fails else 0)
