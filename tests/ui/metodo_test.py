"""Aba Método: os dois métodos e o gerador de prompts da Fixação Ativa com IA.

Verifica:
  - Bundinha na Cadeira continua igual (9 passos, temporizador, semana-modelo) e abre por padrão;
  - Fixação Ativa: título, subtítulo, ciclo de 8 passos, níveis, cuidados, referências com DOI e o exemplo do autor idêntico;
  - gerador: campos vazios (erros, aria-invalid, foco), 100 combinações pela interface iguais ao gerador puro,
    aviso de cobertura e de dado real, edição e cópia, links sem envio de dados;
  - nada sai da página: nenhuma requisição de rede e nada do que foi digitado vai para o armazenamento do navegador;
  - acessibilidade (axe) nos estados vazio, com erro e gerado, claro e escuro; 320, 375 e 1280 px sem rolagem lateral.
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
from playwright.sync_api import sync_playwright

axe = open(str(_rr.ROOT / 'node_modules' / 'axe-core' / 'axe.min.js')).read()
import re as _re
# mesma instrumentação de rede do teste de privacidade do PCAP (fetch, XHR, beacon, WebSocket, Worker, Image...)
INSTR = _re.search(r'INSTR = """(.*?)"""', (_rr.ROOT / "tests" / "ui" / "privacy_test.py").read_text(encoding="utf-8"), _re.S).group(1)
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)[:300]) if extra and not cond else ""))

def axe_run(pg, label):
    r = pg.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})")
    v = [(x['id'], x['nodes'][0]['html'][:120]) for x in r['violations']]
    ok(label + ": axe sem violações", not v, v)

MARCA = "Zq7marcador"
QTDS = [5, 10, 12, 15, 20]
DIFS = ['basica', 'intermediaria', 'avancada', 'progressiva', 'adaptativa']
FOCOS = ['teoria', 'pratica', 'troubleshooting', 'comparacao', 'combinacao']

with sync_playwright() as p:
    b = _rr.launch(p)

    # ---------- desktop: conteúdo, gerador, cópia, privacidade ----------
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    if _rr.BROWSER == "chromium":
        ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    pg = ctx.new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script(INSTR)
    pg.goto(_rr.URL + "#metodo"); pg.wait_for_selector(".metodo-abas"); pg.wait_for_timeout(500)
    # depois que a página e as fontes carregaram, tudo o que sair daqui em diante conta; o navegador fica offline
    reqs = []; ctx.on("request", lambda r: reqs.append(r.method + " " + r.url))
    pg.evaluate("window.__net.length = 0"); ctx.set_offline(True)
    st0 = pg.evaluate("JSON.stringify(Object.keys(localStorage).sort())")

    ok("Bundinha abre por padrão", pg.get_attribute("#metodo-aba-bundinha", "aria-selected") == "true")
    ok("Bundinha: título preservado", pg.inner_text(".page-title") == "Método de estudo infalível")
    ok("Bundinha: 9 passos", pg.locator(".metodo-passos li").count() == 9)
    ok("Bundinha: temporizador 25:00", pg.inner_text(".metodo-tempo") == "25:00")
    ok("Bundinha: semana-modelo de 7 dias", pg.locator(".metodo-semana .card").count() == 7)
    ok("abas com papel de tabs", pg.locator('.metodo-abas [role="tab"]').count() == 2 and pg.get_attribute("#metodo-painel", "role") == "tabpanel")

    pg.focus("#metodo-aba-fixacao"); pg.keyboard.press("Enter"); pg.wait_for_selector("#fx-perfil")
    ok("teclado: Enter abre a Fixação Ativa", pg.get_attribute("#metodo-aba-fixacao", "aria-selected") == "true")
    txt = pg.inner_text("#metodo-painel")
    ok("título e subtítulo", pg.inner_text(".page-title") == "Método Fixação Ativa com IA" and "Você realmente aprendeu ou apenas reconhece o conteúdo?" in txt)
    ok("ciclo de 8 passos", pg.locator(".fx-ciclo li").count() == 8)
    ok("reconhecer, memorizar, compreender e aplicar", all(k + ":" in txt for k in ["Reconhecer", "Memorizar", "Compreender", "Aplicar"]))
    ok("estudo x avaliação explicados", "Sessão de estudo:" in txt and "Sessão de avaliação:" in txt)
    cuid = pg.inner_text(".fx-cuidados")
    ok("cuidados: erro da IA, dados da empresa, complemento, competência, voz e direção",
       all(k in cuid for k in ["A IA erra", "dados da empresa", "complementa", "Não comprova competência", "lugar reservado", "dirige"]))
    ok("não se apresenta como invenção nem infalível", "não foi testada em pesquisa e não é infalível" in txt and "Nada aqui foi inventado agora" in txt)
    ok("métodos complementares e lema", "Um completa o outro" in txt and "Sente para estudar. Pratique para compreender. Explique para descobrir se aprendeu. Revise para não esquecer." in txt)
    ok("sem nome de empresa do autor", "em uma multinacional" in pg.evaluate("Fixacao.EXEMPLO_AUTOR") and "numa multinacional" in txt)
    pg.click(".fx-refs summary")
    refs = pg.eval_on_selector_all(".fx-refs li a", "els => els.map(e => e.href)")
    ok("7 referências com link", len(refs) == 7 and all(h.startswith("https://") for h in refs), refs)
    ok("6 referências com DOI", sum(1 for h in refs if h.startswith("https://doi.org/10.")) == 6, refs)
    pg.click(".fx-det:not(.fx-refs) summary")
    ok("exemplo do autor idêntico ao do gerador", pg.inner_text(".fx-det:not(.fx-refs) pre.code") == pg.evaluate("Fixacao.EXEMPLO_AUTOR"))

    # links das IAs: só abrem o site, sem dados na URL
    ias = pg.eval_on_selector_all(".fx-ias a", "els => els.map(e => [e.textContent, e.getAttribute('href'), e.target, e.rel])")
    ok("links do ChatGPT, Gemini e Claude sem parâmetros", [i[1] for i in ias] == ["https://chatgpt.com/", "https://gemini.google.com/", "https://claude.ai/"], ias)
    ok("links em nova aba sem opener", all(i[2] == "_blank" and "noopener" in i[3] for i in ias))

    # campos vazios
    ok("antes de gerar: resultado escondido", not pg.is_visible("#fx-prompt"))
    pg.click('button:has-text("Gerar prompt")')
    erros = pg.eval_on_selector_all(".fx-erro:not([hidden])", "els => els.map(e => e.id)")
    ok("vazio: erro em perfil, objetivo e assuntos", sorted(erros) == ["fx-assuntos-erro", "fx-objetivo-erro", "fx-perfil-erro"], erros)
    ok("vazio: aria-invalid nos três campos", pg.locator('[aria-invalid="true"]').count() == 3)
    ok("vazio: foco vai para o primeiro campo com erro", pg.evaluate("document.activeElement.id") == "fx-perfil")
    ok("vazio: mensagem de status", pg.inner_text(".fx-status") == "Falta corrigir 3 campos.")
    ok("vazio: nenhum prompt gerado", not pg.is_visible("#fx-prompt"))

    # só espaços também é vazio; digitar limpa o erro do campo
    pg.fill("#fx-perfil", "   "); pg.fill("#fx-objetivo", "Passar no CCNA"); pg.fill("#fx-assuntos", "VLAN")
    ok("digitar limpa o erro do campo", pg.is_hidden("#fx-objetivo-erro"))
    pg.click('button:has-text("Gerar prompt")')
    ok("só espaços no perfil é recusado", pg.is_visible("#fx-perfil-erro") and not pg.is_visible("#fx-prompt"))

    # preenchido
    pg.fill("#fx-perfil", "Estudante de redes " + MARCA)
    pg.fill("#fx-assuntos", "VLANs e trunks\nSTP e RSTP\nOSPF em área única")
    pg.click('button:has-text("Gerar prompt")')
    ok("gerado: prompt visível", pg.is_visible("#fx-prompt"))
    ok("gerado: status", "Prompt gerado" in pg.inner_text(".fx-status"))
    ok("gerado: sem certificação, calibra pelo perfil", "Não informei certificações" in pg.input_value("#fx-prompt"))

    # 100 combinações pela interface = gerador puro
    difer = []
    i = 0
    for tipo in ["estudo", "avaliacao"]:
        for canal in ["voz", "texto"]:
            for dif in DIFS:
                for foco in FOCOS:
                    qtd = QTDS[i % 5]; i += 1
                    pg.check('input[name="fx-tipo"][value="%s"]' % tipo)
                    pg.check('input[name="fx-canal"][value="%s"]' % canal)
                    pg.select_option("#fx-qtd", str(qtd)); pg.select_option("#fx-dif", dif); pg.select_option("#fx-foco", foco)
                    pg.click('button:has-text("Gerar prompt")')
                    esperado = pg.evaluate("""o => Fixacao.gerar(o).texto""", {"tipo": tipo, "canal": canal, "qtd": qtd, "dif": dif, "foco": foco,
                        "perfil": "Estudante de redes " + MARCA, "cert": "", "objetivo": "Passar no CCNA", "assuntos": "VLANs e trunks\nSTP e RSTP\nOSPF em área única"})
                    if pg.input_value("#fx-prompt") != esperado: difer.append((tipo, canal, qtd, dif, foco))
    ok("100 combinações pela interface iguais ao gerador", not difer and i == 100, difer[:5])

    # aviso de cobertura e de dado real
    pg.select_option("#fx-qtd", "5")
    pg.fill("#fx-assuntos", "\n".join("Assunto %d" % k for k in range(1, 8)))
    pg.click('button:has-text("Gerar prompt")')
    ok("aviso: mais assuntos que perguntas", "7 assuntos para 5 perguntas" in pg.inner_text(".fx-avisos"))
    pg.fill("#fx-assuntos", "OSPF entre 10.1.1.1 e 10.1.1.2")
    pg.click('button:has-text("Gerar prompt")')
    ok("aviso: parece IP real", "endereço IP ou e-mail" in pg.inner_text(".fx-avisos"))
    pg.fill("#fx-assuntos", "VLANs e trunks\nSTP e RSTP")
    pg.click('button:has-text("Gerar prompt")')
    ok("sem avisos quando não há motivo", pg.inner_text(".fx-avisos").strip() == "")

    # edição e cópia
    pg.fill("#fx-prompt", pg.input_value("#fx-prompt") + "\nLinha editada à mão.")
    pg.click('button:has-text("Copiar prompt")'); pg.wait_for_timeout(250)
    ok("copiar responde", pg.locator('button:has-text("Copiado"), button:has-text("Selecione e copie")').count() == 1)
    if _rr.BROWSER == "chromium":
        clip = pg.evaluate("navigator.clipboard.readText()")
        ok("copia o texto editado", clip.endswith("Linha editada à mão.") and MARCA in clip, clip[-80:])
    else:
        print("SKIP leitura da área de transferência só no Chromium (conferir à mão)")

    # trocar de método e voltar mantém o que foi digitado (memória da aba)
    pg.click("#metodo-aba-bundinha"); pg.wait_for_selector(".metodo-passos")
    pg.click("#metodo-aba-fixacao"); pg.wait_for_selector("#fx-perfil")
    ok("voltar à Fixação mantém os campos e o prompt", MARCA in pg.input_value("#fx-perfil") and pg.input_value("#fx-prompt").endswith("Linha editada à mão."))

    # privacidade
    ok("nenhuma requisição de rede ao usar o método e o gerador", not reqs, reqs[:5])
    ok("nenhuma chamada fetch/XHR/beacon/WebSocket/Worker/Image", pg.evaluate("window.__net.length") == 0, pg.evaluate("window.__net"))
    dump = pg.evaluate("JSON.stringify(Object.entries(localStorage)) + JSON.stringify(Object.entries(sessionStorage))")
    ok("nada do que foi digitado vai para o armazenamento do navegador", MARCA not in dump)
    ok("nenhuma chave nova no armazenamento", pg.evaluate("JSON.stringify(Object.keys(localStorage).sort())") == st0)
    ctx.set_offline(False)
    pg.reload(); pg.wait_for_selector(".metodo-abas")
    pg.click("#metodo-aba-fixacao"); pg.wait_for_selector("#fx-perfil")
    ok("ao recarregar, os campos voltam vazios", pg.input_value("#fx-perfil") == "" and not pg.is_visible("#fx-prompt"))
    ok("sem erros de script", not errs, errs)
    ctx.close()

    # ---------- acessibilidade (página separada: o axe baixa as folhas de estilo e contaria como rede) ----------
    for tema in ["light", "dark"]:
        pg = b.new_page(viewport={"width": 1280, "height": 900}, color_scheme=tema)
        pg.goto(_rr.URL + "#metodo"); pg.wait_for_selector(".metodo-abas"); pg.add_script_tag(content=axe)
        axe_run(pg, tema + " Bundinha")
        pg.click("#metodo-aba-fixacao"); pg.wait_for_selector("#fx-perfil"); pg.click(".fx-refs summary"); pg.click(".fx-det:not(.fx-refs) summary")
        axe_run(pg, tema + " Fixação vazia")
        pg.click('button:has-text("Gerar prompt")'); axe_run(pg, tema + " Fixação com erros")
        pg.fill("#fx-perfil", "Estudante"); pg.fill("#fx-objetivo", "CCNA"); pg.fill("#fx-assuntos", "\n".join("A%d" % k for k in range(12)))
        pg.click('button:has-text("Gerar prompt")'); axe_run(pg, tema + " Fixação gerada com avisos")
        pg.close()

    # ---------- celular e tema escuro ----------
    for (w, hh, tema) in [(320, 640, "light"), (375, 800, "dark"), (390, 844, "light")]:
        tag = "%dpx %s" % (w, tema)
        pg = b.new_page(viewport={"width": w, "height": hh}, color_scheme=tema)
        e2 = []; pg.on("pageerror", lambda e: e2.append(str(e)))
        pg.goto(_rr.URL + "#metodo"); pg.wait_for_selector(".metodo-abas")
        tops = pg.eval_on_selector_all('.metodo-abas [role="tab"]', "els => els.map(e => Math.round(e.getBoundingClientRect().top))")
        ok(tag + ": as duas abas lado a lado", len(set(tops)) == 1, tops)
        ok(tag + ": Bundinha sem rolagem lateral", pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        pg.click("#metodo-aba-fixacao"); pg.wait_for_selector("#fx-perfil")
        pg.fill("#fx-perfil", "Técnico de suporte"); pg.fill("#fx-objetivo", "Entender roteamento"); pg.fill("#fx-assuntos", "Rotas estáticas\nOSPF")
        pg.click('button:has-text("Gerar prompt")')
        ok(tag + ": prompt gerado", pg.is_visible("#fx-prompt"))
        ok(tag + ": Fixação sem rolagem lateral", pg.evaluate("document.documentElement.scrollWidth <= innerWidth"),
           pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"))
        if w == 375:
            pg.add_script_tag(content=axe); axe_run(pg, tag + " gerado")
            pg.screenshot(path=_rr.shot("metodo-fixacao-375-escuro.png"), full_page=True)
        ok(tag + ": sem erros de script", not e2, e2)
        pg.close()
    b.close()

print("%d verificações, %d falhas" % (n, bad))
sys.exit(1 if bad else 0)
