import struct, random, sys
from scapy.all import (Ether, Dot1Q, IP, IPv6, TCP, UDP, ICMP, ARP, DNS, DNSQR, DNSRR, BOOTP, DHCP, Raw, LLC, STP, ICMPv6ND_RA, raw)
from scapy.layers.inet6 import ICMPv6ND_RA
import scapy.layers.l2 as l2

random.seed(7)
import os as _os
HERE = _os.path.dirname(_os.path.abspath(__file__))
OUT = _os.path.join(HERE, '..', 'fixtures', 'pcap-basic') + '/'

def wr_pcap(name, pkts, le=True, nano=False, link=1, snaplen=65535):
    e = '<' if le else '>'
    magic = 0xa1b23c4d if nano else 0xa1b2c3d4
    with open(OUT + name, 'wb') as f:
        f.write(struct.pack(e + 'IHHiIII', magic, 2, 4, 0, 0, snaplen, link))
        for t, b in pkts:
            sec = int(t); frac = int(round((t - sec) * (1e9 if nano else 1e6)))
            f.write(struct.pack(e + 'IIII', sec, frac, len(b), len(b)))
            f.write(b)

def wr_pcapng(name, pkts, le=True, link=1, tsresol=6, spb_idx=None):
    e = '<' if le else '>'
    def blk(t, body):
        n = 12 + len(body)
        pad = (-len(body)) % 4
        body += b'\x00' * pad; n += pad
        return struct.pack(e + 'II', t, n) + body + struct.pack(e + 'I', n)
    out = b''
    out += blk(0x0A0D0D0A, struct.pack(e + 'IHHq', 0x1A2B3C4D, 1, 0, -1))
    opt = struct.pack(e + 'HHB', 9, 1, tsresol) + b'\x00' * 3 + struct.pack(e + 'HH', 0, 0)
    out += blk(1, struct.pack(e + 'HHI', link, 0, 65535) + opt)
    for i, (t, b) in enumerate(pkts):
        if spb_idx is not None and i in spb_idx:
            out += blk(3, struct.pack(e + 'I', len(b)) + b)
            continue
        ticks = int(round(t * (10 ** tsresol)))
        out += blk(6, struct.pack(e + 'IIIII', 0, ticks >> 32, ticks & 0xffffffff, len(b), len(b)) + b)
    open(OUT + name, 'wb').write(out)

M = lambda n: '02:00:00:00:00:%02x' % n
CL, SV, GW = M(1), M(2), M(254)

def tcp_session(t0, cip, sip, cp, sp, n_data=10, loss_every=0, rtt=0.001, cmac=CL, smac=SV, plen=500):
    pk = []; t = t0
    cseq, sseq = 1000, 5000
    def c(flags, seq, ack, data=b''):
        return Ether(src=cmac, dst=smac)/IP(src=cip, dst=sip)/TCP(sport=cp, dport=sp, flags=flags, seq=seq, ack=ack, options=[('MSS', 1460)] if flags == 'S' else [])/Raw(data)
    def s(flags, seq, ack, data=b''):
        return Ether(src=smac, dst=cmac)/IP(src=sip, dst=cip)/TCP(sport=sp, dport=cp, flags=flags, seq=seq, ack=ack, options=[('MSS', 1460)] if flags == 'SA' else [])/Raw(data)
    pk.append((t, raw(c('S', cseq, 0)))); t += rtt
    pk.append((t, raw(s('SA', sseq, cseq + 1)))); t += rtt
    cseq += 1; sseq += 1
    pk.append((t, raw(c('A', cseq, sseq)))); t += 0.0005
    for i in range(n_data):
        data = bytes([65 + i % 26]) * plen
        pk.append((t, raw(c('PA', cseq, sseq, data)))); t += 0.0005
        if loss_every and i % loss_every == 0:
            pk.append((t, raw(c('PA', cseq, sseq, data)))); t += 0.2   # retransmissao
        cseq += plen
        pk.append((t, raw(s('A', sseq, cseq)))); t += 0.0005
    pk.append((t, raw(c('FA', cseq, sseq)))); t += 0.0005
    pk.append((t, raw(s('FA', sseq, cseq + 1)))); t += 0.0005
    pk.append((t, raw(c('A', cseq + 1, sseq + 1))))
    return pk, t

# 1. limpa
pk = []; t = 1700000000.0
for i in range(3):
    p, t = tcp_session(t, '10.0.0.%d' % (10 + i), '10.0.0.100', 40000 + i, 443, n_data=12); pk += p; t += 0.01
