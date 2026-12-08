"""Capturas sinteticas para a classificacao de sequencia TCP (retransmissao x reordenacao x outros).
Cada cenario tem um GABARITO (expected.json) derivado de como o trafego foi construido, nao do analisador.
Reproduzivel: python3 tests/gen/gen_tcp_seq.py   (precisa de scapy). Sem aleatoriedade."""
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gen_io
from scapy.all import Ether, IP, TCP, Raw, raw
OUT = os.path.join(HERE, '..', 'fixtures', 'pcap-seq') + '/'; os.makedirs(OUT, exist_ok=True); gen_io.OUT = OUT
CM, SM = '02:aa:00:00:00:01', '02:bb:00:00:00:02'
CI, SI = '10.1.1.10', '10.2.2.20'
M32 = 1 << 32

class Flow:
    """Pacotes com tempo de ENVIO (tsend) e de CAPTURA (tarr). TSval e IP ID saem da ordem de envio,
    a ordem na captura vem de tarr. Assim reordenar = trocar tarr sem mexer em tsend."""
    def __init__(s, cisn=1000000, sisn=5000000, cport=40000, ts=True, sack=True, ipid='inc', t0=1700000000.0, rtt=0.010):
        s.c, s.s, s.cport, s.ts, s.sack, s.ipid, s.t0, s.rtt = cisn, sisn, cport, ts, sack, ipid, t0, rtt
        s.P = []
    def pkt(s, d, tsend, tarr, flags, seq, ack, n=0, sack=None, win=64240, syn_opts=False, dup=0.0):
        s.P.append(dict(d=d, ts=tsend, ta=tarr, f=flags, seq=seq % M32, ack=ack % M32, n=n, sack=sack, win=win, syn=syn_opts, dup=dup))
    def handshake(s, t=None):
        t = s.t0 if t is None else t; r = s.rtt
        s.pkt('c', t, t, 'S', s.c, 0, syn_opts=True)
        s.pkt('s', t + r / 2, t + r / 2, 'SA', s.sisn_(), s.c + 1, syn_opts=True)
        s.pkt('c', t + r, t + r, 'A', s.c + 1, s.sisn_() + 1)
        return t + r
    def sisn_(s): return s.s
    def build(s, name, expected):
        P = sorted(s.P, key=lambda x: x['ta'])
        ids = {'c': 100, 's': 5000}
        order = {d: sorted([x for x in s.P if x['d'] == d], key=lambda x: x['ts']) for d in ('c', 's')}
        for d in ('c', 's'):
            for i, x in enumerate(order[d]): x['id'] = (ids[d] + i) % 65536 if s.ipid == 'inc' else 0
        out = []
        for x in P:
            opts = []
            if x['syn']:
                opts = [('MSS', 1460), ('SAckOK', b'')] if s.sack else [('MSS', 1460)]
                if s.ts: opts.append(('Timestamp', (int(x['ts'] * 1000) % M32, 0)))
            else:
                if s.ts: opts += [('NOP', None), ('NOP', None), ('Timestamp', (int(x['ts'] * 1000) % M32, max(0, int((x['ts'] - s.rtt / 2) * 1000)) % M32))]
                if x['sack']: opts += [('NOP', None), ('NOP', None), ('SAck', tuple(v % M32 for pair in x['sack'] for v in pair))]
            if x['d'] == 'c': e = Ether(src=CM, dst=SM) / IP(src=CI, dst=SI, id=x['id'], flags='DF') / TCP(sport=s.cport, dport=80, flags=x['f'], seq=x['seq'], ack=x['ack'], window=x['win'], options=opts) / Raw(b'x' * x['n'])
            else: e = Ether(src=SM, dst=CM) / IP(src=SI, dst=CI, id=x['id'], flags='DF') / TCP(sport=80, dport=s.cport, flags=x['f'], seq=x['seq'], ack=x['ack'], window=x['win'], options=opts) / Raw(b'x' * x['n'])
            b = raw(e); out.append((x['ta'], b))
            if x['dup']: out.append((x['ta'] + x['dup'], b))
        out.sort(key=lambda z: z[0])
        gen_io.wr_pcap(name + '.pcap', out); EXPECT[name] = expected
