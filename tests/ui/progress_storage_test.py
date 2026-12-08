"""Regressões de persistência e XP pelo fluxo real em duas abas da mesma origem."""
import json

from playwright.sync_api import expect, sync_playwright

import _rr

KEY = "rota-das-redes:v2"

def progress(page):
    return page.evaluate("k => JSON.parse(localStorage.getItem(k)).data", KEY)

def open_lab(page, lab):
    page.goto(_rr.URL + "#labs")
    page.locator("#lh-" + lab).click()
    right = page.evaluate("id => LABS.find(x => x.id === id).check.opts[0]", lab)
    options = page.locator("#lc-" + lab + " .opt")
    for item in options.all():
        if item.inner_text().split("\n", 1)[-1].strip() == right:
            return item
    raise AssertionError("opção correta não renderizou")

with sync_playwright() as pw:
    browser = _rr.launch(pw)
    context = browser.new_context()
    a, b = context.new_page(), context.new_page()
    # As duas abas carregam a mesma revisão antes de acionar os dois créditos.
    a_pick, b_pick = open_lab(a, "lab1"), open_lab(b, "lab2")
    a_pick.click()
    b_pick.click()
    # M5 (AMB-2): antes da primeira gravação a chave não existe; o predicado antigo lançava TypeError e a espera era
    # rejeitada na hora (4 de 10 execuções). A exigência continua a mesma: 80 XP gravados.
    a.wait_for_function("k => { const v = localStorage.getItem(k); return v !== null && JSON.parse(v).data.gm.xp === 80; }", arg=KEY)
    assert progress(a)["gm"]["xpEvents"] == {"lab:lab1": 40, "lab:lab2": 40}
    print("PASS duas recompensas distintas convergem para 80 XP")

    page = context.new_page()
    page.goto(_rr.URL + "#progresso")
    payload = json.dumps({"app": "rota-das-redes", "schema": 2, "data": {"labs": {"lab3": True}, "gm": {"xp": 40}}})
    page.locator("#pg-import-file").set_input_files({"name": "progresso.json", "mimeType": "application/json", "buffer": payload.encode()})
    page.locator("#pg-replace").click()
    expect(page.locator("#toasts")).to_contain_text("Progresso restaurado.")
    expect(page.locator("#xp .xp-n")).to_have_text("40 XP")
    assert progress(page)["labs"] == {"lab3": True}
    b.reload()
    expect(b.locator("#xp .xp-n")).to_contain_text("40 XP")
    assert progress(b)["labs"] == {"lab3": True}
    print("PASS restauração por substituição é autoritativa e sobrevive à recarga")

    page.evaluate("""key => {
      const put = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k, v) {
        if (k === key) throw new DOMException('quota', 'QuotaExceededError');
        return put.call(this, k, v);
      };
    }""", KEY)
    page.get_by_text("Apagar meu progresso neste navegador").click()
    page.get_by_text("Clique de novo para confirmar").click()
    expect(page.locator("#toasts")).to_contain_text("O progresso anterior foi mantido")
    assert progress(page)["labs"] == {"lab3": True}
    expect(page.locator("#xp .xp-n")).to_contain_text("40 XP")
    print("PASS reset com erro informa a falha e conserva dados")
    page.reload()
    page.get_by_text("Apagar meu progresso neste navegador").click()
    page.get_by_text("Clique de novo para confirmar").click()
    expect(page.locator("#toasts")).to_contain_text("Progresso redefinido")
    expect(b.locator("#xp .xp-n")).to_contain_text("0 XP")
    assert progress(page)["labs"] == {}
    print("PASS reset persistido chega à outra aba")

    lab_pick = open_lab(context.new_page(), "lab1")
    b.goto(_rr.URL + "#treinar")
    b.get_by_role("tab", name="Quiz", exact=True).click()
    b.get_by_role("button", name="Começar", exact=True).click()
    prompt = b.locator("#qq").inner_text()
    question = b.evaluate("prompt => QUIZ.find(q => q.q === prompt)", prompt)
    choice = b.locator(".opt").get_by_text(question["opts"][0], exact=True)
    choice.scroll_into_view_if_needed()
    box = choice.bounding_box()
    b.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    b.mouse.down()
    lab_pick.evaluate("button => button.click()")
    expect(b.locator("#xp .xp-n")).to_have_text("40 XP")
    b.mouse.up()
    expect(b.locator(".fb.ok")).to_be_visible(timeout=5000)
    b.wait_for_function("k => { const v = localStorage.getItem(k); return v !== null && JSON.parse(v).data.gm.xp === 50; }", arg=KEY)
    assert progress(b)["qh"][question["id"]] == 1
    print("PASS resposta em andamento sobrevive à gravação da outra aba e os XP se somam")
    browser.close()
