"""RC.6 · M2 · concorrência, emissão, confirmação de XP e capacidades, pela interface (dados sintéticos).

[R] = regressão de defeito (falha na baseline 4fd1ccd) · [N] = nova capacidade · [K] = compatibilidade/cobertura.
A aba "desatualizada" é simulada com o bloqueio do evento storage instalado ANTES do app (init script), técnica que
funciona no Chrome 158; o bloqueio instalado depois (desafio_test.py) não impede o listener do app.

  CON-03 [R]  selo PNG e cópia do texto numa aba desatualizada depois de um reset em outra aba: nada é gerado
  CON-02 [R]  dois inícios concorrentes do mesmo desafio resultam numa única tentativa, retomada nas duas abas
  CON-02 [R]  idem quando a gravação da primeira aba ainda não está visível na segunda ao obter a trava (revisão Codex)
  TEC-01 [R]  sob falha de quota, o cabeçalho mostra o saldo gravado e a resposta não anuncia +N XP
  TEC-01 [R]  com a gravação esperando a trava, o cabeçalho não sobe antes de gravar
  AD-G   [N]  sem Web Locks, Meu progresso informa a limitação (e só nesse caso)
  D-02   [N]  a tentativa informa discretamente a revisão do banco
  reset  [K]  ação numa tentativa de aba desatualizada depois de reset em outra aba não recria nada (caminho do desafio_test.py)
"""
import json
from playwright.sync_api import expect, sync_playwright
import _rr

KEY = "rota-das-redes:v2"
BLOCK = """
window.__blockStorage = false;
window.addEventListener('storage', function (e) { if (window.__blockStorage) e.stopImmediatePropagation(); }, true);
"""
QUOTA = """
window.__quota = false;
(function () { const put = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) {
  if (window.__quota && k === 'rota-das-redes:v2') throw new DOMException('quota', 'QuotaExceededError'); return put.call(this, k, v); }; })();
"""
# CON-02 (revisão independente): no Chromium, a aba B pode obter a trava DEPOIS de A gravar e ainda ler o envelope anterior
# (propagação do localStorage entre processos). Reprodução controlada: com window.__congelar(), a PRÓXIMA seção crítica
# desta aba lê o v2 como estava no momento do congelamento e retém os eventos storage; ao sair dela, a aba volta a ver o
# armazenamento real e recebe os eventos retidos. Não depende de tempo.
PROPAGACAO_ATRASADA = """
(function () {
  const get = Storage.prototype.getItem, put = Storage.prototype.setItem; let foto = null, armado = false, ativo = false;
  window.__fila = []; window.__secoes = 0; window.__gravouNaSecao = 0;
  Storage.prototype.getItem = function (k) { return ativo && k === 'rota-das-redes:v2' ? foto : get.call(this, k); };
  Storage.prototype.setItem = function (k, v) { if (ativo && k === 'rota-das-redes:v2') { window.__gravouNaSecao++; window.__gravacaoNaSecao = v; } return put.call(this, k, v); };
  window.__congelar = function () { foto = get.call(localStorage, 'rota-das-redes:v2'); armado = true; };
  /* M5: com window.__reter = true, todos os eventos (durante e depois da seção) ficam retidos até o teste chamar __soltar() */
  window.__reter = false;
  window.__soltar = function () { window.__reter = false; window.__fila.splice(0).forEach(function (k) { window.dispatchEvent(new StorageEvent('storage', { key: k })); }); };
  window.addEventListener('storage', function (e) { if (armado || ativo || window.__reter) { e.stopImmediatePropagation(); window.__fila.push(e.key); } }, true);
  if (!navigator.locks) return;
  const req = navigator.locks.request.bind(navigator.locks);
  navigator.locks.request = function (nome, cb) {
    return req(nome, function () {
      if (armado) { armado = false; ativo = true; }
      try { return cb.apply(this, arguments); }
      finally { if (ativo) { ativo = false; window.__secoes++;
        if (!window.__reter) setTimeout(window.__soltar, 0); } }
    });
  };
})();
"""
SEM_LOCKS = "Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true });"
# M5 (CON-02, investigação da intermitência): mesma semente nas duas abas = as duas tentativas começam pela mesma questão.
# É a condição que a intermitência precisava (≈ 1 em 25 por acaso); aqui ela é forçada, e o resultado deixa de depender de sorte.
SEMENTE = """window.__agoraFixo = null; (function () { const dn = Date.now; Date.now = function () { return window.__agoraFixo !== null ? window.__agoraFixo : dn(); }; })();
window.__semear = function (s) { let a = s >>> 0; Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };"""
ESPIA_COPIA = """
window.__copias = 0;
try { if (navigator.clipboard) { const w = navigator.clipboard.writeText.bind(navigator.clipboard); navigator.clipboard.writeText = function (t) { window.__copias++; return w(t).catch(() => {}); }; } } catch (e) {}
(function () { const ex = document.execCommand.bind(document); document.execCommand = function (c) { if (c === 'copy') window.__copias++; return ex.apply(null, arguments); }; })();
"""
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)[:300]) if extra and not cond else ""), flush=True)

