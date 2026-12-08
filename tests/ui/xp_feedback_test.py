"""QG-07: o feedback de XP corresponde ao que foi registrado.

Duas abas da mesma origem. A aba B fica sem receber o evento "storage" (simula a janela antes da
sincronização) enquanto a aba A apaga ou substitui o progresso. A atividade feita em B nessa janela
é descartada ao gravar (mudança de geração). B não pode anunciar "+N XP" para ela.
Controles: sem mudança de geração o XP aparece e é gravado; com a trava ocupada por outra aba
(gravação atrasada) o XP aparece depois de gravado; a recarga não duplica.
"""
import json

from playwright.sync_api import expect, sync_playwright

import _rr

KEY = "rota-das-redes:v2"
BLOCK = """
window.__blockStorage = false;
window.addEventListener('storage', function (e) { if (window.__blockStorage) e.stopImmediatePropagation(); }, true);
"""
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)) if extra and not cond else ""))

def stored_xp(page):
    return page.evaluate("k => { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ? v.data.gm.xp : null; }", KEY)

def start_quiz(page):
    page.goto(_rr.URL + "#treinar")
    page.get_by_role("tab", name="Quiz", exact=True).click()
    page.get_by_role("button", name="Começar", exact=True).click()
    page.wait_for_selector("#qq")

def answer_right(page):
    prompt = page.locator("#qq").inner_text()
    q = page.evaluate("p => QUIZ.find(x => x.q === p)", prompt)
    page.locator(".opt").get_by_text(q["opts"][0], exact=True).click()
    expect(page.locator(".fb.ok")).to_be_visible(timeout=5000)

def toasts(page):
    return page.locator("#toasts").inner_text()

with sync_playwright() as pw:
    browser = _rr.launch(pw)
    ctx = browser.new_context()
    ctx.add_init_script(BLOCK)
    a, b = ctx.new_page(), ctx.new_page()

    # ---------- controle: sem mudança de geração ----------
    start_quiz(b)
    answer_right(b)
    b.wait_for_function("k => (JSON.parse(localStorage.getItem(k) || 'null') || {data:{gm:{xp:0}}}).data.gm.xp > 0", arg=KEY)
    gained = stored_xp(b)
    expect(b.locator(".fb .xpgain")).to_have_text("+%d XP" % gained, timeout=3000)
    ok("controle: o XP exibido é o XP gravado", b.locator(".fb .xpgain").inner_text().strip() == "+%d XP" % gained)

    # ---------- reset em A, atividade em B antes da sincronização ----------
    a.goto(_rr.URL + "#progresso")
    b.locator("#next-q").click(); b.wait_for_selector(".opt:not([disabled])")
    b.evaluate("window.__blockStorage = true")
    a.get_by_text("Apagar meu progresso neste navegador").click()
    a.get_by_text("Clique de novo para confirmar").click()
    expect(a.locator("#toasts")).to_contain_text("Progresso redefinido")
    ok("reset gravado em A", stored_xp(a) == 0, stored_xp(a))
    b.evaluate("document.getElementById('toasts').replaceChildren()")
    answer_right(b)
    b.wait_for_timeout(600)
    ok("descartada: o progresso continua zerado", stored_xp(b) == 0, stored_xp(b))
    pill = b.locator(".fb .xpgain").inner_text().strip()
    ok("descartada: a resposta não anuncia +N XP", not pill.startswith("+"), pill)
    ok("descartada: nenhum toast de XP", "XP" not in toasts(b) or "não foi registrad" in toasts(b), toasts(b))
    ok("descartada: a aba avisa que a atividade não foi registrada", "não foi registrad" in (toasts(b) + " " + pill), (toasts(b), pill))
    ok("descartada: o saldo exibido é o gravado", b.locator("#xp .xp-n").inner_text().strip().startswith("0 "), b.locator("#xp .xp-n").inner_text())
    ok("descartada: a correção da resposta continua visível (feedback educacional)", b.locator(".fb.ok").is_visible())
    b.evaluate("window.__blockStorage = false")

    # ---------- gravação atrasada por outra aba segurando a trava ----------
    b.locator("#next-q").click(); b.wait_for_selector(".opt:not([disabled])")
    a.evaluate("""() => { window.__release = null; navigator.locks.request('rota-das-redes:progresso', () => new Promise(r => { window.__release = r; })); }""")
    a.wait_for_function("typeof window.__release === 'function'")
    before = stored_xp(b)
    b.evaluate("document.getElementById('toasts').replaceChildren()")
    answer_right(b)
    b.wait_for_timeout(500)
    pending = stored_xp(b) == before
    ok("atrasada: enquanto a gravação espera, a resposta não anuncia XP como registrado", not b.locator(".fb .xpgain").inner_text().strip().startswith("+"), b.locator(".fb .xpgain").inner_text())
    a.evaluate("window.__release()")
    b.wait_for_function("([k, x]) => JSON.parse(localStorage.getItem(k)).data.gm.xp > x", arg=[KEY, before])
    after = stored_xp(b)
    expect(b.locator(".fb .xpgain")).to_have_text("+%d XP" % (after - before), timeout=3000)
    ok("atrasada: a gravação esperou a trava e o XP aparece depois de gravado", pending and after > before, (pending, before, after))

    # ---------- recarga não duplica ----------
    b.reload(); b.wait_for_selector("#xp .xp-n")
    expect(b.locator("#xp .xp-n")).to_contain_text("%d XP" % after)
    ok("recarga: saldo igual ao gravado", stored_xp(b) == after, (stored_xp(b), after))
    browser.close()

print("\n%d verificacoes, %d falhas" % (n, bad))
import sys; sys.exit(1 if bad else 0)
