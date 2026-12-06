/* RC.6 · M4 · PCAP-V6: filtros com o campo da família do endereço (CA-1 a CA-6, CA-8 e CA-9 da investigação rc.5).
   Capturas sintéticas geradas em memória (tests/gen/pcap_ipv6.js), iguais byte a byte às do pacote da investigação.
   [N] falha na baseline defeituosa (3c58ae5); [K] passa nas duas. CA-7 (TShark real) não é verificável aqui.
   Isto confere o texto emitido pelo analisador; não executa Wireshark nem TShark. */
'use strict';
const assert = require('assert'), crypto = require('crypto');
const Pcap = require(__dirname + '/../../js/pcap.js');
const { capturas, CAPTURAS_SHA256 } = require(__dirname + '/../gen/pcap_ipv6.js');
const { inventarioCompleto } = require(__dirname + '/../gen/filtros_pcap.js');
const BASE = require(__dirname + '/../fixtures/pcap-ipv6/filtros-baseline-3c58ae5.json');

let n = 0, falhas = 0;
const t = (name, fn) => { try { fn(); n++; console.log('PASS ' + name); } catch (e) { falhas++; console.log('FAIL ' + name + ' :: ' + String(e.message).replace(/\s+/g, " ").slice(0, 600)); } };

const C = capturas();
const INV = inventarioCompleto(Pcap);
const achado = (cap, id) => { const a = INV['sintetica/' + cap].achados.find(x => x[0] === id); return a ? a[1] : null; };
const v6 = '2001:db8::';

t('[K] as 12 capturas geradas são idênticas às do pacote da investigação (SHA-256)', () => {
  Object.keys(CAPTURAS_SHA256).forEach(k => assert.strictEqual(crypto.createHash('sha256').update(C[k]).digest('hex'), CAPTURAS_SHA256[k], k));
  assert.strictEqual(Object.keys(C).length, 12);
});

t('[N] CA-1 · varredura de portas IPv6: ipv6.src (captura só IPv6 e mista)', () => {
  const esp = 'tcp.flags.syn == 1 && tcp.flags.ack == 0 && ipv6.src == ' + v6 + '66';
  assert.strictEqual(achado('c2-v6-portscan', 'portscan-' + v6 + '66'), esp);
  assert.strictEqual(achado('c3-misto-v4-v6', 'portscan-' + v6 + '66'), esp);
});
t('[N] CA-2 · varredura de hosts IPv6: ipv6.src', () => {
  const esp = 'tcp.dstport == 445 && tcp.flags.syn == 1 && tcp.flags.ack == 0 && ipv6.src == ' + v6 + '77';
  assert.strictEqual(achado('c2-v6-sweep', 'sweep-' + v6 + '77'), esp);
  assert.strictEqual(achado('c3-misto-v4-v6', 'sweep-' + v6 + '77'), esp);
});
t('[N] CA-3 · varredura de ping IPv6: icmpv6.type == 128 e ipv6.src', () => {
  const esp = 'icmpv6.type == 128 && ipv6.src == ' + v6 + '88';
  assert.strictEqual(achado('c2-v6-pingsweep', 'pingsweep-' + v6 + '88'), esp);
  assert.strictEqual(achado('c3-misto-v4-v6', 'pingsweep-' + v6 + '88'), esp);
});
t('[N] CA-4 · transferência lenta IPv6: ipv6.addr nos dois endereços', () => {
  const esp = 'ipv6.addr == ' + v6 + 'a && ipv6.addr == ' + v6 + 'b && tcp.port == 5000 && tcp.port == 80';
  assert.strictEqual(achado('c2-v6-slow', 'slowxfer'), esp);
  assert.strictEqual(achado('c3-misto-v4-v6', 'slowxfer'), esp); // na mista, a heurística reporta o fluxo IPv6 (nota 1 da investigação)
});

const IPV4_7 = [
  ['c1-v4-portscan', 'portscan-10.0.0.66', 'tcp.flags.syn == 1 && tcp.flags.ack == 0 && ip.src == 10.0.0.66'],
  ['c1-v4-sweep', 'sweep-10.0.0.77', 'tcp.dstport == 445 && tcp.flags.syn == 1 && tcp.flags.ack == 0 && ip.src == 10.0.0.77'],
  ['c1-v4-pingsweep', 'pingsweep-10.0.0.88', 'icmp.type == 8 && ip.src == 10.0.0.88'],
  ['c1-v4-slow', 'slowxfer', 'ip.addr == 10.0.0.1 && ip.addr == 10.0.0.2 && tcp.port == 5000 && tcp.port == 80'],
  ['c3-misto-v4-v6', 'portscan-10.0.0.66', 'tcp.flags.syn == 1 && tcp.flags.ack == 0 && ip.src == 10.0.0.66'],
  ['c3-misto-v4-v6', 'sweep-10.0.0.77', 'tcp.dstport == 445 && tcp.flags.syn == 1 && tcp.flags.ack == 0 && ip.src == 10.0.0.77'],
  ['c3-misto-v4-v6', 'pingsweep-10.0.0.88', 'icmp.type == 8 && ip.src == 10.0.0.88']
];
t('[K] CA-5 · os 7 filtros IPv4 são byte a byte os da baseline', () => {
  IPV4_7.forEach(([cap, id, f]) => {
    assert.strictEqual(achado(cap, id), f, cap + ' ' + id);
    assert.ok(BASE['sintetica/' + cap].achados.some(x => x[0] === id && x[1] === f), 'baseline ' + cap + ' ' + id);
  });
});

