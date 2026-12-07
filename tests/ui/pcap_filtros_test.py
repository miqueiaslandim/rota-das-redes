"""RC.6 · M4 · filtros do analisador PCAP pela interface (PCAP-V6). Capturas sintéticas geradas por tests/gen/pcap_ipv6.js.

[N] falha na baseline (3c58ae5) · [K] passa nas duas.
  PCAP-V6 [N]  captura mista: o achado e o diagnóstico IPv6 mostram ipv6.src, e a linha do tshark usa o mesmo filtro
  PCAP-V6 [K]  captura mista: os filtros IPv4 continuam os mesmos, no achado e na linha do tshark
  PCAP-V6 [N]  Copiar a linha do tshark copia exatamente o comando com o filtro IPv6
  CQL-01  [N]  filtro fora do contrato (achado sintético injetado no resultado; texto nunca executado): o filtro do Wireshark
               aparece e é copiado intacto, a linha do tshark é omitida com aviso, no achado e no diagnóstico
  CQL-01  [K]  os demais achados continuam com a linha do tshark
  D-06    [N]  rótulos indicam shell POSIX; o guia diz que PowerShell e cmd podem exigir ajuste
Isto confere o texto exibido e copiado; não executa Wireshark nem TShark.
"""
import os, subprocess, tempfile
from playwright.sync_api import sync_playwright
import _rr

n = 0; bad = 0
def ok(name, cond, extra=""):
    global n, bad
    n += 1
    if not cond: bad += 1
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else " :: " + str(extra)[:300]))

CAPS = tempfile.mkdtemp(prefix="rdr-pcap-ipv6-")
subprocess.run(["node", str(_rr.TESTS / "gen" / "pcap_ipv6.js"), CAPS], check=True)
V6 = "2001:db8::"

def carregar(pg, nome):
    pg.locator("#pc-file").set_input_files(os.path.join(CAPS, nome + ".pcap"))
    pg.locator("#pc-result h2").filter(has_text=nome).wait_for(timeout=15000)

def blocos(pg, raiz):
    return [x.inner_text() for x in pg.locator(raiz + " pre.code").all()]

# Área de transferência: só o Chromium aceita conceder clipboard-read/clipboard-write (mesma regra de beta_test,
# metodo_test e csp_test). No Firefox e no WebKit, o teste captura o texto que o site entrega a
# navigator.clipboard.writeText, que é o que o botão Copiar promete.
CAPTURA = """(() => { const f = t => { window.__copiado = String(t); return Promise.resolve(); };
  try { if (navigator.clipboard) Object.defineProperty(navigator.clipboard, 'writeText', { value: f, configurable: true });
        else Object.defineProperty(navigator, 'clipboard', { value: { writeText: f }, configurable: true }); } catch (e) {} })()"""

def contexto(b):
    if _rr.BROWSER == "chromium":
        return b.new_context(permissions=["clipboard-read", "clipboard-write"])
    c = b.new_context(); c.add_init_script(CAPTURA); return c

def copiar(pg, botao):
    if _rr.BROWSER == "chromium":
        pg.evaluate("navigator.clipboard.writeText('')"); botao.click()
        pg.wait_for_function("async () => (await navigator.clipboard.readText()) !== ''", timeout=5000)
        return pg.evaluate("navigator.clipboard.readText()")
    pg.evaluate("window.__copiado = null"); botao.click()
    pg.wait_for_function("window.__copiado !== null", timeout=5000)
    return pg.evaluate("window.__copiado")

