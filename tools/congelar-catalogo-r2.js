#!/usr/bin/env node
/* Rota das Redes · RC.6 · gera o catálogo congelado da revisão r2 (r1 + errata PED-01 aprovada em D-03), no mesmo formato
   do catálogo r1 (tools/congelar-catalogo-r1.js). Executado uma vez, na integração da r2. Não altera nenhum banco.
   Uso: node tools/congelar-catalogo-r2.js [--verificar]
   --verificar: não grava; compara a r2 derivada agora com o catálogo congelado e sai com código 1 se divergir. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const RAIZ = path.join(__dirname, '..'), DEST = path.join(RAIZ, 'tests', 'fixtures', 'catalogo-r2');
const ARQ = path.join(RAIZ, 'js', 'data-desafios-r2.js');
global.window = global;
const D1 = require(path.join(RAIZ, 'js', 'data-desafios.js')), R2 = require(ARQ);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return JSON.stringify(x);
}
const D = R2.derivar(D1), recs = Object.keys(D).sort();
const catalogo = { revisao: 'r2', criterios: '1.2', origem: 'r1 + errata PED-01 (D-03, 06/12/2026)', reconhecimentos: {} };
const itens = {};
recs.forEach(rec => {
  const c = D[rec];
  catalogo.reconhecimentos[rec] = { perguntas: c.perguntas, minimo: c.minimo, competencias: c.competencias, banco: c.banco };
  c.banco.forEach(q => { itens[q.id] = sha(canon(Object.assign({ rec }, q))); });
});
const manifesto = {
  revisao: 'r2', base: 'r1', arquivo: 'js/data-desafios-r2.js', sha256Arquivo: sha(fs.readFileSync(ARQ)),
  sha256Catalogo: sha(canon(catalogo)), alterados: R2.itens,
  total: Object.keys(itens).length, porReconhecimento: Object.fromEntries(recs.map(r => [r, D[r].banco.length])), itens
};
if (process.argv.includes('--verificar')) {
  const m = JSON.parse(fs.readFileSync(path.join(DEST, 'manifesto.json'), 'utf8'));
  const ok = m.sha256Catalogo === manifesto.sha256Catalogo;
  console.log(ok ? 'catálogo r2 íntegro' : 'DIVERGE do catálogo r2');
  process.exit(ok ? 0 : 1);
}
fs.mkdirSync(DEST, { recursive: true });
fs.writeFileSync(path.join(DEST, 'catalogo-r2.json'), JSON.stringify(catalogo, null, 1) + '\n');
fs.writeFileSync(path.join(DEST, 'manifesto.json'), JSON.stringify(manifesto, null, 1) + '\n');
console.log('itens', manifesto.total, 'alterados', manifesto.alterados.length, 'arquivo', manifesto.sha256Arquivo, 'catálogo', manifesto.sha256Catalogo);
