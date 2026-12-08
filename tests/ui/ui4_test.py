import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
import json
from playwright.sync_api import sync_playwright
URL = _rr.URL
checks = []; errors = []
def ok(n, c, x=""):
    checks.append(bool(c)); print(("PASS " if c else "FAIL ") + n + (" :: " + str(x)[:300] if (x and not c) else ""))
GRUPO = "https://chat.whatsapp.com/ElkidNpopmK5wWNcgm2O0b"
with sync_playwright() as p:
    b = _rr.launch(p)
    # estado antigo (sem qh/trlv/pcapN) não pode quebrar
    c0 = b.new_context(viewport={"width": 1280, "height": 900})
    pg = c0.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL); pg.evaluate("""localStorage.setItem('rota-das-redes:v1', JSON.stringify({checks:{'f1:0':true},labs:{lab1:true},tickets:{},trainer:{answered:3,correct:2,streak:0,best:2},quiz:{best:{}},placement:null}))""")
    pg.goto(URL + "#trilha"); pg.reload(); pg.wait_for_selector(".hero h1")
    ok("estado antigo carrega sem erro", not errors, errors)
    ok("lab antigo concluído conta no progresso", "%" in pg.inner_text(".prog-big strong"))
    pg.evaluate("localStorage.clear()"); c0.close()

    ctx = b.new_context(viewport={"width": 390, "height": 844}); pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL + "#trilha/fundamentos"); pg.wait_for_selector(".track-head h1")
    quiz = pg.evaluate("window.QUIZ")
    ok("progresso inicial 0%", pg.inner_text(".prog-big strong") == "0%")
    # cartão da linha 1 destaca a página do Gustavo Kalau
    sp1 = pg.locator("#line-L1 .spine")
    ok("L1: caminho principal é a página do Kalau", sp1.locator("a[href='https://gustavokalau.com.br/redes-para-iniciantes/']").count() >= 1)
    ok("L1: lista 3 passos", sp1.locator("li").count() == 3)
    # estação f1: quiz pelo botão Praticar
    pg.click("#sh-f1")
    ok("estação f1 mostra curso específico", "Passo 01" in pg.inner_text("#p-f1"))
    pg.click("#p-f1 button:has-text('Praticar este tópico')")
    pg.wait_for_selector(".opt")
    n = 0
    while True:
        qtxt = pg.inner_text("#qq")
        q = [x for x in quiz if x["q"] == qtxt][0]
        for k in range(pg.locator(".opt").count()):
            if pg.locator(".opt").nth(k).inner_text().split("\n", 1)[-1].strip() == q["opts"][0]:
                pg.locator(".opt").nth(k).click(); break
        n += 1
        pg.click("#next-q")
        if pg.locator(".result").count(): break
    ok("quiz da estação respondido (" + str(n) + ")", n >= 4)
    txt = pg.inner_text(".rec")
    ok("resultado mostra antes/depois da estação", "antes" in txt and "agora" in txt, txt)
    ok("estação f1 dominada após acertar todas", "Dominada" in txt, txt)
    pg.click(".rec button:has-text('Voltar à estação')"); pg.wait_for_selector("#sh-f1")
    ok("volta para a página da trilha Fundamentos", pg.evaluate("location.hash") == "#trilha/fundamentos")
    ok("volta para a trilha com f1 aberta", pg.locator("#p-f1").count() == 1 and "100%" in pg.inner_text("#p-f1 .sprog"))
    ok("contador geral subiu", pg.inner_text(".prog-big strong") != "0%")
    ok("dot da estação vira done", pg.locator("#sh-f1 >> xpath=ancestor::article//span[contains(@class,'dot') and contains(@class,'done')]").count() == 1)
    pg.reload(); pg.wait_for_selector(".track-head h1")
    ok("progresso persiste no reload", pg.inner_text(".prog-big strong") != "0%")
    # subnetting: acertos do treino contam em f3
    pg.click("#sh-f3"); ok("f3 mostra parte do treino", "Subnetting treinado" in pg.inner_text("#p-f3"))
    # CCIE (0.6: página própria da trilha)
    pg.goto(URL + "#trilha/ccie"); pg.wait_for_selector("#line-L4")
    sp4 = pg.locator("#line-L4 .spine")
    ok("L4: convite ao grupo no link informado", sp4.locator(f"a[href='{GRUPO}']").count() == 1)
    ok("L4: link oficial de tópicos do lab", sp4.locator("a[href*='learningnetwork.cisco.com']").count() >= 1)
    pg.click("#sh-x1"); t = pg.inner_text("#p-x1").lower()
    ok("x1 cita exame/tópicos oficiais Cisco", "exames" in t and "tópicos" in t, t[:200])
    pg.goto(URL + "#treinar"); pg.wait_for_selector(".seg.lvl"); pg.click(".seg.lvl button:has-text('CCIE')")
    ok("Treinar CCIE tem convite (comunidade)", pg.locator(f".group-cta a[href='{GRUPO}']").count() == 1)
    ok("convite explica que o grupo CCIE fica dentro da comunidade", "dentro da comunidade" in pg.inner_text(".group-cta") and "CCIE" in pg.inner_text(".group-cta"))
    pg.click(".seg.lvl button:has-text('CCNA')")
    ok("Treinar CCNA não tem convite", pg.locator(".group-cta").count() == 0)
    pg.goto(URL + "#recursos"); pg.wait_for_selector(".rcard"); pg.click(".seg-btn:has-text('CCIE Enterprise')")
    ok("aba CCIE do Recursos com cards oficiais", pg.locator(".rcard").count() >= 11, pg.locator(".rcard").count())
    ok("aba CCIE: convite ao grupo", pg.locator(f".group-cta a[href='{GRUPO}']").count() == 1)
    hrefs = pg.evaluate("[...document.querySelectorAll('.rcard a')].map(a=>a.href)")
    ok("aba CCIE só com cisco.com/ciscopress/ciscolive/learningcontent", all(any(d in h for d in ['cisco.com','ciscopress.com','ciscolive.com','learningcontent.cisco.com','netacad.com']) for h in hrefs), [h for h in hrefs])
    pg.screenshot(path=_rr.shot("mob-recursos-ccie.png"), full_page=False)
    # analisador: arquivo do usuário e capturas geradas
    for fn, esperado in [("usuario-lentidao.pcap", "Servidor ou aplicação demora"), ("servidor-lento.pcapng", "Servidor ou aplicação demora"), ("rto.pcap", "Perda de pacotes"), ("janela-zero.pcap", "janela TCP")]:
        pg.goto(URL + "#pcap"); pg.wait_for_selector("#pc-file", state="attached")
        pg.set_input_files("#pc-file", _rr.FIX_SCEN + fn); pg.wait_for_selector(".dx, .diag, h2:has-text('Resumo')", timeout=8000); pg.wait_for_timeout(600)
        ok("PCAP " + fn + " analisado sem erro", "Não consegui" not in pg.inner_text(".page") and "Formato não reconhecido" not in pg.inner_text(".page"))
        ok("PCAP " + fn + " diagnostica: " + esperado, esperado.lower() in pg.inner_text(".page").lower(), pg.inner_text(".page")[-600:])
    pg.goto(URL + "#pcap"); pg.wait_for_selector("#pc-sample"); pg.click("#pc-sample"); pg.wait_for_timeout(800)
    ok("captura de exemplo embutida abre", "Resumo de" in pg.inner_text(".page"))
    ok("sem erros de página", not errors, errors)
print(f"{sum(checks)}/{len(checks)}")