/* Um termo de endereço é coerente quando o campo e o literal são da mesma família. */
function coerente(f) {
  const termos = f.split(/ && | \|\| /);
  const temV6 = /\bipv6\.|\bicmpv6\./.test(f), temV4 = /\bip\.(src|dst|addr)\b|\bicmp\.type == 8\b/.test(f);
  if (temV6 && temV4) return false; // nenhum filtro de endereço mistura as famílias
  return termos.every(x => {
    let m = x.match(/^ip\.(src|dst|addr) == (\S+)$/); if (m) return m[2].indexOf(':') < 0;
    m = x.match(/^ipv6\.(src|dst|addr) == (\S+)$/); if (m) return m[2].indexOf(':') >= 0;
    return true;
  });
}
t('[N] CA-6 · nenhum filtro (achado, diagnóstico ou texto exportado) mistura campo e endereço de famílias diferentes', () => {
  const ruins = [];
  Object.keys(INV).forEach(k => {
    const I = INV[k]; if (I.erro) return;
    I.achados.forEach(a => { if (!coerente(a[1])) ruins.push(k + ' achado ' + a[1]); });
    I.diagnosticos.forEach(d => { if (!coerente(d[2])) ruins.push(k + ' diagnóstico ' + d[2]); });
    I.texto.forEach(l => { const f = l.replace(/^.*Filtro no Wireshark: /, ''); if (!coerente(f)) ruins.push(k + ' texto ' + f); });
  });
  assert.deepStrictEqual(ruins, []);
});

/* Correção esperada aplicada ao inventário da baseline: só os termos com literal IPv6 mudam de campo. */
function corrigido(f) {
  let g = f.replace(/\bip\.(src|addr) == ([0-9a-f]*:[0-9a-f:]*)/g, 'ipv6.$1 == $2');
  if (g !== f) g = g.replace(/(^|: )icmp\.type == 8 && ipv6\.src/, '$1icmpv6.type == 128 && ipv6.src'); // o texto exportado tem o prefixo "Filtro no Wireshark: "
  return g;
}
t('[N] CA-8 e regressão · inventário completo (62 capturas versionadas ou sintéticas: achados, diagnósticos e texto) igual ao da baseline, salvo os filtros IPv6', () => {
  const esperado = {}, mudados = [];
  Object.keys(BASE).forEach(k => {
    const B = BASE[k];
    if (B.erro) { esperado[k] = B; return; }
    const map = f => { const g = corrigido(f); if (g !== f) mudados.push(k); return g; };
    esperado[k] = { achados: B.achados.map(a => [a[0], map(a[1])]), diagnosticos: B.diagnosticos.map(d => [d[0], d[1], map(d[2])]), texto: B.texto.map(l => map(l)) };
  });
  assert.deepStrictEqual(Object.keys(INV).sort(), Object.keys(BASE).sort());
  assert.deepStrictEqual(INV, esperado);
  // só as capturas sintéticas com IPv6 em achados de varredura ou transferência lenta mudam
  assert.deepStrictEqual([...new Set(mudados)].sort(), ['sintetica/c2-v6-pingsweep', 'sintetica/c2-v6-portscan', 'sintetica/c2-v6-slow', 'sintetica/c2-v6-sweep', 'sintetica/c3-misto-v4-v6']);
});
t('[K] CA-8 · synflood (IPv4 e IPv6) e UDP sobre IPv6 continuam sem campo de família e iguais à baseline', () => {
  const sf = 'tcp.flags.syn == 1 && tcp.flags.ack == 0 && tcp.dstport == 443';
  assert.strictEqual(achado('c1-v4-synflood', 'synflood-10.0.0.9:443'), sf);
  assert.strictEqual(achado('c2-v6-synflood', 'synflood-' + v6 + '9:443'), sf);
  assert.deepStrictEqual(INV['sintetica/c4-v6-udp-dns'], BASE['sintetica/c4-v6-udp-dns']);
});
t('[N] diagnósticos e exportação em texto herdam o filtro corrigido (reconhecimento e taxa-baixa)', () => {
  const D = INV['sintetica/c2-v6-portscan'].diagnosticos.filter(d => d[1] === 'reconhecimento').map(d => d[2]);
  assert.ok(D.length > 0 && D.every(f => f === 'tcp.flags.syn == 1 && tcp.flags.ack == 0 && ipv6.src == ' + v6 + '66'), JSON.stringify(D));
  const S = INV['sintetica/c2-v6-slow'].diagnosticos.filter(d => d[1] === 'taxa-baixa').map(d => d[2]);
  assert.ok(S.length > 0 && S.every(f => f.indexOf('ipv6.addr == ' + v6 + 'a') === 0), JSON.stringify(S));
  assert.ok(INV['sintetica/c2-v6-pingsweep'].texto.indexOf('   Filtro no Wireshark: icmpv6.type == 128 && ipv6.src == ' + v6 + '88') >= 0);
});
t('[K] decodificação e contagens inalteradas (pacotes IPv4 e IPv6 da captura mista)', () => {
  const R = Pcap.analyze(C['c3-misto-v4-v6']);
  assert.strictEqual(R.ipv4, 523); assert.strictEqual(R.ipv6, 523);
});

console.log('\n' + n + ' verificações passaram, ' + falhas + ' falharam');
if (falhas) process.exit(1);
