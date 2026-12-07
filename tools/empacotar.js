#!/usr/bin/env node
/* Rota das Redes — empacotamento por ambiente, a partir do MESMO código-fonte.
   NÃO publica nada: só gera a pasta, o .zip e o manifesto SHA-256 em dist/.

   Uso:
     node tools/empacotar.js beta      [--url https://beta.rotadasredes.com.br]      [--formulario https://...]
     (D-01, RC.6: a beta 0.5 fica em rota-das-redes-beta.pages.dev, sem alteração; a candidata vai para beta.rotadasredes.com.br)
     node tools/empacotar.js producao  [--url https://endereco-oficial]           [--formulario https://...]
     --reconstrucao   reconstrói um pacote histórico mesmo com o security.txt já expirado (só para conferência de hash;
                      um pacote assim NÃO serve para nova publicação)

   O que muda entre os ambientes (e só isso):
     js/config.js      ambiente, selo beta, indexação, endereço público, formulário (o código lê daqui)
     index.html        beta: <meta name="robots" content="noindex">; produção: canonical e Open Graph com endereço
     _headers          cabeçalhos de segurança (CSP etc.) nos dois; X-Robots-Tag: noindex só na beta
     robots.txt        só na produção (permite indexar; cita o sitemap quando há endereço)
     sitemap.xml       só na produção e só com endereço público informado
     .well-known/security.txt  nos dois (contato e política de segurança)
   Sem --url, nada que dependa do endereço é gerado (canonical, og:url, sitemap, Canonical do security.txt):
   o domínio oficial ainda não está validado e um endereço errado seria pior que nenhum.
   O .zip é reprodutível sob a mesma versão do compactador: ordem, datas e permissões normalizadas. */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const { copiarSite, arquivos, diretorios } = require('./copiar-site.js');
const ROOT = path.join(__dirname, '..');
const lancamento = [...arquivos, ...diretorios, 'package.json', 'tools/copiar-site.js', 'tools/empacotar.js'];
const git = (...a) => cp.execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
const args = process.argv.slice(2), AMB = args[0];
function opt(n) { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : ''; }
function falha(m) { console.error('ERRO: ' + m); process.exit(1); }
if (!['beta', 'producao'].includes(AMB)) falha('use: node tools/empacotar.js beta|producao [--url https://...] [--formulario https://...]');

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VER = pkg.version;
const cfgFonte = fs.readFileSync(path.join(ROOT, 'js', 'config.js'), 'utf8');
const verCfg = (cfgFonte.match(/versao: '([^']+)'/) || [])[1];
if (verCfg !== VER) falha('a versão em js/config.js (' + verCfg + ') difere de package.json (' + VER + ')');
const formPadrao = (cfgFonte.match(/formulario: '([^']*)'/) || [])[1] || '';
const URL_RE = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?$/i;
const url = (opt('url') || '').replace(/\/+$/, '');
if (url && !URL_RE.test(url)) falha('--url deve ser https://host (sem caminho, sem barra final)');
const form = opt('formulario') || formPadrao;
if (form && !/^https:\/\/[^\s'"<>\\]+$/.test(form)) falha('--formulario deve ser um endereço https:// sem aspas nem espaços');
const beta = AMB === 'beta';
if (!beta && /-(rc|beta)/.test(VER)) console.warn('AVISO: pacote de produção com versão de teste (' + VER + '). Use só para validação local; não publique como versão oficial.');
const sujo = git('status', '--porcelain', '--', ...lancamento);
if (sujo) console.warn('AVISO: há mudanças não commitadas no site; o pacote não corresponderá a um commit.');

/* data do commit de lançamento: base determinística para as datas do .zip e a validade do security.txt */
const dataLancamento = new Date(git('log', '-1', '--format=%cI', '--', ...lancamento));
const VALIDADE_SECURITY_TXT_DIAS = 330;
function expiraSecurityTxt(d) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + VALIDADE_SECURITY_TXT_DIAS * 864e5).toISOString();
}

