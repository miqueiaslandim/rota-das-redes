global.window = {};
const R = __dirname + '/../../js/';
const Progress = require(R + 'progress.js');
['data-trilha', 'data-quiz', 'data-labs', 'data-recursos', 'data-plano'].forEach(f => require(R + f + '.js'));
let n = 0, bad = 0;
const ok = (name, c, x) => { n++; if (!c) { bad++; console.log('FAIL', name, x || ''); } else console.log('PASS', name); };
const Q = window.QUIZ, L = window.LINES, T = window.TICKETS, LB = window.LABS, RES = window.RES;
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0 });

// 1. integridade dos dados
const ids = new Set(Q.map(q => q.id)); ok('ids de quiz únicos', ids.size === Q.length);
ok('quiz: 4 opções, why e topic', Q.every(q => q.opts.length === 4 && new Set(q.opts).size === 4 && q.why && q.topic));
ok('lab check completo', LB.every(l => l.check && l.check.opts.length === 4 && new Set(l.check.opts).size === 4 && l.check.why && l.check.q));
const tk = new Set(T.map(t => t.id)), lb = new Set(LB.map(l => l.id));
let miss = [];
L.forEach(l => l.stations.forEach(s => {
  const k = s.skills; if (!k) { miss.push(s.id + ':sem skills'); return; }
  (k.tk || []).forEach(t => { if (!tk.has(t)) miss.push(s.id + ':' + t); });
  (k.labs || []).forEach(t => { if (!lb.has(t)) miss.push(s.id + ':' + t); });
  (s.study || []).forEach(x => { if (!RES[x[0]]) miss.push(s.id + ':res ' + x[0]); });
  (s.res || []).forEach(x => { if (!RES[x]) miss.push(s.id + ':res ' + x); });
  const pool = Progress.poolOf(k, Q);
  (k.q || []).forEach(t => { if (!Q.some(q => q.topic === t)) miss.push(s.id + ':topic ' + t); });
  if (!k.q && !k.tk && !k.labs && !k.pcap && !k.trainer) miss.push(s.id + ':nada mede');
  if (k.q && pool.length < 2) miss.push(s.id + ':pool pequeno ' + pool.length);
}));
ok('toda estação referencia dados existentes', miss.length === 0, miss);
ok('estações medidas: 36', L.reduce((a, l) => a + l.stations.length, 0) === 36);

// 2. matemática
const f1 = L[0].stations[0];
let S = blank();
ok('começa em 0%', Progress.station(S, f1, Q).pct === 0);
const pool = Progress.poolOf(f1.skills, Q);
const need = Math.min(Progress.QMAX, pool.length);
pool.slice(0, need).forEach(q => S.qh[q.id] = 1);
let r = Progress.station(S, f1, Q);
ok('f1 só quiz: 100% com ' + need + ' acertos', r.pct === 100 && r.done, r);
S = blank(); pool.slice(0, 1).forEach(q => S.qh[q.id] = 1);
r = Progress.station(S, f1, Q); ok('1 acerto parcial', r.pct === Math.round(100 / need) && !r.done, r.pct);
S = blank(); pool.forEach(q => S.qh[q.id] = 0); ok('erro não conta', Progress.station(S, f1, Q).pct === 0);

const f3 = L[0].stations[2]; // quiz + trainer
S = blank(); Progress.poolOf(f3.skills, Q).slice(0, 6).forEach(q => S.qh[q.id] = 1);
r = Progress.station(S, f3, Q); ok('f3 só quiz fica entre 40 e 79%', r.pct >= 40 && r.pct < 80, r.pct);
S.trlv[1] = 12; r = Progress.station(S, f3, Q); ok('f3 quiz + treino: 100%', r.pct === 100, r.pct);
S.trlv[1] = 99; ok('excesso não passa de 100', Progress.station(S, f3, Q).pct === 100);

const f7 = L[0].stations[6]; // quiz + pcap
S = blank(); Progress.poolOf(f7.skills, Q).forEach(q => S.qh[q.id] = 1);
ok('f7 sem captura < 80', Progress.station(S, f7, Q).pct < 80);
S.pcapN = 1; ok('f7 com captura = 100', Progress.station(S, f7, Q).pct === 100);

const x8 = L[3].stations[7];
S = blank(); ok('x8 só tickets+pcap, começa 0', Progress.station(S, x8, Q).pct === 0);
x8.skills.tk.forEach(t => S.tickets[t] = true); S.pcapN = 1; ok('x8 completo 100', Progress.station(S, x8, Q).pct === 100);

