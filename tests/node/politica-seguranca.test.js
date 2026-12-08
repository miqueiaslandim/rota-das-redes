/* RC.6 · M4 · POL-01 e POL-04: canal privado preferencial coerente entre SECURITY.md e security.txt dos dois perfis,
   e links secundários do SECURITY.md que funcionam a partir dos pacotes. [N] falha na baseline; [K] passa nas duas.
   Isto confere o conteúdo gerado localmente. HTTPS, MIME efetivo e a abertura do formulário com login dependem da
   publicação e do mantenedor (pendentes, fora deste teste). */
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), TOOL = path.join(ROOT, 'tools', 'empacotar.js');
const VER = require(path.join(ROOT, 'package.json')).version;
let n = 0, falhas = 0;
const t = (name, fn) => { try { fn(); n++; console.log('PASS ' + name); } catch (e) { falhas++; console.log('FAIL ' + name + ' :: ' + String(e.message).replace(/\s+/g, ' ').slice(0, 300)); } };
const git = (...a) => cp.execFileSync('git', a, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();

const PAGINA = 'https://github.com/miqueiaslandim/rota-das-redes/security';
const BASE_PUBLICA = '4fd1ccd54429d8925214c7dbbf70646ce54d3840'; // commit já publicado no GitHub (baseline da RC.6)
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'rr-politica-'));
const run = (...a) => cp.execFileSync('node', [TOOL, ...a], { cwd: ROOT, env: Object.assign({}, process.env, { RR_DIST: DIR }), stdio: 'pipe' });
run('beta', '--url', 'https://rota-das-redes-beta.pages.dev'); run('producao', '--url', 'https://exemplo.invalid');
const ler = (amb, f) => fs.readFileSync(path.join(DIR, 'rota-das-redes-' + amb + '-' + VER, f), 'utf8');
const PERFIS = ['beta', 'producao'];
const POLITICA = fs.readFileSync(path.join(ROOT, 'SECURITY.md'), 'utf8');

t('[N] POL-01 · nos dois perfis, o único Contact do security.txt é a página Security do repositório (relato privado)', () => {
  PERFIS.forEach(amb => {
    const s = ler(amb, '.well-known/security.txt');
    const c = s.split('\n').filter(l => l.startsWith('Contact: '));
    assert.deepStrictEqual(c, ['Contact: ' + PAGINA], amb);
    assert.ok(!/issues\/new/.test(s), amb + ': issue pública não é contato');
  });
});
t('[K] POL-01 · o security.txt mantém o aviso contra publicar detalhes e contra dados pessoais, capturas reais e segredos', () => {
  PERFIS.forEach(amb => { const s = ler(amb, '.well-known/security.txt'); assert.ok(/não publique detalhes/.test(s) && /dados pessoais, capturas reais nem segredos/.test(s), amb); });
});
t('[N] POL-01 · SECURITY.md indica o relato privado na mesma página como canal preferencial e a issue só para pedir contato privado', () => {
  const sec = POLITICA.slice(POLITICA.indexOf('## Relatar uma vulnerabilidade'));
  assert.ok(sec.indexOf('](' + PAGINA + ')') >= 0, 'link para a página Security');
  assert.ok(/relato privado do GitHub/.test(sec) && /Report a vulnerability/.test(sec));
  assert.ok(/\*\*Não publique detalhes da vulnerabilidade\*\*/.test(sec) && /apenas\*\* um contato privado/.test(sec));
  assert.ok(!/continuava desativado/.test(sec), 'texto antigo do canal desativado');
  assert.ok(/O mantenedor ainda precisa confirmar/.test(sec), 'validação pendente registrada, sem declarar o canal operacional');
});
t('[K] POL-01 · o SECURITY.md dos dois pacotes é o do repositório, e o Policy aponta para ele', () => {
  PERFIS.forEach(amb => assert.strictEqual(ler(amb, 'SECURITY.md'), POLITICA, amb));
  assert.ok(/^Policy: https:\/\/rota-das-redes-beta\.pages\.dev\/SECURITY\.md$/m.test(ler('beta', '.well-known/security.txt')));
  assert.ok(/^Policy: https:\/\/exemplo\.invalid\/SECURITY\.md$/m.test(ler('producao', '.well-known/security.txt')));
});
t('[N] POL-04 · os links do SECURITY.md são absolutos (nenhum relativo que quebre no pacote)', () => {
  const links = [...POLITICA.matchAll(/\]\(([^)]+)\)/g)].map(m => m[1]);
  assert.ok(links.length >= 3, 'links: ' + links.length);
  links.forEach(l => assert.ok(/^https:\/\//.test(l), 'link relativo: ' + l));
});
/* Blobs dos documentos no commit dos permalinks (06f4abb), conferidos ao escrever o teste com o histórico completo. */
const BLOB_NO_LINK = { 'docs/seguranca/relatorio-0.6.md': '49704e3fcd2920556f03d2b392d2295f78c310df', 'docs/seguranca/modelo-de-ameacas.md': '5cd87b0224fdac6827a8321b9455e18d66309689' };
const PERMA = [...POLITICA.matchAll(/https:\/\/github\.com\/miqueiaslandim\/rota-das-redes\/blob\/([0-9a-f]{40})\/([^)\s]+)/g)];
t('[N] POL-04 · os dois permalinks apontam para os documentos, e o conteúdo atual é o do commit do link', () => {
  assert.strictEqual(PERMA.length, 2, 'permalinks: ' + PERMA.length);
  PERMA.forEach(([, sha, arq]) => {
    assert.ok(Object.prototype.hasOwnProperty.call(BLOB_NO_LINK, arq), arq);
    assert.strictEqual(sha, '06f4abb865b39b2ed48c5e6f42a0feeae301a892', arq);
    assert.strictEqual(git('rev-parse', 'HEAD:' + arq), BLOB_NO_LINK[arq], arq + ' mudou depois do commit do link');
  });
});
/* Ancestralidade em relação à baseline publicada: só verificável com o histórico completo (clones rasos não têm 06f4abb). */
const temHistorico = PERMA.length > 0 && cp.spawnSync('git', ['cat-file', '-e', PERMA[0][1] + '^{commit}'], { cwd: ROOT }).status === 0;
if (!temHistorico) console.log('SKIP POL-04 · ancestralidade do commit dos permalinks: ' + (PERMA.length ? 'clone sem o histórico (raso)' : 'não há permalinks (ver a falha acima)') + '; não verificado aqui');
else t('[N] POL-04 · o commit dos permalinks é ancestral da baseline já publicada, e o conteúdo lá é o registrado', () => {
  PERMA.forEach(([, sha, arq]) => {
    assert.strictEqual(cp.spawnSync('git', ['merge-base', '--is-ancestor', sha, BASE_PUBLICA], { cwd: ROOT }).status, 0, sha + ' não é ancestral de ' + BASE_PUBLICA);
    assert.strictEqual(git('rev-parse', sha + ':' + arq), BLOB_NO_LINK[arq], arq);
  });
});
fs.rmSync(DIR, { recursive: true, force: true });
console.log('\n' + n + ' verificações passaram, ' + falhas + ' falharam');
if (falhas) process.exit(1);
