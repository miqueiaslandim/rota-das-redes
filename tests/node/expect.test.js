global.window = {}; const P = require(__dirname + '/../../js/pcap.js'); const fs = require('fs');
let n = 0, bad = 0; const ok = (name, c, x) => { n++; if (!c) { bad++; console.log('FAIL', name, x || ''); } else console.log('PASS', name); };
const NEW = ['slowsrv', 'rto', 'fastretr', 'zerowin', 'slowxfer', 'rtt'];
const exp = { 'saudavel': [], 'servidor-lento': ['slowsrv'], 'rto': ['rto'], 'fast-retransmit': ['fastretr'], 'janela-zero': ['zerowin'], 'transferencia-lenta': ['slowxfer'], 'rtt-misto': ['rtt'], 'tudo-junto': ['slowsrv', 'rto', 'zerowin', 'slowxfer'] };
for (const ext of ['pcap', 'pcapng']) for (const k of Object.keys(exp)) {
  const R = P.analyze(new Uint8Array(fs.readFileSync(__dirname + '/../fixtures/pcap-scenarios/' + k + '.' + ext)));
  const got = NEW.filter(id => R.findings.some(f => f.id === id));
  ok(k + '.' + ext + ' -> [' + exp[k] + ']', JSON.stringify(got) === JSON.stringify(exp[k]), got);
}
{ const R = P.analyze(new Uint8Array(fs.readFileSync(__dirname + '/../fixtures/pcap-scenarios/usuario-lentidao.pcap'))); const got = NEW.filter(id => R.findings.some(f => f.id === id)); ok('arquivo do usuário: os 6 sinais de lentidão', got.length === 6, got); ok('arquivo do usuário: diagnóstico principal é de aplicação/servidor ou janela', ['app-lenta','janela'].includes(P.diagnose(R, { symptom: 'lento' }).diagnoses[0].id)); }
for (const k of ['servidor-lento-be.pcap', 'servidor-lento-nano.pcap']) { const R = P.analyze(new Uint8Array(fs.readFileSync(__dirname + '/../fixtures/pcap-scenarios/' + k))); ok(k, R.findings.some(f => f.id === 'slowsrv')); }
const R = P.analyze(new Uint8Array(fs.readFileSync(__dirname + '/../fixtures/pcap-scenarios/saudavel.pcap'))); ok('saudável sem alta/média', R.counts.alta === 0 && R.counts.media === 0, R.counts);
const D = P.diagnose(P.analyze(new Uint8Array(fs.readFileSync(__dirname + '/../fixtures/pcap-scenarios/tudo-junto.pcap'))), { symptom: 'lento' });
ok('tudo-junto gera >=4 diagnósticos', D.diagnoses.length >= 4, D.diagnoses.map(d => d.id));
console.log(`${n - bad}/${n}`); process.exit(bad ? 1 : 0);