EXPECT = {}

def download(f, nseg, order=None, recv_delay=0.005, size=1000, gap=0.001, start=None, skip=(), acks=True, ack_every=2, first_off=1):
    """servidor envia nseg segmentos de 'size' bytes. order: lista de arribos (indices) -> tarr; skip: indices nao capturados."""
    t = (start if start is not None else f.t0 + f.rtt + 0.001)
    base = f.s + first_off
    send = {i: t + i * gap for i in range(nseg)}
    arr = {i: send[i] + recv_delay for i in range(nseg)}
    if order:  # order e a sequencia de CHEGADA: atribui os mesmos instantes de chegada nessa ordem
        slots = sorted(arr.values())
        for k, i in enumerate(order): arr[i] = slots[k]
    for i in range(nseg):
        if i in skip: continue
        f.pkt('s', send[i], arr[i], 'PA', base + i * size, f.c + 1, size)
    if acks:
        got = 0; seen = set(); last_ack = 0
        for k, i in enumerate(sorted([j for j in range(nseg) if j not in skip], key=lambda j: arr[j])):
            seen.add(i)
            nxt = 0
            while nxt in seen: nxt += 1
            if i in skip: continue
            if (nxt != last_ack) and (nxt % ack_every == 0 or k < nseg - 1 and nxt != i + 1) or nxt != last_ack and nxt == nseg:
                pass
            # um ACK por segmento recebido quando ha lacuna (dup ACK), senao a cada ack_every
            if nxt == last_ack and nxt < nseg:
                f.pkt('c', arr[i] + 0.0001, arr[i] + 0.0001, 'A', f.c + 1, base + nxt * size)  # dup ACK
            elif nxt % ack_every == 0 or nxt == nseg:
                f.pkt('c', arr[i] + 0.0001, arr[i] + 0.0001, 'A', f.c + 1, base + nxt * size)
            last_ack = nxt
    return send, arr, base

# S1 limpo
f = Flow(); f.handshake(); download(f, 20); f.build('s01-limpo', {})

# S2 reordenacao com TSval (um par trocado), sem perda
f = Flow(); f.handshake(); download(f, 12, order=[0, 1, 2, 3, 5, 4, 6, 7, 8, 9, 10, 11]); f.build('s02-reordenacao-ts', {'ooo': 1})
# S3 reordenacao sem TS, mas IP ID crescente
f = Flow(ts=False); f.handshake(); download(f, 12, order=[0, 1, 2, 3, 5, 4, 6, 7, 8, 9, 10, 11]); f.build('s03-reordenacao-ipid', {'ooo': 1})
# S4 reordenacao so com tempo (sem TS e IP ID constante): evidencia fraca, atraso minusculo
f = Flow(ts=False, ipid='zero'); f.handshake(); download(f, 12, order=[0, 1, 2, 3, 5, 4, 6, 7, 8, 9, 10, 11], gap=0.0002); f.build('s04-reordenacao-fraca', {'ooo': 1})

# S5 perda com RTO, captura no lado do remetente: original capturado, nenhum dup ACK suficiente
f = Flow(); f.handshake(); t = f.t0 + f.rtt + 0.001; base = f.s + 1
for i in range(8):
    if i == 3: f.pkt('s', t + i * .001, t + i * .001, 'PA', base + i * 1000, f.c + 1, 1000)   # original, perdido depois da captura
    else: f.pkt('s', t + i * .001, t + i * .001, 'PA', base + i * 1000, f.c + 1, 1000)
f.pkt('c', t + .012, t + .012, 'A', f.c + 1, base + 3000); f.pkt('c', t + .0125, t + .0125, 'A', f.c + 1, base + 3000)  # so 2 dup ACKs vindos das chegadas 4 e 5
f.pkt('s', t + .262, t + .262, 'PA', base + 3000, f.c + 1, 1000)  # retransmissao por timeout (250 ms depois)
f.pkt('c', t + .272, t + .272, 'A', f.c + 1, base + 8000)
f.build('s05-retransmissao-rto', {'retr': 1})

