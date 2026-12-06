"""RC.6 · M3 · Central e desafio final RDR-NT pela interface. Dados SINTÉTICOS gerados pelo próprio motor (_central_final.js).

[R] = regressão de defeito (falha na baseline aaa4ea1) · [N] = nova capacidade · [K] = comportamento mantido.
  NT-01 [R]  iniciar o final não apaga o rascunho comum do mesmo incidente; os dois coexistem
  NT-01 [R]  rascunho final gravado no endereço antigo é tratado como final (não aparece como comum)
  NT-02 [R]  o final resolvido não altera o XP gravado, não consome o crédito da Central e não anuncia XP
  NT-02 [R]  depois do final, o crédito regular da Central continua disponível no modo comum (+55)
  NT-02 [R]  duas abas retomam e encerram o mesmo final: XP inalterado ([K] uma única tentativa final)
  NT-02 [K]  o modo comum continua pagando o XP da regra atual (+55), num progresso sem final
  NT-03 [R]  depois de reset em outra aba, o final não é iniciado nem gravado sem os pré-requisitos
  NT-03 [R]  idem numa aba que ainda não recebeu o evento do reset (a revalidação é feita na trava, ao iniciar e ao continuar)
  AD-C  [N]  o arquivo baixado leva os rascunhos; restaurar só os torna retomáveis (sem XP, nota ou tentativa nova)
Retomada do rascunho final: na candidata, pelo botão "Continuar o desafio final" do lobby do final; na baseline esse botão
não existe e o rascunho final só é retomável pelo lobby de avaliação. O helper usa o caminho disponível para que a MESMA
asserção sobre o estado gravado rode nas duas versões.
"""
import json, re, subprocess
from playwright.sync_api import expect, sync_playwright
import _rr

D = json.loads(subprocess.run(["node", str(_rr.TESTS / "ui" / "_central_final.js")], capture_output=True, check=True, text=True).stdout)
KEY, SKEY, INC = "rota-das-redes:v2", "rota-das-redes:noc:atendimentos", "inc-bgp-parceiro"
n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(extra)[:300]) if extra and not cond else ""), flush=True)
def rodar(nome, fn):
    try: fn()
    except Exception as e: ok(nome + ": cenário interrompido", False, repr(e)[:240])

def registro(rec, final=False):
    r = dict(rec); r.update({"upd": 1700000900000, "tab": "abcdefgh", "attemptId": "rascunho-sintetico-" + ("final" if final else "comum"), "ui": {}})
    if final: r["final"] = "rdr-nt"
    return r
def preparar(pg, itens):
    pg.evaluate("""([S, itens]) => { window.TICKETS.slice(0, 8).forEach(t => { S.tickets[t.id] = true; });
      localStorage.clear(); localStorage.setItem('rota-das-redes:v1', JSON.stringify(S));
      if (itens) localStorage.setItem('rota-das-redes:noc:atendimentos', JSON.stringify({ v: 1, items: itens })); }""", [D["estado"], itens])
def dados(pg): return (pg.evaluate("k => JSON.parse(localStorage.getItem(k) || 'null')", KEY) or {}).get("data") or {}
def xp_gravado(pg):
    d = dados(pg); return (d.get("gm") or {}).get("xp")
def rascunhos(pg): return (pg.evaluate("k => JSON.parse(localStorage.getItem(k) || 'null')", SKEY) or {}).get("items") or {}
def finais(pg): return [a for a in (((dados(pg).get("noc") or {}).get(INC) or {}).get("attempts") or {}).values() if a.get("final") == "rdr-nt"]
def creditos_central(pg):
    gm = dados(pg).get("gm") or {}
    return [k for k in list((gm.get("once") or {}).keys()) + list((gm.get("xpEvents") or {}).keys()) if k.startswith("noc:" + INC)]
def titulo(pg): return pg.evaluate("id => RR.SimIncidents.get(id).titulo", INC)
def linha(pg): return pg.locator(".noc-q").filter(has_text=titulo(pg))
def lobby_final(pg):
    pg.goto(_rr.URL + "#conquistas/rdr-nt"); pg.wait_for_selector("#rdr-desafio")
    pg.get_by_role("button", name="Iniciar o desafio final na Central").click(); pg.wait_for_selector("#noc-final")
def lobby_avaliacao(pg):
    pg.goto(_rr.URL + "#noc"); pg.wait_for_selector(".noc-queue")
    if pg.locator("#noc-final").count(): pg.get_by_role("button", name="Cancelar o desafio final").click()
    pg.get_by_role("button", name="Avaliação às cegas").click(); pg.wait_for_selector(".noc-queue")
