"""Persistencia do progresso no navegador (Playwright): dados corrompidos, versao futura,
armazenamento bloqueado ou cheio, duas abas, exportar/importar, apagar e rollback."""
import sys, os, json, tempfile; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
from playwright.sync_api import sync_playwright

n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)[:300]) if extra and not cond else ""))

V1, V2, BK = "rota-das-redes:v1", "rota-das-redes:v2", "rota-das-redes:backup:"
ESQUEMA = 4   # esquema de armazenamento atual (js/store.js, SCHEMA); o seguinte é tratado como futuro
TABS = ["trilha", "treinar", "labs", "recursos", "comandos", "pcap", "metodo", "sobre"]

def seed(pg, key, val):  # grava uma vez so (o init script roda de novo a cada navegacao)
    pg.add_init_script("try{if(!sessionStorage.getItem('__seeded:%s')){localStorage.setItem(%s,%s);sessionStorage.setItem('__seeded:%s','1')}}catch(e){}" % (key, json.dumps(key), json.dumps(val), key))

def new_page(b, v1=None, v2=None, init=None):
    ctx = b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:120]))
    if init: pg.add_init_script(init)
    if v1 is not None: seed(pg, V1, v1)
    if v2 is not None: seed(pg, V2, v2)
    pg.goto(_rr.URL + "#trilha"); pg.wait_for_selector(".hero h1"); return ctx, pg, errs

def raw(pg, k):
    return pg.evaluate("k=>{try{return localStorage.getItem(k)}catch(e){return '__ERRO__'}}", k)
def backups(pg):
    return pg.evaluate("p=>Object.keys(localStorage).filter(k=>k.startsWith(p))", BK)

def quiz_acertar(pg):
    """abre o Quiz, comeca e acerta a primeira pergunta (gera um save)"""
    pg.evaluate("location.hash='#treinar'"); pg.wait_for_selector("button.seg-btn:has-text('Quiz')")
    pg.click("button.seg-btn:has-text('Quiz')"); pg.wait_for_selector("text=Montar um quiz")
    pg.click("button.btn.primary:has-text('Começar')"); pg.wait_for_selector(".opt")
    quiz = pg.evaluate("window.QUIZ"); prompt = pg.inner_text("#qq"); want = [x for x in quiz if x["q"] == prompt][0]["opts"][0]
    pg.locator(".opt").get_by_text(want, exact=True).click()
    pg.wait_for_selector(".fb.ok")
    return pg.evaluate("window.QUIZ.find(x=>x.q===%s).id" % json.dumps(prompt))

def xp_text(pg): return pg.inner_text("#xp .xp-n") if pg.locator("#xp .xp-n").count() else ""
def pend_n(pg):  # XP pendente ("+N não salvo") exibido à parte no cabeçalho; 0 se não houver
    t = pg.inner_text("#xp .xp-pend") if pg.locator("#xp .xp-pend").count() else ""
    return int(t.split()[0].lstrip("+")) if t else 0

PROG = {"labs": {"lab1": True}, "tickets": {"t1": True}, "qh": {"q101": 1, "q102": 0}, "trlv": {"1": 5}, "pcapN": 2,
        "trainer": {"answered": 10, "correct": 7, "streak": 2, "best": 4}, "quiz": {"best": {"1": 80}}, "placement": None,
        "gm": {"xp": 340, "badges": {"first": "2026-11-20"}, "once": {"lab:lab1": 1}, "bestQuizStreak": 3, "redeemed": 0, "perfect": 0, "pcaps": 1, "days": 3, "lastDay": "2026-11-30", "dayStreak": 3, "bestDayStreak": 3, "sound": False}}
def prog(**kw):
    d = json.loads(json.dumps(PROG)); d.update(kw); return json.dumps(d)

