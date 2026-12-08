"""Histórico persistente e prévia local do relato na Central."""
import re
from playwright.sync_api import sync_playwright
import _rr

CHECKS = []

def ok(title, condition):
    CHECKS.append(bool(condition))
    print(("PASS " if condition else "FAIL ") + title)

def attempts(pg):
    return pg.evaluate("""() => {
      const p = JSON.parse(localStorage.getItem('rota-das-redes:v2') || 'null')?.data;
      return p?.noc['inc-ospf-filial']?.attempts || {};
    }""")

with sync_playwright() as p:
    b = _rr.launch(p)
    pg = b.new_page()
    requests = []
    pg.on("request", lambda req: requests.append(req.url))
    pg.goto(_rr.URL + "#noc")
    pg.locator(".noc-queue .noc-q").first.get_by_role("button", name="Atender", exact=True).click()
    pg.locator("#noc-cmd").wait_for()
    pg.get_by_role("button", name="Reportar problema", exact=True).click()
    pg.locator("#fb-desc").fill("Descrição fictícia de teste.")
    ok("PRIV-06: contexto começa desmarcado e fora da prévia", not pg.locator("#fb-ctx").is_checked() and "INC-4821" not in pg.locator("#fb-prev").input_value())
    pg.locator("#fb-ctx").check()
    ok("PRIV-06: contexto pode ser incluído voluntariamente na prévia", "INC-4821" in pg.locator("#fb-prev").input_value())
    ok("PRIV-06: URL externa sem descrição ou contexto", pg.locator("dialog a").get_attribute("href") == "https://github.com/miqueiaslandim/rota-das-redes/issues/new")
    ok("PRIV-06: preparar relato não acessa o GitHub", not any("github.com" in u for u in requests))
    pg.locator("dialog").get_by_role("button", name="Fechar", exact=True).click()
    pg.locator("#noc-tab-fech").click()
    pg.get_by_role("button", name=re.compile("Encerrar atendimento")).click()
    pg.get_by_role("button", name=re.compile("Confirmar: encerrar")).click()
    pg.locator(".noc-score").wait_for()
    saved = attempts(pg)
    ok("FUNC-01: fechamento grava uma tentativa com nota e rubrica atual", len(saved) == 1 and list(saved.values())[0]["rubric"] == 3)
    pg.goto(_rr.URL + "#progresso")
    pg.reload()
    pg.locator("#pg-ativ").wait_for()
    ok("FUNC-01: recarga mantém tentativa original", attempts(pg) == saved and bool(saved))
    ok("FUNC-01: progresso exibe rubrica atual e histórico", "Rubrica 3" in pg.locator("#app").inner_text() and "Histórico de atendimentos" in pg.locator("#app").inner_text())
    b.close()
print(f"{sum(CHECKS)}/{len(CHECKS)}")
raise SystemExit(0 if all(CHECKS) else 1)
