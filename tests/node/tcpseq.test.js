// Classificação de sequência TCP contra o GABARITO dos cenários sintéticos (tests/gen/gen_tcp_seq.py).
// O gabarito vem de como o tráfego foi construído, nunca da saída do analisador.
global.window = {};
const P = require(__dirname + '/../../js/pcap.js'), fs = require('fs');
const dir = __dirname + '/../fixtures/pcap-seq/';
const E = JSON.parse(fs.readFileSync(dir + 'expected.json', 'utf8'));
let n = 0, bad = 0;
const ok = (name, c, x) => { n++; if (!c) { bad++; console.log('FAIL', name, x === undefined ? '' : JSON.stringify(x)); } else console.log('PASS', name); };
const campos = { retr: 'retrans', ooo: 'outOfOrder', lost: 'lostSegs', spurious: 'spurious', fast: 'fastRetrans', partial: 'partialRetrans', holeUnknown: 'holeUnknown', capDup: 'captureDup', reused: 'reused', oneWay: 'oneWayFlows' };
Object.keys(E).sort().forEach(nome => {
  const R = P.analyze(new Uint8Array(fs.readFileSync(dir + nome + '.pcap')));
  const got = {}, want = {};
  Object.keys(campos).forEach(k => { got[k] = (R.tcp && R.tcp[campos[k]]) || 0; want[k] = E[nome][k] || 0; });
  ok(nome, JSON.stringify(got) === JSON.stringify(want), { esperado: want, obtido: got });
});
// consequências para o diagnóstico: reordenação pura nunca vira "perda de pacotes"
{
  const dx = nome => P.diagnose(P.analyze(new Uint8Array(fs.readFileSync(dir + nome + '.pcap'))), {}).diagnoses;
  ['s02-reordenacao-ts', 's03-reordenacao-ipid', 's14-reordenacao-frequente'].forEach(nome => {
    const ids = dx(nome).map(d => d.id);
    ok('sem diagnóstico de perda: ' + nome, !ids.includes('perda'), ids);
  });
  ok('reordenação frequente gera achado e diagnóstico de reordenação', dx('s14-reordenacao-frequente').some(d => d.id === 'reordenacao'), dx('s14-reordenacao-frequente').map(d => d.id));
  ok('perda real continua diagnosticada (RTO com 250 ms)', dx('s05-retransmissao-rto').length >= 1 && dx('s07-retransmissao-lado-receptor').length >= 1);
}
console.log('\n' + (n - bad) + '/' + n + ' verificações de sequência TCP');
process.exit(bad ? 1 : 0);