const NOME = 'rota-das-redes-' + (beta ? 'beta' : 'producao') + '-' + VER;
const DIST = process.env.RR_DIST ? path.resolve(process.env.RR_DIST) : path.join(ROOT, 'dist'), OUT = path.join(DIST, NOME), ZIP = path.join(DIST, NOME + '.zip');
fs.mkdirSync(DIST, { recursive: true }); fs.rmSync(OUT, { recursive: true, force: true }); fs.rmSync(ZIP, { force: true });
copiarSite(OUT);

/* 1. configuração do ambiente */
const esc = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
fs.writeFileSync(path.join(OUT, 'js', 'config.js'),
`/* Rota das Redes — configuração do ambiente: ${beta ? 'BETA' : 'PRODUÇÃO'} (gerado por tools/empacotar.js; não edite à mão). */
window.RR_CONFIG = Object.freeze({
  nome: 'Rota das Redes',
  versao: '${esc(VER)}',
  ambiente: '${beta ? 'beta' : 'producao'}',
  beta: ${beta},
  indexacao: ${!beta},
  urlPublica: '${esc(url)}',
  formulario: '${esc(beta ? form : '')}',
  repositorio: 'https://github.com/miqueiaslandim/rota-das-redes',
  pdf: false
});
`);

/* 2. index.html: indexação e metadados */
const DESC = 'Trilha gratuita de estudos de redes em português: fundamentos, CCNA, CCNP Enterprise e CCIE, com quiz, laboratórios, Central de Operações com incidentes simulados, cursos gratuitos e analisador de capturas PCAP.';
let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
if (html.split('<meta charset="utf-8">').length !== 2) falha('index.html: não achei <meta charset> único');
const at = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const meta = [beta ? '<meta name="robots" content="noindex">' : '<meta name="robots" content="index, follow">',
  '<meta property="og:type" content="website">', '<meta property="og:site_name" content="Rota das Redes">', '<meta property="og:locale" content="pt_BR">',
  '<meta property="og:title" content="Rota das Redes' + (beta ? ' (beta)' : '') + '">', '<meta property="og:description" content="' + at(DESC) + '">', '<meta name="twitter:card" content="summary">']
  .concat(url ? ['<link rel="canonical" href="' + at(url + '/') + '">', '<meta property="og:url" content="' + at(url + '/') + '">'] : []);
html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + meta.join('\n'));
html = html.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + at(DESC) + '">');
fs.writeFileSync(path.join(OUT, 'index.html'), html);

/* 3. cabeçalhos (Cloudflare Pages / Netlify). Sem HSTS aqui: só depois de validar o HTTPS de todos os nomes do domínio. */
const CSP = ["default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'none'",
  "manifest-src 'self'", "worker-src 'none'", "frame-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"].join('; ');
/* sem upgrade-insecure-requests: todos os recursos são do próprio site e relativos, então a diretiva não acrescenta
   proteção; e o WebKit a aplica também a http://127.0.0.1, o que impedia testar o pacote localmente (CI, WebKit).
   O HTTPS fica com o "Always Use HTTPS" do Cloudflare e, depois de validado, o HSTS. */
const H = ['/*', '  Content-Security-Policy: ' + CSP, '  X-Content-Type-Options: nosniff', '  Referrer-Policy: no-referrer', '  X-Frame-Options: DENY',
  '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()',
  '  Cross-Origin-Opener-Policy: same-origin', '  Cross-Origin-Resource-Policy: same-origin'].concat(beta ? ['  X-Robots-Tag: noindex'] : []);
fs.writeFileSync(path.join(OUT, '_headers'), H.join('\n') + '\n');