CASES = {
 "json-invalido": '{"qh":', "null": "null", "array": "[]", "string": '"abc"', "numero": "42",
 "qh-string": json.dumps({"qh": "x"}), "qh-null": json.dumps({"qh": None}), "labs-array": json.dumps({"labs": [1, 2]}),
 "tickets-null": json.dumps({"tickets": None}), "gm-string": json.dumps({"gm": "x"}), "gm-xp-string": json.dumps({"gm": {"xp": "abc"}}),
 "gm-xp-negativo": json.dumps({"gm": {"xp": -500}}), "gm-xp-enorme": json.dumps({"gm": {"xp": 1e308}}),
 "trainer-null": json.dumps({"trainer": None}), "quiz-null": json.dumps({"quiz": None}), "pcapN-string": json.dumps({"pcapN": "9"}),
 "versao-futura-v1": json.dumps({"v": 99, "labs": {"lab1": True}, "novo": {"x": 1}}), "qh-ids-inexistentes": json.dumps({"qh": {"qXXXX": 1, "q101": 1}}),
 "proto": '{"labs":{"__proto__":true},"__proto__":{"polluted":1}}',
}

with sync_playwright() as p:
    b = _rr.launch(p)

    # ---------- 1. matriz de dados corrompidos ----------
    for name, val in CASES.items():
        ctx, pg, errs = new_page(b, v1=val)
        problemas = []
        for tab in TABS:
            before = len(errs); pg.evaluate("location.hash='#%s'" % tab); pg.wait_for_timeout(150)
            if len(errs) > before or pg.evaluate("document.body.innerText.trim().length<200"): problemas.append(tab)
            if "NaN" in pg.inner_text("body") or "undefined" in pg.inner_text("main"): problemas.append(tab + ":NaN/undefined")
        try: quiz_acertar(pg)
        except Exception as e: problemas.append("quiz:" + str(e)[:60])
        pg.evaluate("location.hash='#treinar'"); pg.wait_for_timeout(200)
        ok("corrompido (%s): todas as abas e uma ação de quiz funcionam, sem erro e sem NaN" % name, not problemas and not errs, (problemas, errs[:2]))
        env = raw(pg, V2)
        ok("corrompido (%s): o v2 gravado é um envelope válido" % name, env and json.loads(env)["schema"] == ESQUEMA and json.loads(env)["data"]["qh"] is not None)
        if name == "proto": ok("sem poluição de protótipo no navegador", pg.evaluate("({}).polluted===undefined"))
        ctx.close()

    # ---------- 2. o caso P1 da auditoria ----------
    ruim = '{"labs":{"lab1":true},"gm":{"xp":900},CORRUPTO'
    ctx, pg, errs = new_page(b, v1=ruim)
    quiz_acertar(pg); pg.evaluate("location.hash='#trilha'"); pg.wait_for_selector("#store-notice")
    bks = backups(pg)
    ok("P1: o texto original ilegível foi guardado em cópia", len(bks) == 1 and raw(pg, bks[0]) == ruim, bks)
    ok("P1: o v1 original NÃO foi sobrescrito", raw(pg, V1) == ruim)
    msg = pg.inner_text("#store-notice")
    ok("P4: o aviso fala em dado ilegível, não em 'navegador bloqueou'", "ilegíveis" in msg and "bloqueou" not in msg, msg)
    pg.evaluate("location.hash='#progresso'"); pg.wait_for_selector("#pg-backups")
    ok("P1: a cópia aparece em Meu progresso para baixar", pg.locator("#pg-backups li").count() == 1)
    ctx.close()

    # ---------- 3. falha ao guardar a cópia -> nada é gravado ----------
    negar = "(function(){var o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(String(k).indexOf('rota-das-redes:backup:')===0){var e=new Error('quota');e.name='QuotaExceededError';throw e}return o.apply(this,arguments)}})();"
    ctx, pg, errs = new_page(b, v1=ruim, init=negar)
    try: quiz_acertar(pg)
    except Exception as e: pass
    ok("sem cópia: nenhum dado foi gravado por cima", raw(pg, V1) == ruim and raw(pg, V2) is None, (raw(pg, V1), raw(pg, V2)))
    pg.evaluate("location.hash='#trilha'"); pg.wait_for_selector("#store-notice")
    ok("sem cópia: avisa e oferece baixar", "somente leitura" in pg.inner_text("#store-notice") or "não vou gravar" in pg.inner_text("#store-notice"), pg.inner_text("#store-notice"))
    ok("sem cópia: sem erros de página", not errs, errs)
    ctx.close()

    # ---------- 4. versão futura do esquema ----------
    fut = json.dumps({"app": "rota-das-redes", "schema": ESQUEMA + 1, "rev": 7, "epoch": "x", "data": json.loads(prog())})
    ctx, pg, errs = new_page(b, v2=fut)
    try: quiz_acertar(pg)
    except Exception: pass
    ok("esquema futuro: não gravou nem apagou nada", raw(pg, V2) == fut and raw(pg, V1) is None)
    pg.evaluate("location.hash='#trilha'"); pg.wait_for_selector("#store-notice")
    ok("esquema futuro: aviso de versão mais nova", "mais nova" in pg.inner_text("#store-notice"))
    ok("esquema futuro: mostra o progresso salvo (340 XP + o que a sessão ganhou só em memória)", int(xp_text(pg).split()[0]) >= 340, xp_text(pg))
    ctx.close()

    # ---------- 5. armazenamento bloqueado e cheio ----------
    bloq = "Object.defineProperty(window,'localStorage',{get:function(){throw new DOMException('x','SecurityError')}});"
    ctx, pg, errs = new_page(b, init=bloq)
    quiz_acertar(pg); pg.evaluate("location.hash='#trilha'"); pg.wait_for_selector("#store-notice")
    # rc.6 (TEC-01, aprovação 7.5): o saldo do cabeçalho é o GRAVADO (0, nada foi gravado); o XP ganho continua na tela como "não salvo".
    # Antes: exigia o XP em memória no próprio saldo, o que apresentava como confirmado um XP não gravado.
    ok("bloqueado: funciona em memória, avisa e não quebra", "bloqueou" in pg.inner_text("#store-notice") and not errs and xp_text(pg).startswith("0 ") and "não salvo" in pg.inner_text("#xp"), (errs, xp_text(pg), pg.inner_text("#xp")))
    pg.evaluate("location.hash='#progresso'"); pg.wait_for_selector("#meu-progresso")
    with pg.expect_download() as d: pg.click("text=Baixar meu progresso")
    dl = json.load(open(d.value.path()))
    ok("bloqueado: ainda dá para baixar o progresso da memória", dl["schema"] == ESQUEMA and dl["data"]["gm"]["xp"] > 0)
    # D-17: o XP "não salvo" exibido é exatamente o XP em memória (o do arquivo baixado); nada aparece como confirmado
    ok("bloqueado: XP não salvo = XP em memória; confirmado = 0", pend_n(pg) == dl["data"]["gm"]["xp"] and xp_text(pg).startswith("0 "), (pend_n(pg), dl["data"]["gm"]["xp"], xp_text(pg)))
    ctx.close()
    cheio = "(function(){var o=Storage.prototype.setItem;Storage.prototype.setItem=function(){var e=new Error('The quota has been exceeded.');e.name='QuotaExceededError';throw e}})();"
    ctx, pg, errs = new_page(b, init=cheio)
    quiz_acertar(pg); pg.evaluate("location.hash='#trilha'"); pg.wait_for_selector("#store-notice")
    # rc.6 (TEC-01, aprovação 7.5): mantém o XP na tela, como "não salvo"; o saldo gravado continua 0
    ok("cota excedida: avisa 'cheio', mantém XP na tela e não quebra", "cheio" in pg.inner_text("#store-notice") and not errs and xp_text(pg).startswith("0 ") and "não salvo" in pg.inner_text("#xp"), (pg.inner_text("#store-notice"), errs, pg.inner_text("#xp")))
    # D-17: o armazenamento confirma que nada foi gravado; o "não salvo" é o XP em memória; após recarregar, nada aparece como confirmado
    gravado = pg.evaluate("() => localStorage.getItem('rota-das-redes:v2')")
    pg.evaluate("location.hash='#progresso'"); pg.wait_for_selector("#meu-progresso")
    with pg.expect_download() as d: pg.click("text=Baixar meu progresso")
    mem = json.load(open(d.value.path()))["data"]["gm"]["xp"]
    ok("cota excedida: nada gravado; XP não salvo = XP em memória (%d)" % mem, gravado is None and mem > 0 and pend_n(pg) == mem, (gravado is None, mem, pend_n(pg)))
    pg.reload(); pg.wait_for_selector("#xp .xp-n")
    ok("cota excedida: após recarregar, o XP não gravado não aparece como confirmado nem como pendente", xp_text(pg).startswith("0 ") and pg.locator("#xp .xp-pend").count() == 0, pg.inner_text("#xp"))
    ctx.close()

    # ---------- 6. exportar e importar pela interface ----------
    ctx, pg, errs = new_page(b, v1=prog())
    pg.evaluate("location.hash='#progresso'"); pg.wait_for_selector("#meu-progresso")
    ok("Meu progresso mostra o resumo atual", "340 XP" in pg.inner_text("#meu-progresso") and "1 labs" in pg.inner_text("#meu-progresso"), pg.inner_text("#meu-progresso")[:120])
    with pg.expect_download() as d: pg.click("text=Baixar meu progresso")
    import shutil; arq = os.path.join(tempfile.mkdtemp(), 'progresso.json'); shutil.copy(d.value.path(), arq); dl = json.load(open(arq))
    ok("exporta: arquivo com app, esquema atual (4), verificação e dados", dl["app"] == "rota-das-redes" and dl["schema"] == ESQUEMA == 4 and dl["check"] and dl["data"]["gm"]["xp"] == 340 and dl["data"]["labs"] == {"lab1": True})
    ok("exporta: o nome do arquivo tem a data", d.value.suggested_filename.startswith("rota-das-redes-progresso-") and d.value.suggested_filename.endswith(".json"), d.value.suggested_filename)
    ctx.close()
    ctx, pg, errs = new_page(b)   # navegador novo e vazio
    pg.evaluate("location.hash='#progresso'"); pg.wait_for_selector("#pg-import-file", state="attached")
    pg.set_input_files("#pg-import-file", arq); pg.wait_for_selector("#pg-replace")
    ok("importa: prévia compara arquivo e estado atual", "340 XP" in pg.inner_text("#pg-preview") and "0 XP" in pg.inner_text("#pg-preview"), pg.inner_text("#pg-preview"))
    pg.click("#pg-replace"); pg.wait_for_timeout(300)
    ok("importa (substituir): XP e lab restaurados e gravados", xp_text(pg).startswith("340") and json.loads(raw(pg, V2))["data"]["labs"] == {"lab1": True}, xp_text(pg))
    pg.evaluate("location.hash='#progresso'"); pg.wait_for_selector("#pg-import-file", state="attached")
    pg.set_input_files("#pg-import-file", arq); pg.wait_for_selector("#pg-merge"); pg.click("#pg-merge"); pg.wait_for_timeout(300)
    ok("importa (combinar) repetido: XP não duplica", xp_text(pg).startswith("340") and json.loads(raw(pg, V2))["data"]["gm"]["xp"] == 340, xp_text(pg))
    ok("importa: houve cópia do estado anterior", len(backups(pg)) >= 1)
    # importações inválidas
    tmp = tempfile.mkdtemp()
    def invalido(nome, conteudo, esperado):
        f = os.path.join(tmp, nome); open(f, "w", encoding="utf-8").write(conteudo)
        pg.evaluate("location.hash='#progresso'"); pg.wait_for_selector("#pg-import-file", state="attached")
        pg.set_input_files("#pg-import-file", f); pg.wait_for_selector("#pg-preview [role=alert]")
        ok("importação inválida (%s): mensagem clara e nada alterado" % nome, esperado in pg.inner_text("#pg-preview") and json.loads(raw(pg, V2))["data"]["gm"]["xp"] == 340, pg.inner_text("#pg-preview"))
    invalido("texto.json", "isto não é json", "JSON válido")
    invalido("outro.json", json.dumps({"app": "outro", "schema": 2, "data": {}}), "não é um progresso")
    invalido("futuro.json", json.dumps({"app": "rota-das-redes", "schema": 9, "data": {}}), "mais nova")
    adult = json.loads(open(arq).read()); adult["data"]["gm"]["xp"] = 999999
    invalido("adulterado.json", json.dumps(adult), "corrompido")
    invalido("grande.json", "x" * (1024 * 1024 + 10), "grande demais")
    ok("importações inválidas: sem erro de página", not errs, errs)
    ctx.close()

    # ---------- 7. duas abas ----------
    ctx = b.new_context(viewport={"width": 1280, "height": 900}); errs = []
    A = ctx.new_page(); B = ctx.new_page()
    for pg_ in (A, B): pg_.on("pageerror", lambda e: errs.append(str(e)[:100]))
    A.goto(_rr.URL + "#trilha"); A.wait_for_selector(".hero h1"); B.goto(_rr.URL + "#trilha"); B.wait_for_selector(".hero h1")
    qa = quiz_acertar(A); qb = quiz_acertar(B)
    B.bring_to_front(); B.wait_for_timeout(400)
    st = json.loads(raw(A, V2))["data"]
    ok("duas abas: as respostas ficaram gravadas mesmo se a pergunta for a mesma", st["qh"].get(qa) == 1 and st["qh"].get(qb) == 1, (qa, qb, st["qh"]))
    ok("duas abas: sem erros", not errs, errs)
    A.bring_to_front(); A.wait_for_timeout(900)   # evento storage -> mescla -> re-renderiza
    xp_gravado = json.loads(raw(A, V2))["data"]["gm"]["xp"]
    ok("duas abas: a aba A absorveu o que a B gravou (XP exibido = XP gravado)", xp_text(A).startswith(str(xp_gravado)), (xp_text(A), xp_gravado))
    ok("duas abas: XP gravado não é a soma das duas abas (sem duplicação)", xp_gravado < 2 * 10 + 11 and xp_gravado >= 10, xp_gravado)
    ctx.close()

    # ---------- 8. apagar e rollback ----------
    ctx, pg, errs = new_page(b, v1=prog())
    quiz_acertar(pg)
    # O evento de quiz atualiza a interface enquanto a gravação aguarda o lock.
    pg.wait_for_function("key => Number(JSON.parse(localStorage.getItem(key))?.data.gm.xp) > 340", arg=V2)
    xpv = json.loads(raw(pg, V2))["data"]["gm"]["xp"]
    antigo = json.loads(raw(pg, V1))
    ok("rollback: o v1 (lido pelo site antigo) tem o XP ganho depois da migração", antigo["gm"]["xp"] == xpv and xpv > 340 and antigo["labs"] == {"lab1": True}, (antigo["gm"]["xp"], xpv))
    pg.evaluate("location.hash='#progresso'"); pg.wait_for_selector("text=Apagar meu progresso neste navegador")
    pg.click("text=Apagar meu progresso neste navegador"); pg.click("text=Clique de novo para confirmar"); pg.wait_for_timeout(300)
    ok("apagar: v2 e espelho v1 ficam vazios", json.loads(raw(pg, V2))["data"]["gm"]["xp"] == 0 and json.loads(raw(pg, V1))["gm"]["xp"] == 0)
    ok("apagar: uma cópia do progresso anterior foi guardada", any(json.loads(raw(pg, k)).get("data", json.loads(raw(pg, k)))["gm"]["xp"] == xpv for k in backups(pg)))
    ok("apagar: sem erros", not errs, errs)
    ctx.close()
    b.close()
print("\n%d verificacoes, %d falhas" % (n, bad))
sys.exit(1 if bad else 0)
