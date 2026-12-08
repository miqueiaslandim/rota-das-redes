#!/usr/bin/env node
/* Rota das Redes · RC.6 · gera as fixtures históricas SINTÉTICAS usadas na caracterização e na migração.
   Cada estado é gravado pelo código real da versão que o produziria (cópias literais em tests/fixtures/stores-antigas/),
   e o resultado esperado é calculado pela baseline 4fd1ccd (js/rdr.js + js/data-desafios.js, inalterados).
   Executado uma vez sobre a baseline. Reexecutar depois da RC.6 NÃO é o objetivo: as fixtures são o registro histórico.
   Uso: node tests/fixtures/rc6/gerar.js */
'use strict';
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..', '..', '..');
global.window = global;
const D = require(path.join(RAIZ, 'js', 'data-desafios.js')), R = require(path.join(RAIZ, 'js', 'rdr.js'));
const ANT = path.join(RAIZ, 'tests', 'fixtures', 'stores-antigas');

class LS { constructor() { this.m = new Map(); } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }

const ids = rec => D[rec].banco.map(q => q.id).slice(0, D[rec].perguntas);
/* respostas canônicas: 0 = correta. 'acertos' primeiras certas, demais com a alternativa 1 (errada). */
const tent = (rec, acertos, ini, fim, comAt) => {
  const t = { v: '1.2', ids: ids(rec), resp: ids(rec).map((_, i) => i < acertos ? 0 : 1), ini };
  if (comAt) t.at = ids(rec).map((_, i) => i < acertos ? ini + 10 + i : 0);
  if (fim !== undefined) t.fim = fim;
  return t;
};
const aberta = (rec, respondidas, ini, comAt) => {
  const t = { v: '1.2', ids: ids(rec), resp: ids(rec).map((_, i) => i < respondidas ? (i % 3 === 0 ? 2 : 0) : -1), ini };
  if (comAt) t.at = ids(rec).map((_, i) => i < respondidas ? ini + 10 + i : 0);
  return t;
};
const ntFinal = (score, closedAt, aprovavel) => ({ score, rubric: 3, mode: 'avaliacao', blind: false, restored: aprovavel, rootCorrected: aprovavel,
  understood: aprovavel, validated: aprovavel, closedAt, outcome: aprovavel ? 'resolvido' : 'parcial', final: 'rdr-nt' });
const ntComum = (score, closedAt, blind) => ({ score, rubric: 3, mode: 'avaliacao', blind: !!blind, restored: true, rootCorrected: true,
  understood: true, validated: true, closedAt, outcome: 'resolvido' });

function estadoBase(Game, comDesafios, comFinal, comAt) {
  const S = { labs: { lab1: true, lab2: true, lab3: true }, tickets: { 't-f1-01': true }, qh: { q101: 1, q102: 0, q103: 1 }, trlv: { 1: 30 }, pcapN: 2,
    noc: {}, trainer: { answered: 40, correct: 35, streak: 2, best: 9 }, quiz: { best: { 'quiz-1': 8 } }, placement: null, gm: Game.blankGm() };
  S.gm.xp = 500;
  const at1 = { 'nt-ospf-aval-0001': ntComum(78, Date.UTC(2026, 11, 4, 10), true) };
  if (comFinal) at1['nt-ospf-final-0002'] = ntFinal(85, Date.UTC(2026, 11, 5, 10), true);
  S.noc['inc-ospf-filial'] = { attempts: at1 };
  S.noc['inc-bgp-parceiro'] = { attempts: { 'nt-bgp-aval-0001': ntComum(82, Date.UTC(2026, 11, 4, 11), false) } };
  if (comDesafios) {
    S.desafios = {
      'rdr-nf': { tentativas: { 'dsf-nf-reprov-0001': tent('rdr-nf', 12, 1000, 2000, comAt), 'dsf-nf-aprov-0002': tent('rdr-nf', 16, 3000, 4000, comAt) } },
      'rdr-np': { tentativas: { 'dsf-np-aberta-0001': aberta('rdr-np', 7, 5000, comAt) } },
      'rdr-an': { tentativas: { 'dsf-an-reprov-0001': tent('rdr-an', 23, 6000, 7000, comAt), 'dsf-an-aprov-0002': tent('rdr-an', 30, 8000, 9000, comAt) } }
    };
    /* registros que NÃO podem ser associados com segurança à r1 (6.2 da aprovação): outra versão de critérios,
       questão fora do banco do reconhecimento e forma com tamanho diferente do banco */
    S.desafios['rdr-nf'].tentativas['dsf-nf-v11-0003'] = Object.assign(tent('rdr-nf', 20, 9100, 9200, comAt), { v: '1.1' });
    S.desafios['rdr-nf'].tentativas['dsf-nf-alheia-0004'] = Object.assign(tent('rdr-nf', 20, 9300, 9400, comAt), { ids: ids('rdr-np').slice(0, 20) });
    S.desafios['rdr-nf'].tentativas['dsf-nf-curta-0005'] = (() => { const t = tent('rdr-nf', 19, 9500, 9600, comAt); t.ids = t.ids.slice(0, 19); t.resp = t.resp.slice(0, 19); if (t.at) t.at = t.at.slice(0, 19); return t; })();
  }
  return S;
}