# pré-requisitos sintéticos do RDR-NF (mesmos do desafio_test.py); com aprovada=True, acrescenta uma tentativa 20/20 encerrada
def preparar(pg, aprovada=False):
    pg.evaluate("""ap => { const S = { labs: { lab1: true, lab2: true }, tickets: {}, qh: {}, trlv: { 1: 30, 2: 30 }, pcapN: 0, noc: {},
      trainer: { answered: 40, correct: 40, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: { xp: 500, badges: {}, once: {} } };
      window.QUIZ.filter(q => q.lv === 1).forEach(q => S.qh[q.id] = 1); window.TICKETS.filter(t => t.lv === 1).forEach(t => S.tickets[t.id] = true);
      (window.LINES || []).filter(l => l.id === 'f' || (l.stations && l.stations[0] && /^f/.test(l.stations[0].id))).forEach(l => l.stations.forEach(s => { S.trlv[s.id] = 999; }));
      if (ap) { const ids = window.RDR_DESAFIOS['rdr-nf'].banco.map(q => q.id);
        S.desafios = { 'rdr-nf': { tentativas: { 'dsf-sintetica-aprovada-01': { v: '1.2', ids, resp: ids.map(() => 0), at: ids.map(() => 1), ini: 1, fim: 2 } } } }; }
      localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S)); }""", aprovada)

def abertas(pg):
    e = pg.evaluate("k => JSON.parse(localStorage.getItem(k) || 'null')", KEY) or {}
    ts = (((e.get("data") or {}).get("desafios") or {}).get("rdr-nf") or {}).get("tentativas") or {}
    return [k for k, t in ts.items() if "fim" not in t]

def start_quiz(page):
    page.goto(_rr.URL + "#treinar")
    page.get_by_role("tab", name="Quiz", exact=True).click()
    page.get_by_role("button", name="Começar", exact=True).click()
    page.wait_for_selector("#qq")

def answer_right(page):
    q = page.evaluate("p => QUIZ.find(x => x.q === p)", page.locator("#qq").inner_text())
    page.locator(".opt").get_by_text(q["opts"][0], exact=True).click()
    expect(page.locator(".fb.ok")).to_be_visible(timeout=5000)

def xp_header(page): return page.locator("#xp .xp-n").inner_text().strip()
def stored_xp(page): return page.evaluate("k => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ? v.data.gm.xp : null; }", KEY)

def rodar(nome, fn):
    try:
        fn()
    except Exception as e:  # um cenário interrompido conta como falha e os seguintes continuam
        ok(nome + ": cenário interrompido", False, repr(e)[:240])

