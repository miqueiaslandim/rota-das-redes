#!/usr/bin/env python3
"""Executa os testes de interface (Playwright). Uso: python3 tests/run-ui.py [filtro]
Variaveis: RR_URL, RR_BROWSER (chromium|firefox|webkit), RR_CHROME_PATH. Ver tests/ui/_rr.py."""
import os, subprocess, sys, pathlib, re, time
d = pathlib.Path(__file__).parent / "ui"
filtro = sys.argv[1] if len(sys.argv) > 1 else ""
arqs = sorted(p for p in d.glob("*_test.py") if filtro in p.name)
if not arqs:
    sys.exit("Nenhum teste de UI encontrado para o filtro: " + (filtro or "(todos)"))
falhas = 0
for p in arqs:
    t0 = time.time()
    r = subprocess.run([sys.executable, str(p)], capture_output=True, text=True, timeout=900)
    out = r.stdout + r.stderr
    ruins = [l for l in out.splitlines() if re.match(r"^(FAIL|Traceback|VIOL|ERRS)\b", l)]
    ok = r.returncode == 0 and not ruins
    print(("PASS " if ok else "FAIL ") + p.name + "  (%.0f s)" % (time.time() - t0))
    # verificações puladas (ex.: o navegador não permite simular algo) ficam visíveis, para conferência manual
    for l in out.splitlines():
        if l.startswith("SKIP"): print("  .. " + l)
    if not ok:
        falhas += 1
        if os.environ.get("GITHUB_ACTIONS") == "true":
            # Os testes usam fixtures sintéticas. Anote o arquivo e as primeiras falhas
            # para tornar o resultado consultável mesmo quando o download de logs falha.
            detalhes = [l.strip() for l in out.splitlines()
                        if re.search(r"(?:Error:|_test\.py[\x22'], line \d+|waiting for locator)", l)]
            resumo = " | ".join(detalhes[-5:] + [l for l in ruins if not l.startswith("Traceback")][:3])
            if not resumo:
                resumo = "status " + str(r.returncode)
            resumo = resumo.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
            print("::error title=" + p.name + "::" + resumo[:800])
        # todas as verificações que falharam (antes só as últimas 30 linhas apareciam, e a falha ficava fora delas)
        if ruins: print("\n".join("  >> " + l for l in ruins))
        print("\n".join(out.splitlines()[-30:]))
print("\n%d/%d arquivos de UI passaram" % (len(arqs) - falhas, len(arqs)))
sys.exit(1 if falhas else 0)