pk.append((t, raw(Ether(src=CL, dst='ff:ff:ff:ff:ff:ff')/ARP(op=1, hwsrc=CL, psrc='10.0.0.10', pdst='10.0.0.100')))); t += 0.001
pk.append((t, raw(Ether(src=SV, dst=CL)/ARP(op=2, hwsrc=SV, psrc='10.0.0.100', hwdst=CL, pdst='10.0.0.10')))); t += 0.001
pk.append((t, raw(Ether(src=CL, dst=GW)/IP(src='10.0.0.10', dst='10.0.0.1')/UDP(sport=50000, dport=53)/DNS(id=7, rd=1, qd=DNSQR(qname='exemplo.com.br'))))); t += 0.01
pk.append((t, raw(Ether(src=GW, dst=CL)/IP(src='10.0.0.1', dst='10.0.0.10')/UDP(sport=53, dport=50000)/DNS(id=7, qr=1, rd=1, ra=1, qd=DNSQR(qname='exemplo.com.br'), an=DNSRR(rrname='exemplo.com.br', rdata='203.0.113.5'))))); t += 0.01
pk.append((t, raw(Ether(src=CL, dst=GW)/IP(src='10.0.0.10', dst='10.0.0.1')/ICMP(type=8)/Raw(b'x'*32)))); t += 0.001
pk.append((t, raw(Ether(src=GW, dst=CL)/IP(src='10.0.0.1', dst='10.0.0.10')/ICMP(type=0)/Raw(b'x'*32))))
wr_pcap('clean.pcap', pk)
wr_pcap('clean-be.pcap', pk, le=False)
wr_pcap('clean-nano.pcap', pk, nano=True)
wr_pcapng('clean.pcapng', pk)
wr_pcapng('clean-be.pcapng', pk, le=False)
wr_pcapng('clean-nano.pcapng', pk, tsresol=9)
wr_pcapng('clean-spb.pcapng', pk, spb_idx={5, 6})

# 2. retransmissoes
pk = []; t = 1700000000.0
p, t = tcp_session(t, '10.0.0.10', '10.0.0.100', 41000, 443, n_data=60, loss_every=3); pk += p
wr_pcap('retrans.pcap', pk)

# 3. varredura de portas + sweep de hosts
pk = []; t = 1700000000.0
for port in range(1, 61):
    pk.append((t, raw(Ether(src=M(66), dst=SV)/IP(src='10.0.0.66', dst='10.0.0.100')/TCP(sport=40000, dport=port, flags='S', seq=port)))); t += 0.001
    if port in (22, 80):
        pk.append((t, raw(Ether(src=SV, dst=M(66))/IP(src='10.0.0.100', dst='10.0.0.66')/TCP(sport=port, dport=40000, flags='SA', seq=9, ack=port+1)))); t += 0.001
    else:
        pk.append((t, raw(Ether(src=SV, dst=M(66))/IP(src='10.0.0.100', dst='10.0.0.66')/TCP(sport=port, dport=40000, flags='RA', seq=0, ack=port+1)))); t += 0.001
for h in range(1, 41):
    pk.append((t, raw(Ether(src=M(77), dst=GW)/IP(src='10.0.0.77', dst='10.0.1.%d' % h)/TCP(sport=41000, dport=445, flags='S')))); t += 0.001
wr_pcap('scan.pcap', pk)

# 4. syn flood
pk = []; t = 1700000000.0
for i in range(400):
    src = '198.51.%d.%d' % (random.randint(0, 255), random.randint(1, 254))
    pk.append((t, raw(Ether(src=M(9), dst=SV)/IP(src=src, dst='10.0.0.100')/TCP(sport=random.randint(1024, 65000), dport=80, flags='S', seq=random.randint(0, 2**32-1))))); t += 0.0005
    if i % 3 == 0:
        pk.append((t, raw(Ether(src=SV, dst=M(9))/IP(src='10.0.0.100', dst=src)/TCP(sport=80, dport=1234, flags='SA', seq=1, ack=1)))); t += 0.0005
wr_pcap('synflood.pcap', pk)

# 5. arp
pk = []; t = 1700000000.0
for i in range(6):
    pk.append((t, raw(Ether(src=M(0xa1), dst=CL)/ARP(op=2, hwsrc=M(0xa1), psrc='10.0.0.1', hwdst=CL, pdst='10.0.0.10')))); t += 0.1
    pk.append((t, raw(Ether(src=M(0xb2), dst=CL)/ARP(op=2, hwsrc=M(0xb2), psrc='10.0.0.1', hwdst=CL, pdst='10.0.0.10')))); t += 0.1
