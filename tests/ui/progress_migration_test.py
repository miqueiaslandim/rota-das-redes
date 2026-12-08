"""Preserva o registro de domínio e mostra a régua atual após carregar progresso legado."""
import json
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

import _rr

LEGACY = {
    "qh": {"q104": 1, "q112": 1},
    "trlv": {"2": 8},
    "gm": {"xp": 300, "once": {"station:f4": 1}},
}

with sync_playwright() as playwright:
    browser = _rr.launch(playwright)
    page = browser.new_page(viewport={"width": 390, "height": 850})
    page.set_default_timeout(4000)
    url = urlparse(_rr.URL)
    if url.scheme == "http":
        page.route("**/*", lambda route: (
            route.continue_() if urlparse(route.request.url).netloc == url.netloc else route.abort()
        ))
    page.add_init_script(
        """
        if (!sessionStorage.getItem('progress-migration-seeded')) {
          localStorage.setItem('rota-das-redes:v1', LEGACY);
          sessionStorage.setItem('progress-migration-seeded', '1');
        }
        """.replace("LEGACY", json.dumps(json.dumps(LEGACY)))
    )

    page.goto(_rr.URL + "#trilha/fundamentos")
    station = page.locator("#sh-f4")
    expect(station).to_contain_text("61%")
    expect(station).to_contain_text("Domínio registrado anteriormente")
    station.click()
    expect(page.locator("#p-f4")).to_contain_text("meta de quiz da beta 0.5.0-rc.2: 81%")

    page.goto(_rr.URL + "#progresso")
    expect(page.locator("#pg-trilhas + .pg-lines")).to_contain_text("1 estação com domínio registrado anteriormente")
    page.reload()
    expect(page.locator("#pg-trilhas + .pg-lines")).to_contain_text("1 estação com domínio registrado anteriormente")
    expect(page.locator("#xp")).to_contain_text("300")
    browser.close()

print("6/6 verificações · migração da estação, recarga e XP preservado")
