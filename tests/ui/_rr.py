"""Ajudantes comuns dos testes de interface (Playwright, Python).

Variaveis de ambiente:
  RR_URL          endereco da pagina (padrao: file:// do index.html do repositorio)
  RR_BROWSER      chromium (padrao), firefox ou webkit
  RR_CHROME_PATH  executavel do navegador, se nao usar o instalado pelo Playwright
"""
import os, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
TESTS = ROOT / "tests"
OUT = TESTS / ".out"
OUT.mkdir(exist_ok=True)
FIX_BASIC = str(TESTS / "fixtures" / "pcap-basic") + "/"
FIX_SCEN = str(TESTS / "fixtures" / "pcap-scenarios") + "/"
URL = os.environ.get("RR_URL", (ROOT / "index.html").as_uri())
BROWSER = os.environ.get("RR_BROWSER", "chromium")


def launch(p):
    kw = {}
    path = os.environ.get("RR_CHROME_PATH")
    if path:
        kw["executable_path"] = path
    if BROWSER == "chromium":
        kw["args"] = ["--no-sandbox"]
    b = getattr(p, BROWSER).launch(**kw)
    # Os testes injetam o axe-core como script em linha. No pacote servido com a CSP estrita (script-src 'self'),
    # isso seria bloqueado; por isso os contextos ignoram a CSP por padrão. O csp_test.py pede bypass_csp=False
    # e é ele que verifica a CSP de verdade.
    nc, np_ = b.new_context, b.new_page
    def new_context(**k): k.setdefault("bypass_csp", True); return nc(**k)
    def new_page(**k): k.setdefault("bypass_csp", True); return np_(**k)
    b.new_context, b.new_page = new_context, new_page
    return b


def shot(name):
    return str(OUT / name)
