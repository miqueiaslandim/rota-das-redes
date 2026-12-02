/* Rota das Redes — gerador de exercícios de subnetting (3 níveis). Determinístico com rng injetável. */
(function (root) {
  'use strict';
  var Net = (typeof require !== 'undefined' && typeof module !== 'undefined') ? require('./net.js') : root.Net;

  function ri(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function randIp(rng) {
    var t = ri(rng, 0, 2);
    if (t === 0) return Net.ipToInt([10, ri(rng, 0, 255), ri(rng, 0, 255), ri(rng, 1, 254)].join('.'));
    if (t === 1) return Net.ipToInt([172, ri(rng, 16, 31), ri(rng, 0, 255), ri(rng, 1, 254)].join('.'));
    return Net.ipToInt(['192.168', ri(rng, 0, 255), ri(rng, 1, 254)].join('.'));
  }
  function norm(s) { return String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ''); }
  function ip(n) { return Net.intToIp(n); }

  function lastOctetFromPrefix(p) {
    var r = p % 8;
    return r === 0 ? 255 : 256 - Math.pow(2, 8 - r);
  }
  function explainAnd(ipInt, p) {
    var d = Net.describe(ipInt, p);
    return 'IP        ' + Net.bin(d.ip) + '  ' + ip(d.ip) + '\n' +
           'Máscara   ' + Net.bin(d.mask) + '  ' + ip(d.mask) + '  (/' + p + ')\n' +
           'Rede (E)  ' + Net.bin(d.network) + '  ' + ip(d.network) + '\n' +
           'Broadcast ' + Net.bin(d.broadcast) + '  ' + ip(d.broadcast) + '\n' +
           'Bloco = 2^' + (32 - p) + ' = ' + d.total + ' endereços; ' + (p <= 30 ? 'atribuíveis a hosts = ' + (d.total - 2) + ' (sem rede e broadcast).' : p === 31 ? 'em enlace ponto a ponto /31 (RFC 3021) os 2 são atribuíveis.' : '/32 é um único endereço.');
  }

  /* ---------- Nível 1: fundamentos ---------- */
  var L1 = [
    function (rng) {
      var p = ri(rng, 22, 30), h = Math.pow(2, 32 - p) - 2;
      return { prompt: 'Quantos endereços IPv4 podem ser atribuídos a interfaces de hosts em uma sub-rede /' + p + ' convencional?', answer: String(h), placeholder: 'ex.: 254',
        explain: 'Bits de host = 32 − ' + p + ' = ' + (32 - p) + '.\nEndereços totais = 2^' + (32 - p) + ' = ' + (h + 2) + '.\nAtribuíveis a hosts = total − endereço de rede − broadcast = ' + h + '.\n(Exceções: /31 em enlace ponto a ponto, RFC 3021, e /32, um único endereço.)' };
    },
    function (rng) {
      var p = ri(rng, 17, 30), m = ip(Net.prefixToMask(p));
      var full = Math.floor(p / 8), rest = p % 8;
      return { prompt: 'Qual a máscara decimal de /' + p + '?', answer: m, placeholder: '255.255.255.0',
        explain: '/' + p + ' = ' + full + ' octeto(s) cheio(s) (255) + ' + rest + ' bit(s) 1 no octeto seguinte.\nEsse octeto vale ' + (rest ? lastOctetFromPrefix(p) : 0) + '.\nMáscara: ' + m + '\nBinário: ' + Net.bin(Net.prefixToMask(p)) };
    },
    function (rng) {
      var p = ri(rng, 17, 30), m = ip(Net.prefixToMask(p));
      return { prompt: 'Qual o prefixo (CIDR) da máscara ' + m + '?', answer: '/' + p, accept: function (x) { return norm(x).replace(/^\//, '') === String(p); }, placeholder: '/24',
        explain: 'Conte os bits 1 da máscara em binário:\n' + Net.bin(Net.prefixToMask(p)) + '\nSão ' + p + ' bits 1, logo /' + p + '.' };
    },
    function (rng) {
      var p = ri(rng, 24, 30), size = Math.pow(2, 32 - p);
      return { prompt: 'Quantos endereços IP no total (contando rede e broadcast) tem uma rede /' + p + '?', answer: String(size), placeholder: 'ex.: 256',
        explain: '2^(32 − ' + p + ') = 2^' + (32 - p) + ' = ' + size + ' endereços no total.' };
    }
  ];

  /* ---------- Nível 2: endereço de rede, broadcast, hosts ---------- */
  var L2 = [
    function (rng) {
      var a = randIp(rng), p = ri(rng, 20, 29), d = Net.describe(a, p);
      return { prompt: 'Qual o endereço de REDE de ' + ip(a) + '/' + p + '?', answer: ip(d.network), placeholder: '10.0.0.0', explain: explainAnd(a, p) };
    },
    function (rng) {
      var a = randIp(rng), p = ri(rng, 20, 29), d = Net.describe(a, p);
      return { prompt: 'Qual o endereço de BROADCAST de ' + ip(a) + '/' + p + '?', answer: ip(d.broadcast), placeholder: '10.0.0.255', explain: explainAnd(a, p) };
    },
    function (rng) {
      var a = randIp(rng), p = ri(rng, 20, 29), d = Net.describe(a, p);
      return { prompt: 'Qual o PRIMEIRO endereço atribuível a um host na sub-rede de ' + ip(a) + '/' + p + '?', answer: ip(d.first), placeholder: '10.0.0.1',
        explain: explainAnd(a, p) + '\nPrimeiro host = rede + 1 = ' + ip(d.first) + '.' };
    },
    function (rng) {
      var a = randIp(rng), p = ri(rng, 20, 29), d = Net.describe(a, p);
      return { prompt: 'Qual o ÚLTIMO endereço atribuível a um host na sub-rede de ' + ip(a) + '/' + p + '?', answer: ip(d.last), placeholder: '10.0.0.254',
        explain: explainAnd(a, p) + '\nÚltimo host = broadcast − 1 = ' + ip(d.last) + '.' };
    },
    function (rng) {
      var p = ri(rng, 24, 29), base = randIp(rng), d = Net.describe(base, p);
      var same = rng() < 0.5;
      var off1 = ri(rng, 1, d.total - 2);
      var ip1 = (d.network + off1) >>> 0;
      var ip2 = same ? (d.network + ri(rng, 1, d.total - 2)) >>> 0 : (d.network + d.total + ri(rng, 1, d.total - 2)) >>> 0;
      var n1 = Net.describe(ip1, p).network, n2 = Net.describe(ip2, p).network;
      return { prompt: ip(ip1) + ' e ' + ip(ip2) + ' estão na mesma sub-rede com máscara /' + p + '?', kind: 'yesno', answer: n1 === n2 ? 'sim' : 'não',
        explain: 'Rede de ' + ip(ip1) + '/' + p + ' = ' + ip(n1) + '\nRede de ' + ip(ip2) + '/' + p + ' = ' + ip(n2) + '\n' + (n1 === n2 ? 'As redes são iguais: comunicam sem roteador.' : 'As redes são diferentes: precisam de um roteador (gateway) para conversar.') };
    }
  ];

  /* ---------- Nível 3: VLSM, sumarização, wildcard ---------- */
  var L3 = [
    function (rng) {
      var n = pick(rng, [6, 12, 25, 30, 50, 100, 120, 200, 500, 1000, 2000]), p = Net.prefixForHosts(n);
      return { prompt: 'Qual o MAIOR prefixo (menor bloco) de uma sub-rede convencional com pelo menos ' + n + ' endereços atribuíveis a hosts?', answer: '/' + p, accept: function (x) { return norm(x).replace(/^\//, '') === String(p); }, placeholder: '/26',
        explain: 'Precisa de ' + n + ' + 2 (rede e broadcast) = ' + (n + 2) + ' endereços.\nMenor potência de 2 ≥ ' + (n + 2) + ' é 2^' + (32 - p) + ' = ' + Math.pow(2, 32 - p) + '.\nBits de host = ' + (32 - p) + ', então o prefixo é /' + p + ' (' + (Math.pow(2, 32 - p) - 2) + ' hosts utilizáveis).' };
    },
    function (rng) {
      var p = ri(rng, 16, 24), q = ri(rng, p + 2, Math.min(p + 6, 30)), n = Math.pow(2, q - p);
      return { prompt: 'Quantas sub-redes /' + q + ' cabem dentro de uma rede /' + p + '?', answer: String(n), placeholder: 'ex.: 16',
        explain: 'Bits emprestados = ' + q + ' − ' + p + ' = ' + (q - p) + '.\nSub-redes = 2^' + (q - p) + ' = ' + n + '.' };
    },
    function (rng) {
      var q = ri(rng, 26, 29), size = Math.pow(2, 32 - q), count = 256 / size, n = ri(rng, 3, count);
      var third = ri(rng, 0, 255), base = '192.168.' + third + '.0';
      var net = Net.ipToInt(base) + (n - 1) * size;
      return { prompt: 'Dividindo ' + base + '/24 em sub-redes /' + q + ', qual o endereço de rede da ' + n + 'ª sub-rede? (a 1ª é ' + base + ')', answer: ip(net), placeholder: '192.168.0.0',
        explain: 'Cada /' + q + ' tem ' + size + ' endereços (2^' + (32 - q) + ').\nA ' + n + 'ª sub-rede começa em (' + n + ' − 1) × ' + size + ' = ' + ((n - 1) * size) + ' a partir de ' + base + '.\nResultado: ' + ip(net) + '/' + q + '.' };
    },
    function (rng) {
      var k = ri(rng, 1, 3), cnt = Math.pow(2, k), s = ri(rng, 0, Math.floor(255 / cnt)) * cnt, a = ri(rng, 0, 255);
      var list = [];
      for (var i = 0; i < cnt; i++) list.push('10.' + a + '.' + (s + i) + '.0/24');
      var ans = '10.' + a + '.' + s + '.0/' + (24 - k);
      return { prompt: 'Qual a sumarização mais específica (summary route) que cobre exatamente: ' + list.join(', ') + '?', answer: ans, placeholder: '10.1.0.0/22',
        explain: 'Os ' + cnt + ' blocos /24 são consecutivos e alinhados (terceiro octeto de ' + s + ' a ' + (s + cnt - 1) + ').\nAlinhamento: ' + s + ' é múltiplo de ' + cnt + '.\n' + k + ' bit(s) saem do prefixo: /24 − ' + k + ' = /' + (24 - k) + '.\nSumário: ' + ans + '.' };
    },
    function (rng) {
      var p = ri(rng, 20, 30), w = ip((~Net.prefixToMask(p)) >>> 0);
      return { prompt: 'Qual a wildcard mask equivalente a /' + p + '? (usada em network statements do OSPF e em ACLs)', answer: w, placeholder: '0.0.0.255',
        explain: 'Wildcard = inverso da máscara (bits 1 viram 0 e vice-versa).\nMáscara   ' + Net.bin(Net.prefixToMask(p)) + '\nWildcard  ' + Net.bin((~Net.prefixToMask(p)) >>> 0) + '  = ' + w };
    },
    function (rng) {
      var sizes = [500, 250, 120, 60, 30, 14], idx = [0, 1, 2, 3, 4, 5], reqs = [];
      while (reqs.length < 3) { var j = ri(rng, 0, idx.length - 1); reqs.push(sizes[idx[j]]); idx.splice(j, 1); }
      var second = ri(rng, 16, 31), start = ri(rng, 0, 63) * 4;
      var third = start % 256;
      var base = '172.' + second + '.' + third + '.0/22';
      if (third + 4 > 256) { third = 0; base = '172.' + second + '.0.0/22'; }
      var res = Net.vlsm(base, reqs.map(function (h) { return { name: h + ' hosts', hosts: h }; }));
      var which = ri(rng, 1, 2), al = res.allocations[which];
      var ans = ip(al.network) + '/' + al.prefix;
      return { prompt: 'Rede base ' + base + '. Aloque (do maior para o menor, sem desperdiçar espaço) sub-redes para ' + reqs.slice().sort(function (x, y) { return y - x; }).join(', ') + ' hosts. Qual a rede/prefixo do bloco de ' + al.requested + ' hosts?', answer: ans, placeholder: '172.16.2.0/24',
        explain: res.allocations.map(function (x) { return x.requested + ' hosts → /' + x.prefix + ' (' + x.size + ' end.) em ' + ip(x.network); }).join('\n') + '\nRegra: aloque sempre o maior bloco primeiro, alinhado ao seu tamanho.' };
    }
  ];

  var POOLS = { 1: L1, 2: L2, 3: L3 };

  function make(level, rng) {
    rng = rng || Math.random;
    var q = pick(rng, POOLS[level] || L1)(rng);
    q.level = level;
    q.kind = q.kind || 'text';
    return q;
  }
  function check(q, input) {
    if (q.kind === 'yesno') {
      var x = norm(input);
      var yes = (x === 'sim' || x === 's' || x === 'yes');
      var no = (x === 'não' || x === 'nao' || x === 'n' || x === 'no');
      return (q.answer === 'sim' && yes) || (q.answer === 'não' && no);
    }
    if (q.accept) return !!q.accept(input);
    return norm(input) === norm(q.answer);
  }

  var Trainer = { make: make, check: check, _pools: POOLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Trainer; else root.Trainer = Trainer;
})(typeof window !== 'undefined' ? window : this);
