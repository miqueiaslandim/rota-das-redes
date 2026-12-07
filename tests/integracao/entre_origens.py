"""RC.6 · M5 · E7 · AD-D: transferência de progresso entre origens isoladas pelos 8 passos do adendo D. Dados sintéticos.

Origens de laboratório (loopback, nada publicado):
  A = http://127.0.0.1:8950 (laboratório de versões: /rc6 é a candidata, /rc5 é a rc.5 real)
  B = http://127.0.0.1:8007 (a candidata servida noutra porta: outra origem, outro armazenamento)
Uso: python3 tests/integracao/entre_origens.py [ORIGEM_A] [ORIGEM_B]

Passos (adendo D): 1 exportar na origem anterior; 2 conferir a integridade do arquivo; 3 abrir a versão de destino;
4 ver o resumo da importação; 5 escolher Combinar ou Substituir; 6 confirmar a persistência; 7 recarregar;
8 verificar evidências e reconhecimentos. Também: a origem B não vê nada de A antes da importação, e A não muda.
"""
import hashlib, json, os, sys
from playwright.sync_api import sync_playwright, expect

A = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8950").rstrip("/")
B = (sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8007").rstrip("/")
CHROME = os.environ.get("RR_CHROME_PATH")
KEY = "rota-das-redes:v2"
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)[:300]) if not cond else ""), flush=True)
def rodar(nome, fn):
    try: fn()
    except Exception as e: ok(nome + ": cenário interrompido", False, repr(e)[:300])

PREPARA = """(tents) => { const S = { labs: { lab1: true, lab2: true }, tickets: {}, qh: {}, trlv: { 1: 30, 2: 30 }, pcapN: 0, noc: {}, desafios: {},
    trainer: { answered: 40, correct: 40, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: { xp: 500, badges: {}, once: {} } };
  window.QUIZ.filter(q => q.lv === 1).forEach(q => S.qh[q.id] = 1); window.TICKETS.filter(t => t.lv === 1).forEach(t => S.tickets[t.id] = true);
  if (tents) S.desafios['rdr-nf'] = { tentativas: tents };
  localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S)); }"""
CHAVES = "() => Object.keys(localStorage).filter(k => k.indexOf('rota-das-redes') === 0).sort()"
TUDO = "() => Object.fromEntries(Object.keys(localStorage).filter(k => k.indexOf('rota-das-redes') === 0).sort().map(k => [k, localStorage.getItem(k)]))"
def envelope(pg): return pg.evaluate("k => JSON.parse(localStorage.getItem(k) || 'null')", KEY)
def tents(pg):
    e = envelope(pg) or {}
    return (((e.get("data") or {}).get("desafios") or {}).get("rdr-nf") or {}).get("tentativas") or {}
def xp(pg): return ((envelope(pg) or {}).get("data") or {}).get("gm", {}).get("xp")
def rdr(pg, base):
    pg.goto(base + "#conquistas/rdr-nf"); pg.reload(); pg.wait_for_selector("#rdr-desafio"); return pg.inner_text("#rdr-desafio")
def exportar(pg, base):
    pg.goto(base + "#progresso"); pg.wait_for_selector("#meu-progresso")
    with pg.expect_download() as dl: pg.get_by_role("button", name="Baixar meu progresso").click()
    caminho = dl.value.path(); bruto = open(caminho, "rb").read()
    return caminho, bruto