for i in range(5):
    pk.append((t, raw(Ether(src=CL, dst='ff:ff:ff:ff:ff:ff')/ARP(op=1, hwsrc=CL, psrc='10.0.0.10', pdst='10.0.0.99')))); t += 1.0
pk.append((t, raw(Ether(src=M(5), dst='ff:ff:ff:ff:ff:ff')/ARP(op=1, hwsrc=M(5), psrc='0.0.0.0', pdst='10.0.0.50')))); t += 0.1
pk.append((t, raw(Ether(src=M(6), dst=M(5))/ARP(op=2, hwsrc=M(6), psrc='10.0.0.50', hwdst=M(5), pdst='0.0.0.0'))))
wr_pcap('arp.pcap', pk)

# 6. loop de camada 2
pk = []; t = 1700000000.0
fr = raw(Ether(src=M(0x33), dst='ff:ff:ff:ff:ff:ff')/ARP(op=1, hwsrc=M(0x33), psrc='10.0.0.33', pdst='10.0.0.1'))
for i in range(600):
    pk.append((t, fr)); t += 0.0015
wr_pcap('loop.pcap', pk)

# 7. dns
pk = []; t = 1700000000.0
for i in range(25):
    lab = ''.join(random.choice('abcdef0123456789') for _ in range(50))
    q = lab + '.t.evil-example.net'
    pk.append((t, raw(Ether(src=CL, dst=GW)/IP(src='10.0.0.10', dst='10.0.0.1')/UDP(sport=51000 + i, dport=53)/DNS(id=100 + i, rd=1, qd=DNSQR(qname=q, qtype='TXT'))))); t += 0.05
    pk.append((t, raw(Ether(src=GW, dst=CL)/IP(src='10.0.0.1', dst='10.0.0.10')/UDP(sport=53, dport=51000 + i)/DNS(id=100 + i, qr=1, rd=1, ra=1, rcode=3, qd=DNSQR(qname=q, qtype='TXT'))))); t += 0.05
for i in range(12):
    pk.append((t, raw(Ether(src=CL, dst=GW)/IP(src='10.0.0.10', dst='10.0.0.1')/UDP(sport=52000 + i, dport=53)/DNS(id=300 + i, rd=1, qd=DNSQR(qname='sem-resposta%d.com' % i))))); t += 0.05
wr_pcap('dns.pcap', pk)

# 8. dhcp
def dhcp_pkt(src_mac, src_ip, dst_ip, typ, xid, server=None, sport=67, dport=68, chaddr=None):
    opts = [('message-type', typ)] + ([('server_id', server)] if server else []) + ['end']
    return raw(Ether(src=src_mac, dst='ff:ff:ff:ff:ff:ff')/IP(src=src_ip, dst=dst_ip)/UDP(sport=sport, dport=dport)/BOOTP(op=1 if sport == 68 else 2, xid=xid, chaddr=bytes.fromhex((chaddr or src_mac).replace(':', '')) + b'\0'*10)/DHCP(options=opts))
pk = []; t = 1700000000.0
pk.append((t, dhcp_pkt(CL, '0.0.0.0', '255.255.255.255', 'discover', 111, sport=68, dport=67))); t += 0.1
pk.append((t, dhcp_pkt(M(0xd1), '10.0.0.1', '255.255.255.255', 'offer', 111, server='10.0.0.1', chaddr=CL))); t += 0.05
pk.append((t, dhcp_pkt(M(0xd2), '10.0.0.2', '255.255.255.255', 'offer', 111, server='10.0.0.2', chaddr=CL))); t += 0.05
for i in range(4):
    pk.append((t, dhcp_pkt(M(0x10 + i), '0.0.0.0', '255.255.255.255', 'discover', 200 + i, sport=68, dport=67))); t += 3.0
pk.append((t, dhcp_pkt(M(0xd1), '10.0.0.1', '255.255.255.255', 'nak', 300, server='10.0.0.1', chaddr=CL)))
wr_pcap('dhcp.pcap', pk)

