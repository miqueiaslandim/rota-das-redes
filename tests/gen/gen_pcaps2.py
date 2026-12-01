"""Capturas de teste geradas aqui, independentes do arquivo do usuário."""
import sys, os, struct
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gen_io
from scapy.all import Ether, IP, TCP, Raw, raw
OUT = os.path.join(HERE, '..', 'fixtures', 'pcap-scenarios') + '/'; os.makedirs(OUT, exist_ok=True); gen_io.OUT = OUT
CMAC, SMAC = '02:aa:00:00:00:01', '02:bb:00:00:00:02'
CIP, SIP = '10.1.1.10', '10.2.2.20'
def P(t, d, flags, seq, ack, data=b'', win=64240, cp=40000, sp=80):
    opts = [('MSS', 1460)] if flags in ('S', 'SA') else []
    if d == 'c': e = Ether(src=CMAC, dst=SMAC)/IP(src=CIP, dst=SIP)/TCP(sport=cp, dport=sp, flags=flags, seq=seq, ack=ack, window=win, options=opts)/Raw(data)
    else: e = Ether(src=SMAC, dst=CMAC)/IP(src=SIP, dst=CIP)/TCP(sport=sp, dport=cp, flags=flags, seq=seq, ack=ack, window=win, options=opts)/Raw(data)
    return (t, raw(e))
REQ = b'GET /x HTTP/1.1\r\nHost: app.local\r\n\r\n'; RESP = b'HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nOK'
def conn(t0, cp, rtt=0.002, ttfb=0.01, rto=None, zw=None, resp=RESP):
    c0, s0 = 1000 + cp, 9000 + cp; pk = []; t = t0; L = len(REQ)
    pk.append(P(t, 'c', 'S', c0, 0, cp=cp)); t += rtt
    pk.append(P(t, 's', 'SA', s0, c0 + 1, cp=cp)); t += 0.0001
    pk.append(P(t, 'c', 'A', c0 + 1, s0 + 1, cp=cp)); t += 0.001
    pk.append(P(t, 'c', 'PA', c0 + 1, s0 + 1, REQ, cp=cp)); tq = t
    if rto: pk.append(P(t + rto, 'c', 'PA', c0 + 1, s0 + 1, REQ, cp=cp)); t = t + rto
    t += rtt; pk.append(P(t, 's', 'A', s0 + 1, c0 + 1 + L, cp=cp))
    if zw:
        pk.append(P(tq + zw[0], 'c', 'A', c0 + 1 + L, s0 + 1, win=0, cp=cp)); t = tq + zw[0] + zw[1]
        pk.append(P(t, 'c', 'A', c0 + 1 + L, s0 + 1, win=64240, cp=cp))
    t = max(t, tq) + ttfb
    pk.append(P(t, 's', 'PA', s0 + 1, c0 + 1 + L, resp, cp=cp)); t += rtt
    pk.append(P(t, 'c', 'A', c0 + 1 + L, s0 + 1 + len(resp), cp=cp)); t += 0.001
    pk.append(P(t, 's', 'FA', s0 + 1 + len(resp), c0 + 1 + L, cp=cp)); t += rtt
    pk.append(P(t, 'c', 'FA', c0 + 1 + L, s0 + 2 + len(resp), cp=cp)); t += rtt
    pk.append(P(t, 's', 'A', s0 + 2 + len(resp), c0 + 2 + L, cp=cp))
    return pk
def download(t0, cp, total, seg=1000, gap=0.1, rtt=0.002):
    c0, s0 = 1000 + cp, 9000 + cp; pk = []; t = t0; L = len(REQ)
    pk.append(P(t, 'c', 'S', c0, 0, cp=cp)); t += rtt
    pk.append(P(t, 's', 'SA', s0, c0 + 1, cp=cp)); t += 0.0001
    pk.append(P(t, 'c', 'A', c0 + 1, s0 + 1, cp=cp)); t += 0.001
    pk.append(P(t, 'c', 'PA', c0 + 1, s0 + 1, REQ, cp=cp)); t += rtt
    pk.append(P(t, 's', 'A', s0 + 1, c0 + 1 + L, cp=cp)); sent = 0
    while sent < total:
        n = min(seg, total - sent); t += gap
        pk.append(P(t, 's', 'PA', s0 + 1 + sent, c0 + 1 + L, b'B' * n, cp=cp)); sent += n
        pk.append(P(t + rtt, 'c', 'A', c0 + 1 + L, s0 + 1 + sent, cp=cp))
    t += 0.01; pk.append(P(t, 's', 'FA', s0 + 1 + sent, c0 + 1 + L, cp=cp)); pk.append(P(t + rtt, 'c', 'FA', c0 + 1 + L, s0 + 2 + sent, cp=cp)); pk.append(P(t + 2 * rtt, 's', 'A', s0 + 2 + sent, c0 + 2 + L, cp=cp))
    return pk
