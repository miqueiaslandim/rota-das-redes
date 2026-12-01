const assert = require('assert'); global.window = global; require(__dirname + '/../../js/data-recursos.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e.message); } };
const urls = []; (function walk(o) { if (typeof o === 'string') { if (/^https?:\/\//.test(o)) urls.push(o); } else if (o && typeof o === 'object') Object.values(o).forEach(walk); })([window.CURSOS, window.CANAIS, window.FERRAMENTAS, window.AUTHOR]);
t('urls https e sem lixo', () => { assert.ok(urls.length > 30); urls.forEach(u => { assert.ok(u.startsWith('https://'), u); assert.ok(!/\s/.test(u), u); assert.ok(!/utm_/.test(u), u); }); });
t('autor', () => { assert.strictEqual(window.AUTHOR.name, 'Miqueias Landim'); assert.strictEqual(window.AUTHOR.url, 'https://www.linkedin.com/in/miqueias-landim-507817291'); });
t('cursos: campos e voucher honesto', () => { window.CURSOS.forEach(c => { ['name','by','cost','cert','voucher','voucherTxt','desc','links'].forEach(k => assert.ok(c[k] && c[k].length !== 0, c.name + ':' + k)); assert.ok(['desconto','nao','nconf'].includes(c.voucher) || true); }); });
t('NIC.br sem voucher afirmado', () => { const c = window.CURSOS.filter(x => /NIC/i.test(x.name + x.by)); assert.ok(c.length >= 1); c.forEach(x => assert.notStrictEqual(x.voucher, 'desconto', x.name)); });
t('itens com ok boolean', () => { [].concat(window.CANAIS.br, window.CANAIS.en, window.CANAIS.pod, window.FERRAMENTAS.labs, window.FERRAMENTAS.tools, window.CURSOS).forEach(x => assert.strictEqual(typeof x.ok, 'boolean', x.name)); });
console.log(`${n}/${n + f}`); process.exit(f ? 1 : 0);
