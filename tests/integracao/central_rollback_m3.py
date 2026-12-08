"""RC.6 · M3 · NT-01: rascunhos do desafio final com rollback nos dois sentidos, com versões REAIS na mesma origem.

Uso: python3 tests/integracao/central_rollback_m3.py <url-base> <dir-nova> <dir-rc5>
  ex.: python3 tests/integracao/central_rollback_m3.py http://127.0.0.1:8950 rc6 rc5
Dados sintéticos gerados pelo motor (tests/ui/_central_final.js).

  RB1  rc.6 → rc.5: com o esquema 4 gravado, a rc.5 (somente leitura) não lê nem altera os rascunhos da Central
  RB2  rc.5 → rc.6: rascunhos comum e final de volta na rc.6, cada um no seu lugar
  RB3  rc.5 → rc.6: um final iniciado na rc.5 (endereço antigo) é retomável como final na rc.6 e não aparece como comum
"""
import json, os, re, sys, pathlib, subprocess
from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip("/"); NOVA = sys.argv[2]; RC5 = sys.argv[3]
RAIZ = pathlib.Path(__file__).resolve().parents[2]
D = json.loads(subprocess.run(["node", str(RAIZ / "tests" / "ui" / "_central_final.js")], capture_output=True, check=True, text=True).stdout)
KEY, SKEY, INC = "rota-das-redes:v2", "rota-das-redes:noc:atendimentos", "inc-bgp-parceiro"
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)[:300]) if extra and not cond else ""), flush=True)
def url(v, h=""): return BASE + "/" + v + "/index.html" + h
def reg(rec, final=False):
    r = dict(rec); r.update({"upd": 1700000900000, "tab": "abcdefgh", "attemptId": "rascunho-sintetico-" + ("final" if final else "comum"), "ui": {}})
    if final: r["final"] = "rdr-nt"
    return r
def preparar(pg, itens):
    pg.evaluate("""([S, itens]) => { window.TICKETS.slice(0, 8).forEach(t => { S.tickets[t.id] = true; });
      localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S));
      if (itens) localStorage.setItem('rota-das-redes:noc:atendimentos', JSON.stringify({ v: 1, items: itens })); }""", [D["estado"], itens])
def skey(pg): return pg.evaluate("k => localStorage.getItem(k)", SKEY)
def linha(pg): return pg.locator(".noc-q").filter(has_text=pg.evaluate("id => RR.SimIncidents.get(id).titulo", INC))
def lobby_final(pg, v):
    pg.goto(url(v, "#conquistas/rdr-nt")); pg.reload(); pg.wait_for_selector("#rdr-desafio")
    pg.get_by_role("button", name="Iniciar o desafio final na Central").click(); pg.wait_for_selector("#noc-final")
def lobby_avaliacao(pg, v):
    pg.goto(url(v, "#noc")); pg.reload(); pg.wait_for_selector(".noc-queue")
    if pg.locator("#noc-final").count(): pg.get_by_role("button", name="Cancelar o desafio final").click()
    pg.get_by_role("button", name="Avaliação às cegas").click(); pg.wait_for_selector(".noc-queue")

with sync_playwright() as p:
    kw = {"args": ["--no-sandbox"]}
    if os.environ.get("RR_CHROME_PATH"): kw["executable_path"] = os.environ["RR_CHROME_PATH"]
    b = p.chromium.launch(**kw)

    # RB1/RB2: rascunhos da rc.6 (final no endereço próprio) com o esquema 4 gravado
    c = b.new_context(); pg = c.new_page(); pg.goto(url(NOVA, "#sobre")); pg.wait_for_selector("#app")
    preparar(pg, {"avaliacao:" + INC: reg(D["comum"]), "final:" + INC: reg(D["final"], final=True)})
    pg.goto(url(NOVA, "#conquistas")); pg.reload(); pg.wait_for_selector("#snd"); pg.locator("#snd").check()
    pg.wait_for_function("k => (JSON.parse(localStorage.getItem(k) || 'null') || {}).schema === 4", arg=KEY)
    antes = skey(pg)
    ok("RB1 pré-condição: esquema 4 gravado pela rc.6, com os dois rascunhos", '"final:' + INC + '"' in antes and '"avaliacao:' + INC + '"' in antes)
    v5 = c.new_page(); lobby_avaliacao(v5, RC5)
    ok("RB1 a rc.5 não oferece retomar os rascunhos da geração do esquema 4", linha(v5).get_by_role("button", name="Continuar", exact=True).count() == 0, linha(v5).inner_text()[:160])
    btn = linha(v5).get_by_role("button", name=re.compile("^Atender"))
    ok("RB1 pré-condição: a rc.5 oferece atender o chamado", btn.count() == 1, linha(v5).inner_text()[:160])
    if btn.count():
        btn.first.click(); v5.wait_for_selector("#noc-save")
        v5.wait_for_function("() => /Não salvo/.test(document.querySelector('#noc-save').textContent)")  # a rc.5 recusou gravar
        ok("RB1 a rc.5 recusa gravar um atendimento na geração do esquema 4 (indicador \"Não salvo\")", "Não salvo" in v5.inner_text("#noc-save"))
    ok("RB1 a rc.5 não altera os rascunhos da Central (texto idêntico)", skey(pg) == antes)
    v5.close()
    lobby_final(pg, NOVA)
    ok("RB2 de volta à rc.6: o final continua retomável no lobby do final", linha(pg).get_by_role("button", name="Continuar o desafio final").count() == 1)
    lobby_avaliacao(pg, NOVA)
    ok("RB2 de volta à rc.6: o rascunho comum continua retomável (%d ação)" % len(D["comum"]["acts"]),
       linha(pg).get_by_role("button", name="Continuar", exact=True).count() == 1 and ("%d ações registradas" % len(D["comum"]["acts"])) in linha(pg).inner_text())
    c.close()

    # RB3: final iniciado na rc.5 (dados ainda no formato da rc.5: só v1), depois aberto na rc.6
    c = b.new_context(); v5 = c.new_page(); v5.goto(url(RC5, "#sobre")); v5.wait_for_selector("#app")
    preparar(v5, None); lobby_final(v5, RC5)
    linha(v5).get_by_role("button", name="Atender como desafio final").click(); v5.wait_for_selector("#noc-cmd")
    v5.wait_for_function("k => Object.values((JSON.parse(localStorage.getItem(k) || '{}').items) || {}).some(r => r.final === 'rdr-nt')", arg=SKEY)
    itens5 = json.loads(skey(v5))["items"]
    ok("RB3 pré-condição: a rc.5 grava o final no endereço antigo (avaliacao:<id>)", ("avaliacao:" + INC) in itens5 and itens5["avaliacao:" + INC].get("final") == "rdr-nt", sorted(itens5))
    v5.close(); pg = c.new_page(); pg.goto(url(NOVA, "#sobre")); pg.wait_for_selector("#app")
    lobby_avaliacao(pg, NOVA)
    ok("RB3 na rc.6, o final iniciado na rc.5 não aparece como rascunho comum", linha(pg).get_by_role("button", name="Continuar", exact=True).count() == 0, linha(pg).inner_text()[:160])
    lobby_final(pg, NOVA)
    ok("RB3 na rc.6, o final iniciado na rc.5 é retomável como final", linha(pg).get_by_role("button", name="Continuar o desafio final").count() == 1)
    c.close(); b.close()
print(f"{n} verificacoes, {bad} falhas")
raise SystemExit(1 if bad else 0)
