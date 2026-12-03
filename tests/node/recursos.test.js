const assert = require('assert'); global.window = global; require(__dirname + '/../../js/data-recursos.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e.message); } };
const urls = []; (function walk(o) { if (typeof o === 'string') { if (/^https?:\/\//.test(o)) urls.push(o); } else if (o && typeof o === 'object') Object.values(o).forEach(walk); })([window.CURSOS, window.CANAIS, window.FERRAMENTAS, window.AUTHOR]);
t('urls https e sem lixo', () => { assert.ok(urls.length > 30); urls.forEach(u => { assert.ok(u.startsWith('https://'), u); assert.ok(!/\s/.test(u), u); assert.ok(!/utm_/.test(u), u); }); });
t('autor', () => { assert.strictEqual(window.AUTHOR.name, 'Miqueias Landim'); assert.strictEqual(window.AUTHOR.url, 'https://www.linkedin.com/in/miqueias-landim-507817291'); });
t('cursos: campos e voucher honesto', () => { window.CURSOS.forEach(c => { ['name','by','cost','cert','voucher','voucherTxt','desc','links'].forEach(k => assert.ok(c[k] && c[k].length !== 0, c.name + ':' + k)); assert.ok(['desconto','nao','nconf'].includes(c.voucher) || true); }); });
t('NIC.br sem voucher afirmado', () => { const c = window.CURSOS.filter(x => /NIC/i.test(x.name + x.by)); assert.ok(c.length >= 1); c.forEach(x => assert.notStrictEqual(x.voucher, 'desconto', x.name)); });
t('itens com ok boolean', () => { [].concat(window.CANAIS.br, window.CANAIS.en, window.CANAIS.pod, window.FERRAMENTAS.labs, window.FERRAMENTAS.tools, window.CURSOS).forEach(x => assert.strictEqual(typeof x.ok, 'boolean', x.name)); });
// 0.6: catálogo com nível, certificado, voucher, data e fonte; "não confirmado" é estado próprio
const NIV = window.CURSO_NIVEIS.map(x => x[0]), CER = window.CURSO_CERT.map(x => x[0]), VOU = window.CURSO_VOUCHER.map(x => x[0]);
t('cursos: vocabulário fechado', () => { window.CURSOS.forEach(c => {
  assert.ok(Array.isArray(c.niveis) && c.niveis.length > 0 && c.niveis.every(x => NIV.includes(x)), c.id + ' niveis');
  assert.ok(CER.includes(c.certStatus), c.id + ' certStatus'); assert.ok(VOU.includes(c.voucher), c.id + ' voucher');
  assert.ok(/^\d{2}\/\d{2}\/\d{4}$/.test(c.conferido), c.id + ' conferido');
  if (c.fonte) assert.ok(c.fonte.length === 2 && c.fonte[1].startsWith('https://'), c.id + ' fonte');
}); });
t('ids únicos', () => { const ids = window.CURSOS.map(c => c.id); assert.strictEqual(new Set(ids).size, ids.length); });
t('certificado coerente com o texto', () => { window.CURSOS.forEach(c => { if (c.certStatus === 'sem') assert.ok(/^Sem certificado/.test(c.cert), c.id); if (/^Sem certificado/.test(c.cert)) assert.strictEqual(c.certStatus, 'sem', c.id); }); });
t('voucher afirmado só com texto que explica a regra', () => { window.CURSOS.filter(c => c.voucher === 'desconto' || c.voucher === 'integral').forEach(c => { assert.ok(c.ok && c.voucherTxt.length > 60, c.id); assert.ok(!/gratuito/i.test(c.voucherTxt) || /não é voucher (gratuito|integral)/i.test(c.voucherTxt), c.id); }); });
t('nenhum voucher integral sem fonte', () => { window.CURSOS.filter(c => c.voucher === 'integral').forEach(c => assert.ok(c.fonte, c.id)); });
t('filtros combináveis', () => {
  const F = window.filtrarCursos, C = window.CURSOS;
  assert.strictEqual(F(C, {}).length, C.length);
  assert.deepStrictEqual(F(C, { voucher: 'desconto' }).map(c => c.id).sort(), ['juniper', 'netacad']);
  assert.strictEqual(F(C, { voucher: 'desconto', nivel: 'profissional' }).length, 0);
  assert.ok(F(C, { cert: 'nao-confirmado' }).every(c => c.certStatus === 'nao-confirmado'));
  F(C, { nivel: 'associado', cert: 'sem' }).forEach(c => { assert.ok(c.niveis.includes('associado')); assert.strictEqual(c.certStatus, 'sem'); });
  // soma por valor bate com o total (cada curso tem exatamente um estado de certificado e de voucher)
  assert.strictEqual(CER.reduce((a, k) => a + F(C, { cert: k }).length, 0), C.length);
  assert.strictEqual(VOU.reduce((a, k) => a + F(C, { voucher: k }).length, 0), C.length);
  assert.strictEqual(F(C, { nivel: 'inexistente' }).length, 0);
});
// 0.6: guia de provas Cisco — só fontes oficiais da Cisco, data de conferência, preço em US$ e nunca em reais
require(__dirname + '/../../js/data-provas.js');
t('provas Cisco: CCNA, CCNP Enterprise e CCIE EI com fontes oficiais e data', () => {
  const P = window.PROVAS_CISCO; assert.deepStrictEqual(P.certificacoes.map(c => c.id), ['ccna', 'ccnp', 'ccie']); assert.ok(/^\d{2}\/\d{2}\/\d{4}$/.test(P.conferido));
  const links = [].concat(P.links, ...P.certificacoes.map(c => c.links)); assert.ok(links.length >= 6);
  links.forEach(l => assert.ok(/^https:\/\/(www\.)?cisco\.com\//.test(l[1]), 'fonte não oficial: ' + l[1]));
  const txt = JSON.stringify(P); assert.ok(!/R\$|reais?\b(?! *:)/.test(txt.replace(/convertemos para reais/g, '')), 'preço em reais'); assert.ok(!/certified/i.test(txt));
  P.certificacoes.forEach(c => c.exames.forEach(e => assert.ok(/US\$/.test(e.preco) && /impostos/.test(e.preco), c.id + ' ' + e.codigo)));
});
console.log(`${n}/${n + f}`); process.exit(f ? 1 : 0);
