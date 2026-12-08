"""Desafio final RDR (critérios v1.2) pelo fluxo real da interface.

Verifica: estados na página do reconhecimento; prova sem dicas, sem gabarito e sem XP; recarregar retoma a
mesma prova; entrega única (duplo clique); aprovação, reprovação e feedback por competência sem revelar respostas;
reset em outra aba e falha de gravação não registram nada; teclado, celular e temas (axe); nenhuma requisição
de rede; início do desafio do RDR-NT na Central em modo avaliação.
"""
import json, sys

from playwright.sync_api import expect, sync_playwright

import _rr

KEY = "rota-das-redes:v2"
axe = open(str(_rr.ROOT / 'node_modules' / 'axe-core' / 'axe.min.js')).read()
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)) if extra and not cond else ""))

PRE_NF = """() => { const S = { labs: { lab1: true, lab2: true }, tickets: {}, qh: {}, trlv: { 1: 30, 2: 30 }, pcapN: 0, noc: {}, desafios: {},
    trainer: { answered: 40, correct: 40, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: { xp: 500, badges: {}, once: {} } };
  window.QUIZ.filter(q => q.lv === 1).forEach(q => S.qh[q.id] = 1); window.TICKETS.filter(t => t.lv === 1).forEach(t => S.tickets[t.id] = true);
  localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S)); }"""

def data(pg):
    # antes da primeira gravação só existe a cópia v1 (migrada na leitura)
    return pg.evaluate("k => { const v = localStorage.getItem(k); return v ? JSON.parse(v).data : JSON.parse(localStorage.getItem('rota-das-redes:v1') || '{}'); }", KEY)

def tentativas(pg, rec="rdr-nf"):
    return ((data(pg).get("desafios") or {}).get(rec) or {}).get("tentativas") or {}

# E5: a questão é procurada no banco da revisão da tentativa aberta (r1 nas antigas, r2 nas novas); versões sem revisão usam r1.
BANCO_DA_TENTATIVA = """p => { const D = window.RDR_DESAFIOS; let B = D['rdr-nf'].banco;
  const e = JSON.parse(localStorage.getItem('rota-das-redes:v2') || 'null'); const ts = (((e || {}).data || {}).desafios || {})['rdr-nf'];
  const ab = ts ? Object.values(ts.tentativas || {}).filter(t => t.fim === undefined) : [];
  const rb = ab.length === 1 ? ab[0].rb : undefined;
  if (rb !== undefined && rb !== 'r1') { const b = window.RDR && RDR.bancoRevisao ? RDR.bancoRevisao('rdr-nf', null, rb) : null; if (!b) return null; B = b.banco; }
  return B.find(x => x.q === p) || null; }"""

def responder(pg, certo):
    prompt = pg.inner_text("#dq")
    q = pg.evaluate(BANCO_DA_TENTATIVA, prompt)
    alvo = q["opts"][0] if certo else q["opts"][1]
    btn = pg.locator("#rdr-run .opt").filter(has_text=alvo).first
    btn.click()
    expect(pg.locator("#rdr-run .opt.sel")).to_have_count(1)
    return q

def axe_run(pg, label):
    if not pg.evaluate("typeof axe !== 'undefined'"): pg.add_script_tag(content=axe)
    r = pg.evaluate("axe.run({exclude:[['#toasts']]},{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})")
    ok("axe sem violações: " + label, not r['violations'], [(v['id'], v['nodes'][0]['html'][:120]) for v in r['violations']])

