"""RC.6 · M4 · filtros do analisador PCAP pela interface (PCAP-V6). Capturas sintéticas geradas por tests/gen/pcap_ipv6.js.

[N] falha na baseline (3c58ae5) · [K] passa nas duas.
  PCAP-V6 [N]  captura mista: o achado e o diagnóstico IPv6 mostram ipv6.src, e a linha do tshark usa o mesmo filtro
  PCAP-V6 [K]  captura mista: os filtros IPv4 continuam os mesmos, no achado e na linha do tshark
  PCAP-V6 [N]  Copiar a linha do tshark copia exatamente o comando com o filtro IPv6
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

with sync_playwright() as p:
    b = _rr.launch(p)
    c = b.new_context(permissions=["clipboard-read", "clipboard-write"]); pg = c.new_page()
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
        pg.evaluate("navigator.clipboard.writeText('')"); linha.locator("button").click()
        pg.wait_for_function("async () => (await navigator.clipboard.readText()) !== ''", timeout=5000)
        copiado = pg.evaluate("navigator.clipboard.readText()")
    ok("PCAP-V6 [N] Copiar envia exatamente a linha do tshark com o filtro IPv6", copiado == 'tshark -r captura.pcap -Y "' + f6 + '"', copiado)
    c.close()
    b.close()

print("\n%d verificacoes, %d falhas" % (n, bad))
raise SystemExit(1 if bad else 0)
