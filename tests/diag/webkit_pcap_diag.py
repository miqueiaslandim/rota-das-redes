"""DIAGNÓSTICO TEMPORÁRIO (QG-01) — não faz parte da suíte. Remover após o diagnóstico.

Instrumenta apenas o lado do teste (init script) para localizar a etapa em que a análise PCAP
falha no WebKit: seleção do arquivo, File/Blob.arrayBuffer, parser (open/next/finish), analisador,
renderização da view e erros não tratados. Usa as fixtures sintéticas geradas pelo próprio commit.

Variáveis: APP_ROOT (checkout do commit avaliado), RR_URL, RR_BROWSER, DIAG_OUT (arquivo JSON).
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

APP = os.path.abspath(os.environ["APP_ROOT"])
URL = os.environ.get("RR_URL", "http://127.0.0.1:8000/index.html")
BROWSER = os.environ.get("RR_BROWSER", "webkit")
OUT = os.environ.get("DIAG_OUT", "diag.json")
FIX = os.path.join(APP, "tests", "fixtures", "pcap-scenarios")
FILES = ["tudo-junto.pcap", "fast-retransmit.pcapng"]

INSTR = r"""
(function(){
  window.__diag = [];
  var L = function(o){ try { o.t = Math.round(performance.now()); window.__diag.push(o); } catch(e){} };
  var E = function(e){ return { name: e && e.name, message: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 1200) }; };
  window.__E = E;
  var ab = Blob.prototype.arrayBuffer;
  if (ab) Blob.prototype.arrayBuffer = function(){
    var self = this; L({ k: 'arrayBuffer.call', size: self.size, isFile: (typeof File !== 'undefined' && self instanceof File), probe: !!window.__probe });
    var p; try { p = ab.apply(this, arguments); } catch(e) { L({ k: 'arrayBuffer.throw', e: E(e) }); throw e; }
    return p.then(function(b){ L({ k: 'arrayBuffer.ok', len: b.byteLength, probe: !!window.__probe }); return b; },
                  function(e){ L({ k: 'arrayBuffer.reject', e: E(e), probe: !!window.__probe }); throw e; });
  };
  function wrapPcap(v){
    if (!v || v.__wrapped) return v; v.__wrapped = true;
    var open = v.open;
    v.open = function(u8){
      L({ k: 'open', len: u8 && u8.length, type: Object.prototype.toString.call(u8) });
      var r; try { r = open.apply(this, arguments); } catch(e) { L({ k: 'open.throw', e: E(e) }); throw e; }
      if (r && r.error) { L({ k: 'open.error', error: r.error }); return r; }
      var nx = r.next, fin = r.finish, cnt = 0;
      r.next = function(){ try { var x = nx.apply(this, arguments); if (x !== undefined && x !== null) cnt++; return x; } catch(e) { L({ k: 'next.throw', cnt: cnt, e: E(e) }); throw e; } };
      r.finish = function(){ try { var R = fin.apply(this, arguments); L({ k: 'finish', cnt: cnt, error: R && R.error, decoded: R && R.decodedPackets, partial: R && R.partialFile }); return R; } catch(e) { L({ k: 'finish.throw', cnt: cnt, e: E(e) }); throw e; } };
      return r;
    };
    var ca = v.createAnalyzer;
    v.createAnalyzer = function(){ var A = ca.apply(this, arguments), add = A.add, c = 0;
      A.add = function(){ try { c++; return add.apply(this, arguments); } catch(e) { L({ k: 'add.throw', c: c, e: E(e) }); throw e; } }; return A; };
    return v;
  }
  var P; Object.defineProperty(window, 'Pcap', { configurable: true, get: function(){ return P; }, set: function(v){ P = wrapPcap(v); } });
  var target = {};
  var views = new Proxy(target, { set: function(t, k, fn){
    t[k] = (typeof fn === 'function') ? function(){ try { return fn.apply(this, arguments); } catch(e) { L({ k: 'view.throw', view: String(k), e: E(e) }); throw e; } } : fn; return true; } });
  Object.defineProperty(window, 'RR_VIEWS', { configurable: true, get: function(){ return views; }, set: function(v){ if (v && v !== views) Object.keys(v).forEach(function(k){ views[k] = v[k]; }); } });
  document.addEventListener('change', function(ev){ var t = ev.target; if (t && t.id === 'pc-file' && t.files && t.files[0]) { window.__lastFile = t.files[0]; L({ k: 'change', name: t.files[0].name, size: t.files[0].size }); } }, true);
  window.addEventListener('error', function(ev){ L({ k: 'window.error', m: String(ev.message), src: String(ev.filename || '') + ':' + ev.lineno }); });
  window.addEventListener('unhandledrejection', function(ev){ L({ k: 'unhandledrejection', e: E(ev.reason) }); });
})();
"""

PROBE = r"""
async () => {
  window.__probe = true;
  const E = window.__E, out = {};
  const f = window.__lastFile || null;
  out.file = f ? { name: f.name, size: f.size, type: f.type, isFile: f instanceof File } : null;
  const t = async (k, fn) => { try { const v = await fn(); out[k] = { ok: true, v }; } catch (e) { out[k] = { ok: false, e: E(e) }; } };
  if (f) {
    await t('file.arrayBuffer', async () => (await f.arrayBuffer()).byteLength);
    await t('file.slice.arrayBuffer', async () => (await f.slice(0, 64).arrayBuffer()).byteLength);
    await t('FileReader', () => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.byteLength); r.onerror = () => rej(r.error); r.readAsArrayBuffer(f); }));
    await t('Response.arrayBuffer', async () => (await new Response(f).arrayBuffer()).byteLength);
    await t('parser.direct', async () => {
      const u8 = new Uint8Array(await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsArrayBuffer(f); }));
      const P = window.Pcap, r = P.open(u8); if (r.error) return { openError: r.error };
      const A = P.createAnalyzer(); let rec, n = 0;
      while ((rec = r.next(1e9)) !== null) { if (rec === undefined) continue; A.add(u8, rec); n++; }
      const R = r.finish(A); return { n, error: R.error || null, decoded: R.decodedPackets, partial: !!R.partialFile };
    });
  }
  await t('synthetic.File.arrayBuffer', async () => (await new File([new Uint8Array([1, 2, 3, 4])], 's.bin').arrayBuffer()).byteLength);
  window.__probe = false;
  return out;
}
"""


def outcome(pg, fn):
    summary = pg.locator("#pc-result h2").filter(has_text=fn)
    alert = pg.locator("main [role=alert]")
    t0 = time.time()
    while time.time() - t0 < 15:
        if summary.count() and summary.first.is_visible():
            return "analisado", round(time.time() - t0, 2)
        if alert.count():
            return "erro: " + " | ".join(alert.all_inner_texts()), round(time.time() - t0, 2)
        pg.wait_for_timeout(100)
    return "timeout: " + " | ".join(pg.locator("#pc-prog, main [role=status]").all_inner_texts()), 15


def run(p, mode, fn, via):
    b = getattr(p, BROWSER).launch(**({"args": ["--no-sandbox"]} if BROWSER == "chromium" else {}))
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    pg = ctx.new_page()
    errors = []; reqs = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append("console." + m.type + ": " + m.text) if m.type in ("error", "warning") else None)
    pg.add_init_script(INSTR)
    pg.goto(URL + "#pcap")
    pg.wait_for_selector("#pc-file", state="attached")
    pg.wait_for_timeout(500)
    ctx.on("request", lambda r: reqs.append(r.method + " " + r.url))
    if mode == "offline":
        ctx.set_offline(True)
    path = os.path.join(FIX, fn)
    if via == "filechooser":
        with pg.expect_file_chooser() as fc:
            pg.get_by_role("button", name="Escolher arquivo", exact=True).click()
        fc.value.set_files(path)
    else:
        pg.set_input_files("#pc-file", path)
    res, secs = outcome(pg, fn)
    pg.wait_for_timeout(300)
    log = pg.evaluate("window.__diag")
    probe = pg.evaluate(PROBE)
    b.close()
    return {"mode": mode, "file": fn, "via": via, "size": os.path.getsize(path), "result": res, "secs": secs,
            "pageErrors": errors[:10], "requestsAfterArm": reqs[:10], "trace": log[:60], "probe": probe}


cases = []
with sync_playwright() as p:
    for mode in ("online", "offline"):
        for fn in FILES:
            cases.append(run(p, mode, fn, "set_input_files"))
    cases.append(run(p, "offline", FILES[0], "filechooser"))
    ver = getattr(p, BROWSER).launch(); bv = ver.version; ver.close()

report = {"browser": BROWSER, "browserVersion": bv, "cases": cases}
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(report, f, ensure_ascii=False, indent=1)
print("browser", BROWSER, bv)
for c in cases:
    print("CASE", c["mode"], c["via"], c["file"], "->", c["result"], "(%ss)" % c["secs"])
    for ev in c["trace"]:
        if not ev.get("probe"):
            print("   ", json.dumps(ev, ensure_ascii=False)[:600])
    print("   probe:", json.dumps(c["probe"], ensure_ascii=False)[:1500])
    if c["pageErrors"]: print("   pageErrors:", c["pageErrors"])
    if c["requestsAfterArm"]: print("   requests:", c["requestsAfterArm"])
sys.exit(0)