// 3. toda estação alcança 100% e nenhuma passa de 80% sem esforço
let unreachable = [], free = [];
L.forEach(l => l.stations.forEach(s => {
  const k = s.skills; S = blank();
  if (Progress.station(S, s, Q).pct >= 80) free.push(s.id);
  Progress.poolOf(k, Q).forEach(q => S.qh[q.id] = 1);
  (k.tk || []).forEach(t => S.tickets[t] = true); (k.labs || []).forEach(t => S.labs[t] = true);
  if (k.trainer) k.trainer.lv.forEach(lv => S.trlv[lv] = 999); if (k.pcap) S.pcapN = 1;
  if (Progress.station(S, s, Q).pct !== 100) unreachable.push(s.id);
}));
ok('toda estação chega a 100%', unreachable.length === 0, unreachable);
ok('nenhuma começa dominada', free.length === 0, free);

// 4. linha
S = blank(); ok('linha 0%', Progress.line(S, L[0], Q).pct === 0 && Progress.line(S, L[0], Q).total === 8);
L[0].stations.forEach(s => { const k = s.skills; Progress.poolOf(k, Q).forEach(q => S.qh[q.id] = 1); (k.tk || []).forEach(t => S.tickets[t] = true); (k.labs || []).forEach(t => S.labs[t] = true); if (k.trainer) k.trainer.lv.forEach(lv => S.trlv[lv] = 99); if (k.pcap) S.pcapN = 1; });
const lp = Progress.line(S, L[0], Q); ok('linha 1 completa 100%', lp.pct === 100 && lp.done === 8, lp);

// 5. L4 tem fontes oficiais
const l4 = L[3].stations.map(s => (s.study || []).map(x => RES[x[0]].u).join(' ')).join(' ');
ok('L4 cita cisco.com e learningnetwork', /cisco\.com/.test(l4) && /learningnetwork\.cisco\.com/.test(l4));
ok('grupo CCIE é o link informado', RES.ccieGrupo.u === 'https://chat.whatsapp.com/ElkidNpopmK5wWNcgm2O0b');
ok('L1 principal é a página do Kalau', RES.kalau.u === 'https://gustavokalau.com.br/redes-para-iniciantes/' && window.SPINE.L1.link[1] === RES.kalau.u);

// 6. ENCOR gratuito: o livro pago nunca é o caminho principal
const enc = L[2].stations;
const paid = enc.filter(s => (s.study || []).some(x => x[0] === 'encorGuia'));
ok('ENCOR: livro pago fora das listas "estude por aqui"', paid.length === 0, paid.map(s => s.id));
ok('ENCOR: toda estação tem 2+ fontes de estudo', enc.every(s => (s.study || []).length >= 2), enc.filter(s => (s.study || []).length < 2).map(s => s.id));
const freeKeys = ['encorTopicos', 'encorNac', 'encorJeremy', 'encorJeremyFiles', 'encorBombal', 'encorH', 'devnet'];
ok('ENCOR: estudo só com fontes gratuitas verificadas', enc.every(s => s.study.every(x => freeKeys.includes(x[0]))), enc.map(s => s.study.map(x => x[0]).filter(k => !freeKeys.includes(k))).filter(a => a.length));
ok('ENCOR: livro pago marcado como PAGO e opcional', /PAGO/.test(RES.encorGuia.t) && /opcional/.test(RES.encorGuia.t));
ok('ENCOR: livro só em aprofundamento', enc.every(s => (s.res || []).includes('encorGuia')));
ok('ENCOR: espinha L3 gratuita', /gratuito/i.test(window.SPINE.L3.title) && /encor-exam-topics/.test(window.SPINE.L3.link2[1]) && /netacad\.com/.test(window.SPINE.L3.link[1]) && !/Cisco Press, 2ª edição/.test(JSON.stringify(window.SPINE.L3.steps)));
ok('ENCOR: espinha admite limites das fontes', /em andamento/.test(window.SPINE.L3.foot) && /blueprint anterior/.test(window.SPINE.L3.foot));
const cardE = window.CURSOS.filter(c => c.id === 'encor-gratis')[0];
ok('ENCOR: cartão de cursos gratuitos existe e é gratuito', !!cardE && /Gratuito/.test(cardE.cost) && cardE.links.length >= 4 && cardE.links.every(l => /^https:\/\//.test(l[1])));
ok('ENCOR: cartão avisa limites e prova paga', /em andamento/.test(cardE.note) && /prova/i.test(cardE.cost));
console.log(`\n${n - bad}/${n}`); process.exit(bad ? 1 : 0);
