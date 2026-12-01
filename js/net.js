/* Rota das Redes — funções puras de rede (IPv4, VLSM, IPv6). Sem dependências. */
(function (root) {
  'use strict';
  var MAX = 0xFFFFFFFF;

  function ipToInt(s) {
    if (typeof s !== 'string') return null;
    var p = s.trim().split('.');
    if (p.length !== 4) return null;
    var n = 0;
    for (var i = 0; i < 4; i++) {
      if (!/^\d{1,3}$/.test(p[i])) return null;
      var v = +p[i];
      if (v > 255) return null;
      n = n * 256 + v;
    }
    return n >>> 0;
  }
  function intToIp(n) {
    n = n >>> 0;
    return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  }
  function prefixToMask(p) {
    if (p <= 0) return 0;
    return (MAX << (32 - p)) >>> 0;
  }
  function maskToPrefix(mask) {
    mask = mask >>> 0;
    var inv = (~mask) >>> 0;
    if ((inv & ((inv + 1) >>> 0)) !== 0) return null; // máscara não contígua
    var p = 0;
    for (var i = 31; i >= 0; i--) { if ((mask >>> i) & 1) p++; else break; }
    return p;
  }
  function bin(n) {
    n = n >>> 0;
    var out = [];
    for (var i = 3; i >= 0; i--) out.push(((n >>> (i * 8)) & 255).toString(2).padStart(8, '0'));
    return out.join('.');
  }

  /* Aceita "192.168.1.10/26", "192.168.1.10 /26" ou "192.168.1.10 255.255.255.192" */
  function parseCidr(text) {
    var m = /^\s*(\d+\.\d+\.\d+\.\d+)\s*(?:\/\s*(\d{1,2})|\s+(\d+\.\d+\.\d+\.\d+))?\s*$/.exec(text || '');
    if (!m) return { error: 'Formato inválido. Use 192.168.1.10/26 ou 192.168.1.10 255.255.255.192.' };
    var ip = ipToInt(m[1]);
    if (ip === null) return { error: 'Endereço IPv4 inválido: cada octeto precisa estar entre 0 e 255.' };
    var prefix;
    if (m[2] !== undefined) {
      prefix = +m[2];
      if (prefix > 32) return { error: 'O prefixo vai de /0 a /32.' };
    } else if (m[3] !== undefined) {
      var mk = ipToInt(m[3]);
      if (mk === null) return { error: 'Máscara inválida.' };
      prefix = maskToPrefix(mk);
      if (prefix === null) return { error: 'Máscara não contígua. Uma máscara válida tem todos os 1s à esquerda e todos os 0s à direita.' };
    } else {
      return { error: 'Informe o prefixo (ex.: /24) ou a máscara.' };
    }
    return { ip: ip, prefix: prefix };
  }

  function kind(ip) {
    var a = ip >>> 24, b = (ip >>> 16) & 255;
    if (a === 10) return 'Privado (RFC 1918)';
    if (a === 172 && b >= 16 && b <= 31) return 'Privado (RFC 1918)';
    if (a === 192 && b === 168) return 'Privado (RFC 1918)';
    if (a === 127) return 'Loopback';
    if (a === 169 && b === 254) return 'Link-local (APIPA)';
    if (a === 100 && b >= 64 && b <= 127) return 'CGNAT (RFC 6598)';
    if (a >= 224 && a <= 239) return 'Multicast';
    if (a >= 240) return 'Reservado';
    if (a === 0) return 'Rede "este host" (0.0.0.0/8)';
    return 'Público';
  }

  function describe(ip, prefix) {
    var mask = prefixToMask(prefix);
    var wildcard = (~mask) >>> 0;
    var network = (ip & mask) >>> 0;
    var broadcast = (network | wildcard) >>> 0;
    var total = Math.pow(2, 32 - prefix);
    var first, last, hosts;
    if (prefix === 32) { first = last = network; hosts = 1; }
    else if (prefix === 31) { first = network; last = broadcast; hosts = 2; }
    else { first = (network + 1) >>> 0; last = (broadcast - 1) >>> 0; hosts = total - 2; }
    return {
      ip: ip >>> 0, prefix: prefix, mask: mask, wildcard: wildcard,
      network: network, broadcast: broadcast, first: first, last: last,
      hosts: hosts, total: total, kind: kind(ip)
    };
  }

  /* Menor prefixo que comporta N hosts utilizáveis (mínimo /30 para redes com hosts). */
  function prefixForHosts(n) {
    var bits = 2; // /30 é o mínimo para hosts comuns
    while (Math.pow(2, bits) - 2 < n) bits++;
    return 32 - bits;
  }

  /* VLSM: base "10.0.0.0/22", reqs [{name, hosts}] → alocações em ordem decrescente de tamanho. */
  function vlsm(baseText, reqs) {
    var b = parseCidr(baseText);
    if (b.error) return { error: b.error };
    var base = describe(b.ip, b.prefix);
    if (!reqs.length) return { error: 'Adicione ao menos uma sub-rede.' };
    for (var i = 0; i < reqs.length; i++) {
      if (!(reqs[i].hosts >= 1) || reqs[i].hosts !== Math.floor(reqs[i].hosts)) return { error: 'A quantidade de hosts de "' + reqs[i].name + '" precisa ser um inteiro maior que 0.' };
      if (reqs[i].hosts > Math.pow(2, 32 - b.prefix) - 2) return { error: '"' + reqs[i].name + '" pede mais hosts do que a rede base comporta.' };
    }
    var sorted = reqs.map(function (r, idx) { return { name: r.name, hosts: r.hosts, order: idx }; })
      .sort(function (a, c) { return c.hosts - a.hosts || a.order - c.order; });
    var cursor = base.network;
    var end = base.broadcast; // inclusivo
    var out = [];
    for (var j = 0; j < sorted.length; j++) {
      var p = prefixForHosts(sorted[j].hosts);
      var size = Math.pow(2, 32 - p);
      cursor = Math.ceil(cursor / size) * size;
      if (cursor + size - 1 > end) {
        return { error: 'Não cabe: "' + sorted[j].name + '" precisa de um bloco /' + p + ' e a rede base ' + intToIp(base.network) + '/' + base.prefix + ' acabou. Use uma rede base maior.', partial: out };
      }
      var d = describe(cursor, p);
      out.push({ name: sorted[j].name, requested: sorted[j].hosts, prefix: p, size: size, usable: d.hosts, network: d.network, first: d.first, last: d.last, broadcast: d.broadcast, mask: d.mask });
      cursor += size;
    }
    var free = end - cursor + 1;
    return { base: base, allocations: out, freeStart: free > 0 ? cursor >>> 0 : null, freeCount: free > 0 ? free : 0 };
  }

  /* ---------- IPv6 ---------- */
  function v6Parse(str) {
    var s = (str || '').trim().toLowerCase();
    if (!s || !/^[0-9a-f:]+$/.test(s)) return null;
    var dbl = s.split('::');
    if (dbl.length > 2) return null;
    var head = dbl[0] ? dbl[0].split(':') : [];
    var tail = (dbl.length === 2 && dbl[1]) ? dbl[1].split(':') : [];
    var all = head.concat(tail);
    for (var i = 0; i < all.length; i++) if (!/^[0-9a-f]{1,4}$/.test(all[i])) return null;
    if (dbl.length === 1 && head.length !== 8) return null;
    if (dbl.length === 2 && head.length + tail.length > 7) return null;
    var g = head.map(function (x) { return parseInt(x, 16); });
    var zeros = 8 - head.length - tail.length;
    for (var k = 0; k < zeros; k++) g.push(0);
    tail.forEach(function (x) { g.push(parseInt(x, 16)); });
    return g;
  }
  function v6Expand(g) { return g.map(function (x) { return x.toString(16).padStart(4, '0'); }).join(':'); }
  function v6Compress(g) {
    var best = { start: -1, len: 0 }, cur = { start: -1, len: 0 };
    for (var i = 0; i < 8; i++) {
      if (g[i] === 0) {
        if (cur.start < 0) cur = { start: i, len: 1 }; else cur.len++;
        if (cur.len > best.len) best = { start: cur.start, len: cur.len };
      } else cur = { start: -1, len: 0 };
    }
    var hex = function (x) { return x.toString(16); };
    if (best.len < 2) return g.map(hex).join(':');
    return g.slice(0, best.start).map(hex).join(':') + '::' + g.slice(best.start + best.len).map(hex).join(':');
  }
  function v6Network(g, len) {
    var v = 0n;
    g.forEach(function (x) { v = (v << 16n) | BigInt(x); });
    var all = (1n << 128n) - 1n;
    var mask = all ^ ((1n << BigInt(128 - len)) - 1n);
    var n = v & mask;
    var out = [];
    for (var i = 7; i >= 0; i--) out.push(Number((n >> BigInt(i * 16)) & 0xFFFFn));
    return out;
  }
  function eui64(mac) {
    var s = (mac || '').replace(/[:.\-\s]/g, '');
    if (!/^[0-9a-fA-F]{12}$/.test(s)) return null;
    var b = [];
    for (var i = 0; i < 12; i += 2) b.push(parseInt(s.substr(i, 2), 16));
    var flipped = b[0] ^ 0x02;
    var iid = [(flipped << 8) | b[1], (b[2] << 8) | 0xff, (0xfe << 8) | b[3], (b[4] << 8) | b[5]];
    return { iid: iid, linkLocal: v6Compress([0xfe80, 0, 0, 0].concat(iid)), flippedBit: (b[0] & 0x02) === 0 ? 'de 0 para 1' : 'de 1 para 0' };
  }

  var Net = {
    ipToInt: ipToInt, intToIp: intToIp, prefixToMask: prefixToMask, maskToPrefix: maskToPrefix,
    bin: bin, parseCidr: parseCidr, describe: describe, kind: kind, prefixForHosts: prefixForHosts, vlsm: vlsm,
    v6Parse: v6Parse, v6Expand: v6Expand, v6Compress: v6Compress, v6Network: v6Network, eui64: eui64
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Net; else root.Net = Net;
})(typeof window !== 'undefined' ? window : this);
