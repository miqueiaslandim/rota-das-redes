const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const arquivo = process.argv[2] || path.join(__dirname, '../../.github/workflows/deploy.yml');
const yml = fs.readFileSync(arquivo, 'utf8');
const gate = yml.match(/^  build:\n    if: >-\n((?:      .*\n)+?)(?=    \w)/m);
assert.ok(gate, 'o empacotamento deve ter sua própria condição de origem');

// Avalia o subconjunto de comparações e conjunções usado pela condição do workflow.
function permite(variaveis) {
  return gate[1].trim().split(/\s*&&\s*/).every(comparacao => {
    const m = comparacao.match(/^([\w.]+) == (?:'([^']+)'|([\w.]+))$/);
    assert.ok(m, 'comparação inesperada: ' + comparacao);
    const valor = m[3] ? variaveis[m[3]] : m[2];
    return variaveis[m[1]] === valor;
  });
}

const autorizado = {
  'vars.PAGES_VIA_ACTIONS': 'true',
  'github.repository': 'miqueiaslandim/rota-das-redes',
  'github.event.workflow_run.conclusion': 'success',
  'github.event.workflow_run.event': 'push',
  'github.event.workflow_run.head_branch': 'main',
  'github.event.workflow_run.head_repository.full_name': 'miqueiaslandim/rota-das-redes'
};
assert.ok(permite(autorizado));
for (const [campo, valor] of [
  ['vars.PAGES_VIA_ACTIONS', ''],
  ['github.event.workflow_run.conclusion', 'failure'],
  ['github.event.workflow_run.event', 'pull_request'],
  ['github.event.workflow_run.head_branch', 'codex/v0.6-remediation'],
  ['github.event.workflow_run.head_repository.full_name', 'outro/rota-das-redes']
]) {
  assert.ok(!permite({ ...autorizado, [campo]: valor }), campo);
}

const [build, deploy] = yml.split(/\n  deploy:\n/);
assert.ok(build.includes('ref: refs/heads/main'));
assert.ok(build.includes('test "$(git rev-parse HEAD)" = "$TESTED_SHA"'));
assert.ok(build.includes('node tools/copiar-site.js _site'));
assert.ok(!build.includes('pages: write') && !build.includes('id-token: write'));
assert.ok(deploy.includes('needs: build') && deploy.includes('pages: write') && deploy.includes('id-token: write'));
assert.ok(!deploy.includes('actions/checkout') && !/^\s+run:/m.test(deploy));
console.log('PASS origem, modo opt-in, SHA testado e separação de privilégios no workflow Pages');
