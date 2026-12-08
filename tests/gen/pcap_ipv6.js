/* Capturas sintéticas da investigação PCAP-V6 (rc.5, 05/12/2026), geradas em memória e de forma determinística.
   Os construtores e cenários são os de scripts/gerar-filtros-ipv6.js do pacote da investigação; os bytes de cada
   captura coincidem com os arquivos do pacote (SHA-256 em CAPTURAS_SHA256, conferido em pcap-ipv6.test.js).
   Endereços sintéticos: IPv6 de documentação (2001:db8::/32), IPv4 privado (10.0.0.0/8) e, só nas origens do synflood
   IPv4, a faixa 198.51.0.0/23 (sintética; não é faixa de documentação). Nenhum dado real. */
'use strict';
const u16 = n => [(n >> 8) & 255, n & 255];
const u16le = n => [n & 255, (n >> 8) & 255];
const u32le = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
const u32be = n => [(n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255];
const eth = (type, pl) => [2, 0, 0, 0, 0, 2, 2, 0, 0, 0, 0, 1, ...u16(type), ...pl];
const ip4h = (proto, s, d, pl) => [0x45, 0, ...u16(20 + pl.length), 0, 1, 0, 0, 64, proto, 0, 0, ...s, ...d, ...pl];
const ip6h = (nh, s, d, pl) => [0x60, 0, 0, 0, ...u16(pl.length), nh, 64, ...s, ...d, ...pl];
const tcp = (sp, dp, fl, seq = 1, ack = 0, data = []) => [...u16(sp), ...u16(dp), ...u32be(seq), ...u32be(ack), 0x50, fl, ...u16(65535), 0, 0, 0, 0, ...data];
const udp = (sp, dp, data) => [...u16(sp), ...u16(dp), ...u16(8 + data.length), 0, 0, ...data];
const echo4 = (id, sq) => [8, 0, 0, 0, ...u16(id), ...u16(sq)];
const echo6 = (id, sq) => [128, 0, 0, 0, ...u16(id), ...u16(sq)];
function dns(id, labels, resp, rcode) {
  const q = []; labels.forEach(l => { const b = Buffer.from(l, 'latin1'); q.push(b.length, ...b); }); q.push(0, 0, 1, 0, 1);
  return [...u16(id), resp ? 0x81 : 1, resp ? 0x80 | rcode : 0, 0, 1, 0, 0, 0, 0, 0, 0, ...q];
}
function pcap(frames) {
  const out = [...u32le(0xa1b2c3d4), ...u16le(2), ...u16le(4), ...u32le(0), ...u32le(0), ...u32le(65535), ...u32le(1)];
  frames.forEach(([t, f]) => { const s = Math.floor(t), us = Math.round((t - s) * 1e6); out.push(...u32le(s), ...u32le(us), ...u32le(f.length), ...u32le(f.length), ...f); });
  return Uint8Array.from(out);
}
const a6 = s => {
  let [h, t] = s.split('::'); h = h ? h.split(':') : []; t = t !== undefined ? (t ? t.split(':') : []) : [];
  const g = t.length || s.includes('::') ? [...h, ...Array(8 - h.length - t.length).fill('0'), ...t] : h;
  return g.flatMap(x => u16(parseInt(x, 16)));
};
const a4 = s => s.split('.').map(Number);
function Cap() { return { frames: [] }; }
function addTcp(c, t, fam, s, d, sp, dp, fl, seq, ack, data) {
  const seg = tcp(sp, dp, fl, seq, ack, data || []);
  c.frames.push([t, fam === 4 ? eth(0x0800, ip4h(6, a4(s), a4(d), seg)) : eth(0x86dd, ip6h(6, a6(s), a6(d), seg))]);
}
function addUdp(c, t, fam, s, d, sp, dp, data) {
  const seg = udp(sp, dp, data);
  c.frames.push([t, fam === 4 ? eth(0x0800, ip4h(17, a4(s), a4(d), seg)) : eth(0x86dd, ip6h(17, a6(s), a6(d), seg))]);
}
function addEcho(c, t, fam, s, d, i) {
  c.frames.push([t, fam === 4 ? eth(0x0800, ip4h(1, a4(s), a4(d), echo4(1, i))) : eth(0x86dd, ip6h(58, a6(s), a6(d), echo6(1, i)))]);
}
const SYN = 0x02, SYNACK = 0x12, ACK = 0x10, PSHACK = 0x18;
function portscan(c, fam, src, dst, t0) { for (let i = 0; i < 40; i++) addTcp(c, t0 + i * 0.01, fam, src, dst, 40000 + i, 1 + i, SYN, 1, 0); }
function sweep(c, fam, src, mk, t0) { for (let i = 0; i < 40; i++) addTcp(c, t0 + i * 0.01, fam, src, mk(i + 1), 41000 + i, 445, SYN, 1, 0); }
function pingsweep(c, fam, src, mk, t0) { for (let i = 0; i < 40; i++) addEcho(c, t0 + i * 0.01, fam, src, mk(i + 1), i); }
function slow(c, fam, A, B, t0) {
  let seq = 1;
  addTcp(c, t0, fam, A, B, 5000, 80, SYN, 0, 0); addTcp(c, t0 + 0.01, fam, B, A, 80, 5000, SYNACK, 0, 1); addTcp(c, t0 + 0.02, fam, A, B, 5000, 80, ACK, 1, 1);
  for (let i = 0; i < 400; i++) { addTcp(c, t0 + 0.1 + i * 0.05, fam, B, A, 80, 5000, PSHACK, seq, 1, new Array(1000).fill(65)); seq += 1000; }
}
function synflood(c, fam, mkSrc, dst, t0) { for (let i = 0; i < 300; i++) addTcp(c, t0 + i * 0.001, fam, mkSrc(i), dst, 1024 + i, 443, SYN, 1, 0); }

function capturas() {
  const CAPS = {};
  { const c = Cap(); portscan(c, 4, '10.0.0.66', '10.0.0.5', 1000); CAPS['c1-v4-portscan'] = c; }
  { const c = Cap(); sweep(c, 4, '10.0.0.77', i => '10.0.1.' + i, 1000); CAPS['c1-v4-sweep'] = c; }
  { const c = Cap(); pingsweep(c, 4, '10.0.0.88', i => '10.0.2.' + i, 1000); CAPS['c1-v4-pingsweep'] = c; }
  { const c = Cap(); slow(c, 4, '10.0.0.1', '10.0.0.2', 1000); CAPS['c1-v4-slow'] = c; }
  { const c = Cap(); synflood(c, 4, i => '198.51.' + ((i >> 8) & 255) + '.' + ((i % 250) + 1), '10.0.0.9', 1000); CAPS['c1-v4-synflood'] = c; }
  { const c = Cap(); portscan(c, 6, '2001:db8::66', '2001:db8::5', 1000); CAPS['c2-v6-portscan'] = c; }
  { const c = Cap(); sweep(c, 6, '2001:db8::77', i => '2001:db8:1::' + i.toString(16), 1000); CAPS['c2-v6-sweep'] = c; }
  { const c = Cap(); pingsweep(c, 6, '2001:db8::88', i => '2001:db8:2::' + i.toString(16), 1000); CAPS['c2-v6-pingsweep'] = c; }
  { const c = Cap(); slow(c, 6, '2001:db8::a', '2001:db8::b', 1000); CAPS['c2-v6-slow'] = c; }
  { const c = Cap(); synflood(c, 6, i => '2001:db8:100:' + (i >> 8).toString(16) + '::' + ((i % 250) + 1).toString(16), '2001:db8::9', 1000); CAPS['c2-v6-synflood'] = c; }
  { const c = Cap();
    portscan(c, 4, '10.0.0.66', '10.0.0.5', 1000); portscan(c, 6, '2001:db8::66', '2001:db8::5', 1000.003);
    pingsweep(c, 4, '10.0.0.88', i => '10.0.2.' + i, 1001); pingsweep(c, 6, '2001:db8::88', i => '2001:db8:2::' + i.toString(16), 1001.003);
    sweep(c, 4, '10.0.0.77', i => '10.0.1.' + i, 1002); sweep(c, 6, '2001:db8::77', i => '2001:db8:1::' + i.toString(16), 1002.003);
    slow(c, 4, '10.0.0.1', '10.0.0.2', 1003); slow(c, 6, '2001:db8::a', '2001:db8::b', 1003.0007);
    const ordem = c.frames.map((f, i) => i).sort((x, y) => c.frames[x][0] - c.frames[y][0]);
    c.frames = ordem.map(i => c.frames[i]);
    CAPS['c3-misto-v4-v6'] = c; }
  { const c = Cap();
    for (let i = 0; i < 40; i++) {
      const lab = ['host' + i, 'exemplo', 'invalid'];
      addUdp(c, 1000 + i * 0.05, 6, '2001:db8::10', '2001:db8::53', 30000 + i, 53, dns(i, lab, false, 0));
      addUdp(c, 1000 + i * 0.05 + 0.01, 6, '2001:db8::53', '2001:db8::10', 53, 30000 + i, dns(i, lab, true, i % 2 ? 3 : 2));
    }
    CAPS['c4-v6-udp-dns'] = c; }
  const out = {};
  Object.keys(CAPS).forEach(k => { out[k] = pcap(CAPS[k].frames); });
  return out;
}

const CAPTURAS_SHA256 = {
  'c1-v4-pingsweep': '6479c242ca2410a578961deb84a0e012c7c304a6b3b4fdbd785f90fb2098462d',
  'c1-v4-portscan': 'd565e414695cd33e7db24aaee41989a810b8701ae17defad5b09fac2c991b740',
  'c1-v4-slow': 'f8bdf2612c342a5dd83c24c20101e2c409ef8da28a640d526fa895b8aaf043e5',
  'c1-v4-sweep': '6966bbb14dacbac10cce3bb978d54e0595d14019827b8bdc00a1da3b5f6a2189',
  'c1-v4-synflood': '15e6f6f09ba4e81724145fa2213aba30e94bfd2cd5b8d337b904ffcf184f2afd',
  'c2-v6-pingsweep': '82c1e8b33995de484ef84e518734f812ed3d2535be8cd1f55eae9cb578442978',
  'c2-v6-portscan': '288e1266bb0ed1d90cc2953714307633697f67e2626e734635b5d89dd2582c30',
  'c2-v6-slow': '06c2e8f1063b4364f99ed44453473cbf8716a0efc9ccfe5222f20fec69ae4697',
  'c2-v6-sweep': 'd209be9692840a1aeace02a954985d00c4e6dba9e919f1c808d778f48bdfeeea',
  'c2-v6-synflood': '1249adc2d54e92f32cb09b32ae0021970fd92346c7669940961b4d45679411c5',
  'c3-misto-v4-v6': 'd34e2247690525d1186bfd79d1a3b465db99a737d8d7acd4cd90a32354e94684',
  'c4-v6-udp-dns': '78f6086e4ef6e5d1348393bd97d303a28383e1ecd1b305ff0db306d77a68923f'
};

module.exports = { capturas, CAPTURAS_SHA256 };

/* Uso direto: node tests/gen/pcap_ipv6.js <diretório> grava as 12 capturas (para os testes de interface). */
if (require.main === module) {
  const fs = require('fs'), path = require('path'), dir = process.argv[2];
  if (!dir) { console.error('uso: node tests/gen/pcap_ipv6.js <diretório>'); process.exit(2); }
  fs.mkdirSync(dir, { recursive: true });
  const c = capturas(); Object.keys(c).forEach(k => fs.writeFileSync(path.join(dir, k + '.pcap'), Buffer.from(c[k])));
}
