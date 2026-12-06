/* RC.6 · M4 · CQL-01: valores tipados na origem dos filtros e contrato estreito da linha de comando do tshark (D-06).
   [N] falha na baseline (sem o contrato); [K] passa nas duas.
   Todos os textos hostis abaixo são sintéticos e NUNCA chegam a um shell: só filtros aceitos pelo contrato são passados,
   e a um shell local com uma função "tshark" de teste (o binário tshark não é executado).
   Validação sintática e de argumentos não é evidência de execução real no TShark nem da semântica no Wireshark. */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const Pcap = require(__dirname + '/../../js/pcap.js');
const { inventarioCompleto } = require(__dirname + '/../gen/filtros_pcap.js');

let n = 0, falhas = 0;
const t = (name, fn) => { try { fn(); n++; console.log('PASS ' + name); } catch (e) { falhas++; console.log('FAIL ' + name + ' :: ' + String(e.message).replace(/\s+/g, ' ').slice(0, 300)); } };
const T = Pcap._filtroTipado || {};
const cmd = f => (typeof Pcap.comandoTshark === 'function' ? Pcap.comandoTshark(f) : undefined);
const formatoAntigo = f => 'tshark -r captura.pcap -Y "' + String(f).replace(/"/g, '\\"') + '"'; // view-pcap.js até 3c58ae5

/* Filtros constantes do analisador (inventário por AST em 3c58ae5; o hífen de arp.duplicate-address-detected incluído) */
const CONSTANTES = ['arp.duplicate-address-detected', 'arp.isgratuitous == 0 && arp.opcode == 1', 'dhcp.option.dhcp == 1', 'dhcp.option.dhcp == 2',
  'dhcp.option.dhcp == 4', 'dhcp.option.dhcp == 6', 'dns', 'dns.flags.rcode != 0', 'dns.flags.rcode == 2 || dns.flags.rcode == 5', 'dns.flags.rcode == 3',
  'dns.qry.name.len > 60', 'dns.qry.type == 16', 'eth.dst == ff:ff:ff:ff:ff:ff', 'gre || vxlan || geneve || ip.proto == 4 || ip.proto == 41',
  'http.time > 1 || tcp.time_delta > 1', 'icmp.type == 11', 'icmp.type == 3', 'icmp.type == 3 && icmp.code == 4', 'icmp.type == 5', 'icmpv6.type == 134',
  'ip.flags.mf == 1 || ip.frag_offset > 0', 'stp', 'stp.flags.tc == 1', 'tcp', 'tcp.analysis.duplicate_ack', 'tcp.analysis.fast_retransmission || tcp.analysis.duplicate_ack',
  'tcp.analysis.initial_rtt > 0.15', 'tcp.analysis.lost_segment', 'tcp.analysis.out_of_order', 'tcp.analysis.out_of_order || tcp.analysis.retransmission',
  'tcp.analysis.retransmission', 'tcp.analysis.retransmission && frame.time_delta_displayed < 0.001', 'tcp.analysis.retransmission && tcp.flags.syn == 1',
  'tcp.analysis.spurious_retransmission', 'tcp.analysis.zero_window', 'tcp.flags.reset == 1', 'tcp.flags.reset == 1 && tcp.flags.ack == 1',
  'tcp.flags.syn == 1 && tcp.flags.ack == 0', 'tcp.options.mss_val < 1380', 'tcp.time_delta > 1', 'telnet || ftp || tftp', 'vlan'];
/* Combinações dinâmicas autorizadas (produtores atuais), com IPv4, IPv6 e as formas comprimidas de ip6() */
const DINAMICOS = ['tcp.flags.syn == 1 && tcp.flags.ack == 0 && ip.src == 192.0.2.23', 'tcp.flags.syn == 1 && tcp.flags.ack == 0 && ipv6.src == 2001:db8::23',
  'tcp.dstport == 445 && tcp.flags.syn == 1 && tcp.flags.ack == 0 && ipv6.src == fe80::1', 'icmp.type == 8 && ip.src == 10.0.0.88',
  'icmpv6.type == 128 && ipv6.src == ::', 'icmpv6.type == 128 && ipv6.src == ::1', 'icmpv6.type == 128 && ipv6.src == 2001:db8:0:1:2:3:4:5',
  'ipv6.addr == 2001:db8::a && ipv6.addr == 2001:db8::b && tcp.port == 5000 && tcp.port == 80',
  'ip.addr == 10.0.0.1 && ip.addr == 10.0.0.2 && tcp.port == 0 && tcp.port == 65535', 'tcp.flags.syn == 1 && tcp.flags.ack == 0 && tcp.dstport == 443'];
/* Textos fora do contrato (sintéticos; nunca executados) */
const FORA = ['', ' ', 'tcp ', ' tcp', 'tcp  && tcp', 'frame contains "x"', 'ip.src == 10.0.0.1"', 'ip.src == 10.0.0.1\\', 'tcp && $(id)', 'tcp && `id`',
  'tcp; id', 'tcp && id', 'tcp\nid', 'dns.flags.rcode == %PATH%', 'tcp.flags.syn == !1', '!tcp', 'not tcp', 'tcp && dns || stp', '-o tcp', '--version',
  'ip.src == 2001:db8::1', 'ipv6.src == 10.0.0.1', 'ipv6.addr == 999:xyz', 'ipv6.src == 2001:db8::1::2', 'ipv6.src == 1:2:3:4:5:6:7:8:9', 'ipv6.src == 2001:DB8::1',
  'ip.src == 10.0.0.256', 'ip.src == 010.0.0.1', 'tcp.port == 65536', 'tcp.port == -1', 'tcp.port == 080', 'tcp.flags.syn >= 1', 'tcp.flags.syn = 1',
  'tcp.flags.syn == 1 &&', 'tcp == 1', 'dns.flags.rcode', 'eth.dst == FF:FF:FF:FF:FF:FF', 'http.time > 1.', 'campo.inexistente == 1', 'tcp.analysis.flags',
  'tcp && tcp && tcp && tcp && tcp && tcp && tcp && tcp && tcp && tcp && tcp && tcp && tcp', 'ip.src == 10.0.0.1 && ' + 'tcp && '.repeat(40) + 'tcp',
  'ip.src == 10.0.0.1 && ip.src == 10.0.0.2 ', 'ip.src == １0.0.0.1'];

t('[N] o contrato está exposto (Pcap.comandoTshark, Pcap.filtroTerminalOk e os construtores tipados)', () => {
  assert.strictEqual(typeof Pcap.comandoTshark, 'function'); assert.strictEqual(typeof Pcap.filtroTerminalOk, 'function');
  ['ehV4', 'ehV6', 'ehPorta', 'termoIP', 'termoPorta', 'filtroE'].forEach(k => assert.strictEqual(typeof T[k], 'function', k));
});
t('[N] valores tipados na origem: endereços IPv4 e IPv6 e portas válidos ou recusados', () => {
  ['0.0.0.0', '10.0.0.1', '192.0.2.23', '255.255.255.255'].forEach(a => assert.ok(T.ehV4(a) && !T.ehV6(a), a));
  ['::', '::1', '2001:db8::66', 'fe80::1', '1:2:3:4:5:6:7:8', '2001:db8:0:1:2:3:4::'].forEach(a => assert.ok(T.ehV6(a) && !T.ehV4(a), a));
  ['', '10.0.0', '10.0.0.256', '010.0.0.1', '10.0.0.1 ', ' 10.0.0.1', '10.0.0.1;id', '1.2.3.4.5', '2001:DB8::1', '2001:db8::g', 'a::b::c', '1:2:3:4:5:6:7:8:9',
    '1:2:3:4:5:6:7', ':::', '12345::1', null, undefined, 10, {}].forEach(a => assert.ok(!T.ehV4(a) && !T.ehV6(a), JSON.stringify(a)));
  [0, 80, '443', 65535].forEach(p => assert.ok(T.ehPorta(p), p));
  [-1, 65536, '080', '80 ', 'abc', '', '1e3', null].forEach(p => assert.ok(!T.ehPorta(p), JSON.stringify(p)));
  assert.strictEqual(T.termoIP('2001:db8::66', 'src'), 'ipv6.src == 2001:db8::66');
  assert.strictEqual(T.termoIP('10.0.0.66', 'addr'), 'ip.addr == 10.0.0.66');
  assert.strictEqual(T.termoIP('10.0.0.1"; id; "', 'src'), null);
  assert.strictEqual(T.termoPorta('tcp.port', '80;id'), null);
  assert.strictEqual(T.filtroE(['tcp.flags.syn == 1', T.termoIP('x', 'src')]), '', 'valor recusado: sem filtro');
  assert.strictEqual(T.filtroE(['tcp.flags.syn == 1', T.termoIP('10.0.0.1', 'src')]), 'tcp.flags.syn == 1 && ip.src == 10.0.0.1');
});
t('[N] contrato aceita os 42 filtros constantes (inclusive o hífen) e as combinações dinâmicas autorizadas, IPv4 e IPv6', () => {
  assert.strictEqual(CONSTANTES.length, 42);
  const src = fs.readFileSync(__dirname + '/../../js/pcap.js', 'utf8');
  CONSTANTES.forEach(f => { assert.ok(src.indexOf("'" + f + "'") >= 0, 'constante ausente do analisador: ' + f); assert.ok(Pcap.filtroTerminalOk(f), f); });
  DINAMICOS.forEach(f => assert.ok(Pcap.filtroTerminalOk(f), f));
});
t('[N] contrato recusa os textos fora da gramática: aspas, barra, $, crase, ;, quebra de linha, %, !, opções, campos e valores de outra família ou tipo', () => {
  FORA.forEach(f => { assert.strictEqual(Pcap.filtroTerminalOk(f), false, JSON.stringify(f)); assert.strictEqual(cmd(f), null, JSON.stringify(f)); });
  [null, undefined, 42, {}, ['tcp']].forEach(f => assert.strictEqual(cmd(f), null, String(f)));
});

const INV = inventarioCompleto(Pcap);
const emitidos = new Set();
Object.keys(INV).forEach(k => { const I = INV[k]; if (I.erro) return; I.achados.forEach(a => emitidos.add(a[1])); I.diagnosticos.forEach(d => emitidos.add(d[2])); });
t('[N] todo filtro emitido nas 62 capturas (achados e diagnósticos) cabe no contrato; a linha do tshark é igual à do formato anterior', () => {
  assert.ok(emitidos.size >= 40, 'inventário pequeno demais: ' + emitidos.size);
  emitidos.forEach(f => { assert.ok(Pcap.filtroTerminalOk(f), f); assert.strictEqual(cmd(f), formatoAntigo(f), f); });
});
t('[K] exportação em texto continua mostrando o filtro do Wireshark (sem linha de terminal)', () => {
  const linhas = [].concat(...Object.values(INV).filter(I => !I.erro).map(I => I.texto));
  assert.ok(linhas.length > 0 && linhas.every(l => /^ {3}Filtro no Wireshark: \S/.test(l) && l.indexOf('tshark') < 0));
});

/* D-06: shells POSIX. Cada comando aceito é passado a um shell local que define tshark() como função de teste: ela confere
   os 4 argumentos e imprime o quarto. O binário tshark não é chamado. Só entram filtros aceitos pelo contrato. */
const STUB = 'tshark() { [ "$#" -eq 4 ] && [ "$1" = -r ] && [ "$2" = captura.pcap ] && [ "$3" = -Y ] || { echo "ARGS:$#" >&2; return 7; }; printf "%s\\n" "$4"; }; ';
const amostra = [...new Set([...emitidos, ...CONSTANTES, ...DINAMICOS])].sort();
/* na baseline (sem comandoTshark) usa o formato anterior, que gera a mesma linha para estes filtros benignos */
const linha = f => (typeof Pcap.comandoTshark === 'function' ? Pcap.comandoTshark(f) : formatoAntigo(f));
const SHELLS = ['/usr/bin/bash', '/usr/bin/dash', '/usr/bin/zsh'].filter(s => fs.existsSync(s));
const DIR = fs.mkdtempSync(path.join(require('os').tmpdir(), 'rdr-cql01-'));
SHELLS.forEach(sh => {
  t('[K] ' + path.basename(sh) + ' não interativo: o argumento de -Y chega inteiro (' + amostra.length + ' filtros)', () => {
    const script = STUB + amostra.map(f => linha(f)).join('\n') + '\n';
    const r = spawnSync(sh, ['-c', script], { encoding: 'utf8', cwd: DIR, env: { PATH: '/usr/bin:/bin', LC_ALL: 'C' }, timeout: 10000 });
    assert.strictEqual(r.status, 0, r.stderr); assert.strictEqual(r.stderr, '');
    assert.deepStrictEqual(r.stdout.split('\n').slice(0, -1), amostra);
  });
});
/* Interativo com expansão de histórico ligada (o caso de "!=" no bash). Sem terminal: o shell lê os comandos da entrada padrão. */
[['/usr/bin/bash', ['--noprofile', '--norc', '-i'], 'set -H'], ['/usr/bin/dash', ['-i'], ':']].filter(x => fs.existsSync(x[0])).forEach(([sh, args, hist]) => {
  t('[K] ' + path.basename(sh) + ' interativo' + (hist === 'set -H' ? ' com expansão de histórico' : '') + ': o argumento de -Y chega inteiro', () => {
    // controle positivo (bash): a expansão de histórico está ativa, então "x!!y" vira "xtruey"
    const controle = hist === 'set -H' ? 'true\nprintf "%s\\n" "CONTROLE x!!y"\n' : '';
    const entrada = hist + '\n' + controle + STUB + '\n' + amostra.map(f => linha(f)).join('\n') + '\nexit 0\n';
    const r = spawnSync(sh, args, { input: entrada, encoding: 'utf8', cwd: DIR, env: { PATH: '/usr/bin:/bin', LC_ALL: 'C', HOME: DIR, PS1: '', TERM: 'dumb' }, timeout: 10000 });
    assert.strictEqual(r.status, 0, r.stderr.slice(0, 300));
    const saida = r.stdout.split('\n').filter(Boolean);
    if (controle) assert.strictEqual(saida.shift(), 'CONTROLE xtruey', 'controle: expansão de histórico inativa');
    assert.deepStrictEqual(saida, amostra);
  });
});
console.log('shells disponíveis: ' + SHELLS.map(s => path.basename(s)).join(', ') + (SHELLS.some(s => /zsh$/.test(s)) ? '' : ' (zsh ausente neste ambiente: não executado)') + '; PowerShell e cmd: não garantidos (D-06), não testados');
fs.rmSync(DIR, { recursive: true, force: true });

console.log('\n' + n + ' verificações passaram, ' + falhas + ' falharam');
if (falhas) process.exit(1);
