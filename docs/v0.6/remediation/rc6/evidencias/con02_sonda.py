"""Sonda CON-02 (fora do repositório; dados sintéticos). Conta tentativas abertas gravadas após dois inícios do mesmo
desafio em duas abas, variando o momento dos cliques. Uso: python3 sonda_con02.py <raiz-dos-testes> <variante> <rodadas>"""
import sys, json, time
RAIZ, VAR, N = sys.argv[1], sys.argv[2], int(sys.argv[3])
sys.path.insert(0, RAIZ + "/tests/ui")
import _rr
from playwright.sync_api import sync_playwright
sys.argv = sys.argv[:1]
import importlib.util
spec = importlib.util.spec_from_file_location("m2", RAIZ + "/tests/ui/integridade_m2_test.py")
src = open(RAIZ + "/tests/ui/integridade_m2_test.py", encoding="utf-8").read()
# só os helpers (até a definição de start_quiz), sem executar o teste
ns = {"__name__": "helpers"}; exec(compile(src.split("def start_quiz")[0], "helpers", "exec"), ns)
preparar, abertas = ns["preparar"], ns["abertas"]
BTN = "Iniciar o desafio final"
CLICA_EM = """t => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Iniciar o desafio final');
  if (!b) return false; setTimeout(() => b.click(), Math.max(0, t - Date.now())); return true; }"""
LOG = r"""
window.__log = []; const T = () => (performance.timeOrigin + performance.now()).toFixed(1);
const lg = (m) => window.__log.push(T() + ' ' + m);
(function () { const g = Storage.prototype.getItem, s = Storage.prototype.setItem;
  const info = v => { try { const o = JSON.parse(v); const ts = (((o.data||{}).desafios||{})['rdr-nf']||{}).tentativas||{}; return 'rev=' + o.rev + ' wid=' + o.wid + ' tent=' + Object.keys(ts).length; } catch (e) { return 'n/a'; } };
  Storage.prototype.setItem = function (k, v) { if (k === 'rota-das-redes:v2') lg('SET v2 ' + info(v)); return s.call(this, k, v); };
  Storage.prototype.getItem = function (k) { const v = g.call(this, k); if (k === 'rota-das-redes:v2') lg('GET v2 ' + (v ? info(v) : 'null')); return v; };
  window.addEventListener('storage', e => lg('EVT ' + e.key), true);
  if (navigator.locks) { const r = navigator.locks.request.bind(navigator.locks);
    navigator.locks.request = function (n, cb) { lg('LOCK pedido'); return r(n, function () { lg('LOCK obtido'); try { return cb.apply(this, arguments); } finally { lg('LOCK liberado'); } }); }; }
})();
"""
res = {}
with sync_playwright() as p:
    b = _rr.launch(p)
    for r in range(N):
        c = b.new_context(); c.add_init_script(LOG); p1, p2 = c.new_page(), c.new_page()
        if VAR == "p2-antes":
            p2.goto(_rr.URL + "#conquistas/rdr-nf"); p2.wait_for_selector("#rdr-desafio")
        p1.goto(_rr.URL + "#conquistas/rdr-nf"); p1.wait_for_selector("#rdr-desafio"); preparar(p1); p1.reload(); p1.wait_for_selector("#rdr-desafio")
        if VAR != "p2-antes":
            p2.goto(_rr.URL + "#conquistas/rdr-nf"); p2.wait_for_selector("#rdr-desafio")
        else:
            p2.wait_for_function("() => [...document.querySelectorAll('button')].some(x => x.textContent.trim() === 'Iniciar o desafio final')", timeout=5000)
        if VAR == "fila":
            t = c.new_page(); t.goto(_rr.URL + "#sobre"); t.wait_for_selector("#app")
            t.evaluate("() => { window.__release = null; navigator.locks.request('rota-das-redes:progresso', () => new Promise(r => { window.__release = r; })); }")
            t.wait_for_function("typeof window.__release === 'function'")
            p1.get_by_role("button", name=BTN).click(); p2.get_by_role("button", name=BTN).click(); p1.wait_for_timeout(300); t.evaluate("window.__release()")
        elif VAR == "seq":
            p1.get_by_role("button", name=BTN).click(); p2.get_by_role("button", name=BTN).click()
        else:  # simul / p2-antes: os dois cliques agendados para o mesmo instante
            alvo = p1.evaluate("Date.now()") + 300
            a1 = p1.evaluate(CLICA_EM, alvo); a2 = p2.evaluate(CLICA_EM, alvo)
            if not (a1 and a2): res.setdefault("sem-botao", 0); res["sem-botao"] += 1; c.close(); continue
        try:
            p1.wait_for_selector("#rdr-run", timeout=8000); p2.wait_for_selector("#rdr-run", timeout=8000)
        except Exception as e:
            pass
        p1.wait_for_timeout(600)
        k = len(abertas(p1)); mesma = p1.locator("#dq").count() and p2.locator("#dq").count() and p1.inner_text("#dq") == p2.inner_text("#dq")
        if k != 1 and VAR in ("simul",) and not res.get("_impresso"):
            res["_impresso"] = 1
            for nome, pg in (("A", p1), ("B", p2)):
                print("---", nome); [print(x) for x in pg.evaluate("window.__log.slice(-40)")]
        chave = "abertas=%d mesma_prova=%s" % (k, bool(mesma)); res[chave] = res.get(chave, 0) + 1
        c.close()
    b.close()
print(VAR, N, json.dumps(res, ensure_ascii=False))
