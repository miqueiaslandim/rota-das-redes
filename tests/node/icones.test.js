// Catálogo de ícones (js/icones.js): desenho próprio, sem imagens externas, usado pelos labs e pela Central.
const assert = require('assert');
const fs = require('fs');
const IC = require(__dirname + '/../../js/icones.js');
const I = require(__dirname + '/../../js/sim-incidents.js');
global.window = global; require(__dirname + '/../../js/data-topos.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.message); } };

/* documento mínimo para desenhar fora do navegador */
function fakeDoc() { const mk = tag => ({ tag, attrs: {}, kids: [], setAttribute(k, v) { this.attrs[k] = String(v); }, appendChild(c) { this.kids.push(c); return c; } }); return { createElementNS: (ns, tag) => { assert.strictEqual(ns, 'http://www.w3.org/2000/svg'); return mk(tag); } }; }

t('catálogo: todos os ícones da ordem existem, com nome e descrição em português', () => {
  assert.deepStrictEqual(Object.keys(IC.ICONES).sort(), IC.ORDEM.slice().sort());
  IC.ORDEM.forEach(k => { const d = IC.ICONES[k]; assert.ok(d.nome && d.desc && d.partes.length, k); });
});
t('catálogo: só formas vetoriais com as classes do tema; nada externo (href, url, imagem, texto)', () => {
  IC.ORDEM.forEach(k => IC.ICONES[k].partes.forEach(([tag, a]) => {
    assert.ok(['circle', 'rect', 'path'].includes(tag), k + ' ' + tag);
    assert.ok(/(^| )ic-(b|d|p)( |$)/.test(a.class), k + ' sem classe do tema');
    Object.keys(a).forEach(at => { assert.ok(!/href|src|style|^on/i.test(at), k + ' atributo ' + at); assert.ok(!/url\(|https?:/i.test(String(a[at])), k + ' valor externo'); });
  }));
});
t('cabem na caixa de 48 × 48 centrada', () => {
  IC.ORDEM.forEach(k => IC.ICONES[k].partes.forEach(([tag, a]) => {
    if (tag === 'circle') { assert.ok(Math.abs(+(a.cx || 0)) + +a.r <= 24 && Math.abs(+(a.cy || 0)) + +a.r <= 24, k); }
    if (tag === 'rect') { assert.ok(+a.x >= -24 && +a.y >= -24 && +a.x + +a.width <= 24 && +a.y + +a.height <= 24, k); }
    if (tag === 'path') (a.d.match(/-?\d+(\.\d+)?/g) || []).forEach(v => assert.ok(Math.abs(+v) <= 30, k + ' ' + v)); /* arcos usam raio; coordenadas ficam na caixa */
  }));
});
t('todo equipamento da Central e todo nó dos labs tem ícone do catálogo', () => {
  I.list.forEach(def => def.devices.forEach(d => assert.ok(IC.ICONES[IC.tipoDoEquipamento(d)], def.id + ' ' + d.id)));
  Object.values(window.TOPOS).forEach(tp => tp.nodes.filter(nd => nd.type !== 'note').forEach(nd => assert.ok(IC.ICONES[nd.type], nd.type)));
});
t('o ícone mostra só o tipo: servidor ou estação pelo nome; nunca depende do estado da falha', () => {
  assert.strictEqual(IC.tipoDoEquipamento({ kind: 'host', label: 'SRV-ERP' }), 'server');
  assert.strictEqual(IC.tipoDoEquipamento({ kind: 'host', label: 'PC-CAIXA01' }), 'pc');
  assert.strictEqual(IC.tipoDoEquipamento({ kind: 'l3switch', label: 'CORE' }), 'l3switch');
  assert.strictEqual(IC.tipoDoEquipamento({ kind: 'router', label: 'R3', quebrado: true, falha: 'mtu' }), 'router');
  assert.strictEqual(IC.tipoDoEquipamento(null), 'pc');
  /* nenhum incidente marca o equipamento com defeito por um ícone diferente */
  I.list.forEach(def => { const tipos = def.devices.map(d => IC.tipoDoEquipamento(d)); def.devices.forEach((d, i) => assert.strictEqual(tipos[i], IC.tipoDoEquipamento({ kind: d.kind, label: d.label }))); });
});
t('desenhar devolve um grupo com a classe do tipo; tipo desconhecido cai em estação', () => {
  const g = IC.desenhar(fakeDoc(), 'router', { transform: 'translate(1,2)', 'aria-hidden': 'true' });
  assert.strictEqual(g.tag, 'g'); assert.strictEqual(g.attrs.class, 'ic ic-router'); assert.strictEqual(g.attrs.transform, 'translate(1,2)'); assert.strictEqual(g.kids.length, IC.ICONES.router.partes.length);
  assert.strictEqual(IC.desenhar(fakeDoc(), 'zzz').attrs.class, 'ic ic-pc');
});
t('o catálogo publicado em docs/icones está atualizado', () => {
  assert.strictEqual(fs.readFileSync(__dirname + '/../../docs/icones/catalogo.svg', 'utf8'), IC.catalogoSVG() + '\n', 'rode: node -e "require(\'fs\').writeFileSync(\'docs/icones/catalogo.svg\', require(\'./js/icones.js\').catalogoSVG()+\'\\n\')"');
});
console.log(n + '/' + (n + f));
process.exit(f ? 1 : 0);
