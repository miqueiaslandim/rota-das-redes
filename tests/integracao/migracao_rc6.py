"""RC.6 · M1 · migração do esquema 3 (rc.5) para o 4, no navegador, com versões REAIS na mesma origem.

Uso: python3 tests/integracao/migracao_rc6.py <url-base> <dir-nova> <dir-rc5>
  ex.: python3 tests/integracao/migracao_rc6.py http://127.0.0.1:8950 rc6 rc5
Cada versão em <url-base>/<dir>/ (mesma origem = mesmo localStorage). Dados sintéticos: tests/fixtures/rc6/schema3-rc5.json
(gravado pelo Store literal da rc.5). Caminhos de interface normais: retomar e responder o desafio, Meu progresso, Baixar a
cópia, Apagar, Restaurar de arquivo.

  M1  a primeira gravação da versão nova cria a cópia bruta "antes-de-migrar" e grava o esquema 4; notas e aprovações iguais
  M2  Meu progresso lista a cópia; "Baixar" entrega exatamente o texto bruto anterior
  M3  uma aba da rc.5 aberta depois abre em somente leitura e não grava por cima
  M4  apagar na versão nova e restaurar pela cópia baixada devolve as aprovações (recuperação pela interface)
"""
import json, os, sys, pathlib
from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1].rstrip("/"); NOVA = sys.argv[2]; RC5 = sys.argv[3]
RAIZ = pathlib.Path(__file__).resolve().parents[2]
FX = json.loads((RAIZ / "tests" / "fixtures" / "rc6" / "schema3-rc5.json").read_text(encoding="utf-8"))
KEY = "rota-das-redes:v2"
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)[:300]) if extra and not cond else ""), flush=True)
def url(v, h=""): return BASE + "/" + v + "/index.html" + h
def env(pg): return pg.evaluate("k => JSON.parse(localStorage.getItem(k) || 'null')", KEY)
def bks(pg): return pg.evaluate("() => Object.keys(localStorage).filter(k => k.startsWith('rota-das-redes:backup:'))")
def tag(pg, rec):
    pg.goto(url(NOVA, "#conquistas/" + rec)); pg.reload(); pg.wait_for_selector("#rdr-desafio")
    return pg.locator("#rdr-desafio .tagc").first.inner_text().strip()