with sync_playwright() as pw:
    b = _rr.launch(pw)

    def cenario_0():  # CON-03
        c = b.new_context(accept_downloads=True); c.add_init_script(BLOCK); a1, a2 = c.new_page(), c.new_page()
        a1.goto(_rr.URL + "#conquistas/rdr-nf"); a1.wait_for_selector("#rdr-desafio"); preparar(a1, aprovada=True); a1.reload(); a1.wait_for_selector("#rdr-desafio")
        ok("CON-03 pré-condição: reconhecimento obtido e selo disponível", a1.locator("#rdr-gerar").count() == 1, a1.inner_text("#rdr-desafio")[:120])
        a1.evaluate("window.__blockStorage = true")
        a2.goto(_rr.URL + "#progresso"); a2.wait_for_selector("#meu-progresso")
        a2.get_by_text("Apagar meu progresso neste navegador").click(); a2.get_by_text("Clique de novo para confirmar").click()
        expect(a2.locator("#toasts")).to_contain_text("Progresso redefinido")
        ok("CON-03 a aba desatualizada ainda mostra o selo (janela antes do redesenho)", a1.locator("#rdr-gerar").count() == 1)
        baixou = True
        try:
            with a1.expect_download(timeout=2500): a1.get_by_role("button", name="Baixar selo (PNG)").click()
        except Exception:
            baixou = False
        ok("CON-03 [R] nenhum PNG é gerado depois da invalidação", not baixou)
        c.close()
        # cópia do texto, em cenário próprio (o redesenho depois da tentativa de PNG poderia remover o botão)
        c = b.new_context(); c.add_init_script(BLOCK); c.add_init_script(ESPIA_COPIA); a1, a2 = c.new_page(), c.new_page()
        a1.goto(_rr.URL + "#conquistas/rdr-nf"); a1.wait_for_selector("#rdr-desafio"); preparar(a1, aprovada=True); a1.reload(); a1.wait_for_selector("#rdr-desafio")
        bc = a1.get_by_role("button", name="Copiar texto para compartilhar")
        ok("CON-03 pré-condição: botão de cópia presente", bc.count() == 1)
        a1.evaluate("window.__blockStorage = true")
        a2.goto(_rr.URL + "#progresso"); a2.wait_for_selector("#meu-progresso")
        a2.get_by_text("Apagar meu progresso neste navegador").click(); a2.get_by_text("Clique de novo para confirmar").click()
        expect(a2.locator("#toasts")).to_contain_text("Progresso redefinido")
        bc.click(); a1.wait_for_timeout(400)
        ok("CON-03 [R] o texto de compartilhamento não é copiado depois da invalidação", a1.evaluate("window.__copias") == 0, a1.evaluate("window.__copias"))
        c.close()
        # controle: sem invalidação, a cópia acontece (o espião detecta de fato)
        c = b.new_context(); c.add_init_script(ESPIA_COPIA); a1 = c.new_page()
        a1.goto(_rr.URL + "#conquistas/rdr-nf"); a1.wait_for_selector("#rdr-desafio"); preparar(a1, aprovada=True); a1.reload(); a1.wait_for_selector("#rdr-desafio")
        a1.get_by_role("button", name="Copiar texto para compartilhar").click(); a1.wait_for_timeout(400)
        ok("CON-03 controle: sem invalidação, o texto é copiado", a1.evaluate("window.__copias") >= 1, a1.evaluate("window.__copias"))
        c.close()

    rodar('CON-03', cenario_0)

    def cenario_1():  # CON-02
        c = b.new_context(); p1, p2, trava = c.new_page(), c.new_page(), c.new_page()
        p1.goto(_rr.URL + "#conquistas/rdr-nf"); p1.wait_for_selector("#rdr-desafio"); preparar(p1); p1.reload(); p1.wait_for_selector("#rdr-desafio")
        p2.goto(_rr.URL + "#conquistas/rdr-nf"); p2.wait_for_selector("#rdr-desafio")
        trava.goto(_rr.URL + "#sobre"); trava.wait_for_selector("#app")
        trava.evaluate("() => { window.__release = null; navigator.locks.request('rota-das-redes:progresso', () => new Promise(r => { window.__release = r; })); }")
        trava.wait_for_function("typeof window.__release === 'function'")
        p1.get_by_role("button", name="Iniciar o desafio final").click(); p2.get_by_role("button", name="Iniciar o desafio final").click()
        p1.wait_for_timeout(300); trava.evaluate("window.__release()")
        p1.wait_for_selector("#rdr-run"); p2.wait_for_selector("#rdr-run")
        p1.wait_for_timeout(500)
        ok("CON-02 [R] dois inícios concorrentes resultam numa única tentativa aberta", len(abertas(p1)) == 1, abertas(p1))
        ok("CON-02 as duas abas mostram a mesma prova (mesma primeira questão)", p1.inner_text("#dq") == p2.inner_text("#dq"), (p1.inner_text("#dq")[:60], p2.inner_text("#dq")[:60]))
        # E5: tentativa nova é da revisão ativa (r2); o cabeçalho mostra a revisão gravada na própria tentativa
        e1 = p1.evaluate("k => JSON.parse(localStorage.getItem(k) || 'null')", KEY) or {}
        rb_aberta = [t.get("rb") for t in (((e1.get("data") or {}).get("desafios") or {}).get("rdr-nf") or {}).get("tentativas", {}).values() if "fim" not in t][:1]
        rb_aberta = rb_aberta[0] if rb_aberta else None
        ok("D-02 [N] a tentativa informa a revisão do banco (a gravada nela, que é a ativa)", rb_aberta is not None and rb_aberta == p1.evaluate("RDR.REVISAO_ATIVA") and ("banco " + rb_aberta) in p1.inner_text("#rdr-run .eyebrow"), (rb_aberta, p1.inner_text("#rdr-run .eyebrow")))
        c.close()

    rodar('CON-02', cenario_1)

    def cenario_1b():  # CON-02 com a gravação de A ainda não visível em B quando B obtém a trava
        c = b.new_context(); p1, trava = c.new_page(), c.new_page()
        p2 = c.new_page(); p2.add_init_script(PROPAGACAO_ATRASADA)
        p1.goto(_rr.URL + "#conquistas/rdr-nf"); p1.wait_for_selector("#rdr-desafio"); preparar(p1); p1.reload(); p1.wait_for_selector("#rdr-desafio")
        p2.goto(_rr.URL + "#conquistas/rdr-nf"); p2.wait_for_selector("#rdr-desafio")
        trava.goto(_rr.URL + "#sobre"); trava.wait_for_selector("#app")
        trava.evaluate("() => { window.__release = null; navigator.locks.request('rota-das-redes:progresso', () => new Promise(r => { window.__release = r; })); }")
        trava.wait_for_function("typeof window.__release === 'function'")
        p2.evaluate("window.__congelar()")
        p1.get_by_role("button", name="Iniciar o desafio final").click(); p2.get_by_role("button", name="Iniciar o desafio final").click()
        trava.evaluate("window.__release()")
        p2.wait_for_function("window.__secoes >= 1")
        ok("CON-02 [R] pré-condição: com a leitura anterior à gravação da primeira, a segunda aba gravou a sua própria tentativa (corrida reproduzida)",
           p2.evaluate("window.__gravouNaSecao") >= 1, p2.evaluate("[window.__secoes, window.__gravouNaSecao]"))
        # estado final: uma única aberta gravada, as duas abas na mesma tentativa (mesma questão e mesma ordem de alternativas)
        # os eventos retidos já foram entregues e o estado gravado deixou de mudar: só então se verifica o resultado
        p2.wait_for_function("window.__fila.length === 0")
        try:
            p1.wait_for_function("() => { const e = JSON.parse(localStorage.getItem('rota-das-redes:v2') || 'null'); const ts = (((e||{}).data||{}).desafios||{})['rdr-nf']; return !!ts && Object.values(ts.tentativas).filter(t => t.fim === undefined).length === 1; }", timeout=10000)
        except Exception:
            pass  # sem convergência: a asserção abaixo registra quantas abertas ficaram gravadas
        ab = abertas(p1)
        ok("CON-02 [R] (propagação atrasada) uma única tentativa aberta gravada", len(ab) == 1, ab)
        p1.wait_for_selector("#rdr-run"); p2.wait_for_selector("#rdr-run")
        expect(p2.locator("#dq")).to_have_text(p1.inner_text("#dq"), timeout=10000)
        ok("CON-02 [R] (propagação atrasada) as duas abas mostram a mesma questão e as mesmas alternativas",
           p1.inner_text("#dq") == p2.inner_text("#dq") and p1.inner_text("#rdr-run .opts") == p2.inner_text("#rdr-run .opts"),
           (p1.inner_text("#rdr-run .opts")[:80], p2.inner_text("#rdr-run .opts")[:80]))
        # responder na aba B grava na tentativa única (a que ficou), e a aba A vê a resposta
        p2.locator("#dq-o0").click(); p2.wait_for_function("() => document.querySelector('#dq-o0') && document.querySelector('#dq-o0').getAttribute('aria-pressed') === 'true'")
        p1.wait_for_function("() => { const e = JSON.parse(localStorage.getItem('rota-das-redes:v2')); const ts = e.data.desafios['rdr-nf'].tentativas; const a = Object.values(ts).filter(t => t.fim === undefined); return a.length === 1 && a[0].resp.some(x => x >= 0); }", timeout=10000)
        ok("CON-02 [R] (propagação atrasada) a resposta dada na segunda aba fica na tentativa única gravada", len(abertas(p1)) == 1 and abertas(p1) == ab, abertas(p1))
        for pg in (p1, p2):
            pg.reload(); pg.wait_for_selector("#rdr-desafio")
        ok("CON-02 [R] (propagação atrasada) após recarregar, as duas abas oferecem continuar a mesma tentativa (1 de 20 respondidas)",
           p1.get_by_role("button", name="Continuar a tentativa (1 de 20 respondidas)").count() == 1 and p2.get_by_role("button", name="Continuar a tentativa (1 de 20 respondidas)").count() == 1 and len(abertas(p1)) == 1)
        c.close()

    rodar('CON-02 propagação atrasada', cenario_1b)

    def inicio_concorrente(semente, reter):
        """dois inícios concorrentes; a aba 2 lê o estado anterior à gravação da aba 1 e recebe os eventos atrasados"""
        c = b.new_context(); p1, trava = c.new_page(), c.new_page()
        p2 = c.new_page(); p2.add_init_script(PROPAGACAO_ATRASADA)
        for pg in (p1, p2): pg.add_init_script(SEMENTE)
        p1.goto(_rr.URL + "#conquistas/rdr-nf"); p1.wait_for_selector("#rdr-desafio"); preparar(p1); p1.reload(); p1.wait_for_selector("#rdr-desafio")
        p2.goto(_rr.URL + "#conquistas/rdr-nf"); p2.wait_for_selector("#rdr-desafio")
        trava.goto(_rr.URL + "#sobre"); trava.wait_for_selector("#app")
        trava.evaluate("() => { window.__release = null; navigator.locks.request('rota-das-redes:progresso', () => new Promise(r => { window.__release = r; })); }")
        trava.wait_for_function("typeof window.__release === 'function'")
        if semente:
            for pg in (p1, p2): pg.evaluate("window.__semear(12345)")
        # a aba 1 inicia antes (ini menor): a tentativa unificada é sempre a dela, e a da aba 2 é a descartada
        p1.evaluate("window.__agoraFixo = Date.now()"); p2.evaluate("window.__agoraFixo = Date.now() + 1000")
        if reter: p2.evaluate("window.__reter = true")
        p2.evaluate("window.__congelar()")
        # ordem da trava determinística: a aba 2 só pede a trava depois que o pedido da aba 1 está na fila (Web Locks é FIFO)
        FILA = "n => navigator.locks.query().then(q => q.pending.filter(x => x.name === 'rota-das-redes:progresso').length >= n)"
        p1.get_by_role("button", name="Iniciar o desafio final").click(); trava.wait_for_function(FILA, arg=1)
        p2.get_by_role("button", name="Iniciar o desafio final").click(); trava.wait_for_function(FILA, arg=2)
        trava.evaluate("window.__release()")
        p2.wait_for_function("window.__secoes >= 1")
        for pg in (p1, p2): pg.evaluate("window.__agoraFixo = null")
        return c, p1, p2
    def tentativa_da_aba2(p2):
        v = p2.evaluate("window.__gravacaoNaSecao || null")
        ts = ((((json.loads(v) if v else {}).get("data") or {}).get("desafios") or {}).get("rdr-nf") or {}).get("tentativas") or {}
        return [k for k, t in ts.items() if "fim" not in t]

    def cenario_1c():  # M5: tentativas que começam pela mesma questão; nenhuma espera depois da entrega dos eventos
        c, p1, p2 = inicio_concorrente(True, False)
        p2.wait_for_function("window.__fila.length === 0"); p1.wait_for_selector("#rdr-run"); p2.wait_for_selector("#rdr-run")
        ok("CON-02 [R] (mesma primeira questão) pré-condição: as duas tentativas começaram pela mesma questão", p1.inner_text("#dq") == p2.inner_text("#dq"))
        ab = abertas(p1)
        ok("CON-02 [R] (mesma primeira questão) logo após receber os eventos, a aba 2 já mostra a tentativa gravada (mesmas alternativas da aba 1)",
           len(ab) == 1 and p1.inner_text("#rdr-run .opts") == p2.inner_text("#rdr-run .opts"), (ab, p1.inner_text("#rdr-run .opts")[:60], p2.inner_text("#rdr-run .opts")[:60]))
        # responder imediatamente na aba 2: a resposta vai para a tentativa única gravada, na alternativa exibida
        alvo = p2.locator("#dq-o0 span").nth(1).inner_text()
        p2.locator("#dq-o0").click()
        try: p1.wait_for_function("() => { const e = JSON.parse(localStorage.getItem('rota-das-redes:v2')); const a = Object.values(e.data.desafios['rdr-nf'].tentativas).filter(t => t.fim === undefined); return a.length === 1 && a[0].resp.some(x => x >= 0); }", timeout=10000)
        except Exception: pass
        e = p1.evaluate("k => JSON.parse(localStorage.getItem(k))", KEY); ts = e["data"]["desafios"]["rdr-nf"]["tentativas"]
        ab2 = [(k, t) for k, t in ts.items() if "fim" not in t]
        gravada = None
        if len(ab2) == 1 and ab2[0][1]["resp"][0] >= 0:
            gravada = p1.evaluate("([q, i]) => window.RDR_DESAFIOS ? (RDR.bancoRevisao('rdr-nf', null, 'r2').banco.find(x => x.id === q) || {}).opts[i] : null", [ab2[0][1]["ids"][0], ab2[0][1]["resp"][0]])
        ok("CON-02 [R] (mesma primeira questão) a resposta dada na aba 2 logo em seguida é gravada na tentativa única, na alternativa exibida", gravada == alvo, (gravada, alvo, [(k, t["resp"][:2]) for k, t in ab2]))
        c.close()
    rodar('CON-02 mesma primeira questão', cenario_1c)

    def cenario_1d():  # M5: a aba 2 responde antes de saber que a tentativa dela foi unificada (eventos ainda retidos)
        c, p1, p2 = inicio_concorrente(True, True)
        # a aba 1 recebe a gravação da aba 2 e regrava a tentativa unificada; a aba 2 ainda não sabe de nada
        p1.wait_for_function("() => { const e = JSON.parse(localStorage.getItem('rota-das-redes:v2') || 'null'); const ts = (((e||{}).data||{}).desafios||{})['rdr-nf']; return !!ts && Object.values(ts.tentativas).filter(t => t.fim === undefined).length === 1; }", timeout=10000)
        p1.wait_for_timeout(500); p2.wait_for_selector("#rdr-run")
        antes = abertas(p1); da2 = tentativa_da_aba2(p2)
        ok("CON-02 [R] (resposta antes do evento) pré-condição: a aba 2 gravou a sua própria tentativa, a unificada é a da aba 1, e a aba 2 ainda tem eventos retidos",
           len(da2) == 1 and len(antes) == 1 and da2 != antes and p2.evaluate("window.__fila.length") > 0, (da2, antes, p2.evaluate("window.__fila.length")))
        p2.locator("#dq-o0").click()
        p2.wait_for_function("() => !document.querySelector('#dq-o0') || document.querySelector('#dq-o0').disabled === false", timeout=10000); p2.wait_for_timeout(600)
        aviso = " ".join(x.inner_text() for x in p2.locator("#rdr-run [role=alert]").all())
        ok("CON-02 [R] (resposta antes do evento) a recusa é explícita na tela e diz que a resposta não foi registrada", "não foi registrada" in aviso, (aviso, p2.inner_text("#toasts")[:120]))
        e = p1.evaluate("k => JSON.parse(localStorage.getItem(k))", KEY); ts = e["data"]["desafios"]["rdr-nf"]["tentativas"]
        ok("CON-02 [K] (resposta antes do evento) nenhuma resposta foi gravada em nenhuma tentativa (nada atribuído à alternativa errada)",
           all(all(x == -1 for x in t["resp"]) for t in ts.values()) and len([t for t in ts.values() if "fim" not in t]) == 1, [(k, t["resp"][:3]) for k, t in ts.items()])
        ok("CON-02 [R] (resposta antes do evento) a aba 2 passa a mostrar a tentativa gravada (mesmas alternativas da aba 1)",
           p1.inner_text("#rdr-run .opts") == p2.inner_text("#rdr-run .opts"), (p1.inner_text("#rdr-run .opts")[:60], p2.inner_text("#rdr-run .opts")[:60]))
        p2.evaluate("window.__soltar()"); p2.wait_for_timeout(500)
        ok("CON-02 [K] (resposta antes do evento) depois dos eventos, continua uma única tentativa aberta, a mesma", abertas(p1) == antes and len(antes) == 1, (antes, abertas(p1)))
        c.close()
    rodar('CON-02 resposta antes do evento', cenario_1d)

    def cenario_2():  # reset em outra aba durante a tentativa (cobertura do caminho do desafio_test.py)
        c = b.new_context(); c.add_init_script(BLOCK); d1, d2 = c.new_page(), c.new_page()
        d1.goto(_rr.URL + "#conquistas/rdr-nf"); d1.wait_for_selector("#rdr-desafio"); preparar(d1); d1.reload(); d1.wait_for_selector("#rdr-desafio")
        d1.get_by_role("button", name="Iniciar o desafio final").click(); d1.wait_for_selector("#rdr-run")
        d1.evaluate("window.__blockStorage = true")
        d2.goto(_rr.URL + "#progresso"); d2.wait_for_selector("#meu-progresso")
        d2.get_by_text("Apagar meu progresso neste navegador").click(); d2.get_by_text("Clique de novo para confirmar").click()
        expect(d2.locator("#toasts")).to_contain_text("Progresso redefinido")
        d1.locator("#rdr-run .opt").first.click()
        expect(d1.locator("#app [role=alert]")).to_contain_text("outra aba")
        ok("reset [K] a resposta da aba desatualizada não é registrada e nada é recriado", not abertas(d2))
        c.close()

    rodar('reset em outra aba durante a tentativa (cobertura do caminho do desafio_test.py)', cenario_2)

    def cenario_3():  # TEC-01: falha de quota
        c = b.new_context(); c.add_init_script(QUOTA); q = c.new_page()
        start_quiz(q); q.evaluate("window.__quota = true"); q.evaluate("document.getElementById('toasts').replaceChildren()")
        answer_right(q); q.wait_for_timeout(700)
        ok("TEC-01 [R] sob quota, o cabeçalho mostra o saldo gravado (0 XP)", xp_header(q).startswith("0 "), xp_header(q))
        pill = q.locator(".fb .xpgain").inner_text().strip()
        ok("TEC-01 [R] sob quota, a resposta não anuncia +N XP", not pill.startswith("+"), pill)
        ok("TEC-01 sob quota, nenhum toast +N XP (já valia na baseline)", "+10 XP" not in q.locator("#toasts").inner_text(), q.locator("#toasts").inner_text())
        ok("TEC-01 [N] o XP ainda não salvo aparece à parte", "não salvo" in q.locator("#xp").inner_text(), q.locator("#xp").inner_text())
        ok("TEC-01 a correção da resposta continua visível (feedback educacional)", q.locator(".fb.ok").is_visible())
        q.evaluate("window.__quota = false"); q.locator("#next-q").click(); q.wait_for_selector(".opt:not([disabled])"); answer_right(q)
        q.wait_for_function("k => (JSON.parse(localStorage.getItem(k) || 'null') || {data:{gm:{xp:0}}}).data.gm.xp >= 20", arg=KEY, timeout=5000)
        expect(q.locator("#xp .xp-n")).to_have_text("%d XP" % stored_xp(q), timeout=3000)
        ok("TEC-01 quota liberada: o próximo salvamento grava tudo e o cabeçalho volta a coincidir com o gravado", "não salvo" not in q.locator("#xp").inner_text() and xp_header(q) == "%d XP" % stored_xp(q), (xp_header(q), stored_xp(q)))
        c.close()

    rodar('TEC-01: falha de quota', cenario_3)

    def cenario_4():  # TEC-01: gravação esperando a trava
        c = b.new_context(); w, tr = c.new_page(), c.new_page()
        start_quiz(w); answer_right(w); w.wait_for_function("k => !!localStorage.getItem(k)", arg=KEY)
        antes = stored_xp(w); expect(w.locator("#xp .xp-n")).to_have_text("%d XP" % antes, timeout=3000)
        tr.goto(_rr.URL + "#sobre"); tr.wait_for_selector("#app")
        tr.evaluate("() => { window.__release = null; navigator.locks.request('rota-das-redes:progresso', () => new Promise(r => { window.__release = r; })); }")
        tr.wait_for_function("typeof window.__release === 'function'")
        w.locator("#next-q").click(); w.wait_for_selector(".opt:not([disabled])"); answer_right(w); w.wait_for_timeout(500)
        ok("TEC-01 [R] com a gravação esperando a trava, o cabeçalho continua no saldo gravado", xp_header(w) == "%d XP" % antes, (xp_header(w), antes))
        tr.evaluate("window.__release()")
        w.wait_for_function("([k, x]) => JSON.parse(localStorage.getItem(k)).data.gm.xp > x", arg=[KEY, antes])
        expect(w.locator("#xp .xp-n")).to_have_text("%d XP" % stored_xp(w), timeout=3000)
        ok("TEC-01 depois de gravar, o cabeçalho mostra o novo saldo gravado", xp_header(w) == "%d XP" % stored_xp(w))
        c.close()

    rodar('TEC-01: gravação esperando a trava', cenario_4)

    def cenario_5():  # AD-G
        c = b.new_context(); c.add_init_script(SEM_LOCKS); s = c.new_page(); s.goto(_rr.URL + "#progresso"); s.wait_for_selector("#meu-progresso")
        ok("AD-G [N] sem Web Locks, Meu progresso informa a limitação", s.locator("#pg-sem-locks").count() == 1)
        c.close()
        c = b.new_context(); s = c.new_page(); s.goto(_rr.URL + "#progresso"); s.wait_for_selector("#meu-progresso")
        ok("AD-G com Web Locks, nenhum aviso", s.locator("#pg-sem-locks").count() == 0)
        c.close()
    rodar('AD-G', cenario_5)
    b.close()

print("\n%d verificacoes, %d falhas" % (n, bad))
import sys; sys.exit(1 if bad else 0)