with sync_playwright() as p:
    b = _rr.launch(p)
    c = contexto(b); pg = c.new_page()
    pg.goto(_rr.URL + "#pcap"); pg.wait_for_selector("#pc-file", state="attached")
    carregar(pg, "c3-misto-v4-v6")
    achados = blocos(pg, "#pc-result .finding")
    f6 = "tcp.flags.syn == 1 && tcp.flags.ack == 0 && ipv6.src == " + V6 + "66"
    f4 = "tcp.flags.syn == 1 && tcp.flags.ack == 0 && ip.src == 10.0.0.66"
    ok("PCAP-V6 [N] achado IPv6: filtro com ipv6.src e a mesma expressão na linha do tshark",
       f6 in achados and ('tshark -r captura.pcap -Y "' + f6 + '"') in achados, [x for x in achados if V6 in x][:4])
    ok("PCAP-V6 [N] varredura de ping IPv6: icmpv6.type == 128", ("icmpv6.type == 128 && ipv6.src == " + V6 + "88") in achados)
    ok("PCAP-V6 [N] nenhum bloco exibido usa campo IPv4 com endereço IPv6",
       not any(("ip.src == " + V6) in x or ("ip.addr == " + V6) in x for x in achados), [x for x in achados if "ip.src == 2001" in x][:2])
    ok("PCAP-V6 [K] achado IPv4: filtro e linha do tshark iguais aos da baseline",
       f4 in achados and ('tshark -r captura.pcap -Y "' + f4 + '"') in achados and "icmp.type == 8 && ip.src == 10.0.0.88" in achados)
    # diagnóstico: o card de reconhecimento herda o filtro do primeiro achado de varredura
    pg.locator("#pc-result details").filter(has_text="Comandos e filtro para confirmar").first.wait_for(timeout=5000)
    for d in pg.locator("#pc-result .card.dx details").all():
        d.evaluate("e => e.open = true")
    diag = blocos(pg, "#pc-result .card.dx")
    ok("PCAP-V6 [K] diagnóstico mostra filtro e linha do tshark com a mesma expressão",
       any(x.startswith("tshark -r captura.pcap -Y \"") and x[len('tshark -r captura.pcap -Y "'):-1] in diag for x in diag), diag[:4])
    # copiar a linha do tshark IPv6
    linha = pg.locator("#pc-result .finding .codewrap").filter(has_text='tshark -r captura.pcap -Y "' + f6 + '"').first
    copiado = None
    if linha.count():
        copiado = copiar(pg, linha.locator("button"))
    ok("PCAP-V6 [N] Copiar envia exatamente a linha do tshark com o filtro IPv6", copiado == 'tshark -r captura.pcap -Y "' + f6 + '"', copiado)
    c.close()

    # ---------- CQL-01: filtro fora do contrato ----------
    HOSTIL = 'ip.src == 10.0.0.66" ; touch rdr-nao-execute ; "'   # sintético: só exibido e copiado, nunca executado
    INJETA = """h => { const P = window.Pcap, abrir = P.open;
      P.open = function (u8) { const r = abrir.call(P, u8); if (r && typeof r.finish === 'function') { const fim = r.finish;
        r.finish = function (A) { const R = fim.call(r, A); if (R && R.findings) R.findings.unshift({ sev: 'alta', id: 'portscan-sintetico-cql01',
          title: 'Achado sintético CQL-01', detail: 'Achado injetado pelo teste.', evidence: [], action: '', filter: h }); return R; }; } return r; }; }"""
    c = contexto(b); pg = c.new_page()
    pg.goto(_rr.URL + "#pcap"); pg.wait_for_selector("#pc-file", state="attached")
    pg.evaluate(INJETA, HOSTIL)
    carregar(pg, "c1-v4-portscan")
    card = pg.locator("#pc-result .finding").filter(has_text="Achado sintético CQL-01").first
    cb = [x.inner_text() for x in card.locator("pre.code").all()]
    ok("CQL-01 [N] achado: filtro do Wireshark intacto e nenhuma linha do tshark", cb == [HOSTIL], cb)
    ok("CQL-01 [N] achado: aviso de linha omitida", card.locator(".tshark-omitido").count() == 1 and "omitida" in card.inner_text(), card.inner_text()[:200])
    copiado = None
    if card.locator(".codewrap button").count():
        copiado = copiar(pg, card.locator(".codewrap button").first)
    ok("CQL-01 [K] Copiar o filtro do Wireshark copia o texto intacto", copiado == HOSTIL, copiado)
    for d in pg.locator("#pc-result .card.dx details").all():
        d.evaluate("e => e.open = true")
    dx = pg.locator("#pc-result .card.dx").filter(has_text=HOSTIL)
    dxb = [x.inner_text() for x in dx.locator("pre.code").all()] if dx.count() else []
    ok("CQL-01 [N] diagnóstico: o mesmo filtro aparece sem linha do tshark e com o aviso",
       dx.count() >= 1 and HOSTIL in dxb and not any(x.startswith("tshark ") for x in dxb) and dx.first.locator(".tshark-omitido").count() == 1, dxb[:4])
    legit = "tcp.flags.syn == 1 && tcp.flags.ack == 0 && ip.src == 10.0.0.66"
    todos = blocos(pg, "#pc-result .finding")
    ok("CQL-01 [K] o achado legítimo continua com a linha do tshark", ('tshark -r captura.pcap -Y "' + legit + '"') in todos, [x for x in todos if x.startswith("tshark")][:3])
    ok("CQL-01 [N] nenhum bloco exibido monta linha do tshark com o texto fora do contrato", not any(x.startswith("tshark") and "touch" in x for x in todos + dxb))
    leg = pg.locator("#pc-result .finding").filter(has_text=legit).first.inner_text()
    ok("D-06 [N] o rótulo da linha do tshark indica shell POSIX", "ou no tshark (shell POSIX)" in leg, leg[-200:])
    pg.locator("summary").filter(has_text="Como capturar tráfego para analisar").first.click()
    guia = pg.locator("details").filter(has_text="Como capturar tráfego para analisar").first.inner_text()
    ok("D-06 [N] o guia diz onde as linhas são testadas e que PowerShell e cmd podem exigir ajuste", "shells POSIX (bash e dash)" in guia and "PowerShell" in guia and "cmd" in guia, guia[-300:])
    c.close()
    b.close()

print("\n%d verificacoes, %d falhas" % (n, bad))
raise SystemExit(1 if bad else 0)