function grava(versao, comDesafios, comFinal, comAt) {
  const dir = path.join(ANT, versao);
  const Game = require(path.join(dir, 'gamify.js'));
  const Store = require(path.join(dir, 'store.js'));
  const blank = () => { const b = { labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() }; if (comDesafios) b.desafios = {}; return b; };
  let t = Date.UTC(2026, 11, 5, 15); const now = () => new Date(t++); let k = 0; const rand = () => 'fx' + versao + (++k);
  const ls = new LS(), st = Store.create({ storage: ls, blank, now, rand });
  const S = st.load().state; Object.assign(S, estadoBase(Game, comDesafios, comFinal, comAt));
  st.save(S);
  return { versao, chaves: Object.fromEntries([...ls.m.entries()].filter(([key]) => !key.includes(':backup:'))) };
}

/* resultado esperado pela baseline: para cada reconhecimento com questões, as tentativas encerradas corrigidas e a aberta;
   para o NT, a tentativa final aprovada. Calculado sobre os dados como a baseline os lê (Store da baseline). */
function esperado(chaves) {
  const Store = require(path.join(RAIZ, 'js', 'store.js')), Game = require(path.join(RAIZ, 'js', 'gamify.js'));
  const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
  const ls = new LS(); Object.entries(chaves).forEach(([k, v]) => ls.setItem(k, v));
  const S = Store.create({ storage: ls, blank }).load().state, out = { xp: S.gm.xp, desafios: {} };
  ['rdr-nf', 'rdr-np', 'rdr-an', 'rdr-nt'].forEach(rec => {
    const d = R.desafio(rec, { S, DESAFIOS: D });
    out.desafios[rec] = {
      encerradas: (d.tentativas || []).map(x => x.r ? { id: x.id, acertos: x.r.acertos, total: x.r.total, nota: x.r.nota, aprovado: x.r.aprovado } : { id: x.id, incidente: x.incidente, aprovado: x.aprovado }),
      aberta: d.aberta ? { id: d.aberta.id, resp: d.aberta.t.resp } : null,
      aprovada: d.aprovada ? d.aprovada.id : null
    };
  });
  return out;
}

const fixtures = [
  ['schema2-b05', grava('b05', false, false, false)],
  ['schema2-rc4', grava('rc4', true, true, false)],
  ['schema3-rc5', grava('rc5', true, true, true)]
];
fixtures.forEach(([nome, f]) => {
  const env = JSON.parse(f.chaves['rota-das-redes:v2']);
  const doc = { nome, gravadoPor: f.versao, schema: env.schema, descricao: 'Estado sintético gravado pelo código literal da versão ' + f.versao + ' (tests/fixtures/stores-antigas/' + f.versao + ').',
    chaves: f.chaves, esperadoBaseline: esperado(f.chaves) };
  fs.writeFileSync(path.join(__dirname, nome + '.json'), JSON.stringify(doc, null, 1) + '\n');
  console.log(nome, 'schema', env.schema, 'aprovadas', Object.entries(doc.esperadoBaseline.desafios).map(([r, x]) => r + ':' + x.aprovada).join(' '));
});