with sync_playwright() as p:
    b = _rr.launch(p)
    ctx = b.new_context(viewport={"width": 1280, "height": 900}); pg = ctx.new_page()
    reqs = []; errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(_rr.URL + "#conquistas/rdr-nf"); pg.wait_for_selector("#rdr-desafio")
    ok("sem pré-requisitos: em preparação, sem botão de início", "Em preparação" in pg.inner_text("#rdr-desafio") and pg.get_by_role("button", name="Iniciar o desafio final").count() == 0)
    pg.evaluate(PRE_NF); pg.reload(); pg.wait_for_selector("#rdr-desafio")
    box = pg.inner_text("#rdr-desafio")
    ok("pré-requisitos cumpridos: desafio disponível e explicado antes de começar",
       "Desafio final disponível" in box and "20 questões" in box and "80%" in box and "Conteúdos avaliados" in box and "Limitação" in box, box[:300])
    ok("sem selo antes do desafio", pg.locator("#rdr-nome").count() == 0)
    xp0 = data(pg)["gm"]["xp"]
    ctx.on("request", lambda r: reqs.append(r.url))
    pg.get_by_role("button", name="Iniciar o desafio final").click(); pg.wait_for_selector("#rdr-run")
    ok("prova aberta: questão 1 de 20", "Questão 1 de 20" in pg.inner_text("#rdr-run"))
    t = list(tentativas(pg).values()); ok("tentativa gravada aberta, 20 questões, sem respostas", len(t) == 1 and len(t[0]["ids"]) == 20 and "fim" not in t[0] and all(r == -1 for r in t[0]["resp"]))
    ids0 = t[0]["ids"]
    responder(pg, True)
    run = pg.inner_text("#rdr-run")
    ok("sem correção, explicação ou XP durante a prova", pg.locator("#rdr-run .opt.right, #rdr-run .opt.wrong, #rdr-run .xpgain").count() == 0 and "Correto" not in run and "Resposta correta" not in run)
    ok("a alternativa escolhida recebe o foco (teclado)", pg.evaluate("document.activeElement && document.activeElement.classList.contains('sel')"))
    pg.click("#dq-next"); responder(pg, True); pg.click("#dq-next"); responder(pg, False)
    pg.reload(); pg.wait_for_selector("#rdr-desafio")
    ok("recarregar: tentativa em andamento com 3 respostas", "Desafio final iniciado" in pg.inner_text("#rdr-desafio") and pg.get_by_role("button", name="Continuar a tentativa (3 de 20 respondidas)").count() == 1)
    reqs.clear()   # a recarga acima busca a própria página; daqui em diante nenhuma requisição é esperada
    pg.get_by_role("button", name="Continuar a tentativa (3 de 20 respondidas)").click(); pg.wait_for_selector("#rdr-run")
    ok("retoma a mesma prova na próxima sem resposta", list(tentativas(pg).values())[0]["ids"] == ids0 and "Questão 4 de 20" in pg.inner_text("#rdr-run"))
    pg.click("text=Anterior"); expect(pg.locator("#rdr-run .opt.sel")).to_have_count(1)
    ok("voltar mostra a resposta dada, sem revelar se está certa", pg.locator("#rdr-run .opt.right, #rdr-run .opt.wrong").count() == 0)
    responder(pg, True)  # corrige a terceira
    for i in range(3, 20):
        pg.click("#dq-next"); responder(pg, i != 5)   # erra só a sexta: 19 de 20
    axe_run(pg, "prova em andamento 1280")
    ent = pg.locator("#dq-entregar"); ent.dblclick()
    pg.wait_for_selector("#rdr-resultado")
    ts = list(tentativas(pg).values())
    ok("duplo clique: uma única entrega", len(ts) == 1 and "fim" in ts[0], len(ts))
    res = pg.inner_text("#rdr-desafio")
    ok("aprovado: 19 de 20 (95%) e reconhecimento obtido", "19 de 20 (95%)" in res and "Reconhecimento obtido" in res, res[:300])
    ok("feedback por competência com o que revisar e link para a trilha", "Pontos fortes" in res and pg.locator("#rdr-resultado a[href^='#trilha']").count() >= 1)
    banco_certas = pg.evaluate("window.RDR_DESAFIOS['rdr-nf'].banco.map(q => q.opts[0]).concat(window.RDR && RDR.bancoRevisao && RDR.bancoRevisao('rdr-nf', null, 'r2') ? RDR.bancoRevisao('rdr-nf', null, 'r2').banco.map(q => q.opts[0]) : [])")  # E5: gabaritos da r1 e da r2
    ok("o resultado não mostra o gabarito das questões", not any(c in res for c in banco_certas if len(c) > 12))
    ok("selo liberado depois da aprovação", pg.locator("#rdr-nome").count() == 1)
    ok("o desafio não deu XP", data(pg)["gm"]["xp"] == xp0, (data(pg)["gm"]["xp"], xp0))
    ok("nenhuma requisição de rede durante o desafio", not reqs, reqs[:3])
    axe_run(pg, "resultado aprovado 1280")
    ok("sem erros de página", not errs, errs[:3])
    ctx.close()

    # ---------- reprovação, celular, teclado e temas ----------
    for tema in ["claro", "escuro", "contraste"]:
        c = b.new_context(viewport={"width": 390, "height": 844}); q = c.new_page()
        valor = {"claro": "claro", "escuro": "escuro", "contraste": "contraste"}[tema]
        q.add_init_script("try{localStorage.setItem('rota-das-redes:tema','%s')}catch(e){}" % valor)
        q.goto(_rr.URL + "#conquistas/rdr-nf"); q.wait_for_selector("#rdr-desafio"); q.evaluate(PRE_NF); q.reload(); q.wait_for_selector("#rdr-desafio")
        q.get_by_role("button", name="Iniciar o desafio final").focus(); q.keyboard.press("Enter"); q.wait_for_selector("#rdr-run")
        q.wait_for_function("document.activeElement && document.activeElement.id === 'dq'")
        ok(tema + " 390: ao iniciar, o foco vai para o enunciado", True)
        for _ in range(3):   # do enunciado, Tab passa pelo bloco de código (se houver) e chega à 1ª alternativa
            q.keyboard.press("Tab")
            if q.evaluate("document.activeElement.classList.contains('opt')"): break
        q.keyboard.press("Enter")
        expect(q.locator("#rdr-run .opt.sel")).to_have_count(1)
        ok(tema + " 390: responder pelo teclado", q.locator("#rdr-run .opt.sel").count() == 1)
        q.wait_for_function("document.activeElement && document.activeElement.classList.contains('sel')")   # o foco volta à alternativa logo após a gravação
        livre = q.evaluate("""() => { const e = document.activeElement, r = e.getBoundingClientRect(), t = document.querySelector('.topbar').getBoundingClientRect();
          return r.top >= t.bottom - 1 && document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(10, r.height / 2)) !== null && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(10, r.height / 2))); }""")
        ok(tema + " 390: alternativa em foco não fica sob o topo fixo (WCAG 2.4.11)", livre)
        ok(tema + " 390: sem rolagem horizontal", q.evaluate("document.documentElement.scrollWidth <= window.innerWidth"))
        axe_run(q, "prova " + tema + " 390")
        q.click("#dq-entregar"); expect(q.locator("#rdr-run [role=alert]")).to_contain_text("sem resposta")
        q.click("#dq-entregar"); q.wait_for_selector("#rdr-resultado")
        r = q.inner_text("#rdr-desafio")
        ok(tema + ": entrega incompleta reprova e explica", "não aprovada" in r and "Desafio final não aprovado" in r and "Pontos para revisar" in r, r[:200])
        ok(tema + ": pode tentar de novo", q.get_by_role("button", name="Fazer uma nova tentativa").count() == 1)
        axe_run(q, "resultado " + tema + " 390")
        c.close()

    # ---------- todas as questões dos três bancos cabem em 320 px (sem rolagem lateral da página) ----------
    c = b.new_context(viewport={"width": 320, "height": 800}); q = c.new_page()
    for rec, rb in [(r, v) for r in ["rdr-nf", "rdr-np", "rdr-an"] for v in [None, "r2"]]:  # E5: também os textos da r2
        q.goto(_rr.URL + "#conquistas/" + rec); q.reload(); q.wait_for_selector("#rdr-desafio")  # recarregar: a prova aberta na memória da iteração anterior não volta
        q.evaluate("""([rec, rb]) => { const ids = window.RDR_DESAFIOS[rec].banco.map(x => x.id); const S = { labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: { xp: 0, badges: {}, once: {} },
          desafios: { [rec]: { tentativas: { 'tentativa-larg-1': Object.assign({ v: '1.2', ids, resp: ids.map(() => -1), ini: 1 }, rb ? { rb } : {}) } } } }; localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S)); }""", [rec, rb])
        q.reload(); q.wait_for_selector("#rdr-desafio"); q.get_by_role("button", name="Continuar a tentativa").click(); q.wait_for_selector("#rdr-run")
        largas = []
        for i in range(q.evaluate("r => window.RDR_DESAFIOS[r].perguntas", rec)):
            if q.evaluate("document.documentElement.scrollWidth > window.innerWidth"): largas.append(q.inner_text("#dq")[:40])
            if q.locator("#dq-next").count(): q.click("#dq-next")
        ok(rec + " (" + (rb or "r1") + "): todas as questões cabem em 320 px", not largas, largas)
    c.close()

    # ---------- reset em outra aba e falha de gravação ----------
    c = b.new_context(); a1, a2 = c.new_page(), c.new_page()
    # M5 (AMB-1): o bloqueio precisa ser registrado ANTES do ouvinte da aplicação. No alvo (window), o Chrome 158 chama os
    # ouvintes na ordem de registro, com ou sem captura; registrado depois (como antes), ele não impedia nada, a aba 1
    # recebia o reset e saía da prova, e o clique esperava uma alternativa que não existia mais.
    a1.add_init_script("window.__bloquearStorage = false; window.addEventListener('storage', e => { if (window.__bloquearStorage) e.stopImmediatePropagation(); }, true);")
    a1.goto(_rr.URL + "#conquistas/rdr-nf"); a1.wait_for_selector("#rdr-desafio"); a1.evaluate(PRE_NF); a1.reload(); a1.wait_for_selector("#rdr-desafio")
    a1.get_by_role("button", name="Iniciar o desafio final").click(); a1.wait_for_selector("#rdr-run")
    a2.goto(_rr.URL + "#progresso"); a2.wait_for_selector("#meu-progresso")
    a1.evaluate("window.__bloquearStorage = true")
    a2.get_by_text("Apagar meu progresso neste navegador").click(); a2.get_by_text("Clique de novo para confirmar").click()
    expect(a2.locator("#toasts")).to_contain_text("Progresso redefinido")
    a1.locator("#rdr-run .opt").first.click()
    expect(a1.locator("#app [role=alert]")).to_contain_text("outra aba")
    ok("reset em outra aba: a resposta não é registrada e nada é recriado", not ((data(a2).get("desafios") or {}).get("rdr-nf")), data(a2).get("desafios"))
    a1.evaluate("window.__bloquearStorage = false")
    a1.reload(); a1.wait_for_selector("#rdr-desafio"); a1.evaluate(PRE_NF); a1.reload(); a1.wait_for_selector("#rdr-desafio")
    a1.get_by_role("button", name="Iniciar o desafio final").click(); a1.wait_for_selector("#rdr-run")
    a1.evaluate("""k => { const put = Storage.prototype.setItem; Storage.prototype.setItem = function (x, v) { if (x === k) throw new DOMException('quota', 'QuotaExceededError'); return put.call(this, x, v); }; }""", KEY)
    a1.locator("#dq-entregar").click(); a1.locator("#dq-entregar").click()
    expect(a1.locator("#rdr-run [role=alert]")).to_contain_text("Não consegui gravar")
    t = list(tentativas(a1).values())
    ok("falha de gravação: a entrega não é confirmada e a tentativa segue aberta", len(t) == 1 and "fim" not in t[0] and a1.locator("#rdr-resultado").count() == 0)
    c.close()

    # ---------- RDR-NT: início na Central em modo avaliação ----------
    c = b.new_context(viewport={"width": 1280, "height": 900}); q = c.new_page()
    q.goto(_rr.URL + "#conquistas/rdr-nt"); q.wait_for_selector("#rdr-desafio")
    q.evaluate("""() => { const full = { score: 90, rubric: 2, mode: 'treino', blind: false, outcome: 'resolvido', restored: true, rootCorrected: true, understood: true, validated: true, closedAt: 1700000000000 };
      const S = { labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: { xp: 0, badges: {}, once: {} } };
      RR.SimIncidents.list.forEach((d, i) => { S.noc[d.id] = { attempts: { ['a' + i]: Object.assign({}, full) } }; });
      S.noc[RR.SimIncidents.list[0].id].attempts.cega = Object.assign({}, full, { mode: 'avaliacao', blind: true, score: 75 });
      window.TICKETS.slice(0, 8).forEach(t => S.tickets[t.id] = true);
      localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S)); }""")
    q.reload(); q.wait_for_selector("#rdr-desafio")
    nt = q.inner_text("#rdr-desafio")
    ok("RDR-NT: avaliações anteriores não contam; desafio disponível e limitação declarada", "Desafio final disponível" in nt and "mesmos da prática" in nt, nt[:200])
    q.get_by_role("button", name="Iniciar o desafio final na Central").click(); q.wait_for_selector("#noc-final")
    ok("Central: desafio final em modo avaliação, sem seletor de modo", q.locator(".noc-mode").count() == 0 and q.get_by_role("button", name="Atender como desafio final").count() == 3)
    axe_run(q, "Central desafio final 1280")
    q.get_by_role("button", name="Atender como desafio final").first.click(); q.wait_for_timeout(500)
    ok("sessão aberta em modo avaliação", "modo avaliação" in q.inner_text("#app"))
    c.close()
    b.close()

print("\n%d verificacoes, %d falhas" % (n, bad))
sys.exit(1 if bad else 0)