# S6 retransmissao rapida: 3 dup ACKs com SACK, captura no remetente
f = Flow(); f.handshake(); t = f.t0 + f.rtt + 0.001; base = f.s + 1
for i in range(8): f.pkt('s', t + i * .001, t + i * .001, 'PA', base + i * 1000, f.c + 1, 1000)
f.pkt('c', t + .0121, t + .0121, 'A', f.c + 1, base + 3000, sack=[(base + 4000, base + 5000)])
f.pkt('c', t + .0124, t + .0124, 'A', f.c + 1, base + 3000, sack=[(base + 4000, base + 6000)])
f.pkt('c', t + .0127, t + .0127, 'A', f.c + 1, base + 3000, sack=[(base + 4000, base + 7000)])
f.pkt('c', t + .0130, t + .0130, 'A', f.c + 1, base + 3000, sack=[(base + 4000, base + 8000)])
f.pkt('s', t + .0140, t + .0140, 'PA', base + 3000, f.c + 1, 1000)
f.pkt('c', t + .0250, t + .0250, 'A', f.c + 1, base + 8000)
f.build('s06-retransmissao-rapida-sack', {'retr': 1, 'fast': 1})

# S7 captura no lado do receptor: o original nunca aparece; 3 dup ACKs; retransmissao com TSval mais novo
f = Flow(); f.handshake(); t = f.t0 + f.rtt + 0.001; base = f.s + 1
for i in range(8):
    if i == 3: continue
    f.pkt('s', t + i * .001, t + i * .001 + .005, 'PA', base + i * 1000, f.c + 1, 1000)
f.pkt('c', t + .0101, t + .0101, 'A', f.c + 1, base + 3000, sack=[(base + 4000, base + 5000)])
f.pkt('c', t + .0111, t + .0111, 'A', f.c + 1, base + 3000, sack=[(base + 4000, base + 6000)])
f.pkt('c', t + .0121, t + .0121, 'A', f.c + 1, base + 3000, sack=[(base + 4000, base + 7000)])
f.pkt('c', t + .0131, t + .0131, 'A', f.c + 1, base + 3000, sack=[(base + 4000, base + 8000)])
f.pkt('s', t + .0200, t + .0250, 'PA', base + 3000, f.c + 1, 1000)   # reenviado depois dos dup ACKs chegarem ao remetente
f.pkt('c', t + .0260, t + .0260, 'A', f.c + 1, base + 8000)
f.build('s07-retransmissao-lado-receptor', {'retr': 1, 'fast': 1, 'lost': 1})

# S8 retransmissao parcial (segmento maior cobre o antigo e bytes novos)
f = Flow(); f.handshake(); t = f.t0 + f.rtt + 0.001; base = f.s + 1
f.pkt('s', t, t, 'PA', base, f.c + 1, 1000)
f.pkt('s', t + .300, t + .300, 'PA', base, f.c + 1, 2000)    # 0..2000: 1000 ja enviados + 1000 novos
f.pkt('c', t + .310, t + .310, 'A', f.c + 1, base + 2000)
f.build('s08-retransmissao-parcial', {'retr': 1, 'partial': 1})

# S9 retransmissao espuria: dados ja confirmados voltam a ser enviados
f = Flow(); f.handshake(); t = f.t0 + f.rtt + 0.001; base = f.s + 1
for i in range(4): f.pkt('s', t + i * .001, t + i * .001, 'PA', base + i * 1000, f.c + 1, 1000)
f.pkt('c', t + .006, t + .006, 'A', f.c + 1, base + 4000)
f.pkt('s', t + .250, t + .250, 'PA', base + 2000, f.c + 1, 1000)
f.pkt('c', t + .260, t + .260, 'A', f.c + 1, base + 4000)
f.build('s09-retransmissao-espuria', {'retr': 1, 'spurious': 1})

