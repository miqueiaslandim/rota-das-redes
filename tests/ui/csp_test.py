"""Cabeçalhos de segurança e CSP do pacote (0.6).
Rode contra um pacote servido com os cabeçalhos aplicados:
  python3 tools/servir-pacote.py dist/rota-das-redes-beta-<versão> 8790 &
  RR_URL=http://127.0.0.1:8790/ RR_REQUIRE_HEADERS=1 python3 tests/ui/csp_test.py
Sem os cabeçalhos (servidor simples do repositório), as verificações de cabeçalho viram SKIP e o teste só
confirma que a página não gera violações nem pedidos externos.
Verifica: CSP sem 'unsafe-inline'/'unsafe-eval', nosniff, frame-ancestors, noindex só na beta; nenhuma violação de
CSP ao usar as telas principais (Central, PCAP, selo, tema, cópia, backup); nenhum pedido a outro domínio."""
import os, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import _rr

checks = []
def ok(name, cond, info=""):
    checks.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else "  :: " + str(info)[:400]))

COLETOR = """(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI + ' ' + (e.sourceFile || '') + ':' + e.lineNumber)); })();"""
base = urlparse(_rr.URL)

with sync_playwright() as p:
    b = _rr.launch(p)
    ctx = b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True, bypass_csp=False)  # a CSP precisa valer aqui
    if _rr.BROWSER == "chromium": ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    externos = []; ctx.on("request", lambda r: externos.append(r.url) if urlparse(r.url).netloc not in (base.netloc, "") and not r.url.startswith(("data:", "blob:")) else None)
    pg = ctx.new_page(); pg.add_init_script(COLETOR)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    resp = pg.goto(_rr.URL); pg.wait_for_selector("#app h1")
    hd = {k.lower(): v for k, v in resp.headers.items()}
    csp = hd.get("content-security-policy")
    if csp:
        ok("CSP presente, sem 'unsafe-inline' nem 'unsafe-eval'", "unsafe-inline" not in csp and "unsafe-eval" not in csp, csp)
        ok("CSP: script-src 'self', default-src 'none', frame-ancestors 'none', object-src 'none'", all(x in csp for x in ["script-src 'self'", "default-src 'none'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'none'"]), csp)
        ok("nosniff", hd.get("x-content-type-options") == "nosniff")
        ok("referrer-policy e permissions-policy", hd.get("referrer-policy") == "no-referrer" and "camera=()" in hd.get("permissions-policy", ""))
        ok("sem HSTS no pacote (só depois de validar o HTTPS do domínio)", "strict-transport-security" not in hd)
        cfg = pg.evaluate("window.RR_CONFIG")
        ok("noindex só na beta (cabeçalho e meta)", (hd.get("x-robots-tag") == "noindex") == bool(cfg["beta"]) and (pg.locator("meta[name=robots][content=noindex]").count() == 1) == bool(cfg["beta"]), (hd.get("x-robots-tag"), cfg))
        r2 = pg.request.get(_rr.URL.rstrip("/") + "/.well-known/security.txt")
        t = r2.text() if r2.ok else ""
        ok("security.txt com Contact, Policy e Expires", r2.ok and "Contact: " in t and "Policy: " in t and "Expires: " in t, r2.status)
        policy = pg.request.get(_rr.URL.rstrip("/") + "/SECURITY.md")
        ok("política de segurança acompanha o pacote", policy.ok and "Relatar uma vulnerabilidade" in policy.text(), policy.status)
        license_response = pg.request.get(_rr.URL.rstrip("/") + "/LICENSE")
        ok("licença MIT acompanha o pacote", license_response.ok and "MIT License" in license_response.text(), license_response.status)
        if cfg["urlPublica"]:
            ok("security.txt aponta para a política no domínio do pacote", "Policy: " + cfg["urlPublica"] + "/SECURITY.md\n" in t)
        ok("_headers não é servido como arquivo", pg.request.get(_rr.URL.rstrip("/") + "/_headers").status == 404)
    elif os.environ.get("RR_REQUIRE_HEADERS") == "1":
        ok("CSP obrigatória ao validar pacote", False, hd)
    else:
        print("SKIP cabeçalhos: servidor sem _headers (use tools/servir-pacote.py para testar o pacote)")
    # usar as telas principais
    for rota in ["#inicio", "#trilha", "#trilha/ccna", "#treinar", "#labs", "#ferramentas", "#comandos", "#recursos/provas", "#metodo", "#progresso", "#conquistas", "#conquistas/rdr-nf", "#sobre"]:
        pg.goto(_rr.URL + rota); pg.wait_for_selector("#app h1"); pg.wait_for_timeout(120)
    pg.goto(_rr.URL + "#labs"); pg.click(".acc-h >> nth=0"); pg.wait_for_selector("svg.topo")
    pg.goto(_rr.URL + "#noc"); pg.wait_for_selector(".noc-queue"); pg.click(".noc-q >> nth=0 >> button:has-text('Atender')"); pg.wait_for_selector("#noc-cmd")
    pg.fill("#noc-cmd", "ping 10.10.1.10"); pg.press("#noc-cmd", "Enter"); pg.wait_for_timeout(300)
    pg.goto(_rr.URL + "#pcap"); pg.wait_for_selector("#pc-sample"); pg.click("#pc-sample"); pg.wait_for_selector("#pc-result .finding")
    pg.click(".aparencia summary"); pg.check("#ap-contraste"); pg.check("#ap-escuro"); pg.check("#ap-sistema")
    pg.goto(_rr.URL + "#progresso"); pg.wait_for_selector("#meu-progresso")
    with pg.expect_download() as d: pg.click("button:has-text('Baixar meu progresso')")
    ok("backup baixa com a CSP ativa", d.value.suggested_filename.endswith(".json"))
    pg.evaluate("""() => { const S = { labs: { lab1: true, lab2: true }, tickets: {}, qh: {}, trlv: { 1: 30, 2: 30 }, pcapN: 1, noc: {}, trainer: { answered: 40, correct: 40, streak: 0, best: 0 }, quiz: { best: {} }, gm: { xp: 1, badges: {}, once: {}, pcaps: 1 } };
      window.QUIZ.filter(q => q.lv === 1).forEach(q => S.qh[q.id] = 1); window.TICKETS.filter(t => t.lv === 1).forEach(t => S.tickets[t.id] = true);
      /* critérios v1.2: o selo exige também uma tentativa aprovada no desafio final */
      const ids = window.RDR_DESAFIOS['rdr-nf'].banco.map(q => q.id); S.desafios = { 'rdr-nf': { tentativas: { 'tentativa-csp-1': { v: '1.2', ids, resp: ids.map(() => 0), ini: 1, fim: 2 } } } };
      localStorage.setItem('rota-das-redes:v1', JSON.stringify(S)); localStorage.removeItem('rota-das-redes:v2'); }""")
    pg.goto(_rr.URL + "#conquistas/rdr-nf"); pg.reload(); pg.wait_for_selector("#rdr-nome")
    with pg.expect_download() as d2: pg.click("button:has-text('Baixar selo (PNG)')")
    ok("selo PNG gera com a CSP ativa", d2.value.suggested_filename.endswith(".png"))
    pg.click("button:has-text('Copiar texto para compartilhar')"); pg.wait_for_timeout(200)
    ok("nenhuma violação de CSP", pg.evaluate("window.__csp") == [], pg.evaluate("window.__csp"))
    ok("fontes do próprio site carregadas", pg.evaluate("document.fonts.check('16px Archivo') && [...document.fonts].some(f => f.family.replace(/\"/g,'') === 'Archivo' && f.status === 'loaded')"))
    ok("nenhum pedido a outro domínio", externos == [], externos[:5])
    ok("sem erros de script", not errs, errs)
    b.close()

fails = [x for x in checks if not x[1]]
print("\n%d verificações, %d falhas" % (len(checks), len(fails)))
sys.exit(1 if fails else 0)
