"""Integridade das avaliações RDR com versões REAIS da aplicação na MESMA origem (reprodução dos achados do Codex).

Uso (fora da suíte padrão: exige as versões publicadas lado a lado num mesmo servidor):
  python3 tests/integracao/versoes_reais.py <url-base> <dir-nova> [antigas...]
  ex.: python3 tests/integracao/versoes_reais.py http://127.0.0.1:8950 rc5 rc4 rc3 rc2 b05
Cada versão fica em <url-base>/<dir>/ (mesmo protocolo, host e porta = mesmo localStorage).
Monte com: git archive <sha> | tar -x -C <raiz>/<dir>   (SHAs em docs/v0.6/remediation/rc5/).

Cenários (dados sintéticos; o caminho de interface normal é usado sempre que possível):
  R1  aprovação pelo fluxo real + 50 tentativas reprovadas pelo fluxo real + recarga
  R2  duas abas da versão nova: troca de resposta numa aba não pode ser desfeita pela outra
  R3  atividade numa versão antiga (aberta depois e antes da aprovação) não apaga a aprovação
  R4  atividade numa versão antiga não apaga a marca de desafio final do RDR-NT
"""
import json, os, sys, time
from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1].rstrip("/"); NOVA = sys.argv[2]; ANTIGAS = sys.argv[3:]
KEY = "rota-das-redes:v2"
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)) if extra and not cond else ""), flush=True)

PRE_NF = """() => { const S = { labs: { lab1: true, lab2: true }, tickets: {}, qh: {}, trlv: { 1: 30, 2: 30 }, pcapN: 0, noc: {},
    trainer: { answered: 40, correct: 40, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: { xp: 500, badges: {}, once: {} } };
  window.QUIZ.filter(q => q.lv === 1).forEach(q => S.qh[q.id] = 1); window.TICKETS.filter(t => t.lv === 1).forEach(t => S.tickets[t.id] = true);
  localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S)); }"""

def url(v, h=""): return BASE + "/" + v + "/index.html" + h
def env(pg): return pg.evaluate("k => JSON.parse(localStorage.getItem(k) || 'null')", KEY)
def tents(pg):
    e = env(pg) or {}; return (((e.get("data") or {}).get("desafios") or {}).get("rdr-nf") or {}).get("tentativas") or {}
ROTULOS = {"Reconhecimento obtido": "obtido", "Desafio final aprovado": "aprovado", "Desafio final não aprovado": "nao-aprovado",
           "Desafio final iniciado": "iniciado", "Desafio final disponível": "disponivel", "Em preparação": "preparacao"}
def estado(pg):
    """estado como a própria página da versão nova mostra, depois de recarregar (inclui o saneamento da leitura)"""
    pg.goto(url(NOVA, "#conquistas/rdr-nf")); pg.reload(); pg.wait_for_selector("#rdr-desafio")
    t = pg.locator("#rdr-desafio .tagc").first.inner_text().strip()
    return ROTULOS.get(t, t), pg.inner_text("#rdr-desafio")

# E5: a questão é procurada no banco da revisão da tentativa aberta (r1 nas antigas, r2 nas novas); versões sem revisão usam r1.
BANCO_DA_TENTATIVA = """p => { const D = window.RDR_DESAFIOS; let B = D['rdr-nf'].banco;
  const e = JSON.parse(localStorage.getItem('rota-das-redes:v2') || 'null'); const ts = (((e || {}).data || {}).desafios || {})['rdr-nf'];
  const ab = ts ? Object.values(ts.tentativas || {}).filter(t => t.fim === undefined) : [];
  const rb = ab.length === 1 ? ab[0].rb : undefined;
  if (rb !== undefined && rb !== 'r1') { const b = window.RDR && RDR.bancoRevisao ? RDR.bancoRevisao('rdr-nf', null, rb) : null; if (!b) return null; B = b.banco; }
  return B.find(x => x.q === p) || null; }"""