# 9. stp
def bpdu(src, root_mac, root_prio=32768, tc=False, tcn=False, vlan=None):
    if tcn:
        body = struct.pack('>HBB', 0, 0, 0x80)
    else:
        body = struct.pack('>HBBB', 0, 2, 2, 1 if tc else 0) + struct.pack('>H', root_prio) + bytes.fromhex(root_mac.replace(':', '')) + struct.pack('>I', 4) + struct.pack('>H', 32768) + bytes.fromhex(src.replace(':', '')) + struct.pack('>HHHHH', 0x8001, 0, 5120, 512, 3840)
    llc = bytes([0x42, 0x42, 0x03]) + body
    eth = bytes.fromhex('0180c2000000') + bytes.fromhex(src.replace(':', '')) + struct.pack('>H', len(llc))
    return eth + llc
pk = []; t = 1700000000.0
for i in range(5):
    pk.append((t, bpdu(M(0x40), M(0x40), tc=True))); t += 2.0
pk.append((t, bpdu(M(0x41), M(0x41)))); t += 2.0
pk.append((t, bpdu(M(0x42), M(0x40), tcn=True)))
wr_pcap('stp.pcap', pk)

# 10. icmp
pk = []; t = 1700000000.0
inner = IP(src='10.0.0.10', dst='203.0.113.9', flags='DF')/TCP(sport=40000, dport=443)
for i in range(3):
    pk.append((t, raw(Ether(src=GW, dst=CL)/IP(src='10.0.0.1', dst='10.0.0.10')/ICMP(type=3, code=4, nexthopmtu=1400)/inner))); t += 0.1
for i in range(8):
    pk.append((t, raw(Ether(src=GW, dst=CL)/IP(src='10.0.0.1', dst='10.0.0.10')/ICMP(type=11, code=0)/inner))); t += 0.1
for i in range(7):
    pk.append((t, raw(Ether(src=GW, dst=CL)/IP(src='10.0.0.1', dst='10.0.0.10')/ICMP(type=3, code=1)/inner))); t += 0.1
pk.append((t, raw(Ether(src=GW, dst=CL)/IP(src='10.0.0.1', dst='10.0.0.10')/ICMP(type=5, code=1, gw='10.0.0.2')/inner))); t += 0.1
for h in range(1, 31):
    pk.append((t, raw(Ether(src=M(88), dst=GW)/IP(src='10.0.0.88', dst='10.0.2.%d' % h)/ICMP(type=8)/Raw(b'p'*16)))); t += 0.01
wr_pcap('icmp.pcap', pk)

# 11. variantes de enlace: VLAN, SLL, IP bruto, IPv6 RA, telnet
pk = []; t = 1700000000.0
pkt = Ether(src=CL, dst=SV)/Dot1Q(vlan=20)/IP(src='10.20.0.10', dst='10.20.0.100')/TCP(sport=40000, dport=23, flags='PA', seq=1, ack=1)/Raw(b'login: ')
pk.append((t, raw(pkt))); t += 0.1
pk.append((t, raw(Ether(src=SV, dst=CL)/Dot1Q(vlan=20)/IP(src='10.20.0.100', dst='10.20.0.10')/TCP(sport=23, dport=40000, flags='PA', seq=1, ack=8)/Raw(b'Password: ')))); t += 0.1
wr_pcap('vlan.pcap', pk)
ip_only = [(1700000000.0 + i, raw(IP(src='10.9.9.%d' % (i + 1), dst='10.9.9.100')/UDP(sport=1000, dport=123)/Raw(b'ntp'))) for i in range(5)]
wr_pcap('rawip.pcap', ip_only, link=101)
sll = []
for i in range(5):
    b = raw(IP(src='10.8.8.1', dst='10.8.8.2')/TCP(sport=1234 + i, dport=22, flags='S'))
    hdr = struct.pack('>HHH8sH', 0, 1, 6, bytes.fromhex('020000000001') + b'\0\0', 0x0800)
    sll.append((1700000000.0 + i * 0.1, hdr + b))
wr_pcap('sll.pcap', sll, link=113)
ra = []
for i, m in enumerate([M(0xe1), M(0xe2)]):
    ra.append((1700000000.0 + i, raw(Ether(src=m, dst='33:33:00:00:00:01')/IPv6(src='fe80::%x' % (i + 1), dst='ff02::1')/ICMPv6ND_RA())))
wr_pcap('ra.pcap', ra)