def retomar_final(pg):
    lobby_final(pg)
    b = linha(pg).get_by_role("button", name="Continuar o desafio final")
    if b.count(): b.click()
    else:  # baseline: o rascunho final só aparece no lobby de avaliação
        lobby_avaliacao(pg); linha(pg).get_by_role("button", name="Continuar", exact=True).click()
    pg.wait_for_selector("#noc-cmd")
def encerrar(pg):
    pg.locator("#noc-tab-fech").click()
    pg.get_by_role("button", name=re.compile("Encerrar atendimento")).click()
    pg.get_by_role("button", name=re.compile("Confirmar: encerrar")).click()
    pg.wait_for_selector(".noc-score")
def atendimentos_comuns(pg): return len([a for a in (((dados(pg).get("noc") or {}).get(INC) or {}).get("attempts") or {}).values() if a.get("final") != "rdr-nt"])
def fechar_comum(pg):
    """grava o atendimento resolvido como rascunho COMUM de avaliação, retoma pelo lobby de avaliação e encerra; espera a gravação"""
    n0 = atendimentos_comuns(pg)
    pg.evaluate("([k, r]) => { const e = JSON.parse(localStorage.getItem('rota-das-redes:v2') || 'null'); localStorage.setItem(k, JSON.stringify({ v: 1, epoch: e ? e.epoch : undefined, items: { ['avaliacao:inc-bgp-parceiro']: r } })); }", [SKEY, registro(D["final"])])
    pg.reload(); pg.wait_for_selector("#app"); lobby_avaliacao(pg); linha(pg).get_by_role("button", name="Continuar", exact=True).click(); pg.wait_for_selector("#noc-cmd"); encerrar(pg)
    pg.wait_for_function("([k, inc, n0]) => { const e = JSON.parse(localStorage.getItem(k) || 'null'); const at = (((e||{}).data||{}).noc||{})[inc]; return !!at && Object.values(at.attempts||{}).filter(a => a.final !== 'rdr-nt').length > n0; }", arg=[KEY, INC, n0], timeout=10000)
BLOQUEIO = """window.__blockStorage = false;
window.addEventListener('storage', function (e) { if (window.__blockStorage) e.stopImmediatePropagation(); }, true);"""
def nova_aba(c, bloqueio=False):
    pg = c.new_page()
    if bloqueio: pg.add_init_script(BLOQUEIO)
    pg.goto(_rr.URL + "#sobre"); pg.wait_for_selector("#app"); return pg
def resetar_em_outra_aba(c):
    o = nova_aba(c); o.goto(_rr.URL + "#progresso"); o.wait_for_selector("#meu-progresso")
    o.get_by_text("Apagar meu progresso neste navegador").click(); o.get_by_text("Clique de novo para confirmar").click()
    expect(o.locator("#toasts")).to_contain_text("Progresso redefinido")
def desfecho(pg):
    """espera o desfecho do clique: atendimento aberto ou aviso de indisponibilidade (decidido na trava)"""
    pg.wait_for_function("() => !!document.querySelector('#noc-cmd') || /não está disponível/.test((document.querySelector('#toasts') || {}).textContent || '')", timeout=10000)

