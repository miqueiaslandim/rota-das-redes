/* Rota das Redes — desenho de topologias em SVG a partir de dados (nós, links, zonas).
   Sem imagens externas: tudo é vetor, herda as cores do tema claro/escuro. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Topo = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', R = 26, W = 640;

  /* ícones centrados em (0,0). Cada item: [tag, atributos] */
  var ICONS = {
    router: [['circle', { r: 21 }], ['path', { d: 'M-12 0H12M8 -4L12 0L8 4M-8 -4L-12 0L-8 4M0 -12V12M-4 -8L0 -12L4 -8M-4 8L0 12L4 8', 'class': 'ic' }]],
    switch: [['rect', { x: -23, y: -15, width: 46, height: 30, rx: 5 }], ['path', { d: 'M-13 -4H13M9 -8L13 -4L9 0M13 6H-13M-9 2L-13 6L-9 10', 'class': 'ic' }]],
    pc: [['rect', { x: -17, y: -17, width: 34, height: 23, rx: 3 }], ['path', { d: 'M-7 15H7M0 6V15', 'class': 'ic' }]],
    server: [['rect', { x: -17, y: -19, width: 34, height: 11, rx: 2 }], ['rect', { x: -17, y: -6, width: 34, height: 11, rx: 2 }], ['rect', { x: -17, y: 7, width: 34, height: 11, rx: 2 }],
      ['path', { d: 'M-11 -13.5H-6M-11 -0.5H-6M-11 12.5H-6', 'class': 'ic' }]],
    cloud: [['path', { d: 'M-21 11C-32 11 -32 -4 -19 -4C-19 -17 1 -21 8 -9C21 -13 30 0 21 11Z' }]]
  };

  function el(doc, tag, attrs, text) {
    var e = doc.createElementNS(NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function nodeMap(t) { var m = {}; t.nodes.forEach(function (n) { m[n.id] = n; }); return m; }

  /* validação pura (usada nos testes): ids únicos, links válidos, nada fora da tela, nós sem sobreposição */
  function validate(t) {
    var p = [], ids = {}, H = t.h || 260;
    if (!t.nodes || !t.nodes.length) return ['sem nós'];
    t.nodes.forEach(function (n) {
      if (ids[n.id]) p.push('id repetido: ' + n.id); ids[n.id] = 1;
      if (!ICONS[n.type] && n.type !== 'note') p.push('tipo desconhecido: ' + n.type + ' (' + n.id + ')');
      if (n.x < 40 || n.x > W - 40 || n.y < 30 || n.y > H - 30) p.push('nó fora da área segura: ' + n.id);
      if (!n.label) p.push('nó sem rótulo: ' + n.id);
    });
    (t.links || []).forEach(function (l, i) {
      if (!ids[l.a] || !ids[l.b]) p.push('link ' + i + ' aponta para nó inexistente');
      if (l.a === l.b) p.push('link ' + i + ' liga um nó a ele mesmo');
    });
    for (var i = 0; i < t.nodes.length; i++) for (var j = i + 1; j < t.nodes.length; j++) {
      var a = t.nodes[i], b = t.nodes[j];
      if (a.type === 'note' || b.type === 'note') continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) < 70) p.push('nós muito próximos: ' + a.id + ' e ' + b.id);
    }
    (t.zones || []).forEach(function (z) { if (z.x < 0 || z.x + z.w > W || z.y < 0 || z.y + z.h > H) p.push('zona fora da tela: ' + z.label); });
    return p;
  }

  function render(doc, t) {
    var H = t.h || 260, nodes = nodeMap(t);
    var svg = el(doc, 'svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'topo', role: 'img', 'aria-label': t.desc || 'Topologia do laboratório' });
    (t.zones || []).forEach(function (z) {
      svg.appendChild(el(doc, 'rect', { x: z.x, y: z.y, width: z.w, height: z.h, rx: 12, 'class': 'tp-zone' + (z.cls ? ' ' + z.cls : '') }));
      svg.appendChild(el(doc, 'text', { x: z.x + 12, y: z.y + 20, 'class': 'tp-zlbl' }, z.label));
    });
    (t.links || []).forEach(function (l) {
      var a = nodes[l.a], b = nodes[l.b]; if (!a || !b) return;
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux, off = l.off || 0;
      var x1 = a.x + ux * R + nx * off, y1 = a.y + uy * R + ny * off, x2 = b.x - ux * R + nx * off, y2 = b.y - uy * R + ny * off;
      svg.appendChild(el(doc, 'line', { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), 'class': 'tp-link k-' + (l.kind || 'p2p') }));
      var sgn = off < 0 ? -1 : 1, side = off === 0 ? -11 : off + sgn * 11;
      if (l.la) svg.appendChild(el(doc, 'text', { x: (a.x + ux * (R + 24) + nx * side).toFixed(1), y: (a.y + uy * (R + 24) + ny * side + 3).toFixed(1), 'class': 'tp-if', 'text-anchor': 'middle' }, l.la));
      if (l.lb) svg.appendChild(el(doc, 'text', { x: (b.x - ux * (R + 24) + nx * side).toFixed(1), y: (b.y - uy * (R + 24) + ny * side + 3).toFixed(1), 'class': 'tp-if', 'text-anchor': 'middle' }, l.lb));
      if (l.label) {
        var lo = off === 0 ? ((l.la || l.lb) ? -30 : -14) : off + sgn * 14;
        svg.appendChild(el(doc, 'text', { x: ((a.x + b.x) / 2 + nx * lo).toFixed(1), y: ((a.y + b.y) / 2 + ny * lo + 4).toFixed(1), 'class': 'tp-net', 'text-anchor': 'middle' }, l.label));
      }
    });
    t.nodes.forEach(function (n) {
      var g = el(doc, 'g', { transform: 'translate(' + n.x + ',' + n.y + ')', 'class': 'tp-node t-' + n.type });
      if (n.type === 'note') {
        g.appendChild(el(doc, 'text', { y: 4, 'text-anchor': 'middle', 'class': 'tp-note' }, n.label));
      } else {
        (ICONS[n.type] || ICONS.router).forEach(function (s) { g.appendChild(el(doc, s[0], s[1])); });
        g.appendChild(el(doc, 'text', { y: 42, 'text-anchor': 'middle', 'class': 'tp-lbl' }, n.label));
        (n.sub ? [].concat(n.sub) : []).forEach(function (s, i) { g.appendChild(el(doc, 'text', { y: 57 + i * 13, 'text-anchor': 'middle', 'class': 'tp-sub' }, s)); });
      }
      svg.appendChild(g);
    });
    return svg;
  }
  return { render: render, validate: validate, W: W, R: R };
});
