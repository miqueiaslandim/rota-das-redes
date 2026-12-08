"""RC.6 · M5 · E7: versões antigas reais diante de dados com tentativas r2 (mesma origem do laboratório). Dados sintéticos.

Para cada versão antiga (rc5, rc4, rc3, rc2, b05):
  - a rc.6 grava uma aprovação r2 (fluxo real) e uma tentativa r2 aberta com 2 respostas;
  - a versão antiga abre o reconhecimento e tenta continuar a tentativa aberta e responder;
  - exigido: nenhuma chave do site muda (somente leitura) e a rc.6, ao voltar, mostra as mesmas notas e respostas;
  - registrado (INFO): o que a versão antiga exibe para as tentativas r2 (ela não conhece o campo rb).
Uso: python3 tests/integracao/versoes_antigas_r2.py http://127.0.0.1:8950 [versões...]
"""
import os, sys
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8950").rstrip("/")
ANTIGAS = sys.argv[2:] or ["rc5", "rc4", "rc3", "rc2", "b05"]
CHROME = os.environ.get("RR_CHROME_PATH")
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)[:300]) if not cond else ""), flush=True)
def url(v, h=""): return BASE + "/" + v + "/index.html" + h
PRE_NF = """() => { const S = { labs: { lab1: true, lab2: true }, tickets: {}, qh: {}, trlv: { 1: 30, 2: 30 }, pcapN: 0, noc: {},
    trainer: { answered: 40, correct: 40, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: { xp: 500, badges: {}, once: {} } };
  window.QUIZ.filter(q => q.lv === 1).forEach(q => S.qh[q.id] = 1); window.TICKETS.filter(t => t.lv === 1).forEach(t => S.tickets[t.id] = true);
  localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S)); }"""
# Todas as chaves do site, menos 'rota-das-redes:ultima': essa guarda só a última rota visitada (o "Continuar" do Início),
# não é progresso, e toda versão a regrava ao navegar. Ela é conferida à parte (só { r, t }).
TUDO = "() => Object.fromEntries(Object.keys(localStorage).filter(k => k.indexOf('rota-das-redes') === 0 && k !== 'rota-das-redes:ultima').sort().map(k => [k, localStorage.getItem(k)]))"
ULTIMA = "() => { const o = JSON.parse(localStorage.getItem('rota-das-redes:ultima') || 'null'); return !o || (Object.keys(o).sort().join() === 'r,t' && typeof o.r === 'string' && typeof o.t === 'number'); }"
BANCO_R2 = """p => { const b = RDR.bancoRevisao('rdr-nf', null, 'r2'); return b.banco.find(x => x.q === p) || null; }"""

def responder_r2(pg, certo=True):
    q = pg.evaluate(BANCO_R2, pg.inner_text("#dq"))
    alvo = q["opts"][0 if certo else 1]
    pg.locator("#rdr-run .opt").filter(has_text=alvo).first.click()
    pg.wait_for_function("t => { const s = document.querySelector('#rdr-run .opt.sel'); return s && s.textContent.includes(t); }", arg=alvo)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME) if CHROME else p.chromium.launch()
    for v in ANTIGAS:
        c = b.new_context(); pg = c.new_page(); old = c.new_page()
        pg.goto(url("rc6", "#conquistas/rdr-nf")); pg.wait_for_selector("#rdr-desafio"); pg.evaluate(PRE_NF); pg.reload(); pg.wait_for_selector("#rdr-desafio")
        pg.get_by_role("button", name="Iniciar o desafio final").click(); pg.wait_for_selector("#rdr-run")
        for i in range(20):
            responder_r2(pg, True)
            if i < 19: pg.click("#dq-next")
        pg.click("#dq-entregar"); pg.wait_for_selector("#rdr-resultado")
        pg.get_by_role("button", name="Fazer uma nova tentativa").click(); pg.wait_for_selector("#rdr-run")
        responder_r2(pg, True); pg.click("#dq-next"); responder_r2(pg, False)
        pg.goto(url("rc6", "#conquistas/rdr-nf")); pg.reload(); pg.wait_for_selector("#rdr-desafio")
        hist6 = pg.inner_text("#rdr-desafio"); antes = pg.evaluate(TUDO)
        ok("%s · pré-condição: a rc.6 gravou a aprovação r2 e a tentativa r2 aberta" % v,
           "20 de 20 (100%) · aprovada · corrigida pela revisão 2 do banco" in hist6 and "Continuar a tentativa (2 de 20 respondidas)" in hist6, hist6[-300:])
        # versão antiga: abrir o reconhecimento (se existir), tentar continuar e responder
        old.goto(url(v, "#conquistas/rdr-nf")); old.wait_for_selector("#app h1"); old.wait_for_timeout(500)
        txt = old.inner_text("#app")
        print("INFO %s exibe para o RDR-NF: %s" % (v, " | ".join(l for l in txt.split("\n") if ("de 20" in l or "Continuar" in l or "aprovad" in l))[:400] or "(sem página de reconhecimento)"))
        cont = old.get_by_role("button", name="Continuar a tentativa")
        if cont.count():
            cont.first.click(); old.wait_for_timeout(500)
            if old.locator("#rdr-run .opt").count():
                print("INFO %s: a tentativa r2 aberta é exibida; questão: %s" % (v, old.inner_text("#dq")[:80]))
                old.locator("#rdr-run .opt").first.click(); old.wait_for_timeout(800)
                print("INFO %s: depois de clicar numa alternativa: %s" % (v, " | ".join(x.inner_text()[:120] for x in old.locator("[role=alert], #toasts").all() if x.inner_text().strip()) or "(sem aviso na tela)"))
        old.goto(url(v, "#sobre" if v == "b05" else "#progresso")); old.wait_for_selector("#app h1"); old.wait_for_timeout(300)
        aviso = old.inner_text("#app")
        ok("%s · avisa, na área de progresso, que os dados são de uma versão mais nova" % v, "versão mais nova" in aviso, aviso[:160])
        depois = pg.evaluate(TUDO)
        ok("%s · a chave de navegação 'ultima' só tem a rota e o horário" % v, pg.evaluate(ULTIMA))
        ok("%s · nenhuma chave de progresso, cópia ou rascunho mudou depois de abrir, continuar e responder na versão antiga" % v, depois == antes, sorted(set(depois) ^ set(antes)) or [k for k in depois if depois[k] != antes.get(k)])
        pg.goto(url("rc6", "#conquistas/rdr-nf")); pg.reload(); pg.wait_for_selector("#rdr-desafio")
        ok("%s · de volta à rc.6: aprovação r2 e tentativa aberta (2 respostas) intactas" % v, pg.inner_text("#rdr-desafio") == hist6)
        c.close()
    b.close()
print(f"{n} verificacoes, {bad} falhas")
raise SystemExit(1 if bad else 0)