def opcao(pg, certo=True, idx=None):
    q = pg.evaluate(BANCO_DA_TENTATIVA, pg.inner_text("#dq"))
    alvo = q["opts"][0 if certo else (idx or 1)]
    pg.locator("#rdr-run .opt").filter(has_text=alvo).first.click()
    pg.wait_for_function("t => { const s = document.querySelector('#rdr-run .opt.sel'); return s && s.textContent.includes(t); }", arg=alvo)

def aprovar_pela_interface(pg):
    pg.goto(url(NOVA, "#conquistas/rdr-nf")); pg.wait_for_selector("#rdr-desafio"); pg.evaluate(PRE_NF); pg.reload(); pg.wait_for_selector("#rdr-desafio")
    pg.get_by_role("button", name="Iniciar o desafio final").click(); pg.wait_for_selector("#rdr-run")
    for i in range(20):
        opcao(pg, True)
        if i < 19: pg.click("#dq-next")
    pg.click("#dq-entregar"); pg.wait_for_selector("#rdr-resultado")

def reprovar_pela_interface(pg):
    pg.get_by_role("button", name="Fazer uma nova tentativa").click(); pg.wait_for_selector("#rdr-run")
    pg.click("#dq-entregar"); pg.click("#dq-entregar"); pg.wait_for_selector("#rdr-resultado")

def atividade_antiga(pg, v):
    """uma atividade comum na versão antiga: responder uma questão do quiz (grava o progresso)"""
    pg.goto(url(v, "#treinar")); pg.wait_for_selector("#app h1")
    pg.get_by_role("tab", name="Quiz", exact=True).click(); pg.get_by_role("button", name="Começar", exact=True).click()
    pg.wait_for_selector(".opt"); pg.locator(".opt").first.click(); pg.wait_for_timeout(600)

