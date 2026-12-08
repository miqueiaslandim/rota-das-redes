"""Privacidade do analisador de PCAP.

Depois que a pagina e seus recursos carregaram, o navegador fica OFFLINE e o arquivo e analisado.
Verifica, durante a analise:
  - nenhuma requisicao de rede (inclusive ao proprio dominio), medida pelo Playwright;
  - nenhuma chamada a fetch, XMLHttpRequest, WebSocket, EventSource, sendBeacon, Worker,
    importScripts ou Image com src novo (instrumentadas na pagina);
  - nenhum Service Worker registrado;
  - a analise termina e mostra resultado mesmo offline.
Limite: prova o comportamento nos caminhos instrumentados, nao e prova formal de ausencia de exfiltracao.
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
from playwright.sync_api import TimeoutError, sync_playwright

n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)) if extra and not cond else ""))

INSTR = """
(function(){
  window.__net = [];
  var rec = function(k, a){ try { window.__net.push(k + ' ' + String(a && a[0] && a[0].url || a && a[0] || '')); } catch(e){ window.__net.push(k); } };
  if (window.fetch) { var f = window.fetch; window.fetch = function(){ rec('fetch', arguments); return f.apply(this, arguments); }; }
  var xo = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function(){ rec('xhr', arguments); return xo.apply(this, arguments); };
  var xs = XMLHttpRequest.prototype.send; XMLHttpRequest.prototype.send = function(){ rec('xhr.send', []); return xs.apply(this, arguments); };
  if (navigator.sendBeacon) { var sb = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = function(){ rec('beacon', arguments); return sb.apply(null, arguments); }; }
  ['WebSocket','EventSource','Worker','SharedWorker'].forEach(function(k){ var C = window[k]; if (!C) return;
    window[k] = function(){ rec(k, arguments); return new (Function.prototype.bind.apply(C, [null].concat([].slice.call(arguments))))(); };
    window[k].prototype = C.prototype; });
  var imgDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  if (imgDesc && imgDesc.set) Object.defineProperty(HTMLImageElement.prototype, 'src', { set: function(v){ rec('img', [v]); return imgDesc.set.call(this, v); }, get: imgDesc.get });
  if (navigator.serviceWorker) { var r = navigator.serviceWorker.register; navigator.serviceWorker.register = function(){ rec('serviceWorker.register', arguments); return r.apply(this, arguments); }; }
})();
"""

with sync_playwright() as p:
    b = _rr.launch(p)
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.add_init_script(INSTR)
    pg.goto(_rr.URL + "#pcap")
    pg.wait_for_selector("#pc-file", state="attached")
    pg.wait_for_timeout(500)

    ctx.set_offline(True)
    # pre-condicao do ambiente: o navegador precisa ler um Blob local com a pagina offline. Sem isso a falha
    # seria do ambiente de teste, nao do site (ex.: WebKit do Playwright 1.62, ver DIAGNOSTICO-WEBKIT.md).
    # Continua sendo FALHA: o teste nao e pulado.
    blob_ok = pg.evaluate("""async () => { try { return (await new Blob([new Uint8Array([1, 2, 3])]).arrayBuffer()).byteLength === 3; }
      catch (e) { return String(e && e.name) + ': ' + String(e && e.message); } }""")
    ok("ambiente: o navegador le um Blob local com a pagina offline (pre-condicao)", blob_ok is True, blob_ok)

    # arma a medicao: tudo que sair daqui em diante conta
    reqs = []
    ctx.on("request", lambda r: reqs.append(r.method + " " + r.url))
    pg.evaluate("window.__net.length = 0")

    for fn in ["tudo-junto.pcap", "fast-retransmit.pcapng"]:
        pg.set_input_files("#pc-file", _rr.FIX_SCEN + fn)
        summary = pg.locator("#pc-result h2").filter(has_text=fn)
        try:
            summary.wait_for(timeout=15000)
        except TimeoutError:
            status = pg.locator("main [role=alert], #pc-prog, #pc-result h2").all_inner_texts()
            ok("analisa offline: " + fn, False, {"interface": status, "erros": errors})
            continue
        pg.wait_for_timeout(800)
        ok("analisa offline: " + fn, summary.is_visible())

    ok("zero requisicoes de rede durante a analise", len(reqs) == 0, reqs[:5])
    ok("zero chamadas fetch/XHR/WebSocket/beacon/Worker/Image", pg.evaluate("window.__net.length") == 0, pg.evaluate("window.__net"))
    regs = pg.evaluate("(async()=>{ try { return navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0 } catch(e) { return 0 } })()")  # file:// nao suporta SW
    ok("nenhum Service Worker registrado", regs == 0, regs)
    ok("sem erros de pagina durante a analise", not errors, errors[:3])

    # varredura estatica do codigo da pagina: nenhuma API de rede nos scripts do site
    import re, pathlib
    proibidas = re.compile(r"\b(fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|navigator\.serviceWorker|importScripts|new\s+Worker)")
    achados = []
    for f in sorted((_rr.ROOT / "js").glob("*.js")):
        for i, ln in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if proibidas.search(ln): achados.append(f"{f.name}:{i}")
    ok("nenhuma API de rede nos scripts do site (busca estatica)", not achados, achados[:5])
    b.close()
print("\n%d verificacoes, %d falhas" % (n, bad))
sys.exit(1 if bad else 0)
