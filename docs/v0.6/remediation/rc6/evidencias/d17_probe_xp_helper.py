# Prova (somente leitura, dados sintéticos): o helper xp() de tests/ui/ui2_test.py FALHA quando a gravação não ocorre.
# Extrai XP_GRAVADO_JS e xp() do próprio arquivo (sem reescrever) e os executa numa página com quota injetada.
import ast, sys
from playwright.sync_api import sync_playwright
src = open(sys.argv[1], encoding="utf-8").read(); tree = ast.parse(src); ns = {}
for node in tree.body:
    if (isinstance(node, ast.Assign) and any(getattr(t, "id", "") == "XP_GRAVADO_JS" for t in node.targets)) or (isinstance(node, ast.FunctionDef) and node.name == "xp"):
        exec(compile(ast.Module([node], []), "ui2_test.py", "exec"), ns)
QUOTA = "(function(){var o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(window.__q&&k==='rota-das-redes:v2'){var e=new Error('q');e.name='QuotaExceededError';throw e}return o.call(this,k,v)}})();"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    c = b.new_context(); c.add_init_script(QUOTA); pg = c.new_page(); pg.set_default_timeout(4000)
    pg.goto(sys.argv[2] + "#treinar"); pg.get_by_role("tab", name="Quiz", exact=True).click(); pg.get_by_role("button", name="Começar", exact=True).click(); pg.wait_for_selector("#qq")
    print("controle (gravação ok): xp() =", ns["xp"](pg))
    pg.evaluate("window.__q = true")
    q = pg.evaluate("p => QUIZ.find(x => x.q === p)", pg.locator("#qq").inner_text()); pg.locator(".opt").get_by_text(q["opts"][0], exact=True).click(); pg.wait_for_selector(".fb.ok")
    try:
        v = ns["xp"](pg); print("RESULTADO: xp() devolveu", v, "sem a gravação (helper fraco)"); rc = 1
    except Exception as e:
        print("RESULTADO: xp() falhou sem a gravação, como exigido:", type(e).__name__); rc = 0
    b.close(); sys.exit(rc)
