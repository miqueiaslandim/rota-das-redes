// Empacotamento por ambiente (tools/empacotar.js): mesmo código, só configuração, metadados e cabeçalhos mudam.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..', '..'), TOOL = path.join(ROOT, 'tools', 'empacotar.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.message); } };
const VER = require(path.join(ROOT, 'package.json')).version;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rr-pacote-'));
const run = (dir, ...a) => cp.execFileSync('node', [TOOL, ...a], { cwd: ROOT, env: Object.assign({}, process.env, { RR_DIST: dir }), stdio: 'pipe' }).toString();
const runComUmask = (dir, modo) => cp.execFileSync('bash',
  ['-c', 'umask "$1"; shift; exec "$@"', 'rr-pacote', modo, 'node', TOOL, 'beta', '--url', 'https://rota-das-redes-beta.pages.dev'],
  { cwd: ROOT, env: Object.assign({}, process.env, { RR_DIST: dir }), stdio: 'pipe' });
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
  assert.ok(/^Policy: https:\/\/exemplo\.invalid\/SECURITY\.md$/m.test(ler(B, 'producao', '.well-known/security.txt')));
});
t('cabeçalhos de segurança iguais nos dois ambientes; CSP estrita; sem HSTS', () => {
  ['beta', 'producao'].forEach(a => { const h = ler(A, a, '_headers');
    assert.ok(/Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'/.test(h), a); assert.ok(!/unsafe-/.test(h)); assert.ok(/frame-ancestors 'none'/.test(h) && /X-Content-Type-Options: nosniff/.test(h)); assert.ok(!/Strict-Transport-Security/i.test(h)); });
});
t('security.txt com Contact, Policy, Expires futuro e no máximo um ano à frente', () => {
  const s = ler(A, 'beta', '.well-known/security.txt'), e = new Date(s.match(/Expires: (.+)/)[1]);
  assert.ok(/^Contact: https:\/\//m.test(s) && /^Policy: https:\/\//m.test(s)); assert.ok(e > new Date('2026-12-02') && e - new Date('2026-12-02') <= 366 * 864e5);
});
const runAgora = (dir, agora, ...a) => cp.execFileSync('node', [TOOL, ...a], { cwd: ROOT, env: Object.assign({}, process.env, { RR_DIST: dir, RR_AGORA: agora }), stdio: 'pipe' }).toString();
const lancamentoISO = () => {
  const lista = require(path.join(ROOT, 'tools', 'copiar-site.js'));
  const alvo = [...lista.arquivos, ...lista.diretorios, 'package.json', 'tools/copiar-site.js', 'tools/empacotar.js'];
  return cp.execFileSync('git', ['log', '-1', '--format=%cI', '--', ...alvo], { cwd: ROOT, encoding: 'utf8' }).trim();
};
t('security.txt: Expires derivado do commit de lançamento (meia-noite UTC + 330 dias), formato RFC 3339, menos de um ano', () => {
  const s = ler(A, 'beta', '.well-known/security.txt'), v = s.match(/^Expires: (.+)$/m)[1];
  assert.ok(/^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/.test(v), v);
  const d = new Date(lancamentoISO()), base = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  assert.strictEqual(new Date(v).getTime(), base + 330 * 864e5);
  assert.ok(new Date(v) - d < 365 * 864e5 && new Date(v) > d);
});
t('security.txt: campos, local, UTF-8 e Canonical coerente com o endereço', () => {
  for (const [dir, amb] of [[A, 'beta'], [B, 'producao']]) {
    const bruto = fs.readFileSync(path.join(dir, 'rota-das-redes-' + amb + '-' + VER, '.well-known', 'security.txt'));
    const s = bruto.toString('utf8'); assert.ok(Buffer.from(s, 'utf8').equals(bruto), 'UTF-8 válido'); assert.ok(s.endsWith('\n'));
    s.split('\n').filter(l => l && !l.startsWith('#')).forEach(l => assert.ok(/^[A-Za-z-]+: \S.*$/.test(l), l));
    ['Contact', 'Policy', 'Expires', 'Preferred-Languages'].forEach(k => assert.strictEqual(s.split('\n').filter(l => l.startsWith(k + ': ')).length, 1, k));
    assert.ok(/^Contact: https:\/\//m.test(s) && /^Policy: https:\/\//m.test(s));
  }
  assert.ok(/^Canonical: https:\/\/rota-das-redes-beta\.pages\.dev\/\.well-known\/security\.txt$/m.test(ler(A, 'beta', '.well-known/security.txt')));
  assert.ok(/^Canonical: https:\/\/exemplo\.invalid\/\.well-known\/security\.txt$/m.test(ler(B, 'producao', '.well-known/security.txt')));
  assert.ok(!/^Canonical:/m.test(ler(A, 'producao', '.well-known/security.txt')), 'sem endereço, sem Canonical');
  assert.ok(/não publique detalhes/.test(ler(A, 'beta', '.well-known/security.txt')));
});
t('security.txt: a data corrente não muda o pacote (mesmo hash em datas diferentes)', () => {
  const v = ler(A, 'beta', '.well-known/security.txt').match(/^Expires: (.+)$/m)[1];
  const antes = new Date(new Date(v) - 200 * 864e5).toISOString(), perto = new Date(new Date(v) - 10 * 864e5).toISOString();
  const D1 = path.join(tmp, 'agora1'), D2 = path.join(tmp, 'agora2');
  runAgora(D1, antes, 'beta', '--url', 'https://rota-das-redes-beta.pages.dev'); runAgora(D2, perto, 'beta', '--url', 'https://rota-das-redes-beta.pages.dev');
  const z = d => sha(path.join(d, 'rota-das-redes-beta-' + VER + '.zip'));
  assert.strictEqual(z(D1), z(D2)); assert.strictEqual(z(D1), sha(path.join(A, 'rota-das-redes-beta-' + VER + '.zip')));
});
t('security.txt: expirado bloqueia nova publicação; --reconstrucao reproduz o mesmo pacote com aviso', () => {
  const v = ler(A, 'beta', '.well-known/security.txt').match(/^Expires: (.+)$/m)[1];
  const depois = new Date(new Date(v).getTime() + 864e5).toISOString(), D3 = path.join(tmp, 'expirado');
  assert.throws(() => runAgora(D3, depois, 'beta', '--url', 'https://rota-das-redes-beta.pages.dev'), /expirou/);
  const r = cp.spawnSync('node', [TOOL, 'beta', '--url', 'https://rota-das-redes-beta.pages.dev', '--reconstrucao'], { cwd: ROOT, env: Object.assign({}, process.env, { RR_DIST: D3, RR_AGORA: depois }), encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr); assert.ok(/reconstrução histórica/.test(r.stderr));
  assert.strictEqual(sha(path.join(D3, 'rota-das-redes-beta-' + VER + '.zip')), sha(path.join(A, 'rota-das-redes-beta-' + VER + '.zip')));
  const perto = cp.spawnSync('node', [TOOL, 'beta'], { cwd: ROOT, env: Object.assign({}, process.env, { RR_DIST: D3, RR_AGORA: new Date(new Date(v) - 30 * 864e5).toISOString() }), encoding: 'utf8' });
  assert.strictEqual(perto.status, 0); assert.ok(/expira em \d+ dias/.test(perto.stderr));
  assert.throws(() => runAgora(D3, 'ontem', 'beta'), /Command failed/);
});
t('só o site vai no pacote (sem testes, docs, ferramentas, node_modules, .git)', () => {
  for (const ambiente of ['beta', 'producao']) {
    const nome = 'rota-das-redes-' + ambiente + '-' + VER;
    const zip = path.join(A, nome + '.zip');
    const lista = cp.execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n');
    for (const recurso of ['index.html', 'js/app.js', 'LICENSE', 'SECURITY.md', 'fonts/OFL-Archivo.txt', 'fonts/OFL-IBM-Plex-Mono.txt']) {
      assert.ok(lista.includes(recurso), ambiente + ': ' + recurso);
    }
    lista.forEach(x => assert.ok(/^(index\.html|LICENSE|SECURITY\.md|\.nojekyll|_headers|robots\.txt|\.well-known\/security\.txt|(css|js|fonts)\/[^/]+)$/.test(x), x));
    for (const licenca of ['LICENSE', 'fonts/OFL-Archivo.txt', 'fonts/OFL-IBM-Plex-Mono.txt']) {
      assert.deepStrictEqual(cp.execFileSync('unzip', ['-p', zip, licenca]), fs.readFileSync(path.join(ROOT, licenca)));
    }
  }
});
t('mesmo código, mesma configuração: o .zip é idêntico (reprodutível)', () => {
  const C = path.join(tmp, 'c'); run(C, 'beta', '--url', 'https://rota-das-redes-beta.pages.dev');
  assert.strictEqual(sha(path.join(C, 'rota-das-redes-beta-' + VER + '.zip')), sha(path.join(A, 'rota-das-redes-beta-' + VER + '.zip')));
});
t('o .zip é idêntico com umasks diferentes', () => {
  const permissivo = path.join(tmp, 'umask-022'), privado = path.join(tmp, 'umask-077');
  runComUmask(permissivo, '022'); runComUmask(privado, '077');
  const nome = 'rota-das-redes-beta-' + VER;
  assert.strictEqual(sha(path.join(permissivo, nome + '.zip')), sha(path.join(privado, nome + '.zip')));
  assert.strictEqual(sha(path.join(permissivo, nome + '.sha256')), sha(path.join(privado, nome + '.sha256')));
});
t('site de GitHub Pages inclui fontes referenciadas e os avisos de licença', () => {
  const site = path.join(tmp, 'github-pages');
  cp.execFileSync('node', [path.join(ROOT, 'tools/copiar-site.js'), site], { cwd: ROOT, stdio: 'pipe' });
  const fontes = fs.readFileSync(path.join(site, 'css/fonts.css'), 'utf8');
  const caminhos = [...fontes.matchAll(/url\(([^)]+)\)/g)].map(m => m[1]);
  assert.strictEqual(caminhos.length, 6);
  caminhos.forEach(f => assert.ok(fs.statSync(path.resolve(site, 'css', f)).isFile()));
  for (const arquivo of ['LICENSE', 'SECURITY.md', '.nojekyll', 'fonts/OFL-Archivo.txt', 'fonts/OFL-IBM-Plex-Mono.txt']) {
    assert.deepStrictEqual(fs.readFileSync(path.join(site, arquivo)), fs.readFileSync(path.join(ROOT, arquivo)));
  }
  for (const diretorio of ['.git', 'tests', 'docs', 'node_modules']) assert.ok(!fs.existsSync(path.join(site, diretorio)));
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
