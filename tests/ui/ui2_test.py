import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
import json, sys
from playwright.sync_api import sync_playwright
URL = _rr.URL
errors = []; checks = []
PC = _rr.FIX_BASIC
def ok(name, cond, extra=""):
    checks.append((name, bool(cond), extra)); print(("PASS " if cond else "FAIL ") + name + (" :: " + str(extra)[:300] if (extra and not cond) else ""))
def watch(pg):
    pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    pg.on("console", lambda m: errors.append("console." + m.type + ": " + m.text) if m.type == "error" and "fonts.g" not in m.text and "net::ERR" not in m.text and "Failed to load resource" not in m.text else None)
# rc.6 (TEC-01; contrato aprovado em D-17): o cabeçalho mostra o XP CONFIRMADO, isto é, o efetivamente gravado. A gravação
# passa pela trava (assíncrona): a espera cobre só essa confirmação, e a asserção abaixo confronta o cabeçalho com o valor
# gravado (envelope v2 ou, antes da primeira gravação, o v1). A ausência de "não salvo" sozinha não basta.
# Se a gravação não ocorrer, o cabeçalho não alcança o valor esperado e a verificação falha.
XP_GRAVADO_JS = """() => { const v2 = localStorage.getItem('rota-das-redes:v2'); if (v2) return JSON.parse(v2).data.gm.xp;
  const v1 = localStorage.getItem('rota-das-redes:v1'); return v1 ? ((JSON.parse(v1).gm || {}).xp || 0) : 0; }"""
def xp(pg):
    pg.wait_for_function("() => { const h = document.querySelector('#xp .xp-n'); return !!h && !document.querySelector('#xp .xp-pend') && parseInt(h.textContent, 10) === (" + XP_GRAVADO_JS + ")(); }")
    shown, stored = int(pg.inner_text(".xp-n").split()[0]), pg.evaluate(XP_GRAVADO_JS)
    if shown != stored or pg.locator("#xp .xp-pend").count():
        raise AssertionError("XP do cabeçalho (%s) difere do gravado (%s) ou há XP pendente" % (shown, stored))
    return shown
def saved(pg):  # progresso gravado: envelope v2 ou, antes da primeira gravação, o v1 que será migrado
    v2 = pg.evaluate("localStorage.getItem('rota-das-redes:v2')")
    if v2: return json.loads(v2)["data"]
    d = json.loads(pg.evaluate("localStorage.getItem('rota-das-redes:v1')") or "{}"); d.setdefault("gm", {}).setdefault("once", {}); return d
def wait_pcap(pg, count):
    pg.wait_for_function("""count =>
      JSON.parse(localStorage.getItem('rota-das-redes:v2') || 'null')?.data.pcapN === count
    """, arg=count)
def new_station_keys(a, b): return sorted(k for k in b["gm"]["once"] if k.startswith("station:") and k not in a["gm"]["once"])
def click_opt(pg, text, scope=".opt"):
    for k in range(pg.locator(scope).count()):
        tt = pg.locator(scope).nth(k).inner_text().split("\n", 1)[-1].strip()
        if tt == text: pg.locator(scope).nth(k).click(); return True
    return False

