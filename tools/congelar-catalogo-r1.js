#!/usr/bin/env node
/* Rota das Redes · RC.6 · gera o catálogo histórico congelado da revisão r1 (banco v1.2 introduzido em 13436c4).
   Executado UMA vez, sobre a baseline 4fd1ccd, para produzir tests/fixtures/catalogo-r1/. Não altera o banco.
   Uso: node tools/congelar-catalogo-r1.js [--verificar]
   --verificar: não grava; só compara o banco atual com o catálogo congelado e sai com código 1 se divergir. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const RAIZ = path.join(__dirname, '..'), DEST = path.join(RAIZ, 'tests', 'fixtures', 'catalogo-r1');
const ARQ = path.join(RAIZ, 'js', 'data-desafios.js');
global.window = global;
const D = require(ARQ), R = require(path.join(RAIZ, 'js', 'rdr.js'));
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return JSON.stringify(x);
}
const recs = Object.keys(D).sort();
const catalogo = { revisao: 'r1', criterios: '1.2', origem: '13436c4 (Critérios RDR v1.2: banco e lógica do desafio final)', reconhecimentos: {} };
const itens = {};
recs.forEach(rec => {
  const c = D[rec];
  catalogo.reconhecimentos[rec] = { perguntas: c.perguntas, minimo: c.minimo, competencias: c.competencias, banco: c.banco };
  c.banco.forEach(q => { itens[q.id] = sha(canon(Object.assign({ rec }, q))); });
});
/* Vetores da ordem histórica das alternativas: ordemOpcoes(tid, qid, n) com identificadores sintéticos. */
const tids = ['dsf-00000000-0000-4000-8000-000000000000', 'dsf-ffffffff-ffff-4fff-bfff-ffffffffffff', 'dsf-r1-vetor-a', 'dsf-r1-vetor-b', 'teste'];
const ordem = {};
tids.forEach(t => { ordem[t] = {}; recs.forEach(rec => D[rec].banco.forEach(q => { ordem[t][q.id] = R.ordemOpcoes(t, q.id, q.opts.length); })); });
const manifesto = {
  revisao: 'r1', arquivo: 'js/data-desafios.js', sha256Arquivo: sha(fs.readFileSync(ARQ)),
  sha256Catalogo: sha(canon(catalogo)), sha256Ordem: sha(canon(ordem)),
  total: Object.keys(itens).length, porReconhecimento: Object.fromEntries(recs.map(r => [r, D[r].banco.length])), itens
};
if (process.argv.includes('--verificar')) {
  const m = JSON.parse(fs.readFileSync(path.join(DEST, 'manifesto.json'), 'utf8'));
  const ok = m.sha256Catalogo === manifesto.sha256Catalogo && m.sha256Ordem === manifesto.sha256Ordem;
  console.log(ok ? 'catálogo r1 íntegro' : 'DIVERGE do catálogo r1');
  process.exit(ok ? 0 : 1);
}
fs.mkdirSync(DEST, { recursive: true });
fs.writeFileSync(path.join(DEST, 'catalogo-r1.json'), JSON.stringify(catalogo, null, 1) + '\n');
fs.writeFileSync(path.join(DEST, 'ordem-opcoes-r1.json'), JSON.stringify(ordem) + '\n');
fs.writeFileSync(path.join(DEST, 'manifesto.json'), JSON.stringify(manifesto, null, 1) + '\n');
console.log('itens', manifesto.total, 'arquivo', manifesto.sha256Arquivo, 'catálogo', manifesto.sha256Catalogo, 'ordem', manifesto.sha256Ordem);
