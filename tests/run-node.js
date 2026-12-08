#!/usr/bin/env node
// Executa todos os testes de Node (tests/node/*.test.js), cada um em processo proprio.
// Falha se o processo sair com codigo != 0 ou imprimir uma linha que comece com FAIL.
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, 'node');
const filtro = process.argv[2];
const arquivos = fs.readdirSync(dir).filter(f => f.endsWith('.test.js') && (!filtro || f.includes(filtro))).sort();
if (!arquivos.length) {
  console.error('Nenhum teste Node encontrado para o filtro: ' + (filtro || '(todos)'));
  process.exit(1);
}
let falhas = 0;
for (const f of arquivos) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(dir, f)], { encoding: 'utf8', timeout: 120000 });
  const saida = (r.stdout || '') + (r.stderr || '');
  const linhasFail = saida.split('\n').filter(l => /^FAIL\b/.test(l));
  const ok = r.status === 0 && linhasFail.length === 0;
  console.log((ok ? 'PASS ' : 'FAIL ') + f + '  (' + (Date.now() - t0) + ' ms)');
  if (!ok) { falhas++; console.log(saida.split('\n').slice(-25).join('\n')); }
}
console.log('\n' + (arquivos.length - falhas) + '/' + arquivos.length + ' arquivos de teste passaram');
process.exit(falhas ? 1 : 0);
