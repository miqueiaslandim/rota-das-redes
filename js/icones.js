/* Rota das Redes — catálogo de ícones de rede (desenho próprio do projeto, licença MIT, como o resto do código).
   Não usa logotipos, ícones de fabricante nem imagens externas: só vetores simples que herdam as cores do tema.

   Cada ícone cabe numa caixa de 48 × 48 centrada em (0, 0). Duas classes de traço:
     ic-b  corpo (preenchido com a cor de superfície, contorno na cor do texto)
     ic-d  detalhe (só contorno)
   O ícone mostra apenas o TIPO do equipamento. Ele nunca muda com o estado da falha: nada de cor de alarme no
   equipamento com defeito. Quem mostra estado observável (enlace ativo/inativo) são as linhas da topologia,
   como faria um sistema de monitoramento. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Icones = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';

  /* seta: haste de (x1,y1) a (x2,y2) com ponta em (x2,y2) */
  function seta(x1, y1, x2, y2, p) {
    p = p || 4.2;
    var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / L, uy = dy / L;
    var bx = x2 - ux * p, by = y2 - uy * p, nx = -uy * p * 0.8, ny = ux * p * 0.8;
    function f(n) { return Math.round(n * 10) / 10; }
    return 'M' + f(x1) + ' ' + f(y1) + 'L' + f(x2) + ' ' + f(y2) + 'M' + f(bx + nx) + ' ' + f(by + ny) + 'L' + f(x2) + ' ' + f(y2) + 'L' + f(bx - nx) + ' ' + f(by - ny);
  }

  var ICONES = {
    router: { nome: 'Roteador', desc: 'Círculo com quatro setas: encaminha pacotes entre redes diferentes.',
      partes: [['circle', { r: 20, 'class': 'ic-b' }],
        ['path', { d: seta(-4, -4, -13, -13) + seta(4, 4, 13, 13) + seta(13, -13, 4, -4) + seta(-13, 13, -4, 4), 'class': 'ic-d' }]] },
    switch: { nome: 'Switch', desc: 'Caixa baixa com setas opostas: comuta quadros dentro da mesma rede (camada 2).',
      partes: [['rect', { x: -23, y: -14, width: 46, height: 28, rx: 5, 'class': 'ic-b' }],
        ['path', { d: seta(-14, -5, 14, -5) + seta(14, 5, -14, 5), 'class': 'ic-d' }]] },
    l3switch: { nome: 'Switch multicamada', desc: 'Switch com seta vertical: comuta na camada 2 e também roteia entre VLANs (camada 3).',
      partes: [['rect', { x: -23, y: -14, width: 46, height: 28, rx: 5, 'class': 'ic-b' }],
        ['path', { d: seta(-17, -5, -3, -5) + seta(-3, 5, -17, 5) + seta(9, 8, 9, -8, 3.6) + 'M17 -8V8', 'class': 'ic-d' }]] },
    firewall: { nome: 'Firewall', desc: 'Parede de tijolos: filtra o tráfego entre zonas de confiança.',
      partes: [['rect', { x: -21, y: -16, width: 42, height: 32, rx: 3, 'class': 'ic-b' }],
        ['path', { d: 'M-21 -5.5H21M-21 5.5H21M-7 -16V-5.5M7 -16V-5.5M0 -5.5V5.5M-14 -5.5V5.5M14 -5.5V5.5M-7 5.5V16M7 5.5V16', 'class': 'ic-d' }]] },
    server: { nome: 'Servidor', desc: 'Gabinete com unidades: oferece um serviço (aplicação, arquivos, banco de dados).',
      partes: [['rect', { x: -14, y: -21, width: 28, height: 42, rx: 3, 'class': 'ic-b' }],
        ['path', { d: 'M-14 -7H14M-14 7H14M-8 -14H2M-8 0H2M-8 14H2', 'class': 'ic-d' }],
        ['circle', { cx: 8, cy: -14, r: 1.6, 'class': 'ic-p' }], ['circle', { cx: 8, cy: 0, r: 1.6, 'class': 'ic-p' }], ['circle', { cx: 8, cy: 14, r: 1.6, 'class': 'ic-p' }]] },
    pc: { nome: 'Estação de trabalho', desc: 'Monitor com base: computador de usuário.',
      partes: [['rect', { x: -19, y: -17, width: 38, height: 26, rx: 3, 'class': 'ic-b' }],
        ['path', { d: 'M-13 -11H13V3H-13Z', 'class': 'ic-d' }],
        ['path', { d: 'M-4 9L-6 16H6L4 9M-10 16H10', 'class': 'ic-d' }]] },
    ap: { nome: 'Ponto de acesso sem fio', desc: 'Base com ondas: conecta clientes sem fio à rede cabeada.',
      partes: [['rect', { x: -16, y: 4, width: 32, height: 12, rx: 4, 'class': 'ic-b' }],
        ['path', { d: 'M-6 -4A9 9 0 0 1 6 -4M-11 -9A16 16 0 0 1 11 -9M-16 -14A23 23 0 0 1 16 -14', 'class': 'ic-d' }],
        ['circle', { cx: 0, cy: 10, r: 1.8, 'class': 'ic-p' }]] },
    cloud: { nome: 'Rede externa', desc: 'Nuvem: rede fora do controle da empresa (internet, operadora).',
      partes: [['path', { d: 'M-20 12C-29 12 -29 -1 -19 -2C-19 -15 -1 -19 6 -8C18 -12 28 -1 20 12Z', 'class': 'ic-b ic-nuvem' }]] }
  };
  var ORDEM = ['router', 'switch', 'l3switch', 'firewall', 'server', 'pc', 'ap', 'cloud'];

  /* tipo do ícone para um equipamento da Central (kind do simulador). O nome do host só decide servidor x estação. */
  function tipoDoEquipamento(dev) {
    if (!dev) return 'pc';
    if (dev.icon && ICONES[dev.icon]) return dev.icon;
    if (dev.kind === 'router' || dev.kind === 'switch' || dev.kind === 'l3switch') return dev.kind;
    if (dev.kind === 'host') return /^SRV/i.test(dev.label || dev.id || '') ? 'server' : 'pc';
    return 'pc';
  }

  /* devolve um <g> com o ícone, já com a classe do tipo (ic-<tipo>) */
  function desenhar(doc, tipo, attrs) {
    var def = ICONES[tipo] || ICONES.pc, g = doc.createElementNS(NS, 'g');
    g.setAttribute('class', 'ic ic-' + (ICONES[tipo] ? tipo : 'pc'));
    Object.keys(attrs || {}).forEach(function (k) { if (attrs[k] !== null && attrs[k] !== undefined) g.setAttribute(k, attrs[k]); });
    def.partes.forEach(function (p) {
      var e = doc.createElementNS(NS, p[0]);
      Object.keys(p[1]).forEach(function (k) { e.setAttribute(k, p[1][k]); });
      g.appendChild(e);
    });
    return g;
  }

  /* catálogo em SVG autônomo (para a documentação). Cores fixas, legíveis em fundo claro. */
  function catalogoSVG() {
    var col = 4, cw = 170, ch = 120, rows = Math.ceil(ORDEM.length / col), W = col * cw, H = rows * ch + 20, out = [];
    out.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" font-family="system-ui, sans-serif">');
    out.push('<style>.ic-b{fill:#fff;stroke:#0F1B2A;stroke-width:2.2;stroke-linejoin:round}.ic-d{fill:none;stroke:#0F1B2A;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.ic-p{fill:#0F1B2A}text{font-size:13px;fill:#0F1B2A}.k{font-size:11px;fill:#536173;font-family:ui-monospace,monospace}</style>');
    out.push('<rect width="100%" height="100%" fill="#F4F6F9"/>');
    ORDEM.forEach(function (k, i) {
      var x = (i % col) * cw + cw / 2, y = Math.floor(i / col) * ch + 50, def = ICONES[k];
      out.push('<g transform="translate(' + x + ',' + y + ')">');
      def.partes.forEach(function (p) { out.push('<' + p[0] + ' ' + Object.keys(p[1]).map(function (a) { return a + '="' + p[1][a] + '"'; }).join(' ') + '/>'); });
      out.push('</g><text x="' + x + '" y="' + (y + 44) + '" text-anchor="middle">' + def.nome + '</text><text class="k" x="' + x + '" y="' + (y + 60) + '" text-anchor="middle">' + k + '</text>');
    });
    out.push('</svg>');
    return out.join('\n');
  }

  return { ICONES: ICONES, ORDEM: ORDEM, desenhar: desenhar, tipoDoEquipamento: tipoDoEquipamento, catalogoSVG: catalogoSVG };
});
