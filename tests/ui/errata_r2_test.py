"""RC.6 · E5 · revisões r1 e r2 do banco pela interface (D-02, D-03). Dados sintéticos.

[N] tentativa r1 aberta: aviso discreto da revisão; tentativa encerrada com o rótulo da revisão
[K] tentativa r1 aberta: retoma com o texto da r1
[N] tentativa nova: revisão r2, texto corrigido da r2, sem o aviso; encerrada, rótulo "revisão 2" e nota pela r2
[K] notas e aprovações das tentativas r1 continuam as mesmas depois de recarregar
D-12 [N] nota de errata (só com tentativas r1) e aviso de endereços e versões em Meu progresso
"""
import json
from playwright.sync_api import sync_playwright
import _rr

KEY = "rota-das-redes:v2"; REC = "rdr-nf"
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)[:300]) if extra and not cond else ""), flush=True)
def rodar(nome, fn):
    try: fn()
    except Exception as e: ok(nome + ": cenário interrompido", False, repr(e)[:240])

PREPARA = """(tents) => { const S = { labs: { lab1: true, lab2: true }, tickets: {}, qh: {}, trlv: { 1: 30, 2: 30 }, pcapN: 0, noc: {}, desafios: {},
    trainer: { answered: 40, correct: 40, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: { xp: 500, badges: {}, once: {} } };
  window.QUIZ.filter(q => q.lv === 1).forEach(q => S.qh[q.id] = 1); window.TICKETS.filter(t => t.lv === 1).forEach(t => S.tickets[t.id] = true);
  if (tents) S.desafios['rdr-nf'] = { tentativas: tents };
  localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S)); }"""
def ids_com_primeiro(pg, primeiro):
    ids = pg.evaluate("rec => window.RDR_DESAFIOS[rec].banco.map(q => q.id)", REC)
    return [primeiro] + [i for i in ids if i != primeiro]
def tentativas(pg):
    v = pg.evaluate("k => localStorage.getItem(k)", KEY)
    d = json.loads(v)["data"] if v else json.loads(pg.evaluate("() => localStorage.getItem('rota-das-redes:v1')"))
    return ((d.get("desafios") or {}).get(REC) or {}).get("tentativas") or {}
def pagina(pg):
    pg.goto(_rr.URL + "#conquistas/" + REC); pg.reload(); pg.wait_for_selector("#rdr-desafio")