# 12. arquivos defeituosos
d = open(OUT + 'clean.pcap', 'rb').read()
open(OUT + 'truncated.pcap', 'wb').write(d[:len(d) - 20])
open(OUT + 'garbage.pcap', 'wb').write(b'Isto nao e uma captura de rede, so texto.\n' * 5)
open(OUT + 'tiny.pcap', 'wb').write(b'\xd4\xc3\xb2\xa1')
open(OUT + 'empty-valid.pcap', 'wb').write(struct.pack('<IHHiIII', 0xa1b2c3d4, 2, 4, 0, 0, 65535, 1))
dn = open(OUT + 'clean.pcapng', 'rb').read()
open(OUT + 'truncated.pcapng', 'wb').write(dn[:len(dn) - 30])
print('ok')

# ---------- cenarios para o diagnostico ----------
def sess(t0, cip, sip, cp, sp, **kw):
    p, t = tcp_session(t0, cip, sip, cp, sp, **kw); return p, t

# zero window: servidor anuncia janela 0 varias vezes
pk = []; t = 1700000000.0
cs, ss = 1000, 5000
pk.append((t, raw(Ether(src=CL, dst=SV)/IP(src='10.0.0.10', dst='10.0.0.100')/TCP(sport=42000, dport=445, flags='S', seq=cs)))); t += 0.001
pk.append((t, raw(Ether(src=SV, dst=CL)/IP(src='10.0.0.100', dst='10.0.0.10')/TCP(sport=445, dport=42000, flags='SA', seq=ss, ack=cs+1)))); t += 0.001
cs += 1; ss += 1
for i in range(30):
    pk.append((t, raw(Ether(src=CL, dst=SV)/IP(src='10.0.0.10', dst='10.0.0.100')/TCP(sport=42000, dport=445, flags='PA', seq=cs, ack=ss)/Raw(b'z'*1000)))); t += 0.0005
    cs += 1000
    win = 0 if i % 3 == 2 else 8000
    pk.append((t, raw(Ether(src=SV, dst=CL)/IP(src='10.0.0.100', dst='10.0.0.10')/TCP(sport=445, dport=42000, flags='A', seq=ss, ack=cs, window=win)))); t += 0.0005
wr_pcap('zerowin.pcap', pk)

# mtu: MSS 1360, ICMP frag needed, retransmissoes
pk = []; t = 1700000000.0
pk.append((t, raw(Ether(src=CL, dst=GW)/IP(src='10.0.0.10', dst='10.8.0.5')/TCP(sport=43000, dport=443, flags='S', seq=1, options=[('MSS', 1360)])))); t += 0.02
pk.append((t, raw(Ether(src=GW, dst=CL)/IP(src='10.8.0.5', dst='10.0.0.10')/TCP(sport=443, dport=43000, flags='SA', seq=9, ack=2, options=[('MSS', 1360)])))); t += 0.02
pk.append((t, raw(Ether(src=CL, dst=GW)/IP(src='10.0.0.10', dst='10.8.0.5')/TCP(sport=43000, dport=443, flags='A', seq=2, ack=10)))); t += 0.02
for i in range(10):
    pk.append((t, raw(Ether(src=GW, dst=CL)/IP(src='10.8.0.5', dst='10.0.0.10')/TCP(sport=443, dport=43000, flags='PA', seq=10 + i*1300, ack=2)/Raw(b'q'*1300)))); t += 0.2
    pk.append((t, raw(Ether(src=GW, dst=CL)/IP(src='10.8.0.5', dst='10.0.0.10')/TCP(sport=443, dport=43000, flags='PA', seq=10 + i*1300, ack=2)/Raw(b'q'*1300)))); t += 0.4
for i in range(3):
    pk.append((t, raw(Ether(src=GW, dst=CL)/IP(src='10.0.0.254', dst='10.0.0.10')/ICMP(type=3, code=4, nexthopmtu=1400)/Raw(b'\x45'*28)))); t += 0.1
wr_pcap('mtu.pcap', pk)

# SYN sem resposta
pk = []; t = 1700000000.0
for i in range(8):
    pk.append((t, raw(Ether(src=CL, dst=GW)/IP(src='10.0.0.10', dst='10.9.9.9')/TCP(sport=44000, dport=8443, flags='S', seq=777)))); t += 1.0
wr_pcap('synretr.pcap', pk)

