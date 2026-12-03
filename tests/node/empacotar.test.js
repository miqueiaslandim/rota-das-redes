// Empacotamento por ambiente (tools/empacotar.js): mesmo código, só configuração, metadados e cabeçalhos mudam.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..', '..'), TOOL = path.join(ROOT, 'tools', 'empacotar.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.message); } };
const VER = require(path.join(ROOT, 'package.json')).version;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rr-pacote-'));
const run = (dir, ...a) => cp.execFileSync('node', [TOOL, ...a], { cwd: ROOT, env: Object.assign({}, process.env, { RR_DIST: dir }), stdio: 'pipe' }).toString();
const ler = (dir, amb, f) => fs.readFileSync(path.join(dir, 'rota-das-redes-' + amb + '-' + VER, f), 'utf8');
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const A = path.join(tmp, 'a'), B = path.join(tmp, 'b');
run(A, 'beta', '--url', 'https://rota-das-redes-beta.pages.dev'); run(A, 'producao');
t('beta: config, noindex (meta e cabeçalho), sem robots.txt nem sitemap', () => {
  const c = ler(A, 'beta', 'js/config.js'); assert.ok(/ambiente: 'beta'/.test(c) && /beta: true/.test(c) && /indexacao: false/.test(c) && /urlPublica: 'https:\/\/rota-das-redes-beta\.pages\.dev'/.test(c));
  assert.ok(ler(A, 'beta', 'index.html').includes('<meta name="robots" content="noindex">')); assert.ok(/X-Robots-Tag: noindex/.test(ler(A, 'beta', '_headers')));
  ['robots.txt', 'sitemap.xml'].forEach(x => assert.ok(!fs.existsSync(path.join(A, 'rota-das-redes-beta-' + VER, x)), x));
});
t('produção: indexável, sem selo beta, sem formulário da beta; sem endereço, sem canonical nem sitemap', () => {
  const c = ler(A, 'producao', 'js/config.js'); assert.ok(/ambiente: 'producao'/.test(c) && /beta: false/.test(c) && /indexacao: true/.test(c) && /formulario: ''/.test(c));
  const h = ler(A, 'producao', 'index.html'); assert.ok(h.includes('content="index, follow"') && !h.includes('noindex') && !h.includes('rel="canonical"'));
  assert.ok(!/X-Robots-Tag/.test(ler(A, 'producao', '_headers'))); assert.strictEqual(ler(A, 'producao', 'robots.txt'), 'User-agent: *\nAllow: /\n');
  assert.ok(!fs.existsSync(path.join(A, 'rota-das-redes-producao-' + VER, 'sitemap.xml')));
});
t('produção com endereço: canonical, og:url, sitemap e Canonical do security.txt', () => {
  run(B, 'producao', '--url', 'https://exemplo.invalid');
  const h = ler(B, 'producao', 'index.html'); assert.ok(h.includes('<link rel="canonical" href="https://exemplo.invalid/">') && h.includes('og:url'));
  assert.ok(ler(B, 'producao', 'sitemap.xml').includes('<loc>https://exemplo.invalid/</loc>')); assert.ok(/Sitemap: https:\/\/exemplo\.invalid\/sitemap\.xml/.test(ler(B, 'producao', 'robots.txt')));
  assert.ok(/Canonical: https:\/\/exemplo\.invalid\/\.well-known\/security\.txt/.test(ler(B, 'producao', '.well-known/security.txt')));
});
t('cabeçalhos de segurança iguais nos dois ambientes; CSP estrita; sem HSTS', () => {
  ['beta', 'producao'].forEach(a => { const h = ler(A, a, '_headers');
    assert.ok(/Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'/.test(h), a); assert.ok(!/unsafe-/.test(h)); assert.ok(/frame-ancestors 'none'/.test(h) && /X-Content-Type-Options: nosniff/.test(h)); assert.ok(!/Strict-Transport-Security/i.test(h)); });
});
t('security.txt com Contact, Policy, Expires futuro e no máximo um ano à frente', () => {
  const s = ler(A, 'beta', '.well-known/security.txt'), e = new Date(s.match(/Expires: (.+)/)[1]);
  assert.ok(/^Contact: https:\/\//m.test(s) && /^Policy: https:\/\//m.test(s)); assert.ok(e > new Date('2026-12-02') && e - new Date('2026-12-02') <= 366 * 864e5);
});
t('só o site vai no pacote (sem testes, docs, ferramentas, node_modules, .git)', () => {
  const lista = cp.execSync('unzip -Z1 "' + path.join(A, 'rota-das-redes-beta-' + VER + '.zip') + '"').toString().trim().split('\n');
  assert.ok(lista.includes('index.html') && lista.includes('js/app.js') && lista.includes('fonts/OFL-Archivo.txt'));
  lista.forEach(x => assert.ok(/^(index\.html|_headers|\.well-known\/security\.txt|(css|js|fonts)\/[^/]+)$/.test(x), x));
});
t('mesmo código, mesma configuração: o .zip é idêntico (reprodutível)', () => {
  const C = path.join(tmp, 'c'); run(C, 'beta', '--url', 'https://rota-das-redes-beta.pages.dev');
  assert.strictEqual(sha(path.join(C, 'rota-das-redes-beta-' + VER + '.zip')), sha(path.join(A, 'rota-das-redes-beta-' + VER + '.zip')));
});
t('fora do pacote, o código é o mesmo nos dois ambientes (só js/config.js e index.html mudam)', () => {
  const da = path.join(A, 'rota-das-redes-beta-' + VER), db = path.join(A, 'rota-das-redes-producao-' + VER);
  const files = d => cp.execSync('cd "' + d + '" && find css js fonts -type f | sort').toString().trim().split('\n');
  assert.deepStrictEqual(files(da), files(db));
  files(da).filter(x => x !== 'js/config.js').forEach(x => assert.strictEqual(sha(path.join(da, x)), sha(path.join(db, x)), x));
});
t('recusa endereço inválido', () => { assert.throws(() => run(B, 'beta', '--url', 'http://inseguro.example'), /Command failed/); assert.throws(() => run(B, 'beta', '--url', "https://x.example/'"), /Command failed/); });
fs.rmSync(tmp, { recursive: true, force: true });
console.log(n + '/' + (n + f)); process.exit(f ? 1 : 0);
