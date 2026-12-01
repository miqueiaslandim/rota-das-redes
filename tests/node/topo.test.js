const assert = require('assert'); global.window = global; const T = require(__dirname + '/../../js/topo.js'); require(__dirname + '/../../js/data-topos.js');
const L = require('fs').readFileSync(__dirname + '/../../js/data-labs.js', 'utf8'); global.window = global; eval(L.replace(/^window\./m, 'global.'));
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e.message); } };
const ids = (global.LABS || window.LABS).map(l => l.id);
t('um diagrama por lab', () => { assert.strictEqual(ids.length, 10); ids.forEach(id => assert.ok(window.TOPOS[id], id)); assert.strictEqual(Object.keys(window.TOPOS).length, 10); });
t('validate vazio', () => ids.forEach(id => assert.deepStrictEqual(T.validate(window.TOPOS[id]), [], id)));
t('desc presente e h válido', () => ids.forEach(id => { const x = window.TOPOS[id]; assert.ok(x.desc.length > 30, id); assert.ok(x.h >= 200 && x.h <= 400, id); }));
console.log(`${n}/${n + f}`); process.exit(f ? 1 : 0);