def importar(pg, base, caminho, modo):
    pg.goto(base + "#progresso"); pg.wait_for_selector("#meu-progresso")
    pg.set_input_files("#pg-import-file", caminho); pg.wait_for_selector("#pg-" + modo)
    resumo = pg.inner_text("#pg-preview")
    pg.locator("#pg-" + modo).click()
    expect(pg.locator("#toasts")).to_contain_text("Progresso combinado" if modo == "merge" else "Progresso restaurado")
    return resumo

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME) if CHROME else pw.chromium.launch()
    def ids(pg, primeiro):
        todos = pg.evaluate("() => window.RDR_DESAFIOS['rdr-nf'].banco.map(q => q.id)")
        return [primeiro] + [i for i in todos if i != primeiro]

    def rc6_para_rc6():
        c = b.new_context(accept_downloads=True); pa = c.new_page()
        pa.goto(A + "/rc6/index.html#sobre"); pa.wait_for_selector("#app")
        I = ids(pa, "dnf15")
        pa.evaluate(PREPARA, {
            "dsf-ao-r1-enc": {"v": "1.2", "rb": "r1", "ids": I, "resp": [0] * 17 + [1] * 3, "at": [1] * 20, "ini": 1, "fim": 2},
            "dsf-ao-r2-enc": {"v": "1.2", "rb": "r2", "ids": I, "resp": [0] * 20, "at": [1] * 20, "ini": 3, "fim": 4},
            "dsf-ao-r1-aberta": {"v": "1.2", "rb": "r1", "ids": I, "resp": [0, 1] + [-1] * 18, "at": [5, 5] + [0] * 18, "ini": 5}})
        hist_a = rdr(pa, A + "/rc6/index.html")
        SEMENTE = ["dsf-ao-r1-aberta", "dsf-ao-r1-enc", "dsf-ao-r2-enc"]
        # passo 1: exportar na origem anterior
        caminho, bruto = exportar(pa, A + "/rc6/index.html")
        arq = json.loads(bruto.decode("utf-8")); tudo_a0 = pa.evaluate(TUDO)  # estado de A depois da exportação, antes de tudo em B
        # passo 2: integridade do arquivo (formato, verificação interna e hash registrado)
        ok("AD-D passo 2 · o arquivo exportado é um progresso do esquema 4 com verificação e as três tentativas", arq.get("schema") == 4 and isinstance(arq.get("check"), str) and sorted(((arq.get("data") or {}).get("desafios") or {}).get("rdr-nf", {}).get("tentativas", {})) == SEMENTE, list(arq.keys()))
        xp_a = arq["data"]["gm"]["xp"]
        print("SHA-256 do arquivo exportado (rc.6, origem A):", hashlib.sha256(bruto).hexdigest())
        # passo 3: abrir a versão de destino (outra origem: armazenamento separado)
        pb = c.new_page(); pb.goto(B + "/index.html#sobre"); pb.wait_for_selector("#app")
        ok("AD-D isolamento · a origem B não enxerga o progresso da origem A antes da importação", pb.evaluate(CHAVES) in ([], ["rota-das-redes:ultima"]) and tents(pb) == {}, pb.evaluate(CHAVES))
        # passos 4 e 5: resumo e escolha consciente (Substituir, destino vazio)
        resumo = importar(pb, B + "/index.html", caminho, "replace")
        ok("AD-D passo 4 · o resumo mostra o que há no arquivo e o que há neste navegador", "No arquivo" in resumo and "Agora neste navegador" in resumo, resumo[:300])
        # passo 6: persistência confirmada no armazenamento da origem B
        tb = tents(pb)
        ok("AD-D passo 6 · Substituir grava na origem B as três tentativas com as revisões", sorted(tb) == SEMENTE and {k: v.get("rb") for k, v in tb.items()} == {"dsf-ao-r1-enc": "r1", "dsf-ao-r2-enc": "r2", "dsf-ao-r1-aberta": "r1"}, {k: v.get("rb") for k, v in tb.items()})
        # passos 7 e 8: recarregar e conferir evidências e reconhecimento
        hist_b = rdr(pb, B + "/index.html")
        for rotulo in ("17 de 20 (85%) · aprovada · corrigida pela revisão 1 do banco", "20 de 20 (100%) · aprovada · corrigida pela revisão 2 do banco", "Continuar a tentativa (2 de 20 respondidas)"):
            ok("AD-D passo 8 · depois de recarregar na origem B: " + rotulo, rotulo in hist_b and rotulo in hist_a, hist_b[-400:])
        ok("AD-D passo 8 · XP igual nas duas origens", xp(pb) == xp_a, (xp(pb), xp_a))
        pb.get_by_role("button", name="Continuar a tentativa (2 de 20 respondidas)").click(); pb.wait_for_selector("#rdr-run")
        ok("AD-D passo 8 · a tentativa aberta r1 continua na r1 na origem B, na questão 3", "banco r1" in pb.inner_text("#rdr-run") and "Questão 3 de 20" in pb.inner_text("#rdr-run"), pb.inner_text("#rdr-run")[:200])
        ok("AD-D · nada do que se fez na origem B chegou à origem A (todas as chaves do site iguais)", pa.evaluate(TUDO) == tudo_a0, sorted(pa.evaluate(TUDO)))
        c.close()
    rodar("rc.6 → rc.6 (Substituir)", rc6_para_rc6)

    def combinar_com_destino_ocupado():
        c = b.new_context(accept_downloads=True); pa = c.new_page(); pb = c.new_page()
        pa.goto(A + "/rc6/index.html#sobre"); pa.wait_for_selector("#app"); I = ids(pa, "dnf15")
        pa.evaluate(PREPARA, {"dsf-a-r1-enc": {"v": "1.2", "rb": "r1", "ids": I, "resp": [0] * 17 + [1] * 3, "at": [1] * 20, "ini": 1, "fim": 2}}); rdr(pa, A + "/rc6/index.html")
        pb.goto(B + "/index.html#sobre"); pb.wait_for_selector("#app")
        pb.evaluate(PREPARA, {"dsf-b-r2-enc": {"v": "1.2", "rb": "r2", "ids": I, "resp": [1] * 20, "at": [1] * 20, "ini": 10, "fim": 11}}); rdr(pb, B + "/index.html")
        caminho, _ = exportar(pa, A + "/rc6/index.html")
        resumo = importar(pb, B + "/index.html", caminho, "merge")
        ok("AD-D passo 4 · resumo antes de Combinar", "No arquivo" in resumo and "Agora neste navegador" in resumo, resumo[:200])
        hist = rdr(pb, B + "/index.html"); tb = tents(pb)
        ok("AD-D passo 8 · Combinar mantém a tentativa local (r2, 0%) e acrescenta a do arquivo (r1, 85%), cada uma pela sua revisão",
           sorted(tb) == ["dsf-a-r1-enc", "dsf-b-r2-enc"] and "17 de 20 (85%) · aprovada · corrigida pela revisão 1 do banco" in hist and "0 de 20 (0%) · não aprovada · corrigida pela revisão 2 do banco" in hist, hist[-400:])
        c.close()
    rodar("rc.6 → rc.6 (Combinar)", combinar_com_destino_ocupado)

    def rc5_para_rc6():
        c = b.new_context(accept_downloads=True); pa = c.new_page()
        pa.goto(A + "/rc5/index.html#sobre"); pa.wait_for_selector("#app"); I = ids(pa, "dnf15")
        pa.evaluate(PREPARA, {"dsf-rc5-enc": {"v": "1.2", "ids": I, "resp": [0] * 18 + [1] * 2, "at": [1] * 20, "ini": 1, "fim": 2}})
        hist_a = rdr(pa, A + "/rc5/index.html")
        caminho, bruto = exportar(pa, A + "/rc5/index.html"); arq = json.loads(bruto.decode("utf-8"))
        ok("AD-D passo 2 · o arquivo da rc.5 é do esquema 3", arq.get("schema") == 3, arq.get("schema"))
        print("SHA-256 do arquivo exportado (rc.5, origem A):", hashlib.sha256(bruto).hexdigest())
        pb = c.new_page(); pb.goto(B + "/index.html#sobre"); pb.wait_for_selector("#app")
        resumo = importar(pb, B + "/index.html", caminho, "replace")
        hist_b = rdr(pb, B + "/index.html"); tb = tents(pb)
        ok("AD-D rc.5 → rc.6 · a tentativa legada consistente com o banco é associada à r1 e mantém nota e aprovação",
           "18 de 20 (90%) · aprovada · corrigida pela revisão 1 do banco" in hist_b and "18 de 20 (90%) · aprovada" in hist_a and tb.get("dsf-rc5-enc", {}).get("rb") == "r1", (hist_b[-300:], tb.get("dsf-rc5-enc", {}).get("rb")))
        c.close()
    rodar("rc.5 → rc.6 (Substituir)", rc5_para_rc6)
    b.close()
print(f"{n} verificacoes, {bad} falhas")
raise SystemExit(1 if bad else 0)
