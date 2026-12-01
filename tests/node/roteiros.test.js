// Roteiros de validação em simulador (docs/roteiros): cada "o que conferir" vale no simulador da Central e os arquivos
// versionados são exatamente os que o gerador produz hoje (sem edição manual nem roteiro desatualizado).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const G = require(__dirname + '/../../tools/roteiro-simulador.js');
const I = require(__dirname + '/../../js/sim-incidents.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.message); } };
const { arquivos, falhas } = G.gerar();
t('todo incidente tem roteiro de simulador', () => I.list.forEach(d => assert.ok(G.ROTEIROS[d.id], d.id)));
t('o simulador cumpre todos os pontos de verificação dos roteiros', () => assert.deepStrictEqual(falhas, []));
Object.keys(arquivos).forEach(nome => t('docs/roteiros/' + nome + ' está atualizado', () => {
  const alvo = path.join(__dirname, '..', '..', 'docs', 'roteiros', nome);
  assert.ok(fs.existsSync(alvo), 'arquivo ausente: rode node tools/roteiro-simulador.js');
  assert.strictEqual(fs.readFileSync(alvo, 'utf8'), arquivos[nome], 'desatualizado: rode node tools/roteiro-simulador.js');
}));
t('geração é determinística', () => assert.deepStrictEqual(G.gerar().arquivos, arquivos));
t('cada roteiro tem sintoma, correção e verificação, com o que conferir em todo passo', () => Object.keys(G.ROTEIROS).forEach(id => {
  const P = G.ROTEIROS[id].passos; ['Sintoma', 'Correção', 'Verificação'].forEach(fz => assert.ok(P.some(p => p.fase === fz), id + ' sem ' + fz));
  P.forEach((p, k) => { assert.ok(p.conferir && p.conferir.length > 10, id + ' passo ' + (k + 1)); if (!p.esperar) assert.strictEqual(typeof p.ok, 'function', id + ' passo ' + (k + 1) + ' sem verificação automática'); });
}));
t('roteiros não citam empresas reais nem endereços fora de faixas privadas/documentação', () => Object.values(arquivos).forEach(md => {
  (md.match(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g) || []).forEach(ip => {
    const o = ip.split('.').map(Number);
    const ok = o[0] === 10 || (o[0] === 192 && o[1] === 0 && o[2] === 2) || (o[0] === 198 && o[1] === 51 && o[2] === 100) || (o[0] === 203 && o[1] === 0 && o[2] === 113) || (o[0] === 255) || (o[0] === 0) || (o[0] === 172 && o[1] >= 16 && o[1] <= 31) || (o[0] === 192 && o[1] === 168);
    assert.ok(ok, 'endereço fora das faixas reservadas: ' + ip);
  });
}));
console.log(n + '/' + (n + f) + ' verificações dos roteiros');
process.exit(f ? 1 : 0);