def fastretr(t0, cp, rtt=0.002):
    """cliente envia 4 segmentos; o primeiro não chega: 3 ACKs duplicados e reenvio rápido"""
    c0, s0 = 1000 + cp, 9000 + cp; pk = []; t = t0
    pk.append(P(t, 'c', 'S', c0, 0, cp=cp)); t += rtt
    pk.append(P(t, 's', 'SA', s0, c0 + 1, cp=cp)); t += 0.0001
    pk.append(P(t, 'c', 'A', c0 + 1, s0 + 1, cp=cp)); t += 0.001
    for i in range(5): pk.append(P(t + i * 0.001, 'c', 'PA', c0 + 1 + i * 1000, s0 + 1, b'A' * 1000, cp=cp))
    for i in range(4): pk.append(P(t + 0.003 + i * 0.001 + rtt, 's', 'A', s0 + 1, c0 + 1, cp=cp))   # pede de novo o seq c0+1
    t2 = t + 0.012; pk.append(P(t2, 'c', 'PA', c0 + 1, s0 + 1, b'A' * 1000, cp=cp))
    pk.append(P(t2 + rtt, 's', 'A', s0 + 1, c0 + 1 + 5000, cp=cp))
    pk.append(P(t2 + 0.01, 'c', 'FA', c0 + 1 + 5000, s0 + 1, cp=cp)); pk.append(P(t2 + 0.012, 's', 'FA', s0 + 1, c0 + 2 + 5000, cp=cp)); pk.append(P(t2 + 0.014, 'c', 'A', c0 + 2 + 5000, s0 + 2, cp=cp))
    return pk
def sorted_(*l):
    o = []
    for x in l: o.extend(x)
    return sorted(o, key=lambda x: x[0])
def healthy(n=14): return [conn(i * 0.4, 41000 + i) for i in range(n)]
S = {}
S['saudavel'] = sorted_(*healthy(), download(7, 45000, 3_000_000, seg=1448, gap=0.0005))   # download grande e rápido: não pode alarmar
S['servidor-lento'] = sorted_(*healthy(10), conn(5, 42000, ttfb=3.2), conn(9, 42001, ttfb=2.4))
S['rto'] = sorted_(*healthy(10), conn(5, 42000, rto=0.35), conn(9, 42001, rto=1.0))
S['fast-retransmit'] = sorted_(*healthy(10), fastretr(5, 42000))
S['janela-zero'] = sorted_(*healthy(10), conn(5, 42000, zw=(0.01, 2.0)))
S['transferencia-lenta'] = sorted_(*healthy(10), download(5, 42000, 30000, seg=1000, gap=0.2))
S['rtt-misto'] = sorted_(*healthy(8), conn(5, 42000, rtt=0.3), conn(6, 42001, rtt=0.28), conn(7, 42002, rtt=0.35))
S['tudo-junto'] = sorted_(*healthy(8), conn(5, 42000, ttfb=3.0), conn(8, 42001, rto=0.5), conn(10, 42002, zw=(0.01, 1.5)), download(12, 42003, 20000, gap=0.1), conn(16, 42004, rtt=0.3))
for k, v in S.items():
    gen_io.wr_pcap(k + '.pcap', v)
    gen_io.wr_pcapng(k + '.pcapng', v)
gen_io.wr_pcap('servidor-lento-be.pcap', S['servidor-lento'], le=False)
gen_io.wr_pcap('servidor-lento-nano.pcap', S['servidor-lento'], nano=True)
print('ok', len(S))