with sync_playwright() as p:
    kw = {"args": ["--no-sandbox"]}
    if os.environ.get("RR_CHROME_PATH"): kw["executable_path"] = os.environ["RR_CHROME_PATH"]
    b = p.chromium.launch(**kw)
    c = b.new_context(accept_downloads=True); pg = c.new_page()
    pg.goto(url(RC5, "#sobre")); pg.wait_for_selector("#app")
    pg.evaluate("ch => { localStorage.clear(); Object.entries(ch).forEach(([k, v]) => localStorage.setItem(k, v)); }", FX["chaves"])
    bruto = FX["chaves"][KEY]

    # ---------- M1 ----------
    ok("M1 pré-condição: envelope da rc.5 (esquema 3), sem cópias", env(pg)["schema"] == 3 and not bks(pg))
    ok("M1 NF aprovada antes da migração (rótulo da versão nova)", tag(pg, "rdr-nf") == "Desafio final aprovado", tag(pg, "rdr-nf"))
    ok("M1 abrir não grava nem copia", env(pg)["schema"] == 3 and not bks(pg), (env(pg)["schema"], bks(pg)))
    pg.goto(url(NOVA, "#conquistas/rdr-np")); pg.reload(); pg.wait_for_selector("#rdr-desafio")
    pg.get_by_role("button", name="Continuar a tentativa").click(); pg.wait_for_selector("#rdr-run")
    pg.locator("#rdr-run .opt").first.click(); expect(pg.locator("#rdr-run .opt.sel")).to_have_count(1)
    e = env(pg); copias = [k for k in bks(pg) if k.endswith("|antes-de-migrar")]
    ok("M1 a primeira gravação usa o esquema 4", e["schema"] == 4, e["schema"])
    ok("M1 cópia antes-de-migrar única e idêntica ao texto bruto anterior", len(copias) == 1 and pg.evaluate("k => localStorage.getItem(k)", copias[0]) == bruto, copias)
    tt = e["data"]["desafios"]["rdr-nf"]["tentativas"]
    ok("M1 6.2: legados consistentes com r1; inconsistentes indeterminados", tt["dsf-nf-aprov-0002"].get("rb") == "r1" and all(tt[k].get("rb") is None for k in ("dsf-nf-v11-0003", "dsf-nf-alheia-0004", "dsf-nf-curta-0005")), {k: v.get("rb") for k, v in tt.items()})
    ok("M1 NF continua aprovada depois da migração", tag(pg, "rdr-nf") == "Desafio final aprovado", tag(pg, "rdr-nf"))
    ok("M1 AN continua aprovada depois da migração", tag(pg, "rdr-an") == "Desafio final aprovado", tag(pg, "rdr-an"))
    pg.goto(url(NOVA, "#conquistas/rdr-nt")); pg.reload(); pg.wait_for_selector("#rdr-desafio")
    ok("M1 marca final do RDR-NT preservada (tentativa registrada e aprovada)", "aprovada" in pg.inner_text("#rdr-desafio") and e["data"]["noc"]["inc-ospf-filial"]["attempts"]["nt-ospf-final-0002"].get("rc") == "r1")

    # ---------- M2 ----------
    pg.goto(url(NOVA, "#progresso")); pg.reload(); pg.wait_for_selector("#meu-progresso")
    item = pg.locator("li", has_text="antes-de-migrar").first
    ok("M2 Meu progresso lista a cópia antes-de-migrar", item.count() == 1)
    with pg.expect_download() as d: item.get_by_role("button", name="Baixar").click()
    arq = d.value.path(); baixado = pathlib.Path(arq).read_text(encoding="utf-8")
    ok("M2 Baixar entrega exatamente o texto bruto anterior", baixado == bruto, len(baixado))

    # ---------- M3 ----------
    antes = pg.evaluate("k => localStorage.getItem(k)", KEY)
    old = c.new_page(); old.goto(url(RC5, "#progresso")); old.wait_for_selector("#meu-progresso")
    ok("M3 rc.5 avisa versão mais nova (somente leitura)", "versão mais nova" in old.inner_text("#meu-progresso"), old.inner_text("#meu-progresso")[:200])
    old.goto(url(RC5, "#treinar")); old.wait_for_selector("#app")
    old.evaluate("() => { try { localStorage.setItem('rota-das-redes:teste', '1'); } catch (e) {} }")
    old.goto(url(RC5, "#conquistas/rdr-np")); old.wait_for_selector("#rdr-desafio")
    botoes = old.get_by_role("button", name="Continuar a tentativa")
    if botoes.count():
        botoes.click(); old.wait_for_selector("#rdr-run"); old.locator("#rdr-run .opt").nth(1).click(); old.wait_for_timeout(600)
    ok("M3 a ação na rc.5 não grava por cima do esquema 4", pg.evaluate("k => localStorage.getItem(k)", KEY) == antes)
    old.close()

    # ---------- M4 ----------
    pg.goto(url(NOVA, "#progresso")); pg.reload(); pg.wait_for_selector("#meu-progresso")
    pg.get_by_text("Apagar meu progresso neste navegador").click(); pg.get_by_text("Clique de novo para confirmar").click()
    expect(pg.locator("#toasts")).to_contain_text("Progresso redefinido")
    ok("M4 depois de apagar, NF sem aprovação", tag(pg, "rdr-nf") != "Desafio final aprovado", tag(pg, "rdr-nf"))
    pg.goto(url(NOVA, "#progresso")); pg.reload(); pg.wait_for_selector("#meu-progresso")
    pg.set_input_files("#pg-import-file", arq)
    pg.locator("#pg-replace").click(); pg.wait_for_timeout(800)
    ok("M4 restaurar a cópia baixada devolve a aprovação NF", tag(pg, "rdr-nf") == "Desafio final aprovado", tag(pg, "rdr-nf"))
    ok("M4 e a do RDR-NT", (lambda: (pg.goto(url(NOVA, "#conquistas/rdr-nt")), pg.reload(), pg.wait_for_selector("#rdr-desafio"), "aprovada" in pg.inner_text("#rdr-desafio"))[-1])())
    b.close()

print("\n%d verificacoes, %d falhas" % (n, bad))
sys.exit(1 if bad else 0)