# dupacks: perda com trafego continuo
pk = []; t = 1700000000.0
cs, ss = 1000, 5000
pk.append((t, raw(Ether(src=CL, dst=SV)/IP(src='10.0.0.10', dst='10.0.0.100')/TCP(sport=45000, dport=80, flags='S', seq=cs)))); t += 0.001
pk.append((t, raw(Ether(src=SV, dst=CL)/IP(src='10.0.0.100', dst='10.0.0.10')/TCP(sport=80, dport=45000, flags='SA', seq=ss, ack=cs+1)))); t += 0.001
cs += 1; ss += 1
for k in range(8):
    base = cs
    pk.append((t, raw(Ether(src=CL, dst=SV)/IP(src='10.0.0.10', dst='10.0.0.100')/TCP(sport=45000, dport=80, flags='PA', seq=cs, ack=ss)/Raw(b'a'*500)))); t += 0.0005
    lost = cs + 500  # este nao aparece na captura? aparece, mas o receptor nao confirma: dup acks
    for j in range(1, 5):
        pk.append((t, raw(Ether(src=CL, dst=SV)/IP(src='10.0.0.10', dst='10.0.0.100')/TCP(sport=45000, dport=80, flags='PA', seq=cs + j*500, ack=ss)/Raw(b'a'*500)))); t += 0.0005
        pk.append((t, raw(Ether(src=SV, dst=CL)/IP(src='10.0.0.100', dst='10.0.0.10')/TCP(sport=80, dport=45000, flags='A', seq=ss, ack=cs + 500)))); t += 0.0005
    pk.append((t, raw(Ether(src=CL, dst=SV)/IP(src='10.0.0.10', dst='10.0.0.100')/TCP(sport=45000, dport=80, flags='PA', seq=cs + 500, ack=ss)/Raw(b'a'*500)))); t += 0.0005
    cs += 2500
    pk.append((t, raw(Ether(src=SV, dst=CL)/IP(src='10.0.0.100', dst='10.0.0.10')/TCP(sport=80, dport=45000, flags='A', seq=ss, ack=cs)))); t += 0.01
wr_pcap('dupack.pcap', pk)

# perda espalhada: varios hosts com retransmissao
pk = []; t = 1700000000.0
for i in range(6):
    p, t = sess(t, '10.0.1.%d' % (10 + i), '10.0.2.%d' % (20 + i), 46000 + i, 443, n_data=20, loss_every=4); pk += p; t += 0.05
wr_pcap('spread.pcap', pk)

# FHRP (GLBP): dois MACs virtuais para o VIP
pk = []; t = 1700000000.0
for i in range(6):
    for mac in ('00:07:b4:00:01:01', '00:07:b4:00:01:02'):
        pk.append((t, raw(Ether(src=mac, dst=CL)/ARP(op=2, hwsrc=mac, psrc='10.0.0.1', hwdst=CL, pdst='10.0.0.10')))); t += 0.1
wr_pcap('fhrp.pcap', pk)

# envenenamento: um MAC fala por varios IPs, inclusive o gateway
pk = []; t = 1700000000.0
for i in range(5):
    pk.append((t, raw(Ether(src=GW, dst=CL)/ARP(op=2, hwsrc=GW, psrc='10.0.0.1', hwdst=CL, pdst='10.0.0.10')))); t += 0.2
    for ip in ('10.0.0.1', '10.0.0.5', '10.0.0.6', '10.0.0.7'):
        pk.append((t, raw(Ether(src=M(0x99), dst=CL)/ARP(op=2, hwsrc=M(0x99), psrc=ip, hwdst=CL, pdst='10.0.0.10')))); t += 0.05
wr_pcap('poison.pcap', pk)

# RST em conexoes abertas
pk = []; t = 1700000000.0
for i in range(10):
    cs, ss = 100, 900
    cp = 47000 + i
    pk.append((t, raw(Ether(src=CL, dst=SV)/IP(src='10.0.0.10', dst='10.0.0.100')/TCP(sport=cp, dport=1521, flags='S', seq=cs)))); t += 0.001
    pk.append((t, raw(Ether(src=SV, dst=CL)/IP(src='10.0.0.100', dst='10.0.0.10')/TCP(sport=1521, dport=cp, flags='SA', seq=ss, ack=cs+1)))); t += 0.001
    pk.append((t, raw(Ether(src=CL, dst=SV)/IP(src='10.0.0.10', dst='10.0.0.100')/TCP(sport=cp, dport=1521, flags='PA', seq=cs+1, ack=ss+1)/Raw(b'x'*100)))); t += 0.001
    pk.append((t, raw(Ether(src=M(0xfe), dst=CL)/IP(src='10.0.0.100', dst='10.0.0.10')/TCP(sport=1521, dport=cp, flags='R', seq=ss+1, ack=0)))); t += 0.05
wr_pcap('rst.pcap', pk)
