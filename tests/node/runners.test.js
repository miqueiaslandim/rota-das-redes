const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tests = path.dirname(__dirname);
const vazio = 'nenhum-caso-com-este-filtro';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rr-runner-'));
const checks = [];

function verificar(nome, cmd, args, status) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 10000 });
  const ok = r.status === status;
  console.log(ok ? 'PASS' : 'FAIL', nome, ok ? '' : r.stdout + r.stderr);
  checks.push(ok);
}

try {
  verificar('Node falha com filtro sem testes', process.execPath, [path.join(tests, 'run-node.js'), vazio], 1);
  verificar('UI falha com filtro sem testes', 'python3', [path.join(tests, 'run-ui.py'), vazio], 1);
  fs.copyFileSync(path.join(tests, 'run-ui.py'), path.join(tmp, 'run-ui.py'));
  fs.mkdirSync(path.join(tmp, 'ui'));
  const log = path.join(tmp, 'ui', 'sintetico_test.py');
  for (const prefixo of ['FAIL', 'VIOL', 'ERRS']) {
    fs.writeFileSync(log, 'print(' + JSON.stringify(prefixo + ' ocorrência sintética') + ')\n');
    verificar('UI detecta ' + prefixo + ' mesmo com status zero', 'python3', [path.join(tmp, 'run-ui.py')], 1);
  }
  fs.writeFileSync(log, 'print("PASS verificação sintética")\n');
  verificar('UI aceita teste concluído com sucesso', 'python3', [path.join(tmp, 'run-ui.py')], 0);
  assert.ok(checks.every(Boolean));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