with sync_playwright() as p:
    b = _rr.launch(p)
    ctx = b.new_context(viewport={"width": 1280, "height": 900}); pg = ctx.new_page(); watch(pg)
    pg.goto(URL); pg.wait_for_selector(".hero h1")
    quiz = pg.evaluate("window.QUIZ"); labs = pg.evaluate("window.LABS")

    # ---- créditos ----
    # 0.6: o PCAP fica no grupo Ferramentas (subnavegação); Recursos segue como aba própria
    ok("abas Recursos e Ferramentas", pg.locator("button.tab:has-text('Recursos')").count() == 1 and pg.locator("button.tab:has-text('Ferramentas')").count() == 1)
    LI = "https://www.linkedin.com/in/miqueias-landim-507817291"
    ok("byline no hero", "ideia de Miqueias Landim" in pg.inner_text(".byline") and pg.get_attribute(".byline a", "href") == LI)
    ok("rodapé com crédito", pg.get_attribute(".foot a", "href") == LI and "Miqueias Landim" in pg.inner_text(".foot"))
    ok("sem utm no link", all("utm_" not in (a.get_attribute("href") or "") for a in pg.locator("a").all()))
    ok("links externos com rel", all("noopener" in (a.get_attribute("rel") or "") for a in pg.locator("a[target=_blank]").all()))
    ok("faixa de XP inicial", "Nv 1" in pg.inner_text(".xp-in") and xp(pg) == 0)
    pg.goto(URL + "#conquistas"); pg.wait_for_selector(".conq")
    ok("conquistas listadas", pg.locator(".bd").count() == 16 and pg.locator(".bd.on").count() == 0)

    # ---- quiz com recompensa ----
    pg.goto(URL + "#treinar"); pg.click("button.seg-btn:has-text('Quiz')")
    pg.click("button.seg-btn:has-text('Fundamentos')"); pg.click(".seg-btn:text-is('5')"); pg.click("text=Começar")
    pg.wait_for_selector(".opt")
    def fb_wait(sel):
        # 0.6.0-rc.3 (QG-07): a etiqueta de XP só mostra "+N XP" depois da gravação confirmada
        pg.wait_for_selector(sel)
        pg.wait_for_function("() => { const e = document.querySelector('.fb .xpgain'); return !e || !/registrando/.test(e.textContent); }")
    def ans(correct):
        prompt = pg.inner_text("#qq"); item = [x for x in quiz if x["q"] == prompt][0]
        if correct: click_opt(pg, item["opts"][0])
        else: click_opt(pg, item["opts"][1])
        return item
    ans(True); fb_wait(".fb.ok")
    fb = pg.inner_text(".fb")
    ok("acerto mostra +10 XP e frase", fb.startswith("Correto.") and "+10 XP" in fb, fb)
    ok("XP sobe na faixa", xp(pg) == 10, pg.inner_text(".xp-in"))
    ok("opção certa destacada", pg.locator(".opt.right").count() == 1)
    pg.click("#next-q"); ans(True); fb_wait(".fb.ok")
    ok("segunda seguida +12 XP e chip", "+12 XP" in pg.inner_text(".fb") and "2 seguidas" in pg.inner_text(".fb"), pg.inner_text(".fb"))
    pg.click("#next-q"); ans(False); fb_wait(".fb.no")
    fbn = pg.inner_text(".fb")
    ok("erro: resposta correta + consolo + +2 XP", fbn.startswith("Resposta correta:") and "+2 XP" in fbn and len(fbn) > 60, fbn)
    ok("XP 10+12+2=24", xp(pg) == 24, pg.inner_text(".xp-in"))
    pg.click("#next-q"); ans(True); pg.click("#next-q"); ans(True)
    fb_wait(".fb.ok"); pg.click("#next-q")
    pg.wait_for_selector(".result")
    res = pg.inner_text(".result")
    ok("resultado 4/5 80% e 2 estrelas", "4/5" in res and "80%" in res and pg.locator(".result .stars svg.on").count() == 2, res)
    ok("resultado mostra XP e nível", "XP desta rodada" in res and "Nível" in res, res)
    ok("bônus 80% = +10", "bônus de conclusão de +10" in res, res)
    ok("revisão dos erros continua", pg.locator(".wlist li").count() == 1)
    # redenção
    pg.click("text=Refazer só as erradas"); pg.wait_for_selector(".opt")
    before = xp(pg); ans(True); fb_wait(".fb.ok")
    ok("redenção +20 XP", "+20 XP" in pg.inner_text(".fb") and "Redenção" in pg.inner_text(".fb") and xp(pg) == before + 20, pg.inner_text(".fb"))
    pg.click("#next-q"); pg.wait_for_selector(".result")
    pg.goto(URL + "#conquistas"); pg.wait_for_selector(".conq")
    names = [e.inner_text() for e in pg.locator(".bd.on b").all()]
    ok("medalhas conquistadas", "Primeiro acerto" in names and "Redenção" in names, names)
    # quiz perfeito
    pg.goto(URL + "#treinar"); pg.click("button.seg-btn:has-text('Quiz')")
    pg.click("text=Novo quiz")
    pg.click("button.seg-btn:has-text('Fundamentos')"); pg.click(".seg-btn:text-is('5')"); pg.click("text=Começar"); pg.wait_for_selector(".opt")
    for i in range(5):
        ans(True); fb_wait(".fb.ok"); pg.click("#next-q")
    pg.wait_for_selector(".result")
    ok("100%: 3 estrelas, bônus 40", pg.locator(".result .stars svg.on").count() == 3 and "+40" in pg.inner_text(".result"), pg.inner_text(".result"))
    ok("confete aparece", pg.locator(".confetti").count() >= 1)
    pg.goto(URL + "#conquistas"); pg.wait_for_selector(".conq")
    names = [e.inner_text() for e in pg.locator(".bd.on b").all()]
    ok("medalhas perfeito e sequência de 5", "Quiz perfeito" in names and "Sequência de 5" in names, names)
    ok("XP persiste no reload", (pg.reload(), pg.wait_for_selector(".xp-n"), xp(pg) > 100)[2], pg.inner_text(".xp-in"))
    ok("subiu de nível", "Nv 2" in pg.inner_text(".xp-in") or "Nv 3" in pg.inner_text(".xp-in"), pg.inner_text(".xp-in"))

    # ---- treino: XP e frase ----
    pg.goto(URL + "#treinar"); pg.wait_for_selector("#qp")
    x0 = xp(pg); q = pg.evaluate("window.__lastQ") if False else None
    pg.fill("#ans", "zzz"); pg.click("button:has-text('Verificar')"); fb_wait(".fb.no")
    ok("treino erro +1 XP e consolo", "+1 XP" in pg.inner_text(".fb") and xp(pg) == x0 + 1, pg.inner_text(".fb"))

    # ---- ticket: XP uma vez ----
    pg.click("button.seg-btn:has-text('Tickets')"); pg.click(".acc-h >> nth=0"); pg.wait_for_selector(".acc-b")
    tk = [x for x in pg.evaluate("window.TICKETS") if x["lv"] == 1][0]; x0 = xp(pg)
    click_opt(pg, tk["opts"][0], ".acc-b .opt"); fb_wait(".fb.ok")
    xt = xp(pg); ok("ticket +25 XP (mais 30 se a estação passar de 80%)", xt in (x0 + 25, x0 + 55), (x0, xt))
    pg.click("text=Tentar de novo"); click_opt(pg, tk["opts"][0], ".acc-b .opt"); fb_wait(".fb.ok")
    ok("ticket repetido não dá XP", xp(pg) == xt)
    # D-17: o valor confirmado sobrevive à recarga (cabeçalho = gravado = xt)
    pg.reload(); pg.wait_for_selector(".xp-n")
    ok("XP confirmado do ticket persiste após recarregar (cabeçalho = gravado)", xp(pg) == xt and pg.evaluate(XP_GRAVADO_JS) == xt, (xt, pg.evaluate(XP_GRAVADO_JS)))

    # ---- labs com diagrama ----
    pg.goto(URL + "#labs"); pg.wait_for_selector(".acc")
    all_ok = True; x0 = xp(pg)
    for l in labs:
        pg.click("#lh-" + l["id"]); pg.wait_for_selector("#lab-" + l["id"] + " svg.topo")
        svg = pg.locator("#lab-" + l["id"] + " svg.topo")
        txt = svg.text_content()
        if svg.count() != 1 or "undefined" in txt or "NaN" in svg.evaluate("e=>e.outerHTML"): all_ok = False; print("  problema topo", l["id"])
        if not pg.get_attribute("#lab-" + l["id"] + " svg.topo", "aria-label"): all_ok = False
        pg.locator("#lab-" + l["id"] + " .topofig").screenshot(path=_rr.shot(f"topo-{l['id']}.png"))
    ok("10 labs com diagrama, sem NaN/undefined e com aria-label", all_ok)
    lid = labs[0]["id"]; right = labs[0]["check"]["opts"][0] if "check" in labs[0] else None
    pg.click("#lh-" + lid); pg.wait_for_selector("#lc-" + lid + " .opt")
    def pick(text_ok):
        n = pg.locator("#lc-" + lid + " .opt").count()
        for k in range(n):
            t = pg.locator("#lc-" + lid + " .opt").nth(k).inner_text().split("\n", 1)[-1].strip()
            if (t == right) == text_ok:
                pg.locator("#lc-" + lid + " .opt").nth(k).click(); return
    x1 = xp(pg)
    pick(False); pg.wait_for_selector("#lc-" + lid + " .fb.no")
    ok("resposta errada no lab não dá XP nem conclui", xp(pg) == x1 and "Concluído" not in pg.inner_text("#lh-" + lid))
    pg.click("#lc-" + lid + " button:has-text('Responder de novo')"); pg.wait_for_selector("#lc-" + lid + " .opt:not([disabled])")
    pick(True); pg.wait_for_selector("#lc-" + lid + " .fb.ok")
    x2 = xp(pg); ok("lab concluído +40 XP (mais 30 se a estação passar de 80%)", x2 in (x1 + 40, x1 + 70), (x1, x2))
    pg.click("#lc-" + lid + " button:has-text('Responder de novo')"); pg.wait_for_selector("#lc-" + lid + " .opt:not([disabled])")
    pick(True); pg.wait_for_selector("#lc-" + lid + " .fb.ok")
    ok("lab refeito não repete XP", xp(pg) == x2)
    ok("ASCII como alternativa", pg.locator("#lab-" + labs[0]["id"] + " details pre").count() == 1)

    # ---- recursos ----
    pg.goto(URL + "#recursos"); pg.wait_for_selector(".rcard")
    ok("cursos listados", pg.locator(".rcard").count() >= 8)
    pg.click(".chipbtn:has-text('Com desconto')")
    t = pg.inner_text(".rgrid")
    ok("filtro desconto: Juniper e NetAcad, sem NIC", "Juniper" in t and "NetAcad" in t and "NIC.br" not in t, t[:200])
    # 0.6: filtros combináveis
    pg.click(".chipbtn:text-is('Profissional')"); t2 = pg.inner_text(".rgrid")
    ok("filtro desconto + Profissional: nenhum curso (Juniper e NetAcad são de outros níveis)", pg.locator(".rcard").count() == 0 and "Nenhum curso" in t2, t2[:200])
    pg.click(".chipbtn:text-is('Associado')")
    ok("filtro desconto + Associado: Juniper e NetAcad", pg.locator(".rcard").count() == 2, pg.locator(".rcard").count())
    ok("contagem anunciada", "2 de " in pg.inner_text(".fcount"))
    pg.click(".chipbtn:text-is('Voucher integral')")
    ok("voucher integral: nada inventado", pg.locator(".rcard").count() == 0 and "voucher integral" in pg.inner_text(".rgrid"))
    pg.click("button.linkbtn:has-text('Limpar filtros')")
    ok("limpar filtros volta a todos", pg.locator(".rcard").count() >= 8 and pg.locator(".linkbtn:has-text('Limpar filtros')").count() == 0)
    nic = pg.locator(".rcard:has-text('NIC.br')").first.inner_text()
    ok("NIC.br: certificado sim, voucher não confirmado", "Voucher não confirmado" in nic and "certificado" in nic.lower(), nic)
    ok("tag de verificação com data", "30/11/2026" in pg.inner_text(".rgrid"))
    # 0.6: guia de provas Cisco (link direto #recursos/provas)
    pg.goto(URL + "#recursos/provas"); pg.wait_for_selector(".prova")
    tp = pg.inner_text("#app")
    ok("guia de provas: três certificações, preços oficiais em US$ com data", pg.locator(".prova").count() == 3 and "US$ 300" in tp and "US$ 400" in tp and "US$ 1.600" in tp and "conferidas em" in tp and "R$" not in tp)
    ok("guia de provas: links só para cisco.com", all("cisco.com" in (a.get_attribute("href") or "") for a in pg.locator(".prova a[target=_blank]").all()))
    pg.goto(URL + "#recursos"); pg.wait_for_selector(".seg-btn")
    pg.click("button.seg-btn:has-text('Canais')"); pg.wait_for_selector(".rcard")
    t = pg.inner_text("#app")
    nm = pg.locator(".rcard h3").all_inner_texts()
    ok("canais: Gustavo Kalau 1º e Café com Redes 2º", nm[0].startswith("Gustavo Kalau") and nm[1].startswith("Café com Redes"), nm[:3])
    ok("canais PT e EN e podcasts", "Em português" in t and "Em inglês" in t and "Podcasts" in t and pg.locator(".rcard").count() >= 10, pg.locator(".rcard").count())
    pg.click("button.seg-btn:has-text('Simuladores')"); pg.wait_for_selector(".rcard")
    t = pg.inner_text("#app")
    ok("simuladores e ferramentas pedidos", all(k in t for k in ["EVE-NG", "PNETLab", "GNS3", "Packet Tracer", "Wireshark", "iperf"]), [k for k in ["EVE-NG", "PNETLab", "GNS3", "Packet Tracer", "Wireshark", "iperf"] if k not in t])
    ok("aviso de licença de imagens", "licença" in t)
    ok("marca orientação geral", "Orientação geral" in t)

    # ---- PCAP ----
    pg.goto(URL + "#pcap"); pg.wait_for_selector(".drop")
    ok("PCAP no grupo Ferramentas", pg.locator("button.tab[aria-current]").inner_text() == "Ferramentas" and pg.locator(".subnav a[aria-current]").inner_text() == "Analisador PCAP")
    x0 = xp(pg); s0 = saved(pg)
    pg.click("#pc-sample"); pg.wait_for_selector("#pc-result .finding")
    wait_pcap(pg, s0.get("pcapN", 0) + 1)
    r = pg.inner_text("#pc-result")
    ok("exemplo: retrans, scan, IP duplicado, recusadas", all(k in r for k in ["Retransmiss", "varredura", "mais de um MAC", "recusadas"]), r[:400])
    # Regra: o exemplo não dá o XP de captura (+30) nem conta para a medalha; ele vale para o progresso da estação
    # ("A captura de exemplo também vale"), então pode completar uma estação e render o bônus dela. Antes, o teste
    # exigia XP igual e falhava quando as perguntas sorteadas no quiz deixavam a estação "Serviços essenciais" a um
    # passo dos 80% (falha intermitente atribuída ao Firefox; reproduzida no Chromium).
    s1 = saved(pg); st1 = new_station_keys(s0, s1)
    ok("exemplo não dá o XP de captura nem conta para a medalha", "pcap" not in s1["gm"]["once"] and s1["gm"].get("pcaps", 0) == s0["gm"].get("pcaps", 0), s1["gm"])
    ok("exemplo: XP só muda pelo bônus de estação dominada", xp(pg) - x0 == 30 * len(st1), (x0, xp(pg), st1))
    x0 = xp(pg)
    ok("diagnóstico provável aparece primeiro", pg.locator("#pc-result .dx").count() >= 2 and pg.locator("#pc-result h2").nth(1).inner_text() == "Diagnóstico provável", pg.locator("#pc-result h2").all_inner_texts())
    d0 = pg.locator("#pc-result .dx").first.inner_text()
    ok("card: confiança, causa, por quê, passos", all(k in d0 for k in ["Confiança", "Causa provável", "Por que eu penso assim", "O que fazer, em ordem", "Hipótese principal"]), d0[:300])
    ok("passos numerados", pg.locator("#pc-result .dx ol.steps li").count() >= 3)
    pg.select_option("#pc-sym", "seg")
    ok("sintoma 'ataque' põe reconhecimento no topo", "Reconhecimento" in pg.locator("#pc-result .dx").first.inner_text() and "Combina com o sintoma" in pg.locator("#pc-result .dx").first.inner_text(), pg.locator("#pc-result .dx").first.inner_text()[:120])
    pg.select_option("#pc-sym", "semip")
    ok("sintoma sem relação mostra aviso", "Nenhum diagnóstico explica" in pg.inner_text("#pc-result"))
    pg.select_option("#pc-sym", "")
    ok("seção 'não enxerga' e evidências", "O que esta análise não enxerga" in pg.inner_text("#pc-result") and "Evidências detalhadas" in pg.inner_text("#pc-result"))
    ok("filtro do Wireshark copiável", pg.locator(".finding .codewrap").count() >= 3)
    s2 = saved(pg)
    pg.set_input_files("#pc-file", PC + "retrans.pcap"); pg.wait_for_selector("#pc-result h2:has-text('retrans.pcap')")
    wait_pcap(pg, s2["pcapN"] + 1)
    s3 = saved(pg); st3 = new_station_keys(s2, s3)
    ok("upload real +30 XP (mais 30 por estação que ele completar)", xp(pg) == x0 + 30 + 30 * len(st3) and "pcap" in s3["gm"]["once"], (x0, xp(pg), st3))
    x0 = xp(pg)
    ok("retransmissão detectada em arquivo", "Retransmiss" in pg.inner_text("#pc-result"))
    pg.set_input_files("#pc-file", PC + "scan.pcap"); pg.wait_for_selector("#pc-result h2:has-text('scan.pcap')")
    captures = s3["pcapN"] + 1
    wait_pcap(pg, captures)
    ok("segundo upload não repete XP", xp(pg) == x0)
    for f, key in [("loop.pcap", "loop"), ("synflood.pcap", "SYN"), ("clean.pcapng", None), ("truncated.pcap", "captura parcial não conta como atividade")]:
        pg.set_input_files("#pc-file", PC + f); pg.wait_for_selector(f"#pc-result h2:has-text('{f}')")
        ok("analisa " + f, pg.locator("[role=alert]").count() == 0 and (key is None or key.lower() in pg.inner_text("#pc-result").lower()), pg.inner_text("#pc-result")[:300])
        if f != "truncated.pcap":
            captures += 1
            wait_pcap(pg, captures)
    pg.set_input_files("#pc-file", PC + "garbage.pcap"); pg.wait_for_selector("[role=alert]")
    ok("arquivo inválido: erro claro", "Formato não reconhecido" in pg.inner_text("[role=alert]") or "pequeno" in pg.inner_text("[role=alert]"), pg.inner_text("[role=alert]"))
    pg.set_input_files("#pc-file", PC + "clean.pcap"); pg.wait_for_selector("#pc-result h2:has-text('clean.pcap')")
    wait_pcap(pg, captures + 1)
    ok("captura limpa: sem achados graves", pg.locator(".finding.alta").count() == 0, pg.inner_text("#pc-result")[:300])
    with pg.expect_download() as d: pg.click("text=Baixar relatório")
    ok("relatório baixa", d.value.suggested_filename == "relatorio-captura.txt")
    pg.goto(URL + "#conquistas"); pg.wait_for_selector(".conq")
    ok("medalha Caçador de pacotes", "Caçador de pacotes" in [e.inner_text() for e in pg.locator(".bd.on b").all()])

    # ---- sobre ----
    pg.goto(URL + "#sobre"); pg.wait_for_selector(".prose")
    t = pg.inner_text(".prose")
    ok("sobre: quem teve a ideia", "Quem teve a ideia" in t and "ideia de Miqueias Landim" in t and "Claude" in t)
    ok("sobre: link linkedin", pg.locator(f".prose a[href='{LI}']").count() >= 1)
    # privacidade sem afirmações absolutas (QG-06): distingue hospedagem, telemetria e limite dos testes
    ok("sobre: requisições HTTP normais e dados de conexão tratados pela hospedagem", "requisições HTTP normais" in t and "dados técnicos de acesso" in t)
    ok("sobre: sem telemetria própria e limite dos testes declarado", "telemetria própria" in t and "não é prova formal" in t)
    pg.goto(URL + "#pcap"); pg.wait_for_selector("#pc-file", state="attached")
    tp = pg.inner_text("main")
    ok("pcap: privacidade descreve o envio da captura, sem 'nada é enviado' genérico", "o site não envia a captura" in tp and "Nada é enviado para servidor nenhum" not in tp)
    # reset (0.6: em Meu progresso)
    pg.goto(URL + "#progresso"); pg.wait_for_selector("#meu-progresso")
    pg.click("text=Apagar meu progresso"); pg.click("text=Clique de novo")
    pg.wait_for_function("document.querySelector('#xp .xp-n').textContent.trim().startsWith('0 ')")
    ok("reset zera XP", xp(pg) == 0, pg.inner_text(".xp-in"))
    ok("sem erros desktop", not errors, errors)

    # ---- mobile ----
    # ---- cenário determinístico do caso acima: o exemplo completa a estação e rende só o bônus dela ----
    c3 = b.new_context(viewport={"width": 1280, "height": 900}); p3 = c3.new_page(); watch(p3)
    p3.goto(URL); p3.wait_for_selector(".hero h1")
    ids = p3.evaluate("() => { const st = window.LINES.flatMap(l => l.stations).find(s => s.id === 'f7'); return window.Progress.poolOf(st.skills, window.QUIZ).slice(0, 6).map(q => q.id); }")
    p3.evaluate("ids => { localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify({ qh: Object.fromEntries(ids.map(i => [i, 1])), gm: { xp: 100, once: {} } })); }", ids)
    p3.goto(URL + "#pcap"); p3.reload(); p3.wait_for_selector(".drop")
    ok("cenário: acertar todo o tópico (até 6 perguntas) deixa a estação em 75% sem captura", len(ids) >= 3 and xp(p3) == 100 and "station:f7" not in saved(p3)["gm"]["once"], (len(ids), xp(p3)))
    p3.click("#pc-sample"); p3.wait_for_selector("#pc-result .finding")
    wait_pcap(p3, 1)
    s_ex = saved(p3)
    ok("cenário: exemplo completa a estação e rende só o bônus dela (+30)", xp(p3) == 130 and "station:f7" in s_ex["gm"]["once"] and "pcap" not in s_ex["gm"]["once"], (xp(p3), s_ex["gm"]["once"]))
    ok("cenário: o aviso diz de onde veio o XP", "Estação dominada: Serviços essenciais" in p3.inner_text("#toasts"))
    p3.set_input_files("#pc-file", PC + "retrans.pcap"); p3.wait_for_selector("#pc-result h2:has-text('retrans.pcap')")
    wait_pcap(p3, 2)
    ok("cenário: depois, a primeira captura real dá +30 e a estação não repete", xp(p3) == 160, xp(p3))
    c3.close()

    ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2); m = ctx2.new_page(); watch(m)
    m.goto(URL); m.wait_for_selector(".hero h1")
    def noover(name):
        w = m.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        ok("mobile sem rolagem lateral em " + name, w[0] <= w[1], w)
    for tab in ["inicio", "trilha", "trilha/fundamentos", "recursos", "pcap", "labs", "sobre", "treinar", "ferramentas", "comandos", "progresso"]:
        m.goto(URL + "#" + tab); m.wait_for_selector("#app > *"); noover(tab)
    m.goto(URL + "#recursos"); m.wait_for_selector(".rcard"); m.screenshot(path=_rr.shot("mob-recursos.png"), full_page=False)
    for s in ["Canais", "Simuladores"]:
        m.click(f"button.seg-btn:has-text('{s}')"); m.wait_for_selector(".rcard"); noover("recursos/" + s)
    m.goto(URL + "#labs"); m.click(".acc-h >> nth=1"); m.wait_for_selector("svg.topo"); noover("labs aberto")
    m.screenshot(path=_rr.shot("mob-lab.png"))
    m.goto(URL + "#pcap"); m.click("#pc-sample"); m.wait_for_selector("#pc-result .finding"); noover("pcap resultado")
    m.screenshot(path=_rr.shot("mob-pcap.png"), full_page=True)
    m.goto(URL + "#treinar"); m.click("button.seg-btn:has-text('Quiz')"); m.click("text=Começar"); m.wait_for_selector(".opt")
    prompt = m.inner_text("#qq"); item = [x for x in quiz if x["q"] == prompt][0]; click_opt(m, item["opts"][0]); m.wait_for_selector(".fb.ok"); noover("quiz feedback")
    m.screenshot(path=_rr.shot("mob-quiz-ok.png"))
    ok("faixa de XP cabe no celular", m.locator(".xp-in").bounding_box()["width"] <= 390)
    ok("sem erros mobile", not errors, errors)

    # ---- escuro ----
    ctx3 = b.new_context(viewport={"width": 1280, "height": 900}, color_scheme="dark"); d = ctx3.new_page(); watch(d)
    d.goto(URL + "#pcap"); d.wait_for_selector(".drop"); d.click("#pc-sample"); d.wait_for_selector("#pc-result .finding")
    d.screenshot(path=_rr.shot("dark-pcap.png"), full_page=True)
    d.goto(URL + "#labs"); d.click(".acc-h >> nth=4"); d.wait_for_selector("svg.topo"); d.screenshot(path=_rr.shot("dark-lab.png"))
    d.goto(URL + "#recursos"); d.wait_for_selector(".rcard"); d.screenshot(path=_rr.shot("dark-recursos.png"))
    ok("sem erros escuro", not errors, errors)
    # movimento reduzido: sem confete
    ctx4 = b.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce"); r4 = ctx4.new_page(); watch(r4)
    r4.goto(URL + "#treinar"); r4.click("button.seg-btn:has-text('Quiz')"); r4.click("button.seg-btn:has-text('Fundamentos')"); r4.click(".seg-btn:text-is('5')"); r4.click("text=Começar"); r4.wait_for_selector(".opt")
    for i in range(5):
        prompt = r4.inner_text("#qq"); item = [x for x in quiz if x["q"] == prompt][0]; click_opt(r4, item["opts"][0]); r4.wait_for_selector(".fb.ok"); r4.click("#next-q")
    r4.wait_for_selector(".result"); ok("movimento reduzido: sem confete", r4.locator(".confetti").count() == 0)
    b.close()
bad = [c for c in checks if not c[1]]
print("\nErros de console/página:", errors if errors else "nenhum"); print(f"\n{len(checks)-len(bad)}/{len(checks)} checks ok")
sys.exit(1 if bad or errors else 0)