with sync_playwright() as p:
    b = getattr(p, os.environ.get('RR_BROWSER', 'chromium')).launch()

    # ---------------- R1: retenção (fluxo real) ----------------
    c = b.new_context(); pg = c.new_page()
    aprovar_pela_interface(pg)
    e0, _ = estado(pg); ok("R1 aprovação registrada pelo fluxo real", e0 == "obtido", e0)
    for k in range(50):
        reprovar_pela_interface(pg)
        if k == 48:
            pg.reload(); pg.wait_for_selector("#rdr-desafio"); e49, _ = estado(pg)
            ok("R1 com 50 tentativas (1 aprovada + 49) a aprovação continua", e49 == "obtido", e49)
    pg.reload(); pg.wait_for_selector("#rdr-desafio")
    e51, txt = estado(pg)
    ts = tents(pg)
    ok("R1 após a 51ª tentativa e recarga a aprovação continua", e51 == "obtido", (e51, len(ts)))
    ok("R1 histórico continua limitado", len(ts) <= 51, len(ts))
    c.close()

    # ---------------- R2: duas abas, troca de resposta ----------------
    c = b.new_context(); a = c.new_page(); bb = c.new_page()
    a.goto(url(NOVA, "#conquistas/rdr-nf")); a.wait_for_selector("#rdr-desafio"); a.evaluate(PRE_NF); a.reload(); a.wait_for_selector("#rdr-desafio")
    a.get_by_role("button", name="Iniciar o desafio final").click(); a.wait_for_selector("#rdr-run")
    opcao(a, True)                                   # Q1 = correta (índice canônico 0)
    bb.goto(url(NOVA, "#conquistas/rdr-nf")); bb.wait_for_selector("#rdr-desafio")
    bb.get_by_role("button", name="Continuar a tentativa (1 de 20 respondidas)").click(); bb.wait_for_selector("#rdr-run")
    opcao(bb, True)                                  # Q2 pela aba B
    a.wait_for_timeout(300); opcao(a, False, 3)      # A troca Q1 para a alternativa canônica 3
    bb.wait_for_timeout(300); bb.click("#dq-next"); opcao(bb, True)   # B responde Q3
    t = list(tents(bb).values())[0]
    ok("R2 a troca de resposta da aba A não é desfeita pela aba B", t["resp"][0] == 3 and t["resp"][1] == 0 and t["resp"][2] == 0, t["resp"][:3])
    c.close()

    # ---------------- R7: sem Web Locks, duas abas respondendo ao mesmo tempo (20 rodadas) ----------------
    if NOVA != "rc4":
        NOLOCK = "try { Object.defineProperty(Navigator.prototype, 'locks', { get: () => undefined, configurable: true }); } catch (e) {}"
        perdas = []
        for k in range(20):
            c = b.new_context(); c.add_init_script(NOLOCK); a, bb = c.new_page(), c.new_page()
            a.goto(url(NOVA, "#conquistas/rdr-nf")); a.wait_for_selector("#rdr-desafio"); a.evaluate(PRE_NF); a.reload(); a.wait_for_selector("#rdr-desafio")
            a.get_by_role("button", name="Iniciar o desafio final").click(); a.wait_for_selector("#rdr-run")
            bb.goto(url(NOVA, "#conquistas/rdr-nf")); bb.wait_for_selector("#rdr-desafio")
            bb.get_by_role("button", name="Continuar a tentativa (0 de 20 respondidas)").click(); bb.wait_for_selector("#rdr-run"); bb.click("#dq-next")
            a.evaluate("() => setTimeout(() => document.querySelector('#dq-o0').click(), 80)"); bb.evaluate("() => setTimeout(() => document.querySelector('#dq-o1').click(), 80)")
            a.wait_for_timeout(1500)
            t = list(tents(a).values())[0]
            if sum(1 for r in t["resp"] if r >= 0) != 2: perdas.append((k, t["resp"][:3]))
            c.close()
        ok("R7 sem Web Locks: 20 rodadas de respostas simultâneas em duas abas, nenhuma resposta perdida", not perdas, perdas)

    # ---------------- R3/R4: versões antigas na mesma origem ----------------
    for v in ANTIGAS:
        for momento in ("depois", "antes"):
            c = b.new_context(); pg = c.new_page(); old = c.new_page()
            if momento == "antes":
                pg.goto(url(NOVA, "#conquistas/rdr-nf")); pg.wait_for_selector("#rdr-desafio"); pg.evaluate(PRE_NF); pg.reload(); pg.wait_for_selector("#rdr-desafio")
                old.goto(url(v, "#treinar")); old.wait_for_selector("#app h1")     # aba antiga aberta antes da aprovação
            aprovar_pela_interface(pg)
            # marca final do RDR-NT numa tentativa da Central (fixture sobre o envelope da versão nova)
            pg.evaluate("""k => { const e = JSON.parse(localStorage.getItem(k)); const inc = RR.SimIncidents.list[0].id;
              e.data.noc = e.data.noc || {}; e.data.noc[inc] = { attempts: { 'final-nt-1': { score: 85, rubric: 2, mode: 'avaliacao', blind: false, restored: true, rootCorrected: true, understood: true, validated: true, closedAt: 1700000000000, outcome: 'resolvido', final: 'rdr-nt' } } };
              e.rev = (e.rev || 0) + 1; localStorage.setItem(k, JSON.stringify(e)); }""", KEY)
            antes = env(pg)
            try: atividade_antiga(old, v)
            except Exception as ex: ok("R3 " + v + " (" + momento + "): atividade executada na versão antiga", False, str(ex)[:120]); c.close(); continue
            depois = env(pg)
            d = (depois or {}).get("data") or {}
            final = ((((d.get("noc") or {}).get(pg.evaluate("RR.SimIncidents.list[0].id")) or {}).get("attempts") or {}).get("final-nt-1") or {}).get("final")
            ok("R3 %s (aba antiga aberta %s da aprovação): desafios preservados" % (v, momento), bool((d.get("desafios") or {}).get("rdr-nf")), list((d.get("desafios") or {}).keys()))
            ok("R4 %s (%s): marca final do RDR-NT preservada" % (v, momento), final == "rdr-nt", final)
            e1, _ = estado(pg)
            ok("R3 %s (%s): aprovação RDR-NF continua na versão nova" % (v, momento), e1 == "obtido", e1)
            ok("R3 %s (%s): a versão antiga não gravou por cima (rev/esquema)" % (v, momento), depois.get("rev") == antes.get("rev") or depois.get("schema") == antes.get("schema") and bool((d.get("desafios") or {}).get("rdr-nf")), (antes.get("rev"), depois.get("rev"), depois.get("schema")))
            if NOVA != "rc4":
                # o aviso das versões antigas aparece na área de progresso delas (não na tela do quiz)
                old.goto(url(v, "#sobre" if v == "b05" else "#progresso")); old.wait_for_selector("#app h1"); old.wait_for_timeout(300)
                aviso = old.inner_text("#app")
                ok("R3 %s (%s): a versão antiga avisa, na área de progresso, que está somente leitura" % (v, momento), "versão mais nova" in aviso, aviso[:160])
            # R5: apagar voluntariamente na aba antiga (aberta antes da versão nova gravar)
            if momento == "antes":
                old.goto(url(v, "#sobre" if v == "b05" else "#progresso")); old.wait_for_selector("#app h1")
                old.get_by_text("Apagar meu progresso neste navegador").click(); old.get_by_text("Clique de novo para confirmar").click(); old.wait_for_timeout(600)
                fim = env(pg) or {}; dd = fim.get("data") or {}
                copias = pg.evaluate("() => Object.keys(localStorage).filter(k => k.startsWith('rota-das-redes:backup:')).map(k => [k, localStorage.getItem(k).includes('tentativas')])")
                if v == "b05":
                    print("INFO R5 b05: apagar na beta 0.5 (força a gravação, sem checar o esquema) -> desafios=%s, cópias com tentativas=%s" % (bool((dd.get("desafios") or {}).get("rdr-nf")), [x for x in copias if x[1]]))
                    ok("R5 b05: se apagou, a cópia 'antes-de-apagar' guarda os desafios", bool((dd.get("desafios") or {}).get("rdr-nf")) or any(x[1] and "antes-de-apagar" in x[0] for x in copias), copias)
                else:
                    ok("R5 %s: apagar na versão antiga é recusado e preserva os desafios" % v, bool((dd.get("desafios") or {}).get("rdr-nf")) and fim.get("schema") == antes.get("schema"), (fim.get("schema"), list(dd.keys())[:5]))
            c.close()
    # ---------------- R6: apagar voluntariamente numa aba da beta 0.5 aberta antes e sem gravar desde então ----------------
    # A 0.5 grava o "apagar" sem checar o esquema (save com force). É exclusão voluntária; o que se verifica aqui é a
    # recuperação: a cópia "antes-de-apagar" guarda o envelope da versão nova e pode ser restaurada pela própria interface.
    if "b05" in ANTIGAS and NOVA != "rc4":
        c = b.new_context(accept_downloads=True); pg = c.new_page(); old = c.new_page()
        pg.goto(url(NOVA, "#conquistas/rdr-nf")); pg.wait_for_selector("#rdr-desafio"); pg.evaluate(PRE_NF); pg.reload(); pg.wait_for_selector("#rdr-desafio")
        old.goto(url("b05", "#sobre")); old.wait_for_selector("#app h1")
        aprovar_pela_interface(pg)
        old.get_by_text("Apagar meu progresso neste navegador").click(); old.get_by_text("Clique de novo para confirmar").click(); old.wait_for_timeout(800)
        e_apos, _ = estado(pg)
        print("INFO R6 b05: estado na versão nova depois do apagar voluntário na 0.5 = %s (limitação documentada)" % e_apos)
        pg.goto(url(NOVA, "#progresso")); pg.wait_for_selector("#app h1")
        item = pg.locator("li", has_text="antes-de-apagar").first
        with pg.expect_download() as dl: item.get_by_role("button", name="Baixar").click()
        caminho = os.path.join(os.environ.get("RUNNER_TEMP", "/tmp"), "rc5-copia-antes-de-apagar.json"); dl.value.save_as(caminho)
        pg.set_input_files("#pg-import-file", caminho); pg.click("#pg-replace"); pg.wait_for_timeout(800)
        e_rec, _ = estado(pg)
        ok("R6 b05: a cópia 'antes-de-apagar' restaura a aprovação pela interface", e_rec == "obtido", e_rec)
        c.close()
    b.close()

print("\n%d verificacoes, %d falhas" % (n, bad))
sys.exit(1 if bad else 0)