# S10 volta do numero de sequencia (wrap-around): sem perda, e uma retransmissao que cruza a virada
f = Flow(sisn=M32 - 5500); f.handshake(); download(f, 12); f.build('s10-wraparound-limpo', {})
f = Flow(sisn=M32 - 5500); f.handshake(); t = f.t0 + f.rtt + 0.001; base = f.s + 1
for i in range(10): f.pkt('s', t + i * .001, t + i * .001, 'PA', base + i * 1000, f.c + 1, 1000)
f.pkt('c', t + .012, t + .012, 'A', f.c + 1, base + 10000)
f.pkt('s', t + .300, t + .300, 'PA', base + 5000, f.c + 1, 1000)  # o segmento 5 cobre 2**32 - 500 ... 2**32 + 500
f.pkt('c', t + .310, t + .310, 'A', f.c + 1, base + 10000)
f.build('s10b-wraparound-retransmissao', {'retr': 1, 'spurious': 1})

# S11 duplicata na captura (SPAN): mesmos bytes, mesmo IP ID, microssegundos depois
f = Flow(); f.handshake()
t = f.t0 + f.rtt + 0.001; base = f.s + 1
for i in range(10): f.pkt('s', t + i * .001, t + i * .001, 'PA', base + i * 1000, f.c + 1, 1000, dup=0.00002)
f.pkt('c', t + .012, t + .012, 'A', f.c + 1, base + 10000, dup=0.00002)
f.build('s11-duplicata-de-captura', {'capDup': 10})

# S12 reutilizacao da conexao (mesma 4-tupla, ISN novo e menor)
f = Flow(sisn=4200000000, cisn=3000000); f.handshake(); download(f, 10); 
t = f.t0 + 0.2; f.pkt('s', t, t, 'FA', f.s + 1 + 10000, f.c + 1); f.pkt('c', t + .01, t + .01, 'FA', f.c + 1, f.s + 1 + 10001); f.pkt('s', t + .02, t + .02, 'A', f.s + 10002, f.c + 2)
g = Flow(sisn=1000, cisn=500, t0=f.t0 + 1.0); g.handshake(); download(g, 10)
f.P += g.P; f.build('s12-reutilizacao-de-conexao', {'reused': 1})

# S13 captura assimetrica: so o sentido servidor -> cliente
f = Flow(); f.handshake(); download(f, 10); f.P = [x for x in f.P if x['d'] == 's']; f.build('s13-assimetrica', {'oneWay': 1})

# S14 reordenacao frequente (5% de pares trocados), sem perda
order = list(range(300))
for i in range(5, 299, 20): order[i], order[i + 1] = order[i + 1], order[i]
f = Flow(); f.handshake(); download(f, 300, order=order); f.build('s14-reordenacao-frequente', {'ooo': 15})

# S15 reordenacao e perda real na mesma conexao
f = Flow(); f.handshake(); t = f.t0 + f.rtt + 0.001; base = f.s + 1
order = list(range(40)); order[5], order[6] = order[6], order[5]; order[20], order[21] = order[21], order[20]
send, arr, _ = download(f, 40, order=order, acks=True)
f.pkt('s', t + .500, t + .500, 'PA', base + 30000, f.c + 1, 1000)    # reenvio por timeout do segmento 30 (original ja capturado)
f.build('s15-reordenacao-e-perda', {'ooo': 2, 'retr': 1, 'spurious': 1})

# S16 lacuna preenchida com evidencia insuficiente (sem TS, IP ID zerado, atraso intermediario)
f = Flow(ts=False, ipid='zero'); f.handshake(); t = f.t0 + f.rtt + 0.001; base = f.s + 1
for i in range(8):
    if i == 3: continue
    f.pkt('s', t + i * .001, t + i * .001, 'PA', base + i * 1000, f.c + 1, 1000)
f.pkt('c', t + .0045, t + .0045, 'A', f.c + 1, base + 3000, sack=[(base + 4000, base + 5000)])
f.pkt('s', t + .0095, t + .0095, 'PA', base + 3000, f.c + 1, 1000)   # ~1,1 x RTT visto no handshake: nem curto demais, nem longo demais
f.pkt('c', t + .0100, t + .0100, 'A', f.c + 1, base + 8000)
f.build('s16-lacuna-indeterminada', {'holeUnknown': 1, 'lost': 1})

json.dump(EXPECT, open(OUT + 'expected.json', 'w'), indent=1, sort_keys=True)
print('ok', len(EXPECT), 'cenarios')
