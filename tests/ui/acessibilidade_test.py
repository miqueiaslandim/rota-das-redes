"""Regressões de foco, teclado e regiões roláveis da auditoria da versão 0.6."""
import sys

from playwright.sync_api import sync_playwright

import _rr


results = []


def check(label, actual, expected):
    passed = actual == expected
    results.append(passed)
    print(f"{'PASS' if passed else 'FAIL'} {label} | atual={actual!r}, esperado={expected!r}")


def focus(page):
    return page.evaluate("document.activeElement.id || document.activeElement.textContent.trim()")


def cycle_tabs(page, route, label, first, second):
    page.goto(_rr.URL + route)
    group = page.get_by_role("tablist", name=label)
    first_tab = group.get_by_role("tab", name=first, exact=True)
    second_tab = group.get_by_role("tab", name=second, exact=True)
    first_tab.press("ArrowRight")
    check(label + " seta: aba selecionada e focada",
          (second_tab.get_attribute("aria-selected"), second_tab.evaluate("e => e === document.activeElement")),
          ("true", True))
    second_tab.press("Enter")
    check(label + " Enter mantém foco", second_tab.evaluate("e => e === document.activeElement"), True)
    check(label + " apenas uma aba na ordem de Tab", group.locator('[role=tab][tabindex="0"]').count(), 1)
    panel = page.get_by_role("tabpanel", name=second, exact=True)
    check(label + " painel nomeado pela aba", panel.count(), 1)
    page.keyboard.press("Tab")
    check(label + " Tab chega ao painel", page.evaluate("document.activeElement.getAttribute('role')"), "tabpanel")
    page.keyboard.press("Shift+Tab")
    check(label + " Shift+Tab volta à aba", second_tab.evaluate("e => e === document.activeElement"), True)
    second_tab.press("Home")
    check(label + " Home volta à primeira aba", first_tab.evaluate("e => e === document.activeElement"), True)


with sync_playwright() as p:
    browser = _rr.launch(p)
    for width in (320, 1440):
        page = browser.new_page(viewport={"width": width, "height": 900})
        page.goto(_rr.URL + "#pcap")
        page.keyboard.press("Tab")
        check(f"{width}px Tab inicial alcança link de salto",
              page.evaluate("document.activeElement.getAttribute('href')"), "#app")
        page.keyboard.press("Enter")
        page.wait_for_timeout(50)
        check(f"{width}px link de salto preserva a rota e o conteúdo",
              (page.evaluate("location.hash"), page.locator("#app h1").inner_text()),
              ("#pcap", "Analisador de captura (PCAP)"))
        check(f"{width}px link de salto concentra foco no conteúdo", focus(page), "app")
        check(f"{width}px conteúdo começa abaixo do cabeçalho fixo",
              page.evaluate("document.querySelector('#app').getBoundingClientRect().top >= "
                            "document.querySelector('.topbar').getBoundingClientRect().bottom - 1"), True)
        page.keyboard.press("Tab")
        check(f"{width}px Tab após o salto continua no conteúdo",
              page.evaluate("document.querySelector('#app').contains(document.activeElement)"), True)

        practice = page.locator("#tabs").get_by_role("button", name="Prática", exact=True)
        practice.press("Enter")
        page.locator("#app h1").get_by_text("Treinar", exact=True).wait_for()
        check(f"{width}px menu mantém foco ao ir à Prática",
              practice.evaluate("e => e === document.activeElement"), True)
        check(f"{width}px seleção do menu muda cor e fundo no mesmo instante",
              practice.evaluate("""e => getComputedStyle(e).transitionDuration
                  .split(',').every(duration => parseFloat(duration) === 0)"""), True)
        labs = page.locator(".subnav").get_by_role("link", name="Laboratórios", exact=True)
        labs.press("Enter")
        page.get_by_role("heading", name="Laboratórios guiados", exact=True).wait_for()
        check(f"{width}px submenu mantém foco e rota legada",
              (labs.evaluate("e => e === document.activeElement"), page.evaluate("location.hash")),
              (True, "#labs"))

        theme = page.locator(".aparencia summary")
        theme.press("Enter")
        page.keyboard.press("Tab")
        page.keyboard.press("Escape")
        check(f"{width}px Escape fecha Aparência e retorna foco",
              (page.locator(".aparencia").get_attribute("open"), theme.evaluate("e => e === document.activeElement")),
              (None, True))
        page.close()

    page = browser.new_page(viewport={"width": 390, "height": 900})
    cycle_tabs(page, "#ferramentas", "Calculadoras", "Calculadora IPv4", "VLSM")
    cycle_tabs(page, "#treinar", "Ferramentas de treino de Fundamentos", "Subnetting", "Calculadora")
    cycle_tabs(page, "#metodo", "Métodos de estudo", "Bundinha na Cadeira", "Fixação Ativa com IA")
    cycle_tabs(page, "#recursos", "Tipo de recurso", "Cursos gratuitos", "Provas Cisco")
    page.goto(_rr.URL + "#recursos/provas")
    page.reload()
    tables = page.locator(".prova .table-wrap")
    check("Provas Cisco: três tabelas presentes", tables.count(), 3)
    for table in tables.all():
        name = table.evaluate("(e) => e.closest('.prova').querySelector('h3').innerText")
        check(f"{name}: região rolável com entrada explícita na ordem de Tab",
              (table.get_attribute("role"), table.get_attribute("tabindex"),
               table.evaluate("e => !!(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby'))")),
              ("region", "0", True))
        table.focus()
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(250)
        check(f"{name}: rolagem pela seta", table.evaluate("e => e.scrollLeft > 0"), True)
    page.set_viewport_size({"width": 1440, "height": 900})
    page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    check("Tabelas sem rolagem não criam paradas de Tab",
          page.locator('.prova .table-wrap[tabindex="0"]').count(), 0)
    browser.close()

passed = sum(results)
print(f"{passed}/{len(results)} verificações passaram")
sys.exit(0 if all(results) else 1)