with sync_playwright() as pw:
    b = _rr.launch(pw)

    def r1():
        c = b.new_context(); pg = c.new_page(); pg.goto(_rr.URL + "#sobre"); pg.wait_for_selector("#app")
        ids = ids_com_primeiro(pg, "dnf15")
        enc = {"v": "1.2", "rb": "r1", "ids": ids, "resp": [0] * 17 + [1] * 3, "at": [1] * 20, "ini": 1, "fim": 2}
        ab = {"v": "1.2", "rb": "r1", "ids": ids, "resp": [-1] * 20, "at": [0] * 20, "ini": 3}
        pg.evaluate(PREPARA, {"dsf-r1-encerrada-1": enc, "dsf-r1-aberta-001": ab}); pagina(pg)
        hist = pg.inner_text("#rdr-desafio")
        ok("[N] tentativa r1 encerrada: nota pela r1 e rótulo discreto da revisão", "17 de 20 (85%) · aprovada · corrigida pela revisão 1 do banco" in hist, hist[-300:])
        pg.get_by_role("button", name="Continuar a tentativa (0 de 20 respondidas)").click(); pg.wait_for_selector("#rdr-run")
        run = pg.inner_text("#rdr-run")
        ok("[N] tentativa r1 aberta: retoma na r1 (cabeçalho e aviso discreto)", "banco r1" in run and pg.locator("#rdr-rev-aviso").count() == 1 and "revisão 1" in pg.inner_text("#rdr-rev-aviso"), run[:300])
        ok("[K] tentativa r1 aberta: o item corrigido aparece com o texto da r1", "O que acontece com o tráfego sem marcação" in run and "cai na VLAN 99" in run and "PVST+" not in run, run[:400])
        pagina(pg)
        ok("[K] após recarregar, a tentativa r1 encerrada mantém nota e aprovação", "17 de 20 (85%) · aprovada" in pg.inner_text("#rdr-desafio"))
        pg.goto(_rr.URL + "#progresso"); pg.wait_for_selector("#meu-progresso")
        ok("D-12 [N] quem tem tentativas r1 vê a nota de errata em Meu progresso", pg.locator("#pg-errata").count() == 1 and "revisão 2, com 14 questões" in pg.inner_text("#pg-errata") and "continuam com a nota e a correção da revisão 1" in pg.inner_text("#pg-errata"))
        ok("D-12 [N] Meu progresso explica que outro endereço começa vazio e como levar o progresso", pg.locator("#pg-origens").count() == 1 and "outro endereço" in pg.inner_text("#pg-origens") and "Restaurar de arquivo" in pg.inner_text("#pg-origens") and "nada é copiado sozinho" in pg.inner_text("#pg-origens"))
        c.close()
    rodar("r1", r1)

    def r2():
        c = b.new_context(); pg = c.new_page(); pg.goto(_rr.URL + "#sobre"); pg.wait_for_selector("#app")
        pg.evaluate(PREPARA, None); pagina(pg)
        pg.get_by_role("button", name="Iniciar o desafio final").click(); pg.wait_for_selector("#rdr-run")
        ts = tentativas(pg); (tid, t), = ts.items()
        ok("[N] tentativa nova gravada na revisão r2", t.get("rb") == "r2", t.get("rb"))
        ok("[N] tentativa nova: cabeçalho com a revisão 2 e sem o aviso de revisão anterior", "banco r2" in pg.inner_text("#rdr-run") and pg.locator("#rdr-rev-aviso").count() == 0)
        # mesma tentativa, com o item corrigido na primeira posição (a forma continua sendo o banco inteiro)
        pg.evaluate("""([k, tid, primeiro]) => { const e = JSON.parse(localStorage.getItem(k)); const t = e.data.desafios['rdr-nf'].tentativas[tid];
            t.ids = [primeiro].concat(t.ids.filter(i => i !== primeiro)); localStorage.setItem(k, JSON.stringify(e)); }""", [KEY, tid, "dnf15"])
        pagina(pg); pg.get_by_role("button", name="Continuar a tentativa (0 de 20 respondidas)").click(); pg.wait_for_selector("#rdr-run")
        run = pg.inner_text("#rdr-run")
        ok("[N] tentativa r2: o item corrigido aparece com o texto da r2", "PVST+" in run and "bloqueia a porta nas VLANs afetadas" in run and "cai na VLAN 99" not in run, run[:400])
        pg.evaluate("""([k, tid]) => { const e = JSON.parse(localStorage.getItem(k)); const t = e.data.desafios['rdr-nf'].tentativas[tid];
            t.resp = t.ids.map(() => 0); t.at = t.ids.map(() => 1); t.fim = t.ini + 1; localStorage.setItem(k, JSON.stringify(e)); }""", [KEY, tid])
        pagina(pg); hist = pg.inner_text("#rdr-desafio")
        ok("[N] tentativa r2 encerrada: nota pela r2 e rótulo da revisão 2", "20 de 20 (100%) · aprovada · corrigida pela revisão 2 do banco" in hist, hist[-300:])
        pg.goto(_rr.URL + "#progresso"); pg.wait_for_selector("#meu-progresso")
        ok("D-12 [K] sem tentativas r1, a nota de errata não aparece", pg.locator("#pg-errata").count() == 0)
        c.close()
    rodar("r2", r2)
    b.close()
print(f"{n} verificacoes, {bad} falhas")
raise SystemExit(1 if bad else 0)