with sync_playwright() as pw:
    b = _rr.launch(pw)
    ok("pré-condição: o rascunho final sintético resolve, compreende e valida (nota " + str(D["relatorio"]["total"]) + ")",
       D["relatorio"]["resolvido"] and D["relatorio"]["compreendeu"] and D["relatorio"]["validado"] and D["relatorio"]["total"] >= 80, D["relatorio"])

    def nt02():
        c = b.new_context(); pg = nova_aba(c)
        preparar(pg, {"avaliacao:" + INC: registro(D["final"], final=True)}); pg.reload(); pg.wait_for_selector("#app")
        retomar_final(pg); encerrar(pg)
        expect(pg.locator("#noc-final-res")).to_contain_text("Registrado como desafio final")
        f = finais(pg)
        ok("NT-02 pré-condição: a tentativa final foi gravada e aprovada (nota >= 80)", len(f) == 1 and f[0]["score"] >= 80, f)
        ok("NT-02 [R] o final resolvido não altera o XP gravado (500)", xp_gravado(pg) == 500, xp_gravado(pg))
        ok("NT-02 [R] o final não consome o crédito da Central deste incidente (o crédito regular continua pendente)", creditos_central(pg) == [], creditos_central(pg))
        ok("NT-02 [R] o relatório do final não anuncia XP", "XP ganho" not in pg.inner_text(".noc-score"), pg.inner_text(".noc-score")[:200])
        pg.reload(); pg.wait_for_selector("#app")
        ok("NT-02 [R] após recarregar: XP 500 no cabeçalho e no armazenamento, sem pendente; a tentativa final continua",
           xp_gravado(pg) == 500 and pg.inner_text("#xp .xp-n").startswith("500 ") and pg.locator(".xp-pend").count() == 0 and len(finais(pg)) == 1)
        # o crédito regular continua disponível: o mesmo atendimento, fora do final, paga +55 (não às cegas: sem bônus)
        x0 = xp_gravado(pg); fechar_comum(pg)
        ok("NT-02 [R] depois do final, o modo comum ainda paga o crédito regular da Central (+55)", xp_gravado(pg) - x0 == 55, (x0, xp_gravado(pg)))
        c.close()
    rodar("NT-02", nt02)

    def nt02_duas_abas():
        c = b.new_context(); a1 = nova_aba(c)
        preparar(a1, {"avaliacao:" + INC: registro(D["final"], final=True)}); a1.reload(); a1.wait_for_selector("#app"); a2 = nova_aba(c)
        retomar_final(a1); retomar_final(a2)
        encerrar(a1); expect(a1.locator("#noc-final-res")).to_contain_text("Registrado como desafio final")
        encerrar(a2); a2.wait_for_function("() => /Outra aba já registrou|Registrado como desafio final/.test(document.querySelector('#app').textContent)", timeout=10000)
        ok("NT-02 [K] duas abas encerrando o mesmo final: uma única tentativa final gravada", len(finais(a1)) == 1, len(finais(a1)))
        ok("NT-02 [R] duas abas encerrando o mesmo final: XP inalterado (500) e crédito da Central intacto", xp_gravado(a1) == 500 and creditos_central(a1) == [], (xp_gravado(a1), creditos_central(a1)))
        c.close()
    rodar("NT-02 duas abas", nt02_duas_abas)

    def nt02_comum():
        c = b.new_context(); pg = nova_aba(c)
        preparar(pg, None); pg.reload(); pg.wait_for_selector("#app")
        fechar_comum(pg)
        ok("NT-02 [K] num progresso sem final, o modo comum paga exatamente a regra atual (+55: 500 → 555)", xp_gravado(pg) == 555, xp_gravado(pg))
        c.close()
    rodar("NT-02 modo comum", nt02_comum)

    def nt01():
        c = b.new_context(); pg = nova_aba(c)
        comum = registro(D["comum"])
        preparar(pg, {"avaliacao:" + INC: comum}); pg.reload(); pg.wait_for_selector("#app")
        lobby_final(pg); linha(pg).get_by_role("button", name="Atender como desafio final").click(); pg.wait_for_selector("#noc-cmd")
        pg.wait_for_function("k => Object.values((JSON.parse(localStorage.getItem(k) || '{}').items) || {}).some(r => r.final === 'rdr-nt')", arg=SKEY, timeout=10000)
        it = rascunhos(pg); c_ = it.get("avaliacao:" + INC)
        ok("NT-01 [R] iniciar o final não apaga nem altera o rascunho comum do mesmo incidente",
           c_ is not None and c_.get("final") is None and c_.get("attemptId") == comum["attemptId"] and len(c_.get("acts") or []) == len(comum["acts"]), sorted(it.keys()))
        ok("NT-01 [N] o rascunho final fica num endereço próprio", any(v.get("final") == "rdr-nt" for k, v in it.items() if k != "avaliacao:" + INC), sorted(it.keys()))
        pg.reload(); pg.wait_for_selector("#app"); lobby_avaliacao(pg)
        t = linha(pg).inner_text()
        ok("NT-01 [R] no lobby de avaliação, o rascunho comum continua retomável (o próprio: %d ação registrada)" % len(comum["acts"]),
           linha(pg).get_by_role("button", name="Continuar", exact=True).count() == 1 and ("%d ações registradas" % len(comum["acts"])) in t, t[:200])
        c.close()
    rodar("NT-01", nt01)

    def nt01_migracao():
        c = b.new_context(); pg = nova_aba(c)
        preparar(pg, {"avaliacao:" + INC: registro(D["final"], final=True)}); pg.reload(); pg.wait_for_selector("#app")
        lobby_avaliacao(pg)
        ok("NT-01 [R] rascunho final no endereço antigo não aparece como rascunho comum", linha(pg).get_by_role("button", name="Continuar", exact=True).count() == 0, linha(pg).inner_text()[:160])
        lobby_final(pg)
        ok("NT-01 [N] o lobby do final oferece continuar o rascunho final existente", linha(pg).get_by_role("button", name="Continuar o desafio final").count() == 1, linha(pg).inner_text()[:160])
        c.close()
    rodar("NT-01 migração", nt01_migracao)

    def nt03():
        c = b.new_context(); a = nova_aba(c)
        preparar(a, None); a.reload(); a.wait_for_selector("#app"); lobby_final(a)
        resetar_em_outra_aba(c)
        a.wait_for_function("() => { const e = JSON.parse(localStorage.getItem('rota-das-redes:v2') || 'null'); return !!e && e.epoch.indexOf('rdr-') === 0; }")
        bt = linha(a).get_by_role("button", name="Atender como desafio final")
        if bt.count(): bt.click(); desfecho(a)
        ok("NT-03 [R] depois do reset em outra aba, o final não é iniciado sem os pré-requisitos", a.locator("#noc-cmd").count() == 0)
        ok("NT-03 [R] nenhum rascunho final gravado na nova geração", not any(v.get("final") == "rdr-nt" for v in rascunhos(a).values()), rascunhos(a))
        ok("NT-03 [K] nenhuma tentativa final gravada", finais(a) == [])
        c.close()
    rodar("NT-03", nt03)

    def nt03_sem_evento(acao):
        c = b.new_context(); a = nova_aba(c, bloqueio=True)
        itens = {"final:" + INC: registro(D["final"], final=True)} if acao == "continuar" else None
        preparar(a, itens); a.reload(); a.wait_for_selector("#app"); lobby_final(a)
        nome = "Continuar o desafio final" if acao == "continuar" else "Atender como desafio final"
        ok("NT-03 (%s) pré-condição: o botão do final está na tela antes do reset" % acao, linha(a).get_by_role("button", name=nome).count() == 1)
        a.evaluate("window.__blockStorage = true"); resetar_em_outra_aba(c)
        linha(a).get_by_role("button", name=nome).click(); desfecho(a)
        ok("NT-03 [R] (%s) aba sem o evento do reset: o final não abre" % acao, a.locator("#noc-cmd").count() == 0)
        ok("NT-03 [R] (%s) aba sem o evento do reset: aviso de pré-requisitos" % acao, "não está disponível" in a.inner_text("#toasts"), a.inner_text("#toasts")[:200])
        ok("NT-03 [R] (%s) nenhum rascunho final gravado na nova geração" % acao, not any(v.get("final") == "rdr-nt" for v in rascunhos(a).values()), sorted(rascunhos(a).keys()))
        c.close()
    rodar("NT-03 iniciar sem evento", lambda: nt03_sem_evento("iniciar"))

    def nt03_sem_armazenamento():
        c = b.new_context(); a = c.new_page()
        a.add_init_script("""window.__semV2 = false; (function () { const g = Storage.prototype.getItem;
          Storage.prototype.getItem = function (k) { if (window.__semV2 && k === 'rota-das-redes:v2') throw new DOMException('bloqueado', 'SecurityError'); return g.call(this, k); }; })();""")
        a.goto(_rr.URL + "#sobre"); a.wait_for_selector("#app"); preparar(a, None); a.reload(); a.wait_for_selector("#app"); lobby_final(a)
        a.evaluate("window.__semV2 = true")
        linha(a).get_by_role("button", name="Atender como desafio final").click()
        a.wait_for_function("() => !!document.querySelector('#noc-cmd') || /não pode ser iniciado|não está disponível/.test((document.querySelector('#toasts') || {}).textContent || '')", timeout=10000)
        ok("NT-03 [N] armazenamento indisponível: o final não abre e o aviso diz a causa real (não os pré-requisitos)",
           a.locator("#noc-cmd").count() == 0 and "armazenamento deste navegador está indisponível" in a.inner_text("#toasts") and "pré-requisitos não estão cumpridos" not in a.inner_text("#toasts"), a.inner_text("#toasts")[:200])
        c.close()
    rodar("NT-03 sem armazenamento", nt03_sem_armazenamento)
    rodar("NT-03 continuar sem evento", lambda: nt03_sem_evento("continuar"))

    def adc():
        c = b.new_context(accept_downloads=True); pg = nova_aba(c)
        itens = {"avaliacao:" + INC: registro(D["comum"]), "final:" + INC: registro(D["final"], final=True)}
        preparar(pg, itens); pg.reload(); pg.wait_for_selector("#app")
        pg.goto(_rr.URL + "#progresso"); pg.wait_for_selector("#meu-progresso")
        with pg.expect_download() as dl: pg.get_by_role("button", name="Baixar meu progresso").click()
        texto = open(dl.value.path(), encoding="utf-8").read(); arq = json.loads(texto)
        bloco = (arq.get("central") or {}).get("itens") or {}
        ok("AD-C [N] o arquivo baixado leva os dois rascunhos (comum e final) num bloco verificado, dentro de 1 MiB",
           sorted(bloco.keys()) == sorted(itens.keys()) and isinstance(arq.get("checkCentral"), str) and len(texto.encode("utf-8")) <= 1048576, sorted(bloco.keys()))
        antes = arq["data"]; xp0, n0 = antes["gm"]["xp"], sum(len((v or {}).get("attempts") or {}) for v in (antes.get("noc") or {}).values())
        # outro navegador: vazio; Substituir com o arquivo
        c2 = b.new_context(); q = nova_aba(c2); q.evaluate("localStorage.clear()"); q.reload(); q.goto(_rr.URL + "#progresso"); q.wait_for_selector("#meu-progresso")
        q.set_input_files("#pg-import-file", dl.value.path()); q.wait_for_selector("#pg-replace")
        ok("AD-C [N] a prévia informa os atendimentos em andamento do arquivo", "atendimentos em andamento" in q.inner_text("#pg-preview"), q.inner_text("#pg-preview")[:300])
        q.locator("#pg-replace").click(); expect(q.locator("#toasts")).to_contain_text("Progresso restaurado")
        depois = dados(q); r2 = rascunhos(q)
        ok("AD-C [N] Substituir restaura os dois rascunhos na nova geração", sorted(r2.keys()) == sorted(itens.keys()), sorted(r2.keys()))
        ok("AD-C [K] restaurar não muda XP nem cria tentativas", depois["gm"]["xp"] == xp0 and sum(len((v or {}).get("attempts") or {}) for v in (depois.get("noc") or {}).values()) == n0)
        retomar_final(q); encerrar(q)
        expect(q.locator("#noc-final-res")).to_contain_text("Registrado como desafio final")
        ok("AD-C [N] o rascunho final restaurado retoma e, ao encerrar, não dá XP", xp_gravado(q) == xp0 and len(finais(q)) == 1, (xp_gravado(q), len(finais(q))))
        # Combinar não substitui o rascunho local do mesmo endereço
        q.evaluate("([k, r]) => { const o = JSON.parse(localStorage.getItem(k)); o.items['avaliacao:inc-bgp-parceiro'] = r; localStorage.setItem(k, JSON.stringify(o)); }", [SKEY, dict(registro(D["comum"]), attemptId="rascunho-local-mais-novo")])
        q.reload(); q.goto(_rr.URL + "#progresso"); q.wait_for_selector("#meu-progresso")
        q.set_input_files("#pg-import-file", dl.value.path()); q.wait_for_selector("#pg-merge"); q.locator("#pg-merge").click(); expect(q.locator("#toasts")).to_contain_text("Progresso combinado")
        ok("AD-C [N] Combinar mantém o rascunho local do mesmo endereço", rascunhos(q).get("avaliacao:" + INC, {}).get("attemptId") == "rascunho-local-mais-novo", rascunhos(q).get("avaliacao:" + INC, {}).get("attemptId"))
        # bloco adulterado: ignorado, com aviso; o progresso continua importável
        arq["central"]["itens"]["avaliacao:" + INC]["clock"] = 1; adult = str(_rr.OUT / "m3-adulterado.json"); open(adult, "w", encoding="utf-8").write(json.dumps(arq))
        q.goto(_rr.URL + "#progresso"); q.wait_for_selector("#meu-progresso"); q.set_input_files("#pg-import-file", adult); q.wait_for_selector("#pg-replace")
        ok("AD-C [N] bloco de rascunhos adulterado é ignorado com aviso (o progresso continua importável)", "não foram aceitos" in q.inner_text("#pg-preview"), q.inner_text("#pg-preview")[:300])
        c2.close(); c.close()
    rodar("AD-C", adc)
    b.close()
print(f"{n} verificacoes, {bad} falhas")
raise SystemExit(1 if bad else 0)
