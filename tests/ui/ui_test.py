import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
import json, sys
from playwright.sync_api import sync_playwright

URL = _rr.URL
errors = []
checks = []

def ok(name, cond, extra=""):
    checks.append((name, bool(cond), extra))
    print(("PASS " if cond else "FAIL ") + name + (" :: " + str(extra) if (extra and not cond) else ""))

with sync_playwright() as p:
    b = _rr.launch(p)
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    pg.on("console", lambda m: errors.append("console." + m.type + ": " + m.text) if m.type == "error" and "fonts.g" not in m.text and "net::ERR" not in m.text and "Failed to load resource" not in m.text else None)
    pg.add_init_script("""
      (function(){
        var tick = setInterval(function(){
          if (window.Trainer && !window.Trainer.__wrapped) {
            var o = window.Trainer.make; window.Trainer.make = function(l, r){ var q = o(l, r); window.__lastQ = q; return q; };
            window.Trainer.__wrapped = true; clearInterval(tick);
          }
        }, 1);
      })();
    """)
    pg.goto(URL)
    pg.wait_for_selector(".hero h1")
    ok("início renderiza", pg.inner_text(".hero h1").startswith("Estude redes"))
    ok("início leva às quatro trilhas", pg.locator(".home-track").count() == 4)
    # 0.6: cada trilha tem a sua página; as 36 estações somam as quatro
    n_st = 0
    for slug in ["fundamentos", "ccna", "ccnp", "ccie"]:
        pg.goto(URL + "#trilha/" + slug); pg.wait_for_selector(".track-head h1")
        n_st += pg.locator(".station").count()
        ok("sem caixas de marcar nas estações (" + slug + ")", pg.locator("input[type=checkbox][id^=ck-]").count() == 0)
    ok("36 estações", n_st == 36, n_st)
    pg.goto(URL + "#trilha"); pg.wait_for_selector(".hero h1")
    ok("progresso começa em 0%", pg.inner_text(".prog-big strong") == "0%", pg.inner_text(".prog-big strong"))
    pg.goto(URL + "#trilha/fundamentos"); pg.wait_for_selector("#sh-f4")

    # estação: abrir (o progresso agora é automático)
    pg.click("#sh-f4")
    ok("painel abre", pg.locator("#p-f4").count() == 1)
    ok("painel mostra progresso 0%", "0%" in pg.inner_text("#p-f4 .sprog"))
    ok("estação mostra estudo e meta", "estude por aqui" in pg.inner_text("#p-f4").lower())
    # botão de estação -> treinar
    pg.click("button:has-text('Treino de subnetting')")
    pg.wait_for_selector(".qprompt")
    ok("vai para treinar", pg.evaluate("location.hash") == "#treinar")

    # treino: resposta certa
    q = pg.evaluate("window.__lastQ")
    ok("pergunta gerada", q and q["prompt"])
    if q["kind"] == "yesno":
        pg.click(f"button:has-text('{'Sim' if q['answer']=='sim' else 'Não'}')")
    else:
        pg.fill("#ans", q["answer"]); pg.press("#ans", "Enter")
    pg.wait_for_selector(".fb.ok")
    ok("acerto mostra feedback ok", True)
    ok("placar 1/1", "1/1" in pg.inner_text(".stats"), pg.inner_text(".stats"))
    pg.click("#next-q")
    q2 = pg.evaluate("window.__lastQ")
    # resposta errada
    if q2["kind"] == "yesno":
        pg.click(f"button:has-text('{'Não' if q2['answer']=='sim' else 'Sim'}')")
    else:
        pg.fill("#ans", "999.999"); pg.press("#ans", "Enter")
    pg.wait_for_selector(".fb.no")
    ok("erro mostra resposta", q2["answer"].replace("sim","Sim") in pg.inner_text(".fb.no") or q2["answer"] in pg.inner_text(".fb.no") or q2["answer"].capitalize() in pg.inner_text(".fb.no"))
    # níveis 2 e 3 geram perguntas sem erro de renderização
    for lv in ("Nível 2", "Nível 3"):
        if lv == "Nível 3": pg.click(".seg.lvl button:text-is('CCNA')")
        pg.click(f"button:has-text('{lv}')")
        for _ in range(12):
            qq = pg.evaluate("window.__lastQ")
            if qq["kind"] == "yesno":
                pg.click(f"button:has-text('{'Sim' if qq['answer']=='sim' else 'Não'}')")
            else:
                pg.fill("#ans", qq["answer"]); pg.press("#ans", "Enter")
            pg.wait_for_selector(".fb.ok")
            pg.click("#next-q")
    ok("níveis 2 e 3 respondem corretamente 24 sorteios", True)

    # calculadora
    pg.click("button.seg-btn:has-text('Calculadora')")
    pg.wait_for_selector("#calc-in")
    txt = pg.inner_text(".tbl")
    ok("calc 192.168.10.130/26 rede .128", "192.168.10.128" in txt and "192.168.10.191" in txt and "62" in txt, txt[:200])
    pg.fill("#calc-in", "10.0.0.1 255.0.255.0")
    ok("calc máscara inválida mostra erro", "não contígua" in pg.inner_text("[aria-live=polite]").lower() or "contígua" in pg.inner_text("[aria-live=polite]"))
    pg.fill("#calc-in", "10.0.0.0/24")
    pg.select_option("#split", "26")
    ok("calc divide /24 em 4 /26", "4 sub-redes /26" in pg.inner_text("[aria-live=polite]"), pg.inner_text("[aria-live=polite]")[-300:])

    # VLSM
    pg.click("button.seg-btn:has-text('VLSM')")
    pg.wait_for_selector("#vbase")
    vt = pg.inner_text(".tbl")
    ok("vlsm plano padrão", "10.20.0.0/24" in vt and "10.20.1.0/25" in vt and "10.20.1.128/26" in vt and "10.20.1.192/30" in vt and "10.20.1.196/30" in vt, vt)
    pg.fill("#vbase", "10.20.0.0/26")
    ok("vlsm erro quando um pedido é maior que a base", "mais hosts do que a rede base comporta" in pg.inner_text("[aria-live=polite]"), pg.inner_text("[aria-live=polite]")[:200])
    pg.fill("#vbase", "10.20.0.0/24")
    ok("vlsm erro quando a soma não cabe", "Não cabe" in pg.inner_text("[aria-live=polite]"), pg.inner_text("[aria-live=polite]")[:200])
    pg.fill("#vbase", "10.20.0.0/22")
    pg.click("text=Adicionar sub-rede")
    ok("vlsm adiciona linha", pg.locator(".vrow").count() == 6)

    # IPv6
    pg.click("button.seg-btn:has-text('IPv6')")
    pg.wait_for_selector("#v6a")
    t6 = pg.inner_text(".grid2")
    ok("ipv6 abrevia", "2001:db8::ff00:42:8329" in t6)
    ok("ipv6 eui64", "fe80::21a:2bff:fe3c:4d5e" in t6, t6)
    ok("ipv6 prefixo /48", "2001:db8:abcd::/48" in t6 and "65.536" in t6, t6)
    # notação "endereço/prefixo", como a maioria das pessoas escreve
    pg.fill("#v6a", "2001:DB8:0:0:0:0:0:1/64")
    ok("ipv6 aceita endereço com prefixo", "2001:db8::1/64" in pg.inner_text(".grid2"), pg.inner_text(".grid2")[:200])
    pg.fill("#v6p", "2001:db8:abcd:12::1/56")
    ok("ipv6 prefixo digitado com /56 ajusta o seletor", pg.input_value("#v6l") == "56" and "2001:db8:abcd::/56" in pg.inner_text(".grid2"), pg.input_value("#v6l"))
    pg.fill("#v6p", "2001:db8::/40")
    ok("ipv6 prefixo fora das opções explica o seletor", "vem do seletor" in pg.inner_text(".grid2"))

    # quiz
    pg.click("button.seg-btn:has-text('Quiz')")
    pg.wait_for_selector("text=Montar um quiz")
    pg.click(".seg.lvl button:text-is('CCNP')")
    pg.click("button.seg-btn:text-is('5')")
    pg.click("button.btn.primary:has-text('Começar')")
    pg.wait_for_selector(".opt")
    quiz = pg.evaluate("window.QUIZ")
    right = 0
    for i in range(5):
        prompt = pg.inner_text("#qq")
        item = [x for x in quiz if x["q"] == prompt][0]
        want = item["opts"][0]
        opt = pg.locator(".opt", has_text=want).first
        # em caso de textos sobrepostos escolhe exato
        for k in range(pg.locator(".opt").count()):
            tt = pg.locator(".opt").nth(k).inner_text().split("\n", 1)[-1].strip()
            if tt == want:
                if i < 4:
                    pg.locator(".opt").nth(k).click(); right += 1
                else:
                    # errar a última de propósito
                    wrong = (k + 1) % 4
                    pg.locator(".opt").nth(wrong).click()
                break
        pg.wait_for_selector(".fb")
        pg.click("#next-q")
    pg.wait_for_selector(".score")
    ok("quiz placar 4/5", pg.inner_text(".score") == "4/5", pg.inner_text(".score"))
    ok("quiz lista revisão", "Para revisar (1)" in pg.inner_text(".page"))
    pg.click("text=Refazer só as erradas")
    pg.wait_for_selector(".opt")
    ok("refazer erradas = 1 pergunta", "Pergunta 1 de 1" in pg.inner_text(".page"))

    # nivelamento
    pg.goto(URL + "#trilha"); pg.wait_for_selector(".hero h1")
    pg.click("text=Fazer o teste de nivelamento")
    pg.wait_for_selector(".opt")
    for i in range(12):
        prompt = pg.inner_text("#qq"); item = [x for x in quiz if x["q"] == prompt][0]
        for k in range(pg.locator(".opt").count()):
            tt = pg.locator(".opt").nth(k).inner_text().split("\n", 1)[-1].strip()
            if tt == item["opts"][0]:
                pg.locator(".opt").nth(k).click(); break
        pg.click("#next-q")
    pg.wait_for_selector(".rec")
    ok("nivelamento recomenda", "Use a Linha 3 como revisão" in pg.inner_text(".rec"), pg.inner_text(".rec"))

    # tickets
    pg.click("button.tab:has-text('Prática')"); pg.click(".subnav a:has-text('Quiz e treino')"); pg.wait_for_selector(".seg.lvl"); pg.click(".seg.lvl button:text-is('CCNA')"); pg.click("button.seg-btn:has-text('Tickets')")
    pg.click(".acc-h >> nth=0"); pg.wait_for_selector(".acc-b")
    tk = pg.evaluate("window.TICKETS")[0]
    for k in range(pg.locator(".acc-b .opt").count()):
        tt = pg.locator(".acc-b .opt").nth(k).inner_text().split("\n", 1)[-1].strip()
        if tt == tk["opts"][0]:
            pg.locator(".acc-b .opt").nth(k).click(); break
    pg.wait_for_selector(".fb.ok")
    ok("ticket resolvido mostra correção", "helper-address" in pg.inner_text(".acc-b"))

    # labs
    pg.click("button.tab:has-text('Prática')"); pg.click(".subnav a:has-text('Laboratórios')")
    pg.wait_for_selector("[id^=lh-]")  # cabecalho de lab (o seletor .acc-h tambem existe nos tickets e dava falso positivo)
    ok("10 labs", pg.locator("[id^=lh-]").count() == 10, pg.locator("[id^=lh-]").count())
    pg.click("#lh-lab4"); pg.wait_for_selector("#lab-lab4 .acc-b")
    ok("lab4 mostra config", "router-id 2.2.2.2" in pg.inner_text("#lab-lab4"))
    ok("lab sem caixa manual", pg.locator("#done-lab4").count() == 0)
    pg.wait_for_selector("#lc-lab4 .opt")
    for k in range(pg.locator("#lc-lab4 .opt").count()):
        if "show ip ospf interface brief" in pg.locator("#lc-lab4 .opt").nth(k).inner_text():
            pg.locator("#lc-lab4 .opt").nth(k).click(); break
    pg.wait_for_selector("#lc-lab4 .fb.ok")
    ok("lab concluído pela pergunta", "Concluído" in pg.inner_text("#lh-lab4"))
    pg.click("button.seg-btn:has-text('CCNP')")
    ok("filtro CCNP = 3 labs", pg.locator(".acc").count() == 3, pg.locator(".acc").count())

    # comandos
    pg.click("button.tab:has-text('Ferramentas')"); pg.click(".subnav a:has-text('Comandos')"); pg.wait_for_selector("#cq")
    total = pg.locator(".cmd").count()
    pg.fill("#cq", "ospf")
    ok("busca ospf filtra", 0 < pg.locator(".cmd").count() < total, (pg.locator(".cmd").count(), total))
    pg.fill("#cq", "zzzz")
    ok("busca sem resultado", "Nada encontrado" in pg.inner_text(".page"))

    # sobre
    pg.click("button.tab:has-text('Sobre')")
    pg.wait_for_selector(".prose")
    ok("sobre renderiza", "Compromissos do projeto" in pg.inner_text(".page"))

    # screenshots + overflow
    pg.goto(URL + "#trilha/ccna"); pg.wait_for_selector("#sh-c4")
    pg.click("#sh-c4")
    pg.screenshot(path=_rr.shot("desk-trilha.png"), full_page=False)
    ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    m = ctx2.new_page()
    m.on("pageerror", lambda e: errors.append("m pageerror: " + str(e)))
    m.goto(URL + "#trilha"); m.wait_for_selector(".hero h1")
    for tab in ["inicio", "trilha", "trilha/ccna", "treinar", "labs", "ferramentas", "comandos", "progresso", "sobre"]:
        m.goto(URL + "#" + tab); m.wait_for_selector("#app > *")
        if tab == "treinar": m.wait_for_selector(".qprompt")
        w = m.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        ok(f"mobile sem rolagem lateral em {tab}", w[0] <= w[1], w)
    m.goto(URL + "#trilha/ccna"); m.wait_for_selector("#sh-c1"); m.click("#sh-c1")
    m.screenshot(path=_rr.shot("mob-trilha.png"))
    m.goto(URL + "#treinar"); m.wait_for_selector(".qprompt"); m.click("button.seg-btn:has-text('Calculadora')")
    m.screenshot(path=_rr.shot("mob-calc.png"))
    # Escolha pelo menu para o smoke visual. A preferência do sistema é exercitada em tema_test.py.
    ctx3 = b.new_context(viewport={"width": 1280, "height": 900})
    d = ctx3.new_page(); d.goto(URL + "#trilha/ccnp"); d.wait_for_selector("#sh-e4"); d.click("#sh-e4")
    d.locator(".aparencia summary").click()
    d.locator("#ap-escuro").check()
    d.keyboard.press("Escape")
    d.screenshot(path=_rr.shot("dark-trilha.png"))
    bg = d.evaluate("getComputedStyle(document.body).backgroundColor")
    ok("tema escuro aplicado", bg == "rgb(12, 18, 25)" and d.locator("html").get_attribute("data-theme") == "dark", bg)
    b.close()

print("\nErros de console/página:", errors if errors else "nenhum")
fails = [c for c in checks if not c[1]]
print(f"\n{len(checks)-len(fails)}/{len(checks)} checks ok")
sys.exit(1 if (fails or errors) else 0)
