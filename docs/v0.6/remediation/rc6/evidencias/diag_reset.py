# Diagnóstico (somente leitura) do cenário "reset em outra aba" do desafio_test.py: conta redesenhos da aba A e a causa.
import sys, json
from playwright.sync_api import sync_playwright
URL = sys.argv[1]
PRE_NF = open(sys.argv[2]).read()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    c = b.new_context(); a1, a2 = c.new_page(), c.new_page()
    a1.goto(URL + "#conquistas/rdr-nf"); a1.wait_for_selector("#rdr-desafio"); a1.evaluate(PRE_NF); a1.reload(); a1.wait_for_selector("#rdr-desafio")
    a1.get_by_role("button", name="Iniciar o desafio final").click(); a1.wait_for_selector("#rdr-run")
    a2.goto(URL + "#progresso"); a2.wait_for_selector("#meu-progresso")
    a1.evaluate("window.addEventListener('storage', e => e.stopImmediatePropagation(), true)")
    a1.evaluate("""() => { window.__muda = 0; window.__ev = []; new MutationObserver(m => window.__muda += m.length).observe(document.getElementById('app'), {childList: true, subtree: true});
      ['focus','visibilitychange','pageshow','hashchange','popstate'].forEach(n => window.addEventListener(n, () => window.__ev.push(n), true));
      window.__st = []; const rc = Element.prototype.replaceChildren, ap = Element.prototype.append, rm = Element.prototype.remove;
      Element.prototype.replaceChildren = function (...a) { if (this.closest && this.closest('#app')) window.__st.push('replaceChildren ' + (this.id||this.className) + ' ' + new Error().stack.split(String.fromCharCode(10)).slice(2,7).join(' | ')); return rc.apply(this, a); };
      Element.prototype.remove = function () { if (this.id === 'rdr-run' || (this.closest && this.closest('#rdr-run'))) window.__st.push('remove ' + new Error().stack.split(String.fromCharCode(10)).slice(2,7).join(' | ')); return rm.apply(this); }; }""")
    a1.evaluate("() => { window.__gi = []; const gi = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { if (window.__depois && k === 'rota-das-redes:v2') window.__gi.push(new Error().stack.split(String.fromCharCode(10)).slice(2,8).join(' | ')); return gi.call(this, k); }; }")
    a2.get_by_text("Apagar meu progresso neste navegador").click(); a2.get_by_text("Clique de novo para confirmar").click()
    a1.evaluate('() => { window.__depois = true; }'); a2.wait_for_timeout(500)
    a1.bring_to_front(); a1.wait_for_timeout(2000)
    r1 = a1.evaluate("() => ({muda: window.__muda, ev: window.__ev, run: !!document.getElementById('rdr-run'), hash: location.hash})")
    a1.wait_for_timeout(2000)
    r2 = a1.evaluate("() => ({muda: window.__muda, gi: window.__gi.slice(0,3)})")
    print("apos 2s:", json.dumps(r1)); print("apos 4s:", json.dumps(r2))
    b.close()