/* 4. robots, sitemap, security.txt */
if (!beta) {
  fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nAllow: /\n' + (url ? 'Sitemap: ' + url + '/sitemap.xml\n' : ''));
  if (url) fs.writeFileSync(path.join(OUT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>' + at(url + '/') + '</loc></url>\n</urlset>\n');
}
fs.mkdirSync(path.join(OUT, '.well-known'));
/* Validade do security.txt (RFC 9116, seção 2.5.5: Expires obrigatório, recomendado a menos de um ano).
   Derivada da data do commit de lançamento (determinística, como as datas do .zip), nunca da data corrente,
   para que o mesmo commit gere sempre o mesmo pacote. A data corrente só decide se o pacote ainda pode ir para
   uma NOVA publicação: expirado, o empacotamento falha; com --reconstrucao, gera o mesmo conteúdo com aviso.
   Renovação: um novo lançamento (ex.: mudança de versão no package.json) renova a validade. */
const expira = expiraSecurityTxt(dataLancamento);
const agora = process.env.RR_AGORA ? new Date(process.env.RR_AGORA) : new Date();
if (isNaN(agora)) falha('RR_AGORA inválida (use ISO 8601, ex.: 2027-01-01T00:00:00Z)');
const diasRestantes = Math.floor((new Date(expira) - agora) / 864e5);
if (diasRestantes <= 0) {
  if (!args.includes('--reconstrucao')) falha('o security.txt deste commit expirou em ' + expira + '. Faça um novo lançamento para renovar; para só conferir um pacote histórico, use --reconstrucao.');
  console.warn('AVISO: reconstrução histórica com security.txt expirado (' + expira + '). Não publique este pacote.');
} else if (diasRestantes < 60) console.warn('AVISO: o security.txt expira em ' + diasRestantes + ' dias (' + expira + '). Planeje um novo lançamento.');
const politica = url ? url + '/SECURITY.md' :
  'https://github.com/miqueiaslandim/rota-das-redes/blob/' + git('log', '-1', '--format=%H', '--', 'SECURITY.md') + '/SECURITY.md';
fs.writeFileSync(path.join(OUT, '.well-known', 'security.txt'), [
  '# Rota das Redes: como relatar um problema de segurança (RFC 9116).',
  '# Canal preferencial: relato privado do GitHub, na página Security do repositório ("Report a vulnerability";',
  '# é preciso entrar com uma conta do GitHub). Veja a política (Policy) para o caso de ele estar indisponível.',
  '# Não envie dados pessoais, capturas reais nem segredos no primeiro contato, e não publique detalhes da vulnerabilidade',
  '# em issues ou outros canais públicos.',
  'Contact: https://github.com/miqueiaslandim/rota-das-redes/security',
  'Policy: ' + politica,
  'Preferred-Languages: pt, en',
  'Expires: ' + expira].concat(url ? ['Canonical: ' + url + '/.well-known/security.txt'] : []).join('\n') + '\n');

/* 5. zip reprodutível e manifesto */
const lista = [];
(function walk(d) { fs.readdirSync(d).sort().forEach(n => { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) walk(p); else lista.push(path.relative(OUT, p).split(path.sep).join('/')); }); })(OUT);
lista.sort();
const data = dataLancamento;
for (const rel of lista) {
  const arquivo = path.join(OUT, rel);
  fs.chmodSync(arquivo, 0o644);
  fs.utimesSync(arquivo, data, data);
}
cp.execFileSync('zip', ['-X', '-D', '-q', ZIP, '-@'], {
  cwd: OUT, input: lista.join('\n') + '\n', env: { ...process.env, TZ: 'UTC' }
});
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
fs.writeFileSync(path.join(DIST, NOME + '.sha256'), lista.map(f => sha(path.join(OUT, f)) + '  ./' + f).join('\n') + '\n');
console.log('Ambiente: ' + (beta ? 'beta' : 'produção') + ' · versão ' + VER + ' · endereço público: ' + (url || '(nenhum)'));
console.log('Pacote:   dist/' + NOME + '.zip (' + lista.length + ' arquivos, ' + Math.round(fs.statSync(ZIP).size / 1024) + ' KiB)');
console.log('SHA-256:  ' + sha(ZIP));
console.log('Commit:   ' + git('rev-parse', '--short', 'HEAD') + ' (última alteração de empacotamento ou conteúdo: ' + git('log', '-1', '--format=%h', '--', ...lancamento) + ')');
if (!url) console.log('Sem --url: canonical, og:url' + (beta ? '' : ', sitemap') + ' e Canonical do security.txt não foram gerados.');
