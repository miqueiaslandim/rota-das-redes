import struct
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

