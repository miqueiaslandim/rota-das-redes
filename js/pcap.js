/* Rota das Redes — leitor e analisador de capturas (.pcap e .pcapng).
   Roda no navegador; este módulo não faz nenhuma chamada de rede.
   É uma análise por heurísticas: aponta onde olhar, não substitui o Wireshark. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pcap = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- limites (protegem a memória em capturas grandes) ---------- */
  var MAX_FLOWS = 300000, MAX_SRC = 5000, MAX_SET = 2000, MAX_PENDING = 5000;

  var LINK_NAMES = { 0: 'Loopback (NULL)', 1: 'Ethernet', 12: 'IP bruto', 14: 'IP bruto', 101: 'IP bruto', 108: 'Loopback', 113: 'Linux cooked (SLL)', 228: 'IPv4 bruto', 229: 'IPv6 bruto', 276: 'Linux cooked v2 (SLL2)' };
  var PORT_NAMES = { 20: 'FTP-data', 21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 67: 'DHCP', 68: 'DHCP', 69: 'TFTP', 80: 'HTTP', 110: 'POP3', 123: 'NTP', 143: 'IMAP', 161: 'SNMP', 162: 'SNMP trap', 179: 'BGP', 389: 'LDAP', 443: 'HTTPS/QUIC', 445: 'SMB', 514: 'Syslog', 587: 'SMTP', 636: 'LDAPS', 830: 'NETCONF', 853: 'DNS-over-TLS', 993: 'IMAPS', 1812: 'RADIUS', 1813: 'RADIUS', 3389: 'RDP', 5060: 'SIP', 5353: 'mDNS', 8080: 'HTTP-alt', 8443: 'HTTPS-alt' };
  var IPPROTO = { 1: 'ICMP', 2: 'IGMP', 4: 'IP-in-IP', 41: 'IPv6-in-IP', 47: 'GRE', 50: 'ESP', 51: 'AH', 88: 'EIGRP', 89: 'OSPF', 103: 'PIM', 112: 'VRRP', 132: 'SCTP' };

  /* ---------- utilidades de bytes ---------- */
  function hex2(b) { return (b < 16 ? '0' : '') + b.toString(16); }
  function mac(u, o) { return hex2(u[o]) + ':' + hex2(u[o + 1]) + ':' + hex2(u[o + 2]) + ':' + hex2(u[o + 3]) + ':' + hex2(u[o + 4]) + ':' + hex2(u[o + 5]); }
  function ip4(u, o) { return u[o] + '.' + u[o + 1] + '.' + u[o + 2] + '.' + u[o + 3]; }
  function ip6(u, o) {
    var g = [], i;
    for (i = 0; i < 8; i++) g.push(((u[o + 2 * i] << 8) | u[o + 2 * i + 1]).toString(16));
    var bs = -1, bl = 0, cs = -1, cl = 0;
    for (i = 0; i < 8; i++) {
      if (g[i] === '0') { if (cs < 0) { cs = i; cl = 0; } cl++; if (cl > bl) { bl = cl; bs = cs; } } else cs = -1;
    }
    if (bl < 2) return g.join(':');
    return (bs === 0 ? '' : g.slice(0, bs).join(':')) + '::' + (bs + bl === 8 ? '' : g.slice(bs + bl).join(':'));
  }
  function u16(u, o) { return (u[o] << 8) | u[o + 1]; }
  function u32(u, o) { return ((u[o] << 24) | (u[o + 1] << 16) | (u[o + 2] << 8) | u[o + 3]) >>> 0; }

  /* ========================================================================
     LEITURA DO ARQUIVO (pcap clássico e pcapng)
     ======================================================================== */
  var MAX_CAPTURE_BYTES = 100 * 1024 * 1024;
  var MAX_INTERFACES = 4096, MAX_BLOCK_OPTIONS = 4096, U32 = 4294967296;

  function reader(format, link, snaplen) {
    var r = { format: format, link: link, snaplen: snaplen, truncated: false, issue: '' };
    r.finish = function (analyzer) {
      var result = analyzer.finish(r);
      return r.issue && !result.packets ? { error: r.issue } : result;
    };
    return r;
  }

  function open(u8) {
    if (!(u8 instanceof Uint8Array)) return { error: 'A captura precisa ser fornecida em bytes.' };
    if (u8.byteLength > MAX_CAPTURE_BYTES) return { error: 'A captura excede o limite de 100 MiB.' };
    if (u8.byteLength < 12) return { error: 'O arquivo é pequeno demais para ser uma captura.' };
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var m = dv.getUint32(0, false);
    if (m === 0x0A0D0D0A) return openNg(u8, dv);
    var le, nano;
    if (m === 0xa1b2c3d4) { le = false; nano = false; }
    else if (m === 0xd4c3b2a1) { le = true; nano = false; }
    else if (m === 0xa1b23c4d) { le = false; nano = true; }
    else if (m === 0x4d3cb2a1) { le = true; nano = true; }
    else return { error: 'Formato não reconhecido. Envie um arquivo .pcap ou .pcapng (o mais comum no Wireshark e no tcpdump).' };
    if (u8.byteLength < 24) return { error: 'Cabeçalho de captura incompleto.' };
    if (dv.getUint16(4, le) !== 2 || dv.getUint16(6, le) !== 4) return { error: 'Versão do PCAP não suportada. É esperado o formato 2.4.' };
    var snaplen = dv.getUint32(16, le);
    if (!snaplen) return { error: 'O cabeçalho PCAP declara um snaplen inválido.' };
    var link = dv.getUint32(20, le) & 0xffff, pos = 24, len = u8.byteLength, div = nano ? 1e9 : 1e6;
    var r = reader('pcap', link, snaplen);
    function stop(issue, truncated) {
      r.issue = issue; r.truncated = !!truncated; pos = len;
      return null;
    }
    r.next = function () {
      if (pos === len) return null;
      if (pos + 16 > len) return stop('O cabeçalho do último pacote PCAP está incompleto.', true);
      var sec = dv.getUint32(pos, le), frac = dv.getUint32(pos + 4, le), cap = dv.getUint32(pos + 8, le), orig = dv.getUint32(pos + 12, le);
      if (frac >= div) return stop('O timestamp do pacote PCAP excede a resolução declarada.');
      if (cap > snaplen || cap > orig) return stop('O comprimento capturado no PCAP excede o snaplen ou o comprimento original.');
      if (pos + 16 + cap > len) return stop('Os dados do último pacote PCAP estão incompletos.', true);
      var rec = { o: pos + 16, c: cap, l: orig, t: sec + frac / div, link: link };
      pos += 16 + cap;
      return rec;
    };
    return r;
  }

  function align4(n) { return Math.ceil(n / 4) * 4; }

  function openNg(u8, dv) {
    var pos = 0, len = u8.byteLength, le = true, ifs = [], lastT = 0, sectionEnd = null;
    var r = reader('pcapng', null, 0);
    function stop(issue, truncated) {
      r.issue = issue; r.truncated = !!truncated; pos = len;
      return null;
    }

    /* A lista pode acabar no próprio limite do bloco, com ou sem opção de fim. */
    function validOptions(start, end, iface) {
      for (var o = start, n = 0; o < end; n++) {
        if (n >= MAX_BLOCK_OPTIONS || o + 4 > end) return false;
        var code = dv.getUint16(o, le), size = dv.getUint16(o + 2, le), value = o + 4;
        o = value + align4(size);
        if (o > end) return false;
        if (code === 0) return size === 0 && o === end;
        if (iface && code === 9) {
          if (size !== 1) return false;
          var v = u8[value];
          iface.res = (v & 0x80) ? Math.pow(2, -(v & 0x7f)) : Math.pow(10, -v);
        }
        if (iface && code === 14) {
          if (size !== 8) return false;
          iface.offset = dv.getInt32(value + (le ? 4 : 0), le) * U32 + dv.getUint32(value + (le ? 0 : 4), le);
        }
      }
      return true;
    }

    /* undefined indica pausa cooperativa; null indica fim ou interrupção da leitura. */
    r.next = function (maxBlocks) {
      if (r.issue) return null;
      if (maxBlocks == null) maxBlocks = Infinity;
      for (var n = 0; n < maxBlocks; n++) {
        if (pos === len) {
          if (sectionEnd !== null && pos < sectionEnd) return stop('A seção PCAPNG está incompleta.', true);
          return null;
        }
        if (pos + 12 > len) return stop('O último bloco PCAPNG tem um cabeçalho incompleto.', true);
        var shb = dv.getUint32(pos, false) === 0x0A0D0D0A;
        if (shb) {
          if (sectionEnd !== null && pos !== sectionEnd) return stop('O comprimento da seção PCAPNG não coincide com o início da próxima seção.');
          var bom = dv.getUint32(pos + 8, false);
          if (bom !== 0x1A2B3C4D && bom !== 0x4D3C2B1A) return stop('A ordem de bytes da seção PCAPNG não é reconhecida.');
          le = bom === 0x4D3C2B1A;
        }
        var type = dv.getUint32(pos, le), blen = dv.getUint32(pos + 4, le), blockEnd = pos + blen;
        if (blen < 12 || blen % 4 !== 0) return stop('Um bloco PCAPNG declara um comprimento inválido.');
        if (!shb && sectionEnd !== null && blockEnd > sectionEnd) return stop('Um bloco PCAPNG excede o comprimento declarado para a seção.');
        if (blockEnd > len) return stop('Os dados do último bloco PCAPNG estão incompletos.', true);
        var body = pos + 8, end = blockEnd - 4, rec;
        if (dv.getUint32(end, le) !== blen) return stop('Os campos de comprimento do bloco PCAPNG não coincidem.');
        if (shb) {
          if (body + 16 > end) return stop('O cabeçalho de seção do PCAPNG está incompleto.');
          var major = dv.getUint16(body + 4, le), minor = dv.getUint16(body + 6, le);
          if (major !== 1 || (minor !== 0 && minor !== 2)) return stop('Versão da seção PCAPNG não suportada.');
          var hiLen = dv.getInt32(body + (le ? 12 : 8), le), loLen = dv.getUint32(body + (le ? 8 : 12), le);
          if (hiLen === -1 && loLen === 0xffffffff) sectionEnd = null;
          else {
            if (hiLen < 0 || loLen % 4 !== 0) return stop('A seção PCAPNG declara um comprimento inválido.');
            // Se a metade alta é positiva, a seção declarada excede o limite do arquivo aceito.
            sectionEnd = hiLen ? Infinity : blockEnd + loLen;
          }
          if (!validOptions(body + 16, end)) return stop('As opções da seção PCAPNG são inválidas ou excedem o limite.');
          ifs = []; lastT = 0;
        } else if (type === 1) {
          if (body + 8 > end) return stop('O bloco de descrição de interface PCAPNG está incompleto.');
          if (ifs.length >= MAX_INTERFACES) return stop('A seção PCAPNG excede o limite de interfaces.');
          var iface = { link: dv.getUint16(body, le), snaplen: dv.getUint32(body + 4, le), res: 1e-6, offset: 0 };
          if (!validOptions(body + 8, end, iface)) return stop('As opções da interface PCAPNG são inválidas ou excedem o limite.');
          ifs.push(iface);
          if (r.link === null) { r.link = iface.link; r.snaplen = iface.snaplen; }
        } else if (type === 6) {
          if (body + 20 > end) return stop('O cabeçalho do pacote PCAPNG está incompleto.');
          var ifc = ifs[dv.getUint32(body, le)];
          if (!ifc) return stop('O pacote PCAPNG faz referência a uma interface não declarada.');
          var hi = dv.getUint32(body + 4, le), lo = dv.getUint32(body + 8, le);
          var cap = dv.getUint32(body + 12, le), orig = dv.getUint32(body + 16, le), data = body + 20;
          if (cap > orig || (ifc.snaplen && cap > ifc.snaplen) || data + align4(cap) > end) {
            return stop('O comprimento capturado no PCAPNG não coincide com o bloco, o snaplen ou o comprimento original.');
          }
          if (!validOptions(data + align4(cap), end)) return stop('As opções do pacote PCAPNG são inválidas ou excedem o limite.');
          lastT = (hi * U32 + lo) * ifc.res + ifc.offset;
          rec = { o: data, c: cap, l: orig, t: lastT, link: ifc.link };
        } else if (type === 3) {
          if (body + 4 > end) return stop('O cabeçalho do pacote simples PCAPNG está incompleto.');
          var ifc0 = ifs[0];
          if (!ifc0) return stop('O pacote simples PCAPNG depende da primeira interface da seção.');
          var og = dv.getUint32(body, le), cp = ifc0.snaplen ? Math.min(og, ifc0.snaplen) : og;
          if (body + 4 + align4(cp) !== end) return stop('O comprimento do pacote simples PCAPNG não coincide com o bloco.');
          rec = { o: body + 4, c: cp, l: og, t: lastT, link: ifc0.link };
        }
        pos = blockEnd;
        if (rec) return rec;
      }
      return undefined;
    };
    return r;
  }

  /* ========================================================================
     DECODIFICAÇÃO DE UM PACOTE
     ======================================================================== */
  function decode(u, o, c, link, orig) {
    var p = { c: c, l: orig, kind: 'other', ethSrc: null, ethDst: null, vlan: 0, ver: 0, src: null, dst: null, proto: 0, frag: false, ttl: 0, arp: null, tcp: null, udp: null, icmp: null, dns: null, dhcp: null, stp: null, bad: false };
    var end = o + c, q = o, t;
    if (link === 1) {
      if (c < 14) { p.bad = true; return p; }
      p.ethDst = mac(u, q); p.ethSrc = mac(u, q + 6); t = u16(u, q + 12); q += 14;
      var tags = 0;
      while ((t === 0x8100 || t === 0x88a8) && tags < 2 && q + 4 <= end) { if (tags === 0) p.vlanOuter = u16(u, q) & 0x0fff; p.vlan = u16(u, q) & 0x0fff; t = u16(u, q + 2); q += 4; tags++; }
      if (tags < 2) p.vlanOuter = 0;
      if (t <= 1500) {
        if (q + 3 > end) { p.kind = 'llc'; return p; }
        var dsap = u[q], ssap = u[q + 1];
        if (dsap === 0x42 && ssap === 0x42) { p.kind = 'stp'; stp(u, q + 3, end, p); return p; }
        if (dsap === 0xaa && ssap === 0xaa && q + 8 <= end) {
          var org = (u[q + 3] << 16) | (u[q + 4] << 8) | u[q + 5], pid = u16(u, q + 6);
          if (org === 0x00000c && pid === 0x2000) { p.kind = 'cdp'; return p; }
          if (org === 0) { t = pid; q += 8; } else { p.kind = 'llc'; return p; }
        } else { p.kind = 'llc'; return p; }
      }
      return l3(u, q, end, t, p);
    }
    if (link === 113) { if (c < 16) { p.bad = true; return p; } return l3(u, o + 16, end, u16(u, o + 14), p); }
    if (link === 276) { if (c < 20) { p.bad = true; return p; } return l3(u, o + 20, end, u16(u, o), p); }
    if (link === 101 || link === 12 || link === 14 || link === 228 || link === 229) return ipAuto(u, o, end, p);
    if (link === 0 || link === 108) { if (c < 5) { p.bad = true; return p; } return ipAuto(u, o + 4, end, p); }
    p.kind = 'unsupported';
    return p;
  }
  function ipAuto(u, q, end, p) {
    if (q >= end) { p.bad = true; return p; }
    var v = u[q] >> 4;
    if (v === 4) return ipv4(u, q, end, p);
    if (v === 6) return ipv6(u, q, end, p);
    p.bad = true; return p;
  }
  function l3(u, q, end, t, p) {
    if (t === 0x0800) return ipv4(u, q, end, p);
    if (t === 0x86dd) return ipv6(u, q, end, p);
    if (t === 0x0806) { arp(u, q, end, p); return p; }
    if (t === 0x88cc) { p.kind = 'lldp'; return p; }
    p.kind = 'other'; p.etype = t;
    return p;
  }
  function arp(u, q, end, p) {
    p.kind = 'arp';
    if (q + 28 > end) { p.bad = true; return; }
    if (u16(u, q) !== 1 || u16(u, q + 2) !== 0x0800 || u[q + 4] !== 6 || u[q + 5] !== 4) { p.kind = 'other'; return; }
    p.arp = { op: u16(u, q + 6), sha: mac(u, q + 8), spa: ip4(u, q + 14), tha: mac(u, q + 18), tpa: ip4(u, q + 24) };
  }
  function ipv4(u, q, end, p) {
    if (q + 20 > end) { p.bad = true; return p; }
    var ihl = (u[q] & 15) * 4;
    if ((u[q] >> 4) !== 4 || ihl < 20) { p.bad = true; return p; }
    var tl = u16(u, q + 2); if (tl === 0 || tl < ihl) tl = end - q;
    var fo = u16(u, q + 6), foff = fo & 0x1fff, mf = (fo & 0x2000) !== 0;
    p.ver = 4; p.ipid = u16(u, q + 4); p.ttl = u[q + 8]; p.proto = u[q + 9]; p.src = ip4(u, q + 12); p.dst = ip4(u, q + 16);
    p.frag = mf || foff > 0; p.df = (fo & 0x4000) !== 0; p.kind = 'ip';
    if (foff > 0) { p.kind = 'ipfrag'; return p; }
    return l4(u, q + ihl, Math.min(end, q + tl), p.proto, tl - ihl, p);
  }
  function ipv6(u, q, end, p) {
    if (q + 40 > end) { p.bad = true; return p; }
    var pl = u16(u, q + 4), nh = u[q + 6], r = q + 40, rem = pl, n = 0;
    p.ver = 6; p.ttl = u[q + 7]; p.src = ip6(u, q + 8); p.dst = ip6(u, q + 24); p.kind = 'ip';
    while ((nh === 0 || nh === 43 || nh === 60 || nh === 44) && r + 8 <= end && n++ < 8) {
      if (nh === 44) {
        p.frag = true;
        if ((u16(u, r + 2) >> 3) > 0) { p.kind = 'ipfrag'; p.proto = u[r]; return p; }
        nh = u[r]; r += 8; rem -= 8;
      } else { var nx = u[r], el = (u[r + 1] + 1) * 8; nh = nx; r += el; rem -= el; }
    }
    p.proto = nh;
    return l4(u, r, Math.min(end, q + 40 + pl), nh, rem, p);
  }
  function l4(u, q, end, proto, plen, p) {
    if (proto === 6) {
      if (q + 20 > end) { p.kind = 'tcp'; p.bad = true; return p; }
      var doff = (u[q + 12] >> 4) * 4; if (doff < 20) doff = 20;
      var T = { sport: u16(u, q), dport: u16(u, q + 2), seq: u32(u, q + 4), ack: u32(u, q + 8), flags: u[q + 13], win: u16(u, q + 14), pl: Math.max(0, plen - doff), mss: 0, ws: -1, csum: u16(u, q + 16), ts: null, sack: null };
      if (doff > 20) {
        var o = q + 20, oe = Math.min(q + doff, end);
        while (o < oe) {
          var k = u[o];
          if (k === 0) break;
          if (k === 1) { o++; continue; }
          var l = u[o + 1]; if (!l || l < 2 || o + l > oe) break;
          if (k === 2 && l === 4) T.mss = u16(u, o + 2);
          else if (k === 3 && l === 3) T.ws = u[o + 2];
          else if (k === 8 && l === 10) T.ts = { v: u32(u, o + 2), e: u32(u, o + 6) };
          else if (k === 5 && l >= 10 && (l - 2) % 8 === 0) { T.sack = []; for (var b = o + 2; b + 8 <= o + l && T.sack.length < 4; b += 8) T.sack.push([u32(u, b), u32(u, b + 4)]); }
          o += l;
        }
      }
      p.kind = 'tcp'; p.tcp = T; return p;
    }
    if (proto === 17) {
      if (q + 8 > end) { p.kind = 'udp'; p.bad = true; return p; }
      var U = { sport: u16(u, q), dport: u16(u, q + 2), pl: Math.max(0, u16(u, q + 4) - 8) };
      p.kind = 'udp'; p.udp = U;
      if (U.sport === 53 || U.dport === 53) dns(u, q + 8, end, p);
      else if ((U.sport === 67 || U.sport === 68) && (U.dport === 67 || U.dport === 68)) dhcp(u, q + 8, end, p);
      return p;
    }
    if (proto === 1 || proto === 58) {
      if (q + 2 > end) { p.kind = proto === 1 ? 'icmp' : 'icmp6'; p.bad = true; return p; }
      p.kind = proto === 1 ? 'icmp' : 'icmp6'; p.icmp = { type: u[q], code: u[q + 1] };
      return p;
    }
    p.kind = 'ipother';
    return p;
  }
  function dns(u, q, end, p) {
    if (end - q < 12) return;
    var flags = u16(u, q + 2), o = q + 12, labels = [], total = 0;
    while (o < end) {
      var l = u[o];
      if (l === 0) { o++; break; }
      if (l & 0xC0) { o = -1; break; }
      if (o + 1 + l > end) { o = -1; break; }
      var s = '';
      for (var i = 0; i < l; i++) s += String.fromCharCode(u[o + 1 + i]);
      labels.push(s); total += l + 1; o += 1 + l;
      if (total > 255) { o = -1; break; }
    }
    var qtype = (o > 0 && o + 2 <= end) ? u16(u, o) : 0;
    p.dns = { id: u16(u, q), qr: (flags >> 15) & 1, rcode: flags & 15, name: labels.join('.'), labels: labels, qtype: qtype };
  }
  function dhcp(u, q, end, p) {
    if (end - q < 241 || u[q + 236] !== 0x63 || u[q + 237] !== 0x82 || u[q + 238] !== 0x53 || u[q + 239] !== 0x63) return;
    var D = { op: u[q], xid: u32(u, q + 4), type: 0, server: null, chaddr: u[q + 2] === 6 ? mac(u, q + 28) : '' }, o = q + 240;
    while (o < end) {
      var code = u[o];
      if (code === 255) break;
      if (code === 0) { o++; continue; }
      var l = u[o + 1];
      if (o + 2 + l > end) break;
      if (code === 53 && l >= 1) D.type = u[o + 2];
      else if (code === 54 && l === 4) D.server = ip4(u, o + 2);
      o += 2 + l;
    }
    p.dhcp = D;
  }
  function stp(u, q, end, p) {
    if (q + 4 > end || u16(u, q) !== 0) return;
    var type = u[q + 3], S = { type: type, tc: false, root: null, bridge: null };
    if (type === 0x80) S.tc = true;
    else if ((type === 0 || type === 2) && q + 35 <= end) {
      S.tc = (u[q + 4] & 1) !== 0;
      S.root = (u16(u, q + 5)) + '/' + mac(u, q + 7);
      S.bridge = (u16(u, q + 17)) + '/' + mac(u, q + 19);
    }
    p.stp = S;
  }

  /* ========================================================================
     ANALISADOR (alimentado pacote a pacote)
     ======================================================================== */
  var SEV_ORDER = { alta: 0, media: 1, baixa: 2, info: 3 };

  function bump(map, key, by) { map.set(key, (map.get(key) || 0) + (by === undefined ? 1 : by)); }
  function topN(map, n) { return Array.from(map.entries()).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n); }
  function fnv(u, o, n) { var h = 2166136261; for (var i = 0; i < n; i++) { h ^= u[o + i]; h = Math.imul(h, 16777619); } return h >>> 0; }
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor(s.length / 2)]; }
  function addCap(set, v, cap) { if (set.size < cap) set.add(v); }
  function newDir() { return { seg: 0, retr: 0, ooo: 0, lost: 0, lastAck: -1, lastAckU: null, lastWin: -1, dup: 0, zw: 0, synSeq: null, zwT: -1, sentT: new Map(), bytes: 0, firstT: -1, lastT: -1, gaps: [], pk: 0, ref32: null, refU: 0, hi: null, cov: [], acked: null, sacked: [], holes: [], recent: [], idPrev: -1, idMono: 0 }; }

  function ipPart(ep) { var i = String(ep).lastIndexOf(':'); return i > 0 ? String(ep).slice(0, i) : String(ep); }
  function portPart(ep) { var i = String(ep).lastIndexOf(':'); return i > 0 ? String(ep).slice(i + 1) : ''; }
  /* CQL-01 (e PCAP-V6): valores tipados na origem dos filtros e contrato estreito da linha de comando do tshark.
     Endereço IPv4 em decimal pontuado, IPv6 em hexadecimal minúsculo com no máximo um '::' (formas de ip4() e ip6()),
     porta inteira de 0 a 65535. Um valor fora desses formatos não entra em filtro. O campo segue a família do endereço
     (ip.* para IPv4, ipv6.* para IPv6; PCAP-V6). */
  var OCT = '(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])';
  var RE_V4 = new RegExp('^' + OCT + '(\\.' + OCT + '){3}$');
  function ehV4(a) { return typeof a === 'string' && RE_V4.test(a); }
  function ehV6(a) {
    if (typeof a !== 'string' || !/^[0-9a-f:]{2,39}$/.test(a)) return false;
    var partes = a.split('::');
    if (partes.length > 2) return false;
    var grupos = function (x) { return x === '' ? [] : x.split(':'); };
    var gs = partes.length === 2 ? grupos(partes[0]).concat(grupos(partes[1])) : grupos(a);
    if (!gs.every(function (g) { return /^[0-9a-f]{1,4}$/.test(g); })) return false;
    return partes.length === 2 ? gs.length <= 7 : gs.length === 8;
  }
  function ehPorta(p) { var s = String(p); return /^(0|[1-9][0-9]{0,4})$/.test(s) && Number(s) <= 65535; }
  /* Termo de endereço com o campo da família; null se o valor não for IPv4 nem IPv6 válido. */
  function termoIP(a, campo) { return ehV4(a) ? 'ip.' + campo + ' == ' + a : ehV6(a) ? 'ipv6.' + campo + ' == ' + a : null; }
  function termoPorta(campo, p) { return ehPorta(p) ? campo + ' == ' + String(p) : null; }
  /* Junta termos com &&; se algum valor não passou na validação, não há filtro (o achado continua, sem filtro). */
  function filtroE(termos) { return termos.every(function (x) { return typeof x === 'string'; }) ? termos.join(' && ') : ''; }

  var CAMPOS_TERMINAL = {
    'ip.src': 'v4', 'ip.addr': 'v4', 'ipv6.src': 'v6', 'ipv6.addr': 'v6', 'tcp.dstport': 'porta', 'tcp.port': 'porta', 'eth.dst': 'mac',
    'tcp.flags.syn': 'int', 'tcp.flags.ack': 'int', 'tcp.flags.reset': 'int', 'icmp.type': 'int', 'icmp.code': 'int', 'icmpv6.type': 'int',
    'dns.flags.rcode': 'int', 'dns.qry.type': 'int', 'dns.qry.name.len': 'int', 'dhcp.option.dhcp': 'int', 'arp.isgratuitous': 'int',
    'arp.opcode': 'int', 'ip.proto': 'int', 'ip.flags.mf': 'int', 'ip.frag_offset': 'int', 'stp.flags.tc': 'int', 'tcp.options.mss_val': 'int',
    'tcp.analysis.initial_rtt': 'num', 'http.time': 'num', 'tcp.time_delta': 'num', 'frame.time_delta_displayed': 'num',
    'arp.duplicate-address-detected': 'nu', 'dns': 'nu', 'gre': 'nu', 'vxlan': 'nu', 'geneve': 'nu', 'stp': 'nu', 'tcp': 'nu', 'vlan': 'nu',
    'telnet': 'nu', 'ftp': 'nu', 'tftp': 'nu', 'tcp.analysis.duplicate_ack': 'nu', 'tcp.analysis.fast_retransmission': 'nu',
    'tcp.analysis.lost_segment': 'nu', 'tcp.analysis.out_of_order': 'nu', 'tcp.analysis.retransmission': 'nu',
    'tcp.analysis.spurious_retransmission': 'nu', 'tcp.analysis.zero_window': 'nu'
  };
  var VALOR_TERMINAL = {
    v4: ehV4, v6: ehV6, porta: ehPorta,
    mac: function (v) { return /^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/.test(v); },
    int: function (v) { return /^(0|[1-9][0-9]{0,9})$/.test(v); },
    num: function (v) { return /^(0|[1-9][0-9]{0,9})(\.[0-9]{1,6})?$/.test(v); }
  };
  var OPS_TERMINAL = { '==': 1, '!=': 1, '<': 1, '>': 1 };
  /* O filtro só vai para a linha de comando se cada termo for "campo" (sem valor) ou "campo op valor" do contrato,
     ligados todos por ' && ' ou todos por ' || '. Nada de aspas, barra invertida, '$', crase, ';' ou espaço solto. */
  function filtroTerminalOk(f) {
    if (typeof f !== 'string' || !f || f.length > 256) return false;
    var lig = f.indexOf(' || ') >= 0 ? ' || ' : ' && ';
    if (lig === ' || ' && f.indexOf(' && ') >= 0) return false;
    var termos = f.split(lig);
    if (termos.length > 12) return false;
    return termos.every(function (x) {
      var p = x.split(' ');
      var tipo = Object.prototype.hasOwnProperty.call(CAMPOS_TERMINAL, p[0]) ? CAMPOS_TERMINAL[p[0]] : null;
      if (!tipo) return false;
      if (p.length === 1) return tipo === 'nu';
      return p.length === 3 && tipo !== 'nu' && OPS_TERMINAL[p[1]] === 1 && VALOR_TERMINAL[tipo](p[2]);
    });
  }
  /* Linha do tshark testada em shells POSIX (bash, dash). Sem escape: o contrato já exclui o que o shell interpretaria
     entre aspas duplas. Devolve null quando o filtro não cabe; a tela mostra só o filtro do Wireshark. */
  function comandoTshark(f) { return filtroTerminalOk(f) ? 'tshark -r captura.pcap -Y "' + f + '"' : null; }

  function createAnalyzer() {
    var A = {
      n: 0, bytes: 0, t0: null, t1: null, trunc: 0, bad: 0, unsupported: 0, vlans: new Set(),
      cat: new Map(), apps: new Map(), hosts: new Map(), convs: new Map(),
      bins: [], binW: 0.001,
      bcast: 0, mcast: 0, bcastSec: new Map(), loopSec: -1, loopMap: new Map(), loopMax: 0, loopInfo: null,
      flows: new Map(), flowsDropped: 0, scanners: new Map(), floods: new Map(), rtts: [], rttMax: { v: 0, f: '' }, retrDelays: [], fastRetr: 0, fastFlows: new Set(), zwStall: { v: 0, f: '' }, ttfb: [], 
      segTotal: 0, retrTotal: 0, lostTotal: 0, oooTotal: 0, oooFlows: new Set(), oooBasis: [0, 0, 0], spurTotal: 0, partialTotal: 0, holeUnknown: 0, capDupTotal: 0, reusedTotal: 0, tunnels: new Map(), vlanPairs: new Set(), synTotal: 0, synRetr: 0, dupEv: 0, dupFlows: new Set(), rstTotal: 0, rstEst: 0, resetBy: new Map(), refused: new Map(), zwTotal: 0, zwFlows: new Set(), mssMin: 0, mssSeen: new Map(),
      arpReq: 0, arpRep: 0, grat: 0, arpPending: new Map(), arpMacs: new Map(), arpProbed: new Set(), dad: new Set(),
      icmp: { echoReq: 0, echoRep: 0, unreach: new Map(), ttlEx: 0, redirect: 0, ptb: 0, fragNeeded: 0, sweeps: new Map(), v6: new Map() }, raSrc: new Map(),
      dnsQ: 0, dnsR: 0, dnsNx: 0, dnsFail: 0, dnsPending: new Map(), dnsLong: new Map(), dnsLongTotal: 0, dnsTxt: new Map(), dnsNxNames: new Map(),
      dhcp: { disc: new Map(), offer: new Set(), servers: new Map(), nak: 0, decline: 0, req: 0, ack: 0 },
      stp: { bpdu: 0, tc: 0, roots: new Map(), srcs: new Set() },
      frags: 0, plain: new Map(), plainHosts: new Map(), lldp: 0, cdp: 0, ospf: 0, eigrp: 0, vrrp: 0, ipv4: 0, ipv6: 0
    };
    var lastDi = 0;

    function binAdd(t, by) {
      if (A.t0 === null) A.t0 = t;
      var i = Math.floor((t - A.t0) / A.binW); if (i < 0) i = 0;
      while (i >= 120) {
        var nb = [];
        for (var k = 0; k < A.bins.length; k += 2) { var a = A.bins[k], b = A.bins[k + 1]; nb.push({ pk: (a ? a.pk : 0) + (b ? b.pk : 0), by: (a ? a.by : 0) + (b ? b.by : 0) }); }
        A.bins = nb; A.binW *= 2; i = Math.floor((t - A.t0) / A.binW);
      }
      while (A.bins.length <= i) A.bins.push({ pk: 0, by: 0 });
      A.bins[i].pk++; A.bins[i].by += by;
    }
    function flowFor(p) {
      var T = p.tcp, ea = p.src + ':' + T.sport, eb = p.dst + ':' + T.dport, swap = ea > eb, key = swap ? eb + '|' + ea : ea + '|' + eb;
      var f = A.flows.get(key);
      if (!f) {
        if (A.flows.size >= MAX_FLOWS) { A.flowsDropped++; return null; }
        f = { a: swap ? eb : ea, b: swap ? ea : eb, d: [newDir(), newDir()], syn: false, synT: 0, synDir: -1, synack: false, est: false, rst: 0, pk: 0, reqT: -1, reqEnd: 0, ackT: -1, reqRetr: false };
        A.flows.set(key, f);
      }
      lastDi = swap ? 1 : 0;
      return f;
    }
    function server(f) { return f.synDir === 0 ? f.b : f.a; }

    /* ---- sequência TCP: números desenrolados (sem volta aos 32 bits), cobertura de bytes e lacunas ---- */
    function uw(d, s32) { return d.ref32 === null ? null : d.refU + ((s32 - d.ref32) | 0); }
    function seqInit(d, s32) { if (d.ref32 === null) { d.ref32 = s32 >>> 0; d.refU = 0; } }
    function seqAdv(d, v, s32) { if (v > d.refU) { d.refU = v; d.ref32 = s32 >>> 0; } }
    function ivAdd(list, s, e, cap) {
      var out = [], placed = false, ns = s, ne = e;
      for (var i = 0; i < list.length; i++) {
        var iv = list[i];
        if (iv[1] < ns) out.push(iv);
        else if (iv[0] > ne) { if (!placed) { out.push([ns, ne]); placed = true; } out.push(iv); }
        else { if (iv[0] < ns) ns = iv[0]; if (iv[1] > ne) ne = iv[1]; }
      }
      if (!placed) out.push([ns, ne]);
      while (out.length > cap) out.shift();
      return out;
    }
    function ivOverlap(list, s, e) { var o = 0; for (var i = 0; i < list.length; i++) { var iv = list[i]; if (iv[1] <= s) continue; if (iv[0] >= e) break; o += Math.min(e, iv[1]) - Math.max(s, iv[0]); } return o; }
    /* Classifica um segmento que preenche uma lacuna (bytes nunca vistos, abaixo do maior já visto).
       Evidências por força: forte (TSval do TCP, ACKs duplicados pedindo exatamente este segmento),
       média (IP ID crescente do emissor), fraca (tempo desde a lacuna em relação ao RTT).
       Conflito no mesmo nível ou nenhuma evidência: indeterminado. Não decide só por tempo fixo. */
    function classifyFill(f, d, hole, T, p, t) {
      var o = [0, 0, 0], r = [0, 0, 0];
      if (T.ts && hole.ts !== null) { var df = (T.ts.v - hole.ts) | 0; if (df < 0) o[0]++; else if (df > 0) r[0]++; }
      if (hole.dups >= 3) r[0]++;
      if (p.ver === 4 && hole.id >= 0 && d.idMono >= 3) { var dd = ((p.ipid - hole.id) << 16) >> 16; if (dd < 0) o[1]++; else if (dd > 0 && dd < 4096) r[1]++; }
      var delay = t - hole.t, rtt = f.rtt || 0, shortLim = rtt ? 0.1 * rtt : 0.001, longLim = rtt ? 2 * rtt : 0.2;
      if (delay < shortLim) o[2]++; else if (delay >= longLim) r[2]++;
      for (var lv = 0; lv < 3; lv++) {
        if (o[lv] && !r[lv]) return { c: 'ooo', lv: lv };
        if (r[lv] && !o[lv]) return { c: 'ret', lv: lv };
        if (o[lv] && r[lv]) return { c: 'unk', lv: lv };
      }
      return { c: 'unk', lv: 3 };
    }
    function resetConn(f) {
      f.rr = (f.rr || 0) + f.d[0].retr + f.d[1].retr; f.rs = (f.rs || 0) + f.d[0].seg + f.d[1].seg;
      f.d = [newDir(), newDir()]; f.syn = false; f.synack = false; f.est = false; f.reqT = -1; f.ackT = -1; f.reqRetr = false; f.rtt = 0;
      f.reused = (f.reused || 0) + 1; A.reusedTotal++;
    }

    function tcp(p, t) {
      var T = p.tcp, fl = T.flags, SYN = (fl & 2) !== 0, ACK = (fl & 16) !== 0, FIN = (fl & 1) !== 0, RST = (fl & 4) !== 0;
      var f = flowFor(p); if (!f) return;
      var di = lastDi, d = f.d[di]; f.pk++;
      if (SYN && !ACK && f.syn && (di !== f.synDir || d.synSeq !== T.seq) && (f.synack || f.est || di !== f.synDir)) { resetConn(f); d = f.d[di]; } // mesma 4-tupla, outro ISN: conexão nova
      d.pk++;
      if (SYN && T.mss) { bump(A.mssSeen, T.mss); if (!A.mssMin || T.mss < A.mssMin) A.mssMin = T.mss; }
      if (SYN && !ACK) {
        A.synTotal++;
        if (!f.syn) { f.syn = true; f.synT = t; f.synDir = di; d.synSeq = T.seq; seqInit(d, T.seq + 1); d.hi = 0; }
        else if (di === f.synDir && d.synSeq === T.seq) A.synRetr++;
        var sc = A.scanners.get(p.src);
        if (!sc && A.scanners.size < MAX_SRC) { sc = { syn: 0, ok: 0, byDst: new Map(), byPort: new Map() }; A.scanners.set(p.src, sc); }
        if (sc) {
          sc.syn++;
          var ps = sc.byDst.get(p.dst); if (!ps && sc.byDst.size < 500) { ps = new Set(); sc.byDst.set(p.dst, ps); } if (ps) addCap(ps, T.dport, MAX_SET);
          var hs = sc.byPort.get(T.dport); if (!hs && sc.byPort.size < 500) { hs = new Set(); sc.byPort.set(T.dport, hs); } if (hs) addCap(hs, p.dst, MAX_SET);
        }
        var fk = p.dst + ':' + T.dport, fd = A.floods.get(fk);
        if (!fd && A.floods.size < MAX_SRC) { fd = { syn: 0, srcs: new Set() }; A.floods.set(fk, fd); }
        if (fd) { fd.syn++; addCap(fd.srcs, p.src, MAX_SET); }
        return;
      }
      if (SYN && ACK) {
        var sc2 = A.scanners.get(p.dst); if (sc2) sc2.ok++;
        if (f.syn && di !== f.synDir && !f.synack) {
          f.synack = true; d.lastAck = T.ack; d.lastWin = T.win; seqInit(d, T.seq + 1); d.hi = 0;
          var rtt = t - f.synT; f.rtt = rtt > 0 ? rtt : 0;
          if (rtt >= 0 && A.rtts.length < 50000) A.rtts.push(rtt);
          if (rtt > A.rttMax.v) { A.rttMax.v = rtt; A.rttMax.f = f.a + ' ⇄ ' + f.b; }
        }
        return;
      }
      if (RST) {
        A.rstTotal++; f.rst++;
        if (ACK && f.syn && !f.synack && di !== f.synDir) bump(A.refused, server(f));
        else { A.rstEst++; bump(A.resetBy, di === 0 ? f.a : f.b); }
        return;
      }
      if (f.synack) f.est = true;
      var od = f.d[1 - di], fk = f.a + ' ⇄ ' + f.b;
      if (T.win === 0 && !FIN) { d.zw++; A.zwTotal++; A.zwFlows.add(fk); if (d.zwT < 0) d.zwT = t; }
      else if (d.zwT >= 0 && T.win > 0) {
        var stall = t - d.zwT; d.zwT = -1;
        if (stall > A.zwStall.v) { A.zwStall.v = stall; A.zwStall.f = fk; }
      }
      /* o que este pacote confirma do outro sentido: ACK cumulativo e blocos SACK (números desenrolados) */
      var ackU = null;
      if (ACK && !SYN && od.ref32 !== null) {
        ackU = uw(od, T.ack);
        if (ackU !== null && (od.acked === null || ackU > od.acked)) od.acked = ackU;
        if (T.sack) T.sack.forEach(function (b) { var l = uw(od, b[0]), r = uw(od, b[1]); if (l !== null && r > l && r - l < 0x40000000) od.sacked = ivAdd(od.sacked, l, r, 16); });
        if (od.acked !== null) od.sacked = od.sacked.filter(function (iv) { return iv[1] > od.acked; });
      }
      if (T.pl > 0) {
        if (d.ref32 === null) seqInit(d, T.seq);
        var s0 = uw(d, T.seq), e0 = s0 + T.pl, endSeq = (T.seq + T.pl) >>> 0, isRetr = false, newB = T.pl;
        /* duplicata de captura (SPAN, TAP em dois pontos): mesmos campos, mesmo IP ID e checksum, instantes colados */
        /* IP ID só prova cópia se for informativo (cresce de pacote em pacote). Constante ou zero não distingue nada: aí só colamos instantes (<0,2 ms).
           Uma retransmissão de verdade não sai antes de ~1 RTT, então a janela também fica abaixo de uma fração do RTT medido no handshake. */
        var idInfo = p.ver === 4 && p.ipid !== 0 && d.idMono >= 2, lim = idInfo ? 0.01 : 0.0002, dupCap = false;
        if (f.rtt) lim = Math.min(lim, (idInfo ? 0.5 : 0.1) * f.rtt);
        for (var ri = 0; ri < d.recent.length; ri++) {
          var rc = d.recent[ri];
          if (rc.s === s0 && rc.pl === T.pl && rc.ack === T.ack && rc.win === T.win && rc.cs === T.csum && rc.id === (p.ipid === undefined ? -1 : p.ipid) && t - rc.t < lim && t - rc.t >= 0) { dupCap = true; break; }
        }
        if (dupCap) { A.capDupTotal++; d.capDup = (d.capDup || 0) + 1; return; }
        d.recent.push({ s: s0, pl: T.pl, ack: T.ack, win: T.win, cs: T.csum, id: p.ipid === undefined ? -1 : p.ipid, t: t }); if (d.recent.length > 6) d.recent.shift();
        A.segTotal++; d.seg++;
        var keep = (T.pl <= 1 && d.hi !== null && s0 === d.hi - 1); // keepalive de 1 byte
        var ov = ivOverlap(d.cov, s0, e0), ev = null;
        if (keep) { isRetr = true; }
        else if (d.hi === null) { d.hi = e0; }
        else if (ov === 0 && s0 >= d.hi) {
          if (s0 > d.hi && s0 - d.hi < 0x1000000) { d.holes.push({ s: d.hi, e: s0, t: t, ts: T.ts ? T.ts.v : null, id: p.ver === 4 ? p.ipid : -1, dups: 0 }); if (d.holes.length > 64) d.holes.shift(); d.lost++; A.lostTotal++; }
          d.hi = e0;
        } else if (ov === 0) {
          /* bytes nunca vistos abaixo do maior já visto: preenche uma lacuna */
          var hi_ = -1; for (var hx = 0; hx < d.holes.length; hx++) if (d.holes[hx].s < e0 && d.holes[hx].e > s0) { hi_ = hx; break; }
          if (hi_ >= 0) {
            var hole = d.holes[hi_]; ev = classifyFill(f, d, hole, T, p, t);
            var rest = []; if (hole.s < s0) rest.push({ s: hole.s, e: s0, t: hole.t, ts: hole.ts, id: hole.id, dups: hole.dups }); if (hole.e > e0) rest.push({ s: e0, e: hole.e, t: hole.t, ts: hole.ts, id: hole.id, dups: hole.dups });
            d.holes.splice.apply(d.holes, [hi_, 1].concat(rest));
            if (ev.c === 'ooo') { d.ooo++; A.oooTotal++; A.oooFlows.add(fk); A.oooBasis[Math.min(ev.lv, 2)]++; A.lostTotal--; d.lost--; }
            else if (ev.c === 'ret') { isRetr = true; d.retr++; A.retrTotal++; if (hole.dups >= 3) { A.fastRetr++; A.fastFlows.add(fk); } }
            else { A.holeUnknown++; d.holeUnknown = (d.holeUnknown || 0) + 1; }
          } else { d.hi = Math.max(d.hi, e0); }
        } else {
          /* bytes já vistos: retransmissão completa ou parcial */
          isRetr = true; d.retr++; A.retrTotal++;
          if (ov < T.pl) { A.partialTotal++; d.partial = (d.partial || 0) + 1; newB = T.pl - ov; }
          if (d.acked !== null && e0 <= d.acked || ivOverlap(d.sacked, s0, e0) === T.pl) { A.spurTotal++; d.spur = (d.spur || 0) + 1; }
          var ot = d.sentT.get(s0); if (ot !== undefined && A.retrDelays.length < 2000) A.retrDelays.push({ v: t - ot, f: fk });
          if (od.dup >= 3 && od.lastAckU === s0) { A.fastRetr++; A.fastFlows.add(fk); }
          if (e0 > d.hi) d.hi = e0;
        }
        if (!keep) d.cov = ivAdd(d.cov, s0, e0, 300);
        seqAdv(d, s0, T.seq);
        if (p.ver === 4) { var idd = (p.ipid - d.idPrev) & 0xffff; d.idMono = (d.idPrev >= 0 && idd >= 1 && idd <= 64) ? d.idMono + 1 : 0; d.idPrev = p.ipid; }
        if (!isRetr && ev === null) {
          if (d.sentT.size >= 256) d.sentT.delete(d.sentT.keys().next().value);
          d.sentT.set(s0, t);
        }
        if (!isRetr) {
          if (d.lastT >= 0 && d.gaps.length < 200) d.gaps.push(t - d.lastT);
          d.bytes += newB; if (d.firstT < 0) d.firstT = t; d.lastT = t;
        }
        /* tempo até a primeira resposta do servidor (pedido -> primeiro dado de volta) */
        if (f.synDir >= 0) {
          if (di === f.synDir) { if (f.reqT === -1) { f.reqT = t; f.reqEnd = endSeq; } else if (f.reqT >= 0 && isRetr) f.reqRetr = true; }
          else if (f.reqT >= 0) {
            if (A.ttfb.length < 5000) A.ttfb.push({ v: t - f.reqT, ack: f.ackT >= 0 ? f.ackT - f.reqT : -1, retr: f.reqRetr, f: fk, fl: f });
            f.reqT = -3;
          }
        }
        d.dup = 0;
        var nm = PORT_NAMES[T.dport] || PORT_NAMES[T.sport];
        if (nm) bump(A.apps, nm + ' (TCP)');
        if (T.dport === 23 || T.sport === 23) { bump(A.plain, 'Telnet'); bump(A.plainHosts, 'Telnet: ' + (T.dport === 23 ? p.dst : p.src)); }
        else if (T.dport === 21 || T.sport === 21) { bump(A.plain, 'FTP'); bump(A.plainHosts, 'FTP: ' + (T.dport === 21 ? p.dst : p.src)); }
        else if (T.dport === 80 || T.sport === 80) { bump(A.plain, 'HTTP'); }
      } else if (ACK && !SYN && !FIN) {
        if (f.synDir >= 0 && di !== f.synDir && f.reqT >= 0 && f.ackT < 0 && ((T.ack - f.reqEnd) | 0) >= 0) f.ackT = t;
        if (d.lastAck === T.ack && d.lastWin === T.win) {
          d.dup++; if (d.dup === 3) { A.dupEv++; A.dupFlows.add(fk); }
          if (ackU !== null) od.holes.forEach(function (h) { if (h.s === ackU) h.dups++; });
        } else d.dup = 0;
        d.lastAck = T.ack; d.lastWin = T.win; d.lastAckU = ackU;
      }
    }

    function arp(p, t) {
      var a = p.arp; if (!a) return;
      if (a.op === 1) {
        A.arpReq++;
        if (a.spa === '0.0.0.0') A.arpProbed.add(a.tpa);
        else if (a.spa === a.tpa) A.grat++;
        else {
          var pe = A.arpPending.get(a.tpa);
          if (!pe && A.arpPending.size < MAX_PENDING) { pe = { n: 0, from: a.spa, t: t }; A.arpPending.set(a.tpa, pe); }
          if (pe) pe.n++;
        }
      } else if (a.op === 2) {
        A.arpRep++; A.arpPending.delete(a.spa);
        if (a.spa === a.tpa) A.grat++;
        if (A.arpProbed.has(a.spa)) A.dad.add(a.spa);
      }
      if (a.spa !== '0.0.0.0' && a.sha !== '00:00:00:00:00:00') {
        var m = A.arpMacs.get(a.spa);
        if (!m) { if (A.arpMacs.size >= MAX_PENDING * 4) return; m = new Map(); A.arpMacs.set(a.spa, m); }
        bump(m, a.sha);
      }
    }

    function icmp(p) {
      var i = p.icmp, I = A.icmp;
      if (p.kind === 'icmp') {
        if (i.type === 8) {
          I.echoReq++;
          var s = I.sweeps.get(p.src); if (!s && I.sweeps.size < MAX_SRC) { s = new Set(); I.sweeps.set(p.src, s); } if (s) addCap(s, p.dst, MAX_SET);
        } else if (i.type === 0) I.echoRep++;
        else if (i.type === 3) { bump(I.unreach, i.code); if (i.code === 4) I.fragNeeded++; }
        else if (i.type === 11) I.ttlEx++;
        else if (i.type === 5) I.redirect++;
      } else {
        bump(I.v6, i.type);
        if (i.type === 2) I.ptb++;
        else if (i.type === 134) bump(A.raSrc, (p.ethSrc || '?') + ' (' + p.src + ')');
        else if (i.type === 128) { var s6 = I.sweeps.get(p.src); if (!s6 && I.sweeps.size < MAX_SRC) { s6 = new Set(); I.sweeps.set(p.src, s6); } if (s6) addCap(s6, p.dst, MAX_SET); }
      }
    }

    function dns(p) {
      var D = p.dns, u = p.udp;
      if (!D.qr) {
        A.dnsQ++;
        var k = p.src + ':' + u.sport + ':' + D.id;
        if (A.dnsPending.size < MAX_PENDING) A.dnsPending.set(k, D.name);
        var longest = 0; D.labels.forEach(function (l) { if (l.length > longest) longest = l.length; });
        if (D.name.length >= 60 || longest >= 40) {
          A.dnsLongTotal++;
          var parent = D.labels.slice(-2).join('.');
          if (A.dnsLong.size < 2000 || A.dnsLong.has(parent)) bump(A.dnsLong, parent);
        }
        if (D.qtype === 16) { var par2 = D.labels.slice(-2).join('.'); if (A.dnsTxt.size < 2000 || A.dnsTxt.has(par2)) bump(A.dnsTxt, par2); }
      } else {
        A.dnsR++;
        A.dnsPending.delete(p.dst + ':' + u.dport + ':' + D.id);
        if (D.rcode === 3) { A.dnsNx++; if (A.dnsNxNames.size < 500) bump(A.dnsNxNames, D.name || '(vazio)'); }
        else if (D.rcode === 2 || D.rcode === 5) A.dnsFail++;
      }
    }

    function dhcp(p) {
      var D = p.dhcp, H = A.dhcp;
      if (D.type === 1) { if (H.disc.size < MAX_PENDING) H.disc.set(D.xid, D.chaddr); }
      else if (D.type === 2) { H.offer.add(D.xid); bump(H.servers, D.server || p.src); }
      else if (D.type === 3) H.req++;
      else if (D.type === 4) H.decline++;
      else if (D.type === 5) { H.ack++; bump(H.servers, D.server || p.src); }
      else if (D.type === 6) H.nak++;
    }

    function add(u8, rec) {
      var t = rec.t;
      A.n++; A.bytes += rec.l;
      if (A.t0 === null) A.t0 = t;
      if (A.t1 === null || t > A.t1) A.t1 = t;
      binAdd(t, rec.l);
      if (rec.c < rec.l) A.trunc++;
      var p = decode(u8, rec.o, rec.c, rec.link, rec.l);
      if (p.bad) A.bad++;
      if (p.kind === 'unsupported') { A.unsupported++; bump(A.cat, 'Outros'); return; }
      if (p.vlan) A.vlans.add(p.vlan);
      if (p.vlanOuter && p.vlanOuter !== p.vlan) { A.vlans.add(p.vlanOuter); if (p.vlan && A.vlanPairs.size < 50) A.vlanPairs.add(p.vlanOuter + '/' + p.vlan); }

      /* camada 2: broadcast, multicast e quadros repetidos */
      if (p.ethDst) {
        var isB = p.ethDst === 'ff:ff:ff:ff:ff:ff', isM = !isB && (parseInt(p.ethDst.slice(0, 2), 16) & 1) === 1;
        if (isB || isM) {
          if (isB) A.bcast++; else A.mcast++;
          var sec = Math.floor(t);
          if (isB) bump(A.bcastSec, sec);
          if (sec !== A.loopSec) { A.loopSec = sec; A.loopMap = new Map(); }
          if (A.loopMap.size > 5000) A.loopMap.clear();
          var hh = fnv(u8, rec.o, Math.min(rec.c, 64)), cnt = (A.loopMap.get(hh) || 0) + 1;
          A.loopMap.set(hh, cnt);
          if (cnt > A.loopMax) { A.loopMax = cnt; A.loopInfo = { src: p.ethSrc, dst: p.ethDst, kind: p.kind, arp: p.arp ? p.arp.spa + ' → ' + p.arp.tpa : null }; }
        }
      }

      /* categoria e conversas */
      var k = p.kind;
      if (p.ver === 4) A.ipv4++; else if (p.ver === 6) A.ipv6++;
      var name;
      if (k === 'tcp') name = 'TCP';
      else if (k === 'udp') name = p.dns ? 'DNS' : p.dhcp ? 'DHCP' : 'UDP';
      else if (k === 'icmp') name = 'ICMP';
      else if (k === 'icmp6') name = 'ICMPv6';
      else if (k === 'arp') name = 'ARP';
      else if (k === 'stp') name = 'STP';
      else if (k === 'lldp') { name = 'LLDP'; A.lldp++; }
      else if (k === 'cdp') { name = 'CDP'; A.cdp++; }
      else if (k === 'ipfrag') name = 'Fragmento IP';
      else if (k === 'ipother') { name = IPPROTO[p.proto] || ('IP proto ' + p.proto); if (p.proto === 89) A.ospf++; else if (p.proto === 88) A.eigrp++; else if (p.proto === 112) A.vrrp++; }
      else name = 'Outros';
      var tun = null;
      if (k === 'ipother' && (p.proto === 4 || p.proto === 41 || p.proto === 47 || p.proto === 50)) tun = IPPROTO[p.proto];
      else if (k === 'udp' && p.udp && (p.udp.dport === 4789 || p.udp.sport === 4789)) tun = 'VXLAN';
      else if (k === 'udp' && p.udp && (p.udp.dport === 6081 || p.udp.sport === 6081)) tun = 'Geneve';
      if (tun) bump(A.tunnels, tun);
      var cc = A.cat.get(name); if (!cc) { cc = { pk: 0, by: 0 }; A.cat.set(name, cc); } cc.pk++; cc.by += rec.l;
      if (p.frag) A.frags++;

      if (p.src) {
        var h1 = A.hosts.get(p.src); if (!h1 && A.hosts.size < 100000) { h1 = { pk: 0, by: 0 }; A.hosts.set(p.src, h1); } if (h1) { h1.pk++; h1.by += rec.l; }
        var ck = p.src < p.dst ? p.src + ' ⇄ ' + p.dst : p.dst + ' ⇄ ' + p.src;
        var cv = A.convs.get(ck); if (!cv && A.convs.size < 100000) { cv = { pk: 0, by: 0 }; A.convs.set(ck, cv); } if (cv) { cv.pk++; cv.by += rec.l; }
      }

      if (k === 'tcp' && p.tcp && !p.bad) tcp(p, t);
      else if (k === 'udp' && p.udp) {
        var un = PORT_NAMES[p.udp.dport] || PORT_NAMES[p.udp.sport];
        if (un && p.udp.pl > 0) bump(A.apps, un + ' (UDP)');
        if (p.udp.pl > 0 && (p.udp.dport === 69 || p.udp.sport === 69)) bump(A.plain, 'TFTP');
        if (p.dns) dns(p); else if (p.dhcp) dhcp(p);
      } else if (k === 'arp') arp(p, t);
      else if ((k === 'icmp' || k === 'icmp6') && p.icmp) icmp(p);
      else if (k === 'stp' && p.stp) {
        var S = A.stp; S.bpdu++; if (p.stp.tc) S.tc++; if (p.ethSrc) S.srcs.add(p.ethSrc);
        if (p.stp.root) { var rk = 'VLAN ' + (p.vlan || 'nativa') + ': raiz ' + p.stp.root; bump(S.roots, rk); }
      }
    }

    /* ---------------- fechamento: transforma contadores em achados ---------------- */
    function finish(meta) {
      meta = meta || {};
      var F = [], dur = (A.t1 !== null && A.t0 !== null) ? Math.max(0, A.t1 - A.t0) : 0;
      function find(sev, id, title, detail, evidence, action, filter) { F.push({ sev: sev, id: id, title: title, detail: detail, evidence: evidence || [], action: action || '', filter: filter || '' }); }
      function pc(a, b) { return b ? (100 * a / b) : 0; }
      function r1(x) { return Math.round(x * 10) / 10; }

      /* TCP: retransmissões */
      var flowRank = [], halfOpen = new Map(), refusedFlows = 0;
      var oneWay = 0;
      A.flows.forEach(function (f) {
        var retr = f.d[0].retr + f.d[1].retr + (f.rr || 0), seg = f.d[0].seg + f.d[1].seg + (f.rs || 0);
        if (f.d[0].pk === 0 || f.d[1].pk === 0) oneWay++;
        if (retr > 0) flowRank.push({ f: f.a + ' ⇄ ' + f.b, a: f.a, b: f.b, retr: retr, seg: seg });
        if (f.syn && !f.est) bump(halfOpen, server(f));
      });
      flowRank.sort(function (a, b) { return b.retr - a.retr; });
      var rr = pc(A.retrTotal, A.segTotal);
      if (A.retrTotal >= 5 && rr >= 2) {
        find(rr >= 5 ? 'alta' : 'media', 'retrans', 'Retransmissões TCP acima do normal',
          'Cerca de ' + r1(rr) + '% dos segmentos com dados foram reenviados (' + A.retrTotal + ' de ' + A.segTotal + '). Isso aponta perda de pacotes, congestionamento, erro de enlace ou um dispositivo no meio descartando tráfego. A conta também inclui alguns pacotes fora de ordem.',
          flowRank.slice(0, 5).map(function (x) { return x.f + ': ' + x.retr + ' retransmissões em ' + x.seg + ' segmentos'; }),
          'Descubra em qual salto está a perda: compare capturas nos dois lados do caminho. Veja show interfaces (CRC, input errors, output drops), duplex e fila da interface.',
          'tcp.analysis.retransmission');
      } else if (A.retrTotal > 0) {
        find('info', 'retrans-low', 'Algumas retransmissões TCP (' + A.retrTotal + ')', 'É um volume baixo (' + r1(rr) + '% dos segmentos com dados). Isso é normal em qualquer rede e só importa se o usuário relatar lentidão.', flowRank.slice(0, 3).map(function (x) { return x.f + ': ' + x.retr; }), '', 'tcp.analysis.retransmission');
      }
      if (A.dupEv >= 3) {
        find('media', 'dupack', 'ACKs duplicados (sinal de perda)', 'Foram vistos ' + A.dupEv + ' episódios de 3 ou mais ACKs repetidos. O receptor está pedindo de novo um segmento que não chegou, o que dispara a retransmissão rápida do TCP.', Array.from(A.dupFlows).slice(0, 5), 'Procure perda ou reordenação no caminho (balanceamento por pacote, enlace com erros, policiamento de banda).', 'tcp.analysis.duplicate_ack');
      }
      if (A.lostTotal >= 5) {
        find('baixa', 'lost', 'Segmentos ausentes na captura', 'Houve ' + A.lostTotal + ' saltos de numeração de sequência: o TCP avançou sem que o segmento anterior aparecesse. Ou o pacote se perdeu antes do ponto de captura, ou a própria captura descartou quadros.', [], 'Se capturou em uma porta SPAN, verifique se ela não está sobrecarregada. Se o ponto de captura é bom, a perda está a montante dele.', 'tcp.analysis.lost_segment');
      }
      if (A.oooTotal > 0) {
        var op = pc(A.oooTotal, A.segTotal), ob = A.oooBasis;
        find(op >= 5 ? 'media' : A.oooTotal >= 3 ? 'baixa' : 'info', 'ooo', 'Pacotes TCP fora de ordem (' + A.oooTotal + ')',
          A.oooTotal + (A.oooTotal === 1 ? ' segmento chegou' : ' segmentos chegaram') + ' depois de outro que foi enviado depois dele, e não houve reenvio (' + r1(op) + '% dos segmentos com dados). Reordenação não é perda: o TCP entrega os dados certos, mas muita reordenação gera ACKs duplicados e pode provocar retransmissões desnecessárias. Base da classificação: ' + ob[0] + ' com evidência forte (timestamp TCP ou ACKs duplicados), ' + ob[1] + ' média (IP ID), ' + ob[2] + ' fraca (só o tempo). Possíveis causas, a captura sozinha não distingue: balanceamento por pacote (ECMP ou LAG sem hash por fluxo), várias filas ou QoS, caminhos paralelos com atrasos diferentes, Wi-Fi, ou captura feita no próprio host com offload da placa.',
          Array.from(A.oooFlows).slice(0, 5),
          'Se a reordenação for frequente, confira se algum link usa balanceamento por pacote ou caminhos paralelos desiguais. Compare com uma captura do outro lado do caminho: se lá os pacotes estão em ordem, a reordenação acontece no meio.', 'tcp.analysis.out_of_order');
      }
      if (A.spurTotal > 0) {
        find('info', 'spurious', 'Retransmissões espúrias (dados já confirmados): ' + A.spurTotal,
          A.spurTotal + (A.spurTotal === 1 ? ' retransmissão reenviou' : ' retransmissões reenviaram') + ' bytes que o receptor já tinha confirmado antes do reenvio, nesta captura. Hipóteses: temporizador de retransmissão agressivo, ACK que demorou ou se perdeu no caminho de volta, reordenação, ou o ponto de captura ter visto o ACK antes de o emissor recebê-lo. Isso não prova perda de dados.',
          [], 'Se aparecer muito, olhe o caminho de volta (ACKs atrasados ou perdidos) e o RTO do emissor. Capturar no lado do emissor elimina a dúvida sobre quem viu o ACK primeiro.', 'tcp.analysis.spurious_retransmission');
      }
      if (A.holeUnknown > 0) {
        find('info', 'holeunk', 'Lacunas preenchidas sem evidência suficiente (' + A.holeUnknown + ')',
          A.holeUnknown + (A.holeUnknown === 1 ? ' segmento preencheu' : ' segmentos preencheram') + ' uma lacuna da numeração, mas não havia evidência para dizer se foi reordenação ou retransmissão (sem timestamp TCP, sem IP ID confiável, sem ACKs duplicados pedindo esse segmento e com atraso intermediário). Eles não entram nem na conta de retransmissões nem na de reordenação.',
          [], 'Capture com timestamps TCP habilitados (padrão no Linux) ou no lado do emissor, onde o segmento original também aparece.', 'tcp.analysis.out_of_order || tcp.analysis.retransmission');
      }
      if (A.capDupTotal > 0) {
        find('baixa', 'capdup', 'Pacotes duplicados na captura (' + A.capDupTotal + ')',
          A.capDupTotal + (A.capDupTotal === 1 ? ' segmento TCP apareceu' : ' segmentos TCP apareceram') + ' duas vezes com os mesmos campos (mesmo IP ID e checksum) com poucos microssegundos de diferença. Isso é típico de SPAN espelhando a mesma porta nos dois sentidos, ou de dois pontos de captura somados, e não de retransmissão. Eles foram descartados da conta de retransmissões, mas o Wireshark pode marcá-los como retransmissão.',
          [], 'Revise a sessão SPAN (rx, tx ou both, e quantas portas ou VLANs espelha). Para confirmar no Wireshark, compare ip.id e frame.time_delta_displayed dos dois pacotes.', 'tcp.analysis.retransmission && frame.time_delta_displayed < 0.001');
      }
      if (A.reusedTotal > 0) {
        find('info', 'reuse', 'Mesma conexão reutilizada (' + A.reusedTotal + ')',
          'O mesmo par IP:porta abriu uma conexão nova (SYN com outro número de sequência) ' + A.reusedTotal + (A.reusedTotal === 1 ? ' vez' : ' vezes') + '. A análise reiniciou o controle de sequência a cada conexão, para não confundir numeração nova com retransmissão.',
          [], 'Em geral é normal (portas efêmeras reaproveitadas). Se for muito frequente em um servidor, veja TIME_WAIT e o tamanho do pool de portas.', 'tcp.flags.syn == 1 && tcp.flags.ack == 0');
      }
      if (oneWay >= 1 && oneWay >= A.flows.size * 0.5) {
        find('baixa', 'asym', 'Captura assimétrica: só um sentido de ' + oneWay + ' de ' + A.flows.size + ' fluxos TCP',
          'Nestes fluxos só os pacotes de um sentido foram capturados. Sem o sentido de volta não há ACKs, janelas nem RTT, então retransmissão rápida, retransmissão espúria, janela zero e latência ficam sem evidência. Causas comuns: roteamento assimétrico, SPAN só de rx ou só de tx, captura em apenas um dos dois caminhos.',
          [], 'Capture os dois sentidos (SPAN both) ou em um ponto por onde passa o tráfego de ida e de volta.', 'tcp');
      }
      if (A.tunnels.size) {
        var tl = Array.from(A.tunnels.entries()).sort(function (a, b) { return b[1] - a[1]; }).map(function (e) { return e[0] + ': ' + e[1] + ' pacotes'; });
        find('baixa', 'tunnel', 'Tráfego encapsulado não analisado por dentro (' + tl[0] + ')',
          'Há túneis na captura (' + tl.join(', ') + '). Por enquanto o analisador não olha dentro de GRE, VXLAN, Geneve nem IP-in-IP: as regras de TCP, DNS e demais só rodam sobre o tráfego externo, então um problema dentro do túnel não aparece aqui. ESP (IPsec) é criptografado e não pode ser analisado por dentro de qualquer forma.',
          [], 'Para analisar o tráfego interno, abra a captura no Wireshark (que decodifica GRE e VXLAN) ou capture depois do ponto onde o túnel é desfeito.', 'gre || vxlan || geneve || ip.proto == 4 || ip.proto == 41');
      }
      if (A.zwTotal >= 3 || A.zwStall.v >= 0.5) {
        find(A.zwStall.v >= 1 || A.zwTotal >= 3 ? 'media' : 'baixa', 'zerowin', 'Janela TCP zero', 'O receptor anunciou janela 0 em ' + A.zwTotal + (A.zwTotal === 1 ? ' pacote' : ' pacotes') + (A.zwStall.v > 0 ? ', e a transferência ficou parada por ' + r1(A.zwStall.v) + ' s até a janela reabrir' : '') + ': ele não consegue consumir os dados na velocidade em que chegam. Normalmente o gargalo é a aplicação ou o servidor, e não a rede.', Array.from(A.zwFlows).slice(0, 5), 'Olhe CPU, disco e o buffer da aplicação do lado que anunciou janela zero. Aumentar banda não resolve.', 'tcp.analysis.zero_window');
      }
      /* retransmissão por timeout: o pacote só foi reenviado depois de esperar (RTO), então o usuário sente o atraso inteiro */
      var rtoList = A.retrDelays.filter(function (x) { return x.v >= 0.2; });
      if (rtoList.length) {
        var worst = rtoList.reduce(function (m, x) { return x.v > m ? x.v : m; }, 0);
        find(rtoList.length >= 3 || worst >= 1 ? 'media' : 'baixa', 'rto', 'Retransmissão por timeout (pacote reenviado após esperar)',
          rtoList.length + (rtoList.length === 1 ? ' segmento foi reenviado' : ' segmentos foram reenviados') + ' só depois de ' + Math.round(worst * 1000) + ' ms sem resposta (no pior caso). Sem ACKs duplicados antes, o TCP só descobre a perda quando o temporizador estoura, e cada ocorrência soma esse atraso à conexão. É o padrão de perda isolada em tráfego de poucos pacotes (um pedido que some), de caminho com descarte ou de destino sobrecarregado.',
          rtoList.slice(0, 5).map(function (x) { return x.f + ': reenviado após ' + Math.round(x.v * 1000) + ' ms'; }),
          'Procure onde o pacote some: capture dos dois lados e compare. Veja drops e erros nas interfaces do caminho e, se houver, o log de descartes do firewall.', 'tcp.analysis.retransmission');
      }
      /* retransmissão rápida: ACKs duplicados e depois o reenvio do segmento que faltava */
      if (A.fastRetr > 0) {
        find('media', 'fastretr', 'Retransmissão rápida após ACKs duplicados',
          'O receptor repetiu o mesmo ACK (pedindo um segmento que não chegou) e o emissor reenviou esse segmento (' + A.fastRetr + (A.fastRetr === 1 ? ' vez' : ' vezes') + '). Isso é perda no meio de um fluxo de dados contínuo: os segmentos seguintes chegaram, e o do meio ficou para trás.',
          Array.from(A.fastFlows).slice(0, 5), 'Procure perda ou reordenação no caminho: erros na interface (CRC, output drops), policiamento de banda, ou balanceamento por pacote em links paralelos.', 'tcp.analysis.fast_retransmission || tcp.analysis.duplicate_ack');
      }
      /* servidor demora a entregar a primeira resposta */
      var slowSrv = A.ttfb.filter(function (x) { return x.v >= 1 && !x.retr && !x.fl.d[0].zw && !x.fl.d[1].zw; });
      if (slowSrv.length) {
        var ts = A.ttfb.map(function (x) { return x.v; }), tm = median(ts), tw = slowSrv.reduce(function (m, x) { return x.v > m ? x.v : m; }, 0);
        var fastAck = slowSrv.filter(function (x) { return x.ack >= 0 && x.ack < 0.1; }).length;
        find(slowSrv.length >= 2 || tw >= 3 ? 'media' : 'baixa', 'slowsrv', 'Servidor demora para responder ao pedido',
          slowSrv.length + (slowSrv.length === 1 ? ' conexão levou' : ' conexões levaram') + ' mais de 1 s entre o pedido e o primeiro dado de volta (pior caso: ' + r1(tw) + ' s), enquanto a mediana de todas foi de ' + Math.round(tm * 1000) + ' ms.' + (fastAck ? ' Em ' + fastAck + (fastAck === 1 ? ' delas' : ' delas') + ', o servidor confirmou o pedido (ACK) quase na hora: a rede entregou, e a demora está na aplicação.' : ''),
          slowSrv.slice(0, 5).map(function (x) { return x.f + ': primeira resposta após ' + r1(x.v) + ' s' + (x.ack >= 0 ? ' (ACK do pedido em ' + Math.round(x.ack * 1000) + ' ms)' : ''); }),
          'Olhe o lado do servidor: CPU, consultas ao banco, DNS reverso, chamadas a outros serviços. Aumentar banda não ajuda: o tempo é gasto antes de o primeiro byte sair.', 'http.time > 1 || tcp.time_delta > 1');
      }
      /* RST */
      var refTot = 0; A.refused.forEach(function (v) { refTot += v; });
      if (refTot >= 3) {
        find('media', 'refused', 'Conexões recusadas (SYN respondido com RST)', refTot + ' tentativas de conexão receberam RST logo no handshake. O destino está alcançável, mas não há serviço escutando na porta (ou um firewall responde com RST).',
          topN(A.refused, 5).map(function (e) { return e[0] + ': ' + e[1] + ' recusas'; }), 'Confirme se o serviço está ativo e escutando (ss -lnt no servidor) e se uma ACL ou firewall está rejeitando em vez de descartar.', 'tcp.flags.reset == 1 && tcp.flags.ack == 1');
      }
      if (A.rstEst >= 5 && pc(A.rstEst, Math.max(1, A.flows.size)) >= 10) {
        find('media', 'rst', 'Muitos RST em conexões já abertas', A.rstEst + ' pacotes RST encerraram conexões que já existiam. Pode ser aplicação fechando de forma abrupta, firewall com timeout curto de sessão, balanceador ou IPS derrubando fluxos.',
          topN(A.resetBy, 5).map(function (e) { return 'RST enviado por ' + e[0] + ': ' + e[1]; }), 'Identifique quem envia o RST e compare com os timeouts de sessão do firewall ou do balanceador.', 'tcp.flags.reset == 1');
      }
      /* varredura */
      A.scanners.forEach(function (sc, src) {
        var maxPorts = 0, maxHosts = 0, tgt = '', port = 0;
        sc.byDst.forEach(function (s, d) { if (s.size > maxPorts) { maxPorts = s.size; tgt = d; } });
        sc.byPort.forEach(function (s, pt) { if (s.size > maxHosts) { maxHosts = s.size; port = pt; } });
        if (maxPorts >= 15) {
          find(maxPorts >= 100 ? 'alta' : 'media', 'portscan-' + src, 'Possível varredura de portas vinda de ' + src,
            src + ' enviou SYN para ' + maxPorts + ' portas diferentes de ' + tgt + ', e só ' + sc.ok + ' tentativa(s) foi(ram) aceita(s) no total. Esse padrão é típico de varredura de portas (nmap, por exemplo). Também pode ser uma ferramenta de inventário ou de monitoramento autorizada.',
            ['Origem: ' + src, 'Alvo: ' + tgt, 'Portas distintas: ' + maxPorts + (maxPorts >= MAX_SET ? ' ou mais' : ''), 'SYN enviados: ' + sc.syn],
            'Confirme se a origem é um scanner autorizado. Se não for, isole o host e revise as regras de ACL e de firewall de entrada.', filtroE(['tcp.flags.syn == 1', 'tcp.flags.ack == 0', termoIP(src, 'src')]));
        } else if (maxHosts >= 15) {
          find(maxHosts >= 100 ? 'alta' : 'media', 'sweep-' + src, 'Possível varredura de hosts vinda de ' + src,
            src + ' tentou a porta ' + port + ' em ' + maxHosts + ' destinos diferentes. É o padrão de busca por um serviço específico em toda uma faixa de endereços, comum em movimento lateral e em worms. Também pode ser inventário autorizado.',
            ['Origem: ' + src, 'Porta: ' + port, 'Destinos distintos: ' + maxHosts + (maxHosts >= MAX_SET ? ' ou mais' : '')],
            'Confirme a origem. Se for inesperada, isole o host e verifique se ele está comprometido.', filtroE([termoPorta('tcp.dstport', port), 'tcp.flags.syn == 1', 'tcp.flags.ack == 0', termoIP(src, 'src')]));
        }
      });
      /* SYN flood */
      A.floods.forEach(function (fd, key) {
        var ho = halfOpen.get(key) || 0;
        if (ho >= 100 && fd.srcs.size >= 20) {
          find('alta', 'synflood-' + key, 'Possível SYN flood contra ' + key,
            fd.syn + ' SYN chegaram a ' + key + ' vindos de ' + (fd.srcs.size >= MAX_SET ? 'mais de ' + MAX_SET : fd.srcs.size) + ' origens, e ' + ho + ' conexões nunca completaram o handshake. Isso esgota a tabela de conexões do servidor. Origens muito numerosas e conexões sem conclusão sugerem ataque ou um serviço que parou de responder.',
            ['Destino: ' + key, 'Conexões incompletas: ' + ho], 'Ative SYN cookies no servidor, aplique limite de taxa de SYN e use proteção contra DoS no firewall ou no provedor.', filtroE(['tcp.flags.syn == 1', 'tcp.flags.ack == 0', termoPorta('tcp.dstport', portPart(key))]));
        }
      });
      /* handshake lento */
      var rttMed = median(A.rtts), rttMin = A.rtts.length ? Math.min.apply(null, A.rtts) : 0, rttSlow = A.rtts.filter(function (x) { return x >= 0.15; }).length;
      if ((A.rtts.length >= 5 && (rttMed > 0.15 || A.rttMax.v > 1)) || (A.rtts.length >= 3 && rttSlow >= 2) || A.rttMax.v > 1) {
        var mixed = rttSlow > 0 && rttSlow < A.rtts.length && rttMin < 0.02;
        find(mixed && rttSlow >= 2 ? 'media' : 'baixa', 'rtt', mixed ? 'Handshake TCP lento em parte das conexões' : 'Handshake TCP lento',
          (mixed ? rttSlow + ' de ' + A.rtts.length + ' conexões levaram 150 ms ou mais entre SYN e SYN-ACK, enquanto as melhores levaram ' + r1(rttMin * 1000) + ' ms. Mesmo destino, tempos muito diferentes: o caminho oscila (fila cheia, enlace alternativo, QoS) ou o servidor demora a aceitar. ' : 'A mediana do tempo entre SYN e SYN-ACK foi de ' + Math.round(rttMed * 1000) + ' ms. ') + 'O pior caso foi ' + Math.round(A.rttMax.v * 1000) + ' ms. Em LAN o esperado é abaixo de 1 ms. Em WAN depende da distância, mas valores altos e instáveis indicam enlace congestionado ou servidor sobrecarregado.',
          ['Pior fluxo: ' + A.rttMax.f], 'Compare com um ping e um traceroute para o mesmo destino para separar latência de rede e tempo de resposta do servidor.', 'tcp.analysis.initial_rtt > 0.15');
      }
      /* transferência lenta e regular, sem perda e sem janela zero */
      var slowX = [];
      A.flows.forEach(function (f) {
        [0, 1].forEach(function (i) {
          var d = f.d[i], dur2 = d.lastT - d.firstT;
          if (d.bytes >= 10000 && dur2 >= 1 && d.retr === 0 && d.zw === 0 && d.gaps.length >= 8) {
            var rate = d.bytes * 8 / dur2;
            if (rate < 1e6) {
              var g = d.gaps.slice().sort(function (x, y) { return x - y; }), gm = g[Math.floor(g.length / 2)];
              var dev = d.gaps.reduce(function (a2, x) { return a2 + Math.abs(x - gm); }, 0) / d.gaps.length;
              slowX.push({ a: f.a, b: f.b, f: f.a + ' ⇄ ' + f.b, bytes: d.bytes, dur: dur2, rate: rate, gap: gm, regular: gm >= 0.03 && dev <= gm * 0.3 });
            }
          }
        });
      });
      if (slowX.length) {
        slowX.sort(function (a2, b2) { return a2.rate - b2.rate; });
        var sx = slowX[0], reg = slowX.some(function (x) { return x.regular; });
        find(sx.rate < 3e5 ? 'media' : 'baixa', 'slowxfer', 'Transferência lenta' + (reg ? ' e com ritmo regular' : ''),
          'Um fluxo enviou ' + Math.round(sx.bytes / 1000) + ' KB em ' + r1(sx.dur) + ' s, cerca de ' + Math.round(sx.rate / 1000) + ' kbps, sem retransmissão e sem janela zero.' + (reg ? ' Os segmentos saem em intervalos quase iguais (cerca de ' + Math.round(sx.gap * 1000) + ' ms), o que lembra limitação de taxa (shaping/policing), um servidor entregando aos poucos ou um serviço com banda reservada.' : ' Sem perda, o limite está na banda disponível, no servidor ou em uma limitação de taxa.') + ' Em streaming ou em cliente com enlace fraco isso pode ser normal.',
          slowX.slice(0, 3).map(function (x) { return x.f + ': ' + Math.round(x.bytes / 1000) + ' KB em ' + r1(x.dur) + ' s (' + Math.round(x.rate / 1000) + ' kbps)'; }),
          'Compare com um teste de banda fora da aplicação (iperf3). Se o iperf3 é rápido, o limite é do serviço ou de uma política por aplicação (QoS, shaping). Se também é lento, é o enlace.', filtroE([termoIP(ipPart(sx.a), 'addr'), termoIP(ipPart(sx.b), 'addr'), termoPorta('tcp.port', portPart(sx.a)), termoPorta('tcp.port', portPart(sx.b))]));
      }
      if (A.synRetr >= 5) {
        find('media', 'synretr', 'SYN retransmitidos sem resposta', A.synRetr + ' SYN foram reenviados com o mesmo número de sequência. O destino não respondeu (host fora do ar, rota ausente, ACL descartando ou firewall sem regra).', [], 'Teste a alcançabilidade do destino e verifique ACLs e rotas de ida e de volta.', 'tcp.analysis.retransmission && tcp.flags.syn == 1');
      }
      if (A.mssMin && A.mssMin < 1380) {
        find('info', 'mss', 'MSS reduzido observado (' + A.mssMin + ')', 'Há handshakes anunciando MSS menor que o usual de 1460. Isso é esperado em túnel, VPN, PPPoE ou quando há "ip tcp adjust-mss" no caminho. Só vira problema se faltar o ajuste e houver bloqueio de ICMP.', [], 'Em túneis, configure ip tcp adjust-mss e confirme que o ICMP "fragmentation needed" não está bloqueado.', 'tcp.options.mss_val < 1380');
      }

      /* ARP */
      var conflicts = [];
      A.arpMacs.forEach(function (m, ipx) { if (m.size >= 2) conflicts.push({ ip: ipx, macs: Array.from(m.entries()).sort(function (a, b) { return b[1] - a[1]; }) }); });
      var macIps = [];
      (function () {
        var inv = new Map();
        A.arpMacs.forEach(function (m, ipx) { m.forEach(function (n, mac) { var st = inv.get(mac); if (!st) { st = new Set(); inv.set(mac, st); } st.add(ipx); }); });
        inv.forEach(function (ips, mac) { if (ips.size >= 3) macIps.push({ mac: mac, ips: Array.from(ips).slice(0, 8), n: ips.size }); });
        macIps.sort(function (a, b) { return b.n - a.n; });
      })();
      if (conflicts.length) {
        find('alta', 'ipconflict', 'Mesmo IP associado a mais de um MAC (' + conflicts.length + ')',
          'Vários endereços MAC responderam ou anunciaram o mesmo IP. As causas clássicas são endereço IP duplicado, ARP spoofing (ataque de homem no meio) ou failover de cluster/FHRP com MAC virtual. Isso causa quedas intermitentes e é um dos problemas mais difíceis de enxergar sem captura.',
          conflicts.slice(0, 5).map(function (c) { return c.ip + ' → ' + c.macs.map(function (x) { return x[0] + ' (' + x[1] + 'x)'; }).join(', '); }),
          'Identifique o dono de cada MAC (show mac address-table address <mac>). Se for gateway, confirme se é HSRP/VRRP com MAC virtual. Caso contrário, ative DHCP Snooping com Dynamic ARP Inspection.', 'arp.duplicate-address-detected');
      }
      if (A.dad.size) {
        find('alta', 'dad', 'Conflito detectado por ARP probe', 'Um host perguntou "alguém usa este IP?" (ARP probe) e outro respondeu. Aconteceu para: ' + Array.from(A.dad).slice(0, 5).join(', ') + '. O sistema que estava tentando usar o IP deve ter desistido dele.', [], 'Localize quem respondeu e corrija a atribuição estática ou a faixa do DHCP.', 'arp.duplicate-address-detected');
      }
      var unans = [];
      A.arpPending.forEach(function (v, k) { if (v.n >= 3) unans.push({ ip: k, n: v.n, from: v.from }); });
      unans.sort(function (a, b) { return b.n - a.n; });
      if (unans.length) {
        find('media', 'arpnoreply', 'ARP sem resposta (' + unans.length + ' destino' + (unans.length > 1 ? 's' : '') + ')',
          'Hosts perguntaram quem tem o IP e ninguém respondeu, várias vezes. O destino pode estar desligado, em outra VLAN, ou o host de origem está com máscara ou gateway errado e acha que o destino está na mesma rede.',
          unans.slice(0, 5).map(function (x) { return x.from + ' perguntou por ' + x.ip + ' ' + x.n + ' vezes'; }), 'Confira a máscara e o gateway da origem, a VLAN da porta e se o destino está ligado.', 'arp.isgratuitous == 0 && arp.opcode == 1');
      }

      /* broadcast, loops, STP */
      var peakB = 0, peakSec = 0; A.bcastSec.forEach(function (v, s) { if (v > peakB) { peakB = v; peakSec = s; } });
      if (A.loopMax >= 30) {
        find(A.loopMax >= 100 ? 'alta' : 'media', 'loop', 'Mesmo quadro repetido ' + A.loopMax + ' vezes em 1 segundo',
          'Quadros idênticos de broadcast ou multicast se repetem muito dentro do mesmo segundo. É a assinatura clássica de loop de camada 2: o quadro circula pela rede e volta, multiplicando-se.',
          A.loopInfo ? ['Origem: ' + A.loopInfo.src, 'Destino: ' + A.loopInfo.dst + (A.loopInfo.arp ? ' (ARP ' + A.loopInfo.arp + ')' : '')] : [],
          'Procure o loop: show spanning-tree, show interfaces | include rate, e mensagens de MAC flapping (%SW_MATM-4-MACFLAP_NOTIF). Confirme BPDU Guard nas portas de acesso e storm-control.', 'eth.dst == ff:ff:ff:ff:ff:ff');
      }
      if (peakB >= 500 || (peakB >= 200 && pc(A.bcast, A.n) >= 30)) {
        find(peakB >= 500 ? 'alta' : 'media', 'bstorm', 'Pico de broadcast: ' + peakB + ' quadros em 1 s',
          'O broadcast chegou a ' + peakB + ' quadros por segundo (' + r1(pc(A.bcast, A.n)) + '% do total). Em rede saudável isso fica bem abaixo. Um pico assim costuma indicar tempestade de broadcast por loop, host com defeito ou domínio de broadcast grande demais.',
          [], 'Confirme com os contadores de broadcast das interfaces (show interfaces counters) e considere storm-control e segmentação em VLANs menores.', 'eth.dst == ff:ff:ff:ff:ff:ff');
      }
      if (A.stp.tc >= 3) {
        find('media', 'stptc', 'Mudanças de topologia STP repetidas (' + A.stp.tc + ')',
          'Os BPDUs trazem o bit de mudança de topologia ' + A.stp.tc + ' vezes. Cada mudança limpa a tabela MAC dos switches e causa inundação temporária. Costuma vir de porta de usuário oscilando sem PortFast.',
          [], 'No switch raiz, use show spanning-tree detail | include occurr|from para ver a porta de origem. Habilite spanning-tree portfast nas portas de acesso.', 'stp.flags.tc == 1');
      }
      var rootsByVlan = new Map();
      A.stp.roots.forEach(function (n, k) { var vl = k.split(': raiz ')[0]; if (!rootsByVlan.has(vl)) rootsByVlan.set(vl, []); rootsByVlan.get(vl).push(k.split(': raiz ')[1]); });
      rootsByVlan.forEach(function (rs, vl) {
        if (rs.length >= 2) find('alta', 'stproots-' + vl, 'Mais de um root bridge anunciado (' + vl + ')', 'Foram vistos BPDUs com raízes diferentes na mesma VLAN. A topologia não convergiu ou há dois domínios STP se misturando.', rs.slice(0, 4), 'Confirme a prioridade nos switches (show spanning-tree root) e o que mudou recentemente.', 'stp');
      });

      /* ICMP */
      var I = A.icmp, unrTot = 0; I.unreach.forEach(function (v) { unrTot += v; });
      if (I.fragNeeded >= 1 || I.ptb >= 1) {
        find('media', 'pmtud', 'ICMP indicando MTU menor no caminho', 'Apareceram ' + (I.fragNeeded + I.ptb) + ' mensagens "fragmentação necessária" ou "Packet Too Big". O Path MTU Discovery está avisando que há um enlace com MTU menor. Se o sentido contrário bloqueia ICMP, aparecem conexões que abrem mas travam ao transferir dados.', [], 'Descubra o menor MTU do caminho (ping com DF e tamanho variável) e ajuste o MSS. Não bloqueie ICMP tipo 3 código 4 nem ICMPv6 tipo 2.', 'icmp.type == 3 && icmp.code == 4');
      }
      if (unrTot - I.fragNeeded >= 5) {
        var codes = Array.from(I.unreach.entries()).filter(function (e) { return e[0] !== 4; }).map(function (e) { return 'código ' + e[0] + ' (' + ({ 0: 'rede inalcançável', 1: 'host inalcançável', 3: 'porta inalcançável', 9: 'rede proibida', 10: 'host proibido', 13: 'filtrado por administrador' }[e[0]] || 'outro') + '): ' + e[1]; });
        find('baixa', 'unreach', 'ICMP "destination unreachable" em volume', 'Roteadores ou hosts devolveram ' + (unrTot - I.fragNeeded) + ' avisos de destino inalcançável. Cada código conta uma história diferente: rede/host indica rota ou ARP faltando; porta indica serviço parado; 13 indica ACL.', codes, 'Veja o IP de origem do ICMP: é o equipamento que está reclamando. Comece por ele.', 'icmp.type == 3');
      }
      if (I.ttlEx >= 5) {
        find('baixa', 'ttlex', 'TTL excedido (' + I.ttlEx + ')', 'Muitos pacotes expiraram no caminho. Se não é um traceroute em curso, suspeite de loop de roteamento: o pacote circula entre dois roteadores até o TTL zerar.', [], 'Rode traceroute até o destino. Se dois saltos se alternam, há loop de rota (cheque rotas estáticas, redistribuição e sumarização).', 'icmp.type == 11');
      }
      if (I.redirect >= 1) {
        find('baixa', 'redirect', 'ICMP Redirect visto (' + I.redirect + ')', 'Um roteador avisou que existe um caminho melhor. Em rede bem desenhada isso é raro e pode ser abusado para desviar tráfego.', [], 'Confirme o gateway dos hosts e desative o envio de redirects se não forem necessários (no ip redirects).', 'icmp.type == 5');
      }
      I.sweeps.forEach(function (s, src) {
        if (s.size >= 10) find(s.size >= 100 ? 'media' : 'baixa', 'pingsweep-' + src, 'Possível varredura de ping vinda de ' + src, src + ' enviou echo request para ' + (s.size >= MAX_SET ? 'mais de ' + MAX_SET : s.size) + ' destinos. Típico de reconhecimento de rede, mas também de ferramentas de monitoramento.', [], 'Confirme se a origem é um sistema de monitoramento autorizado.', filtroE([ehV6(src) ? 'icmpv6.type == 128' : 'icmp.type == 8', termoIP(src, 'src')]));
      });
      if (A.raSrc.size >= 2) {
        find('media', 'rogue-ra', 'Router Advertisement IPv6 de mais de uma origem', 'Mais de um dispositivo anunciou ser roteador IPv6 neste segmento: ' + Array.from(A.raSrc.keys()).slice(0, 4).join('; ') + '. Com redundância esperada isso é normal. Se algum é inesperado (um notebook com compartilhamento de rede, por exemplo), ele pode desviar o tráfego dos hosts.', [], 'Habilite RA Guard nas portas de acesso e valide quem são os roteadores legítimos.', 'icmpv6.type == 134');
      }

      /* DNS */
      var unansDns = A.dnsPending.size;
      if (A.dnsNx >= 10 && pc(A.dnsNx, Math.max(1, A.dnsR)) >= 30) {
        find('media', 'nxdomain', 'Muitas respostas NXDOMAIN (' + A.dnsNx + ')', 'Cerca de ' + r1(pc(A.dnsNx, A.dnsR)) + '% das respostas DNS disseram que o nome não existe. Pode ser lista de pesquisa DNS mal configurada, software tentando domínios inexistentes ou malware que gera domínios aleatórios (DGA).', topN(A.dnsNxNames, 5).map(function (e) { return e[0] + ': ' + e[1] + 'x'; }), 'Veja quais nomes falham. Nomes de aparência aleatória sugerem malware.', 'dns.flags.rcode == 3');
      }
      if (A.dnsFail >= 5) {
        find('media', 'dnsfail', 'Falhas do servidor DNS (' + A.dnsFail + ')', 'O servidor respondeu SERVFAIL ou REFUSED. O resolvedor está com problema para consultar os servidores autoritativos ou a ACL do recursivo não aceita este cliente.', [], 'Teste a recursão direto no resolvedor (dig @servidor) e verifique a conectividade dele com a internet.', 'dns.flags.rcode == 2 || dns.flags.rcode == 5');
      }
      if (unansDns >= 5 && A.dnsQ >= 10 && pc(unansDns, A.dnsQ) >= 20) {
        find('media', 'dnsnoreply', 'Consultas DNS sem resposta (' + unansDns + ' de ' + A.dnsQ + ')', 'Parte das consultas nunca teve resposta na captura. Resolvedor fora do ar, firewall descartando, ou respostas grandes (EDNS) fragmentadas e bloqueadas no caminho. Se a captura foi feita só de um lado, o resultado pode ser enganoso.', [], 'Teste dig +tcp e dig +bufsize=1232 para separar problema de fragmentação de problema de servidor.', 'dns');
      }
      var tun = topN(A.dnsLong, 3);
      if (tun.length && tun[0][1] >= 10) {
        find('alta', 'dnstunnel', 'Consultas DNS com nomes muito longos (possível túnel)', 'Há ' + A.dnsLongTotal + ' consultas com nomes extremamente longos. Ferramentas de túnel DNS e de exfiltração escondem dados nos rótulos do nome, e o resultado são nomes longos e de aparência aleatória para um mesmo domínio. Alguns CDNs e antivírus também usam nomes longos, então vale conferir.', tun.map(function (e) { return e[0] + ': ' + e[1] + ' consultas'; }), 'Veja o conteúdo dos nomes no Wireshark. Se forem aleatórios e o domínio for desconhecido, investigue o host de origem.', 'dns.qry.name.len > 60');
      }
      var txt = topN(A.dnsTxt, 1);
      if (txt.length && txt[0][1] >= 30) {
        find('baixa', 'dnstxt', 'Muitas consultas TXT para o mesmo domínio', txt[0][0] + ' recebeu ' + txt[0][1] + ' consultas do tipo TXT. Serviços legítimos usam TXT (SPF, verificação de domínio), mas é também o canal preferido de túneis DNS.', [], 'Compare com o comportamento esperado do host de origem.', 'dns.qry.type == 16');
      }

      /* DHCP */
      var H = A.dhcp, srvs = Array.from(H.servers.keys());
      if (srvs.length >= 2) {
        find('alta', 'rogue-dhcp', 'Mais de um servidor DHCP respondendo', 'Responderam ' + srvs.join(', ') + '. Dois servidores sem coordenação entregam endereços e gateways conflitantes. Um servidor intruso é uma forma simples de redirecionar o tráfego. Se é um par de failover autorizado, ignore.', srvs.map(function (s) { return s + ': ' + H.servers.get(s) + ' respostas'; }), 'Ative DHCP Snooping e marque como trusted apenas a porta do servidor legítimo.', 'dhcp.option.dhcp == 2');
      }
      var discNoOffer = 0; H.disc.forEach(function (_, xid) { if (!H.offer.has(xid)) discNoOffer++; });
      if (discNoOffer >= 3) {
        find('media', 'dhcp-noreply', 'DHCP Discover sem Offer (' + discNoOffer + ')', 'Clientes pediram endereço e nenhum servidor ofereceu. Pool esgotado, servidor fora do ar, falta de ip helper-address no SVI da VLAN, ou DHCP Snooping bloqueando.', [], 'Veja o pool (show ip dhcp pool), o ip helper-address da interface e os logs do servidor.', 'dhcp.option.dhcp == 1');
      }
      if (H.nak >= 1) {
        find('baixa', 'dhcp-nak', 'DHCP NAK recebido (' + H.nak + ')', 'O servidor recusou a renovação. Típico quando o cliente mudou de VLAN ou de rede e tenta renovar o endereço antigo.', [], '', 'dhcp.option.dhcp == 6');
      }
      if (H.decline >= 1) {
        find('media', 'dhcp-decline', 'DHCP Decline recebido (' + H.decline + ')', 'O cliente recusou o endereço oferecido, normalmente porque detectou que o IP já estava em uso (via ARP). Aponta IP duplicado na rede.', [], 'Cruze com os achados de ARP e exclua o IP em conflito do pool.', 'dhcp.option.dhcp == 4');
      }

      /* fragmentação, texto claro, truncamento */
      if (A.frags >= 10) {
        find('baixa', 'frag', 'Fragmentação IP (' + A.frags + ' fragmentos)', 'Há tráfego fragmentado. Fragmentos aumentam o custo e muitos firewalls os descartam. É comum em VPN/túnel com MTU mal ajustado e em respostas DNS grandes.', [], 'Ajuste MTU/MSS nos túneis e revise EDNS no DNS.', 'ip.flags.mf == 1 || ip.frag_offset > 0');
      }
      var plainKeys = Array.from(A.plain.keys()).filter(function (k) { return k !== 'HTTP'; });
      if (plainKeys.length) {
        find('baixa', 'plain', 'Protocolos sem criptografia: ' + plainKeys.join(', '), 'Há tráfego de protocolos que trafegam senha e dados em texto puro. Quem tiver acesso ao caminho pode ler. Esta ferramenta não extrai credenciais.', topN(A.plainHosts, 5).map(function (e) { return e[0] + ' (' + e[1] + ' pacotes)'; }), 'Troque Telnet por SSH, FTP por SFTP e TFTP por transferência segura sempre que possível.', 'telnet || ftp || tftp');
      }
      if (A.trunc > 0 && pc(A.trunc, A.n) >= 5) {
        find('info', 'snaplen', 'Captura truncada (snaplen)', r1(pc(A.trunc, A.n)) + '% dos pacotes foram gravados incompletos. A análise pode perder dados ou cabeçalhos, dependendo de onde o pacote foi cortado.', [], 'Recapture com snaplen maior (tcpdump -s 0).', '');
      }
      if (A.unsupported > 0) {
        find('info', 'link', 'Tipo de enlace não suportado', A.unsupported + ' pacotes usam um tipo de enlace que este analisador não decodifica. Eles foram contados, mas não analisados.', [], 'Abra no Wireshark ou converta com editcap/tshark.', '');
      }
      if (A.flowsDropped > 0) {
        find('info', 'flowcap', 'Limite de fluxos atingido', 'A captura tem mais de ' + MAX_FLOWS.toLocaleString('pt-BR') + ' fluxos TCP. Os fluxos excedentes não entraram na análise de retransmissão.', [], '', '');
      }
      if (A.vlans.size) {
        find('info', 'vlans', (A.vlanPairs.size ? 'Tráfego com dupla tag (QinQ): VLAN externa/interna ' + Array.from(A.vlanPairs).slice(0, 8).join(', ') : 'Tráfego com tag 802.1Q (VLANs ' + Array.from(A.vlans).sort(function (a, b) { return a - b; }).slice(0, 12).join(', ') + ')'), 'A captura veio de uma porta trunk ou de um SPAN com tags. Lembre disso ao filtrar: use vlan.id == N.', [], '', 'vlan');
      }
      if (meta.issue) {
        var issueTitle = meta.truncated ? 'Arquivo de captura truncado no final' : 'Análise parcial do arquivo';
        find('info', meta.truncated ? 'filecut' : 'filepartial', issueTitle, meta.issue + ' Os registros anteriores foram analisados.', [], 'Copie o arquivo de novo ou faça outra captura.', '');
      }
      if (A.n === 0) find('info', 'empty', 'A captura não tem nenhum pacote', 'O arquivo foi lido, mas não contém pacotes.', [], '', '');

      F.sort(function (a, b) { return SEV_ORDER[a.sev] - SEV_ORDER[b.sev]; });

      /* resumo */
      var cats = Array.from(A.cat.entries()).map(function (e) { return { name: e[0], pk: e[1].pk, by: e[1].by }; }).sort(function (a, b) { return b.pk - a.pk; });
      var talkers = Array.from(A.hosts.entries()).sort(function (a, b) { return b[1].by - a[1].by; }).slice(0, 10).map(function (e) { return { ip: e[0], pk: e[1].pk, by: e[1].by }; });
      var convs = Array.from(A.convs.entries()).sort(function (a, b) { return b[1].by - a[1].by; }).slice(0, 10).map(function (e) { return { c: e[0], pk: e[1].pk, by: e[1].by }; });
      var counts = { alta: 0, media: 0, baixa: 0, info: 0 }; F.forEach(function (x) { counts[x.sev]++; });
      return {
        format: meta.format || '', link: meta.link, linkName: LINK_NAMES[meta.link] || ('tipo ' + meta.link), truncatedFile: !!meta.truncated,
        partialFile: !!meta.issue, fileIssue: meta.issue || '',
        packets: A.n, decodedPackets: A.n - A.bad - A.unsupported, bytes: A.bytes, start: A.t0, duration: dur, pps: dur > 0 ? A.n / dur : 0, bps: dur > 0 ? A.bytes * 8 / dur : 0,
        categories: cats, apps: topN(A.apps, 10).map(function (e) { return { name: e[0], pk: e[1] }; }), talkers: talkers, convs: convs,
        timeline: { w: A.binW, bins: A.bins }, ipv4: A.ipv4, ipv6: A.ipv6, bcast: A.bcast, mcast: A.mcast, peakBcast: peakB, vlans: Array.from(A.vlans),
        tcp: { flows: A.flows.size, segments: A.segTotal, retrans: A.retrTotal, retransPct: pc(A.retrTotal, A.segTotal), dupAckEvents: A.dupEv, rst: A.rstTotal, zeroWindow: A.zwTotal, rttMedianMs: Math.round(rttMed * 1000 * 10) / 10, rttMaxMs: Math.round(A.rttMax.v * 1000 * 10) / 10, syn: A.synTotal, fastRetrans: A.fastRetr, outOfOrder: A.oooTotal, lostSegs: Math.max(0, A.lostTotal), spurious: A.spurTotal, partialRetrans: A.partialTotal, holeUnknown: A.holeUnknown, captureDup: A.capDupTotal, reused: A.reusedTotal, oneWayFlows: oneWay, oooBasis: { forte: A.oooBasis[0], media: A.oooBasis[1], fraca: A.oooBasis[2] }, zeroWindowStallSec: Math.round(A.zwStall.v * 10) / 10, ttfbMaxSec: Math.round(A.ttfb.reduce(function (m, x) { return x.v > m ? x.v : m; }, 0) * 100) / 100 },
        dns: { queries: A.dnsQ, responses: A.dnsR, nxdomain: A.dnsNx },
        arp: { requests: A.arpReq, replies: A.arpRep, gratuitous: A.grat },
        retransFlows: flowRank.slice(0, 30).map(function (x) { return { a: x.a, b: x.b, retr: x.retr, seg: x.seg }; }),
        arpConflicts: conflicts.slice(0, 20).map(function (c) { return { ip: c.ip, macs: c.macs.map(function (x) { return { mac: x[0], n: x[1] }; }) }; }),
        arpMacIps: macIps.slice(0, 10),
        icmpInfo: { fragNeeded: I.fragNeeded, ptb: I.ptb, ttlEx: I.ttlEx, unreach: Array.from(I.unreach.entries()) },
        mssMin: A.mssMin || 0, lostSeg: A.lostTotal, synRetr: A.synRetr, refused: refTot, rstEst: A.rstEst, dupFlows: A.dupFlows.size,
        findings: F, counts: counts
      };
    }
    return { add: add, finish: finish };
  }

  /* ---------- API síncrona (usada nos testes e em capturas pequenas) ---------- */
  function analyze(u8) {
    var r = open(u8);
    if (r.error) return { error: r.error };
    var A = createAnalyzer(), rec;
    while ((rec = r.next())) A.add(u8, rec);
    return r.finish(A);
  }

  /* ---------- relatório em texto (para copiar) ---------- */

  /* ========================================================================
     DIAGNÓSTICO: cruza os achados e propõe causa provável, passos e solução.
     Não é prova: é a hipótese mais bem apoiada pelas evidências da captura.
     ======================================================================== */
  var SYMPTOMS = [
    ['', 'Não sei / qualquer'], ['lento', 'Lentidão'], ['cai', 'Quedas intermitentes'], ['servico', 'Um serviço não abre'],
    ['nome', 'Sites não abrem por nome'], ['semip', 'Cliente sem IP / DHCP'], ['seg', 'Suspeita de ataque']
  ];
  var CONF_W = { alta: 3, media: 2, baixa: 1, info: 0 };
  function fhrpKind(mac) {
    mac = String(mac || '').toLowerCase();
    if (/^00:00:5e:00:01:/.test(mac)) return 'VRRP';
    if (/^00:00:5e:00:02:/.test(mac)) return 'VRRP (IPv6)';
    if (/^00:00:0c:07:ac:/.test(mac)) return 'HSRP v1';
    if (/^00:00:0c:9f:f/.test(mac)) return 'HSRP v2';
    if (/^00:07:b4:00:/.test(mac)) return 'GLBP';
    return '';
  }
  function diagnose(R, opts) {
    opts = opts || {};
    var D = [], byId = {};
    (R.findings || []).forEach(function (f) { byId[f.id] = f; });
    function has(id) { return !!byId[id]; }
    function hasPre(pre) { return (R.findings || []).some(function (f) { return f.id.indexOf(pre) === 0; }); }
    function firstPre(pre) { return (R.findings || []).filter(function (f) { return f.id.indexOf(pre) === 0; })[0]; }
    function refs(ids) { return ids.filter(function (i) { return has(i) || hasPre(i); }); }
    function dx(id, title, conf, tags, cause, why, steps, confirm, rf, caution, filter) {
      D.push({ id: id, title: title, confidence: conf, tags: tags, cause: cause, why: why.filter(Boolean), steps: steps, confirm: confirm || [], refs: rf || [], caution: caution || '', filter: filter || '' });
    }
    function ev(id) { return byId[id] ? byId[id].title : ''; }
    function ipOf(ep) { var i = String(ep).lastIndexOf(':'); return i > 0 ? String(ep).slice(0, i) : String(ep); }

    /* ---- camada 2: loop, tempestade, STP ---- */
    if (has('loop') || has('bstorm')) {
      var both = has('loop') && has('bstorm'), stp = has('stptc') || hasPre('stproots-');
      dx('loop2', 'Loop de camada 2 / tempestade de broadcast', (both || (stp && (has('loop') || has('bstorm')))) ? 'alta' : 'media', ['lento', 'cai'],
        'Um quadro de broadcast ou multicast está circulando em círculo entre switches (ou entre duas portas do mesmo switch) e se multiplicando. O efeito é a rede daquela VLAN inteira degradada: CPU alta nos switches, MAC flapping e usuários sem conexão.',
        [has('loop') ? ev('loop') : '', has('bstorm') ? ev('bstorm') : '', has('stptc') ? 'Há mudanças de topologia STP repetidas, o que combina com um loop sendo formado e desfeito.' : '', hasPre('stproots-') ? 'Há mais de uma raiz STP anunciada, o que indica que o STP não convergiu.' : ''],
        ['Conter primeiro: o loop só termina quando o caminho circular é desfeito. Ache o switch com a CPU mais alta (show processes cpu sorted | exclude 0.00) e a porta com o maior contador de broadcast (show interfaces counters). Desligue a porta suspeita (shutdown) ou tire o cabo conectado por último.',
          'Descobrir a causa: pergunte o que mudou. As causas mais comuns são um cabo ligando duas portas da mesma rede, mini-switch ou telefone ligado em dois pontos, STP desabilitado ou com BPDU filter, e porta de acesso sem BPDU Guard.',
          'Confirmar: show spanning-tree vlan <id> (quem é a raiz e quais portas bloqueiam) e os logs %SW_MATM-4-MACFLAP_NOTIF, que dizem entre quais portas o MAC está pulando.',
          'Prevenir: spanning-tree portfast e spanning-tree bpduguard enable nas portas de acesso; storm-control broadcast level <valor> ajustado ao seu tráfego normal; UDLD e loop guard nos uplinks.'],
        ['show spanning-tree vlan <id>', 'show interfaces counters | include Gi', 'show logging | include MACFLAP'], refs(['loop', 'bstorm', 'stptc', 'stproots-']),
        'Se a captura veio de uma porta SPAN que espelha duas portas conectadas entre si, os quadros duplicados são do espelhamento, não de um loop. Confira se o SPAN espelha uma porta só.', 'eth.dst == ff:ff:ff:ff:ff:ff');
    } else if (has('stptc') || hasPre('stproots-')) {
      dx('stp', has('stptc') ? 'Porta oscilando disparando mudanças de topologia STP' : 'Mais de uma raiz STP na mesma VLAN', has('stptc') ? 'media' : 'alta', ['cai', 'lento'],
        has('stptc') ? 'Mudanças de topologia repetidas limpam a tabela MAC dos switches e inundam tráfego por alguns segundos, o que o usuário sente como queda ou lentidão rápida e recorrente. A origem costuma ser uma porta de usuário subindo e descendo sem PortFast.'
          : 'Dois domínios STP estão anunciando raízes diferentes na mesma VLAN. Pode ser modo STP diferente entre switches (PVST+ e MST), BPDU sendo filtrado, ou prioridade alterada em um switch.',
        [ev('stptc'), hasPre('stproots-') ? firstPre('stproots-').title : ''],
        ['No switch raiz, mostre de onde vêm as mudanças: show spanning-tree vlan <id> detail | include ieee|occurr|from. Siga a porta "from" até o switch de borda.', 'Habilite spanning-tree portfast nas portas de acesso e investigue o equipamento que fica caindo (cabo, placa, energia).', 'Se há duas raízes, compare o modo (show spanning-tree summary) e as prioridades (show spanning-tree root). Defina a raiz desejada com spanning-tree vlan <id> priority 4096.'],
        ['show spanning-tree vlan <id> detail', 'show spanning-tree summary'], refs(['stptc', 'stproots-']), '', 'stp.flags.tc == 1');
    }

    /* ---- IP duplicado / ARP ---- */
    var conflicts = R.arpConflicts || [], macIps = R.arpMacIps || [];
    if (has('ipconflict') || has('dad')) {
      var allFhrp = conflicts.length > 0 && conflicts.every(function (c) { return c.macs.every(function (m) { return fhrpKind(m.mac); }); });
      var someFhrp = conflicts.some(function (c) { return c.macs.some(function (m) { return fhrpKind(m.mac); }); });
      var kinds = []; conflicts.forEach(function (c) { c.macs.forEach(function (m) { var k = fhrpKind(m.mac); if (k && kinds.indexOf(k) < 0) kinds.push(k); }); });
      var poison = macIps.length > 0;
      if (allFhrp && !has('dad')) {
        dx('arp-fhrp', 'Mesmo IP com MACs diferentes, compatível com FHRP (' + kinds.join(', ') + ')', 'baixa', ['cai'],
          'Os MACs que disputam o IP seguem o padrão de MAC virtual de protocolos de redundância de gateway. Isso é esperado em failover de HSRP/VRRP, e o GLBP responde com vários MACs virtuais de propósito.',
          [ev('ipconflict')], ['Confirme que o IP é mesmo o VIP do FHRP e que houve troca de ativo no período (show standby brief ou show vrrp brief).', 'Se o ativo trocou várias vezes, investigue o motivo: timers, perda de hello, enlace instável entre os roteadores.'], ['show standby brief', 'show vrrp brief', 'show glbp brief'], refs(['ipconflict']), 'Se não houver FHRP no seu desenho, trate como IP duplicado.', 'arp.duplicate-address-detected');
      } else {
        var why = [ev('ipconflict'), has('dad') ? ev('dad') : '', has('dhcp-decline') ? 'Um cliente DHCP recusou o endereço oferecido (Decline), o que normalmente significa que o IP já estava em uso.' : ''];
        if (poison) why.push('O MAC ' + macIps[0].mac + ' aparece anunciando ' + macIps[0].n + ' IPs diferentes (' + macIps[0].ips.slice(0, 4).join(', ') + '). Um MAC falando por vários IPs é típico de ARP spoofing, mas também de roteador com proxy ARP.');
        dx(poison ? 'arp-spoof' : 'ip-dup', poison ? 'IP duplicado ou ARP spoofing (um MAC fala por vários IPs)' : 'IP duplicado na rede', 'alta', poison ? ['cai', 'lento', 'servico', 'seg'] : ['cai', 'lento', 'servico'],
          poison ? 'Um mesmo equipamento anuncia muitos IPs e há IPs com mais de um dono. Se não é um roteador com proxy ARP, o padrão é de envenenamento de ARP (homem no meio) ou de um host mal configurado respondendo por todos.'
            : 'Dois equipamentos estão usando o mesmo IP. O tráfego vai para um ou para outro conforme quem respondeu ao ARP por último: o sintoma é conexão que cai e volta, e que só afeta alguns usuários.',
          why,
          ['Identificar os donos: para cada MAC do achado, veja a porta (show mac address-table address <mac>) e o IP associado (show ip arp, show ip dhcp binding).', 'Corrigir: troque o IP estático que está dentro da faixa do DHCP, exclua o endereço do pool, ou remova a VM clonada. Se for o gateway, confirme se é FHRP legítimo.', poison ? 'Se o MAC suspeito não é um roteador seu, isole a porta e trate como incidente de segurança.' : '', 'Prevenir: DHCP Snooping com Dynamic ARP Inspection nas VLANs de usuário, e port-security quando fizer sentido.'].filter(Boolean),
          ['show mac address-table address <mac>', 'show ip arp', 'show ip dhcp binding'], refs(['ipconflict', 'dad', 'dhcp-decline']),
          someFhrp ? 'Parte dos MACs parece de FHRP: verifique se o IP é um VIP antes de concluir que há duplicidade.' : '', 'arp.duplicate-address-detected');
      }
    }

    /* ---- perda de pacotes, atraso, janela ---- */
    var totalRetr = (R.tcp && R.tcp.retrans) || 0;
    if (has('retrans') || has('rto') || has('fastretr') || (has('dupack') && totalRetr > 0)) {
      var rf = R.retransFlows || [], byHost = {}, sum = 0;
      rf.forEach(function (x) { sum += x.retr; [ipOf(x.a), ipOf(x.b)].forEach(function (h) { byHost[h] = (byHost[h] || 0) + x.retr; }); });
      var hostsSorted = Object.keys(byHost).sort(function (a, b) { return byHost[b] - byHost[a]; }), share = sum ? byHost[hostsSorted[0]] / sum : 0;
      var inAll = hostsSorted.filter(function (h) { return byHost[h] === sum; });
      var where = inAll.length === 1 ? inAll[0] : inAll.length === 2 ? inAll[0] + ' e ' + inAll[1] : hostsSorted[0];
      var rto = (R.tcp.dupAckEvents || 0) === 0;
      var local = rf.length >= 1 && rf.length <= 3 && inAll.length >= 1;
      var causes = [];
      causes.push('Erros físicos na interface: show interfaces <x> (CRC, input errors, runts, giants), cabo, SFP, duplex/velocidade diferentes dos dois lados.');
      causes.push('Congestionamento: show interfaces | include drops e show policy-map interface <x> (output drops, fila cheia). Compare a taxa com a banda do enlace.');
      causes.push('Policiamento ou shaping descartando acima de um limite (policer de QoS, limite do provedor). Descartes que começam sempre em um mesmo valor de taxa apontam para isso.');
      causes.push('Dispositivo no meio (firewall, IPS, balanceador) descartando ou reiniciando fluxos. Verifique os logs de drop dele.');
      dx('perda', local ? 'Perda de pacotes concentrada em ' + (inAll.length === 2 ? 'um único par de hosts' : where) : 'Perda de pacotes espalhada pelo tráfego', (has('asym') || has('capdup')) ? 'baixa' : (has('retrans') && (has('fastretr') || has('rto')) && !has('pmtud')) ? 'alta' : 'media', ['lento', 'cai'],
        local ? (inAll.length === 2 ? 'Todas as retransmissões estão em ' + rf.length + ' conexão(ões) entre ' + where + '. O problema tende a estar no trecho entre esses dois (interface, cabo, porta, enlace) ou em um deles estar sobrecarregado.' : 'Todas as retransmissões envolvem ' + where + '. O problema tende a estar nesse host ou no trecho de rede que leva até ele (interface, cabo, porta do switch, ou o próprio host sobrecarregado).')
          : 'As retransmissões aparecem em vários hosts, então é mais provável um enlace compartilhado (uplink, WAN, firewall) com perda ou congestionamento do que um único host com defeito.',
        [has('retrans') ? ev('retrans') : '', has('rto') ? byId.rto.detail : '', has('fastretr') ? byId.fastretr.detail : '', has('dupack') ? 'ACKs duplicados indicam perda com tráfego contínuo: o receptor pede de novo o segmento que não chegou.' : '',
          rto ? 'Não há ACKs duplicados. Retransmissão sem ACK duplicado costuma ser timeout (RTO): o caminho ficou mudo por instantes. Pense em link flap, reconvergência (STP, OSPF), failover de firewall ou fila lotada.' : '',
          has('lost') ? 'Há saltos de sequência sem o segmento anterior: o ponto de captura também pode estar perdendo quadros.' : '',
          has('pmtud') ? 'Também há ICMP de MTU no caminho: veja o diagnóstico de MTU/MSS, que pode ser a causa real destas retransmissões.' : ''],
        ['Isolar o trecho: capture nos dois lados do caminho e compare. O pacote que aparece só no lado de entrada se perdeu no meio.'].concat(causes).concat(['Prove com um teste fora da aplicação: iperf3 entre os mesmos pontos (a perda aparece nas retransmissões do iperf3 e no UDP).']),
        ['show interfaces <x> | include errors|CRC|drops', 'show policy-map interface <x>', 'iperf3 -c <destino> -t 30'], refs(['retrans', 'retrans-low', 'rto', 'fastretr', 'dupack', 'lost']),
        'A captura é de um ponto só: ela mostra que houve retransmissão, não onde o pacote se perdeu. Capturas nos dois lados resolvem isso.', 'tcp.analysis.retransmission');
    }
    if (has('ooo') && R.tcp && R.tcp.outOfOrder >= 3) {
      var ob2 = R.tcp.oooBasis || { forte: 0, media: 0, fraca: 0 }, okb = (ob2.forte + ob2.media) / Math.max(1, R.tcp.outOfOrder);
      dx('reordenacao', 'Pacotes chegando fora de ordem (reordenação)', (okb >= 0.7 && !has('asym')) ? 'media' : 'baixa', ['lento'],
        'Segmentos da mesma conexão estão chegando em ordem diferente da que foram enviados, e não foram reenviados. Isso indica que os pacotes seguem caminhos ou filas com atrasos diferentes antes do ponto de captura. Não é, por si só, perda de pacotes.',
        [ev('ooo'), 'A classificação usou evidência forte ou média em ' + Math.round(okb * 100) + '% dos casos (timestamp TCP, ACKs duplicados ou IP ID).', has('dupack') ? 'ACKs duplicados aparecem junto: reordenação gera ACKs duplicados e, se passar de 3, pode disparar retransmissões desnecessárias.' : ''],
        ['Hipótese 1: balanceamento por pacote (ECMP, LAG ou load-balancer sem hash por fluxo). Confira o método de balanceamento em show etherchannel load-balance e show ip cef <destino> internal.',
          'Hipótese 2: caminhos paralelos com atrasos diferentes (dois enlaces WAN, Wi-Fi mais cabo). Compare o RTT por caminho.',
          'Hipótese 3: várias filas ou QoS reordenando por classe. Veja show policy-map interface <x>.',
          'Hipótese 4: captura feita no próprio host com offload de segmentação (TSO/GRO). Capture com offload desligado ou em outro ponto antes de concluir.',
          'Para decidir: capture também do outro lado do caminho. Se lá os pacotes estão em ordem, a reordenação nasce no meio; se também estão fora de ordem, nasce antes.'],
        ['show etherchannel load-balance', 'show ip cef <destino> internal', 'show policy-map interface <x>'], refs(['ooo', 'dupack']),
        'Reordenação moderada é normal e inofensiva. Só vale investigar se for frequente (vários por cento dos segmentos) ou se vier junto de lentidão relatada.', 'tcp.analysis.out_of_order');
    }
    if (has('zerowin')) {
      dx('janela', 'Receptor lento: janela TCP chegando a zero', ((R.tcp && (R.tcp.zeroWindow >= 3 || R.tcp.zeroWindowStallSec >= 3)) ? 'alta' : 'media'), ['lento', 'servico'],
        'O lado que anunciou janela zero não está conseguindo consumir os dados no ritmo em que chegam. O gargalo está na aplicação, no disco ou na CPU desse host, e não na rede.',
        [ev('zerowin')], ['Veja CPU, memória, disco e fila de I/O do host que anunciou janela zero, e se a aplicação está lendo o socket (ss -tin mostra Recv-Q cheio).', 'Revise o tamanho do buffer de recepção e a configuração de auto-tuning do TCP do sistema operacional.', 'Não adianta aumentar banda: a rede está pronta, quem não está é o receptor.'],
        ['ss -tin', 'top / iostat -x 1'], refs(['zerowin']), '', 'tcp.analysis.zero_window');
    }
    if (has('slowsrv')) {
      var netOk = /a rede entregou/.test(byId.slowsrv.detail);
      dx('app-lenta', 'Servidor ou aplicação demora para responder', netOk ? 'alta' : 'media', ['lento', 'servico'],
        'O pedido chegou ao servidor e só depois de bastante tempo veio o primeiro dado de resposta.' + (netOk ? ' Como o servidor confirmou o pedido (ACK) quase na hora, a rede não é o gargalo: o tempo está sendo gasto dentro do servidor ou do que ele consulta.' : ' Pode ser o servidor ou algo no caminho segurando a resposta.'),
        [ev('slowsrv'), byId.slowsrv.detail], ['Meça do lado do servidor: tempo da requisição no log da aplicação e do proxy, CPU, memória e fila de I/O.', 'Procure dependências lentas: banco de dados, DNS reverso, autenticação externa, chamadas a outras APIs.', 'Se existe balanceador ou proxy na frente, compare o tempo que ele vê com o tempo que o servidor vê. A diferença é da rede entre os dois.', 'Prove com curl -w "%{time_connect} %{time_starttransfer}\\n" -o /dev/null -s <url>: time_starttransfer menos time_connect é o tempo do servidor.'],
        ['curl -w "%{time_connect} %{time_starttransfer}\\n" -o /dev/null -s <url>', 'top / iostat -x 1'], refs(['slowsrv']), 'Uma captura mostra quando o dado saiu, não por que demorou. A causa está no servidor.', 'tcp.time_delta > 1');
    }
    if (has('slowxfer')) {
      dx('taxa-baixa', 'Transferência limitada a uma taxa baixa', 'media', ['lento'],
        'O fluxo entrega dados devagar sem perder pacote e sem o receptor pedir pausa. O que sobra como causa é um limite de taxa (shaping ou policing, em um firewall, no provedor ou na aplicação), um servidor que entrega aos poucos ou um enlace de pouca banda.',
        [ev('slowxfer'), byId.slowxfer.detail], ['Teste a banda fora da aplicação com iperf3 entre os mesmos pontos. Se der muito mais que a taxa vista, o limite é do serviço ou de uma política por aplicação.', 'Procure policiamento ou shaping no caminho: show policy-map interface <x> e o limite de banda por usuário do firewall ou do proxy.', 'Se o intervalo entre segmentos é fixo, suspeite de limitador de taxa ou de aplicação enviando em blocos com pausa.'],
        ['iperf3 -c <destino> -t 20', 'show policy-map interface <x>'], refs(['slowxfer']), 'Streaming e clientes com enlace fraco também têm esse padrão: confirme o que o usuário esperava.', byId.slowxfer.filter);
    }
    if (has('pmtud') || (R.mssMin && R.mssMin < 1380 && (has('retrans') || has('frag') || has('zerowin')))) {
      dx('mtu', 'Problema de MTU / MSS no caminho', has('pmtud') && (has('retrans') || has('lost')) ? 'alta' : has('pmtud') ? 'media' : 'baixa', ['servico', 'lento'],
        'Em algum ponto do caminho (túnel, VPN, PPPoE, enlace com jumbo ou MTU reduzido) os pacotes grandes não passam. O handshake funciona porque os pacotes são pequenos, mas a transferência trava ou fica lenta. É o clássico "abre a página, mas não carrega".',
        [has('pmtud') ? ev('pmtud') : '', R.mssMin && R.mssMin < 1380 ? 'O MSS anunciado foi ' + R.mssMin + ', menor que o usual de 1460, o que indica túnel ou ajuste de MSS no caminho.' : '', has('frag') ? ev('frag') : ''],
        ['Meça o MTU real: ping <destino> size 1472 df-bit (IOS) ou ping -M do -s 1472 <destino> (Linux), reduzindo até passar. Some 28 bytes ao tamanho que passou para achar o MTU.', 'Corrija com ip tcp adjust-mss <valor> na interface do túnel (por exemplo 1360 para um túnel IPsec/GRE típico) ou alinhe o MTU dos dois lados.', 'Não bloqueie ICMP tipo 3 código 4 (e ICMPv6 tipo 2): é por ele que o Path MTU Discovery funciona.'],
        ['ping <dest> size 1472 df-bit', 'show ip interface <x> | include MTU'], refs(['pmtud', 'mss', 'frag']), 'O MSS menor que 1460 sozinho é normal em túneis. Só vira diagnóstico quando há sintoma junto.', 'icmp.type == 3 && icmp.code == 4');
    }
    if (has('rtt')) {
      dx('latencia', 'Latência alta no estabelecimento das conexões', byId.rtt.sev === 'media' ? 'media' : 'baixa', ['lento'],
        'O tempo entre o SYN e o SYN-ACK está alto. Pode ser distância (WAN), enlace congestionado ou um servidor lento para aceitar conexões.',
        [ev('rtt')], ['Separe rede de servidor: ping e mtr até o destino mostram a latência de rede. Se o ping é bom e o SYN-ACK demora, o servidor está sobrecarregado.', 'Se o ping também é alto e oscila, procure fila cheia (bufferbloat) ou rota fora do esperado: traceroute e compare com o caminho normal.'],
        ['mtr -rw <destino>', 'ping -c 20 <destino>'], refs(['rtt']), '', 'tcp.analysis.initial_rtt > 0.15');
    }

    /* ---- alcance e serviços ---- */
    var isScan = hasPre('portscan-') || hasPre('sweep-'), isFlood = hasPre('synflood-'), isLoop = has('loop') || has('bstorm');
    if (has('synretr') && !isFlood) {
      dx('alcance-syn', 'Destino não responde ao SYN (descarte silencioso)', 'alta', ['servico'],
        'O cliente tenta abrir a conexão e não recebe nada de volta, nem SYN-ACK nem RST. Quem descarta é o caminho (ACL, firewall, rota ausente) ou o host está fora do ar. Se a máquina estivesse ligada sem serviço na porta, ela responderia com RST.',
        [ev('synretr')], ['Veja se o SYN chega ao destino: capture no servidor. Se chega e não sai SYN-ACK, o problema é o firewall do host ou a aplicação. Se não chega, é a rede no meio.', 'No caminho: show ip route <destino> nos dois sentidos (a volta também precisa de rota), contadores das ACLs (show access-lists) e logs do firewall.', 'Teste a alcançabilidade básica: ping e traceroute até o destino.'],
        ['show ip route <destino>', 'show access-lists', 'traceroute <destino>'], refs(['synretr']), '', 'tcp.analysis.retransmission && tcp.flags.syn == 1');
    }
    if (has('refused') && !isScan) {
      dx('alcance-rst', 'Porta fechada: o destino recusa a conexão', 'alta', ['servico'],
        'O destino respondeu RST ao SYN: ele está ligado e alcançável, mas nada escuta naquela porta (ou um firewall rejeita ativamente). Não é problema de rota.',
        [ev('refused')], ['No servidor: ss -lnt para ver se o serviço escuta na porta e em qual endereço (127.0.0.1 não atende a rede).', 'Se o serviço escuta, procure regra de firewall com ação reject, ou ACL com resposta ativa.', 'Confirme se o cliente está usando a porta e o IP certos (erro de configuração do cliente é comum).'],
        ['ss -lnt', 'show access-lists'], refs(['refused']), '', 'tcp.flags.reset == 1 && tcp.flags.ack == 1');
    }
    if (has('arpnoreply') && !isLoop) {
      dx('alcance-arp', 'ARP sem resposta: o destino não está acessível na camada 2', 'media', ['servico'],
        'Ninguém responde ao ARP. O destino está desligado, em outra VLAN, ou o cliente acha que ele é local por causa de máscara errada e deveria estar enviando para o gateway.',
        [ev('arpnoreply')], ['Confira a máscara e o gateway do host de origem: se o destino está fora da sub-rede dele, ele não deve fazer ARP pelo destino, e sim pelo gateway.', 'Confirme a VLAN da porta dos dois lados (show vlan brief, show interfaces <x> switchport) e se o destino está ligado.', 'Veja se há ARP inspection ou port-security descartando o ARP.'],
        ['show interfaces <x> switchport', 'show vlan brief'], refs(['arpnoreply']), '', 'arp.isgratuitous == 0 && arp.opcode == 1');
    }
    if (has('unreach')) {
      dx('alcance-icmp', 'Equipamentos devolvendo "destino inalcançável"', 'media', ['servico'],
        'Algum equipamento no caminho está avisando que não consegue entregar. O código diz a razão: rede ou host inalcançável é rota ou ARP faltando, porta inalcançável é serviço parado, código 13 é ACL.',
        [ev('unreach')].concat(byId.unreach ? byId.unreach.evidence : []), ['Olhe o IP de origem do ICMP: é o equipamento que está reclamando. Comece por ele.', 'Código 0 ou 1: show ip route e show ip arp nele. Código 13: revise a ACL. Código 3: o serviço não está escutando.'],
        ['show ip route <destino>', 'show ip arp'], refs(['unreach']), '', 'icmp.type == 3');
    }
    if (has('ttlex')) {
      dx('rota-loop', 'Possível loop de roteamento (TTL excedido)', 'media', ['servico', 'lento'],
        'Pacotes estão expirando no caminho. Se não é um traceroute em andamento, dois roteadores provavelmente se mandam o mesmo pacote de volta, por rota estática mal apontada, redistribuição ou sumarização incorreta.',
        [ev('ttlex')], ['Rode traceroute até o destino: se dois saltos se alternam, há loop. Nesses dois roteadores compare show ip route <destino>.', 'Procure rotas estáticas apontando uma para a outra, sumarizações cobrindo prefixos que ninguém tem e redistribuição mútua sem filtro.'],
        ['traceroute <destino>', 'show ip route <destino>'], refs(['ttlex']), '', 'icmp.type == 11');
    }
    if (has('rst')) {
      dx('rst', 'Conexões já abertas sendo derrubadas com RST', 'media', ['cai', 'servico'],
        'Alguém está encerrando conexões ativas de forma abrupta. Pode ser a própria aplicação, um firewall com timeout de sessão curto, um balanceador, ou um IPS derrubando o fluxo.',
        [ev('rst')].concat(byId.rst ? byId.rst.evidence : []), ['Identifique quem envia o RST e compare com os timeouts de sessão do firewall e do balanceador (conexões ociosas costumam ser cortadas).', 'Se o RST vem do servidor, olhe o log da aplicação. Se vem de um IP que não é nenhum dos dois lados, é um equipamento no meio.'],
        ['show conn / sessões do firewall'], refs(['rst']), '', 'tcp.flags.reset == 1');
    }

    /* ---- DHCP ---- */
    if (has('rogue-dhcp')) {
      dx('dhcp-rogue', 'Mais de um servidor DHCP respondendo', 'alta', ['semip', 'cai', 'seg'],
        'Clientes recebem endereço, máscara e gateway de servidores diferentes. Se um deles é intruso (um roteador doméstico plugado na rede, por exemplo), o usuário fica com gateway errado e sem acesso.',
        [ev('rogue-dhcp')].concat(byId['rogue-dhcp'].evidence), ['Identifique o MAC e a porta de cada servidor (show mac address-table address <mac>). Se um não é seu, desligue a porta.', 'Ative DHCP Snooping nas VLANs e marque como trust somente a porta do servidor legítimo.'],
        ['show ip dhcp snooping', 'show mac address-table address <mac>'], refs(['rogue-dhcp']), 'Um par de servidores em failover autorizado responde de forma coordenada e não é problema.', 'dhcp.option.dhcp == 2');
    }
    if (has('dhcp-noreply')) {
      dx('dhcp-sem-oferta', 'Clientes pedem IP e ninguém oferece', 'alta', ['semip'],
        'Há DHCP Discover sem Offer. As causas mais comuns são o pool esgotado, o servidor fora do ar, o ip helper-address ausente na interface da VLAN do cliente, ou o DHCP Snooping bloqueando.',
        [ev('dhcp-noreply')], ['Se o servidor está na mesma VLAN: veja o pool (show ip dhcp pool) e se há endereços livres (show ip dhcp binding).', 'Se o servidor está em outra VLAN: confira ip helper-address <servidor> no SVI da VLAN do cliente e a rota até o servidor.', 'Verifique se a porta do cliente não está bloqueando DHCP por snooping/port-security.'],
        ['show ip dhcp pool', 'show run interface vlan <id> | include helper'], refs(['dhcp-noreply']), 'Se a captura foi feita só no lado do cliente, a ausência de Offer é real; se foi feita no servidor, pode ser que o Discover nem chegue.', 'dhcp.option.dhcp == 1');
    }

    /* ---- DNS ---- */
    if (has('dnsnoreply') || has('dnsfail') || has('nxdomain')) {
      var dn = [];
      if (has('dnsnoreply')) dn.push('dnsnoreply'); if (has('dnsfail')) dn.push('dnsfail'); if (has('nxdomain')) dn.push('nxdomain');
      var sev = has('dnsnoreply') || has('dnsfail') ? 'alta' : 'media';
      dx('dns', has('dnsnoreply') ? 'Resolvedor DNS não responde' : has('dnsfail') ? 'Resolvedor DNS com falha (SERVFAIL/REFUSED)' : 'Muitos nomes que não existem (NXDOMAIN)', sev, ['nome', 'lento'],
        has('dnsnoreply') ? 'As consultas saem e a resposta não volta. Sem DNS o usuário diz que "a internet caiu", mas o ping por IP funciona. Pode ser o resolvedor fora do ar, firewall descartando UDP/53, ou resposta grande fragmentada e bloqueada.'
          : has('dnsfail') ? 'O resolvedor respondeu, mas com erro: não consegue consultar os servidores autoritativos ou a ACL de recursão não aceita este cliente.'
            : 'O DNS funciona, mas muitos nomes não existem. É lista de pesquisa DNS mal configurada, software procurando domínios inexistentes, ou geração de domínios por malware.',
        dn.map(ev),
        has('dnsnoreply') ? ['Teste o resolvedor direto: dig @<resolvedor> exemplo.com. Se responde, o problema é o caminho; se não, o servidor.', 'Separe fragmentação de falha do servidor: dig +tcp e dig +bufsize=1232.', 'Confirme que o firewall permite UDP e TCP 53 entre cliente e resolvedor.']
          : has('dnsfail') ? ['Teste a recursão no resolvedor: dig @<resolvedor> exemplo.com. Se falha, teste a saída dele para a internet e os encaminhadores configurados.', 'Para REFUSED, revise a ACL de recursão (allow-recursion) para incluir a rede do cliente.']
            : ['Veja os nomes que falham nas evidências. Se têm cara de aleatórios, investigue o host de origem como possível malware.', 'Se são nomes de produto + domínio da empresa repetidos, revise a lista de pesquisa (search list) enviada por DHCP.'],
        ['dig @<resolvedor> exemplo.com', 'dig +tcp @<resolvedor> exemplo.com'], refs(dn), '', 'dns.flags.rcode != 0');
    }

    /* ---- segurança ---- */
    if (hasPre('portscan-') || hasPre('sweep-') || hasPre('pingsweep-')) {
      var sc = firstPre('portscan-') || firstPre('sweep-') || firstPre('pingsweep-');
      dx('reconhecimento', 'Reconhecimento de rede: varredura de portas ou hosts', hasPre('portscan-') || hasPre('sweep-') ? 'alta' : 'baixa', ['seg'],
        'Um host está sondando muitos destinos ou muitas portas. É o primeiro passo de um ataque, mas também é o que fazem scanners de vulnerabilidade, inventário e monitoramento autorizados.',
        (R.findings || []).filter(function (f) { return /^(portscan-|sweep-|pingsweep-)/.test(f.id); }).map(function (f) { return f.title; }),
        ['Primeiro responda: essa origem é um scanner ou monitor autorizado? Consulte o time de segurança e o inventário.', 'Se não é, isole a porta do host e verifique se ele foi comprometido (processos, conexões de saída, logs).', 'Reforce com ACL de entrada nas VLANs sensíveis e IPS na borda.'],
        ['show mac address-table address <mac da origem>'], refs(['portscan-', 'sweep-', 'pingsweep-']), 'Esta ferramenta vê só o que está na captura: um scan lento, espalhado no tempo, passa despercebido.', sc.filter);
    }
    if (hasPre('synflood-')) {
      dx('dos', 'Possível ataque de negação de serviço (SYN flood)', 'alta', ['seg', 'servico', 'lento'],
        'Muitas origens abrem conexões que nunca completam, esgotando a tabela de conexões do servidor. Um serviço que parou de responder também gera esse padrão (clientes insistindo).',
        [firstPre('synflood-').title], ['Confirme se o serviço de destino está saudável: se está fora do ar, os SYN sem resposta são consequência, não causa.', 'Ative SYN cookies no servidor (net.ipv4.tcp_syncookies=1) e limite a taxa de SYN no firewall ou no balanceador.', 'Se for ataque, acione o provedor para mitigação a montante: o que chega no seu enlace você não consegue filtrar sozinho.'],
        ['netstat -an | grep SYN_RECV | wc -l'], refs(['synflood-']), '', firstPre('synflood-').filter);
    }
    if (has('dnstunnel') || has('dnstxt')) {
      dx('dns-tunel', 'Possível túnel DNS (exfiltração ou canal de comando)', has('dnstunnel') ? 'media' : 'baixa', ['seg'],
        'Nomes DNS muito longos e de aparência aleatória, ou muitas consultas TXT para o mesmo domínio, são a assinatura de ferramentas que escondem dados no DNS. Alguns CDNs e antivírus usam nomes longos legitimamente.',
        [has('dnstunnel') ? ev('dnstunnel') : '', has('dnstxt') ? ev('dnstxt') : ''], ['Abra os nomes no Wireshark. Aleatórios e sempre sob o mesmo domínio desconhecido: trate como incidente e identifique o host de origem.', 'Bloqueie ou monitore o domínio no resolvedor (RPZ) e restrinja DNS de saída aos resolvedores corporativos.'],
        ['dns.qry.name.len > 60'], refs(['dnstunnel', 'dnstxt']), '', 'dns.qry.name.len > 60');
    }
    if (has('rogue-ra')) {
      dx('ra', 'Mais de um roteador IPv6 anunciando', 'media', ['cai', 'seg'],
        'Dois equipamentos dizem ser roteador no segmento. Se um é inesperado (notebook com compartilhamento de rede, por exemplo), ele pode desviar o tráfego IPv6 dos hosts.',
        [ev('rogue-ra')], ['Valide quem são os roteadores legítimos e ative RA Guard nas portas de acesso.'], ['show ipv6 neighbors'], refs(['rogue-ra']), 'Com redundância planejada (dois roteadores) isso é esperado.', 'icmpv6.type == 134');
    }
    if (has('plain')) {
      dx('claro', 'Protocolos sem criptografia em uso', 'baixa', ['seg'],
        'Há Telnet, FTP, TFTP ou similar, que trafegam credenciais e dados em texto puro. Não é a causa de um problema de conexão, é um risco de segurança.',
        [ev('plain')], ['Migre Telnet para SSH, FTP para SFTP e restrinja TFTP a redes de gerência.'], [], refs(['plain']), '', 'telnet || ftp || tftp');
    }

    /* ---- sem falha ---- */
    var serious = D.filter(function (d) { return d.confidence === 'alta' || d.confidence === 'media'; });
    if (!serious.length && R.packets > 0) {
      dx('sem-falha', 'Nada nesta captura explica um problema de rede', 'info', [],
        'Nenhuma das regras de camadas 2 a 4 disparou com força. Isso não prova que a rede está boa: a captura pode ter pego o momento ou o ponto errado, ou o problema está acima da rede (aplicação, servidor, autenticação).',
        [], ['Capture durante o sintoma, não antes nem depois. Anote o horário exato em que o usuário percebeu a falha.', 'Capture nos dois lados (cliente e servidor): se o pacote sai de um lado e não chega no outro, a rede perdeu; se chega e o servidor demora, o problema é do servidor.', 'Capture em um ponto que veja o tráfego do usuário afetado (porta dele ou uplink), com o filtro de host dele.', 'Se o tráfego é TLS, a aplicação não aparece: use os logs do servidor e o tempo de resposta por requisição.'],
        [], [], '');
    }

    /* ---- limitações ---- */
    var limits = [];
    if (R.duration > 0 && R.duration < 5) limits.push('A captura tem só ' + (Math.round(R.duration * 10) / 10) + ' s. Regras baseadas em taxa e repetição têm pouco poder em janelas tão curtas.');
    if (R.packets > 0 && R.packets < 200) limits.push('São poucos pacotes (' + R.packets + '). Padrões estatísticos podem não aparecer.');
    if (R.lostSeg >= 5) limits.push('Há ' + R.lostSeg + ' saltos de sequência TCP sem o segmento anterior: o ponto de captura pode estar perdendo quadros (SPAN sobrecarregado) e isso distorce a análise.');
    if (byId.asym) limits.push('Captura assimétrica: em boa parte dos fluxos TCP só um sentido foi capturado. Sem ACKs, janelas e RTT, a classificação de retransmissão e reordenação tem menos evidência.');
    if (byId.tunnel) limits.push('Há tráfego em túnel (GRE, VXLAN, IP-in-IP ou IPsec) que não foi analisado por dentro.');
    if (byId.capdup) limits.push('Há pacotes duplicados na captura (provável SPAN em dois sentidos). Eles foram descartados da conta de retransmissões, mas outras ferramentas podem contá-los.');
    if (byId.holeunk) limits.push('Alguns segmentos que preencheram lacunas não puderam ser classificados como reordenação ou retransmissão por falta de evidência.');
    if (R.truncatedFile) limits.push('O arquivo está cortado: foram analisados somente os registros anteriores ao corte.');
    else if (R.partialFile) limits.push('Análise parcial: ' + R.fileIssue);
    if (R.counts && byId.snaplen) limits.push('Muitos pacotes foram gravados truncados (snaplen), então a análise de DNS e DHCP fica limitada.');
    limits.push('A captura vê um ponto da rede. Ela mostra o que passou ali, não o que aconteceu antes ou depois.');
    limits.push('Tráfego criptografado (TLS, VPN, SSH) só aparece nas camadas 2 a 4. Problemas de aplicação não são visíveis aqui.');

    /* ---- ordenação pelo sintoma ---- */
    var sym = opts.symptom || '';
    D.forEach(function (d) { d.match = !!sym && d.tags.indexOf(sym) >= 0; d.score = (CONF_W[d.confidence] || 0) + (d.match ? 1.5 : 0); });
    D.sort(function (a, b) { return b.score - a.score; });
    var symNote = '';
    if (sym && !D.some(function (d) { return d.match; })) symNote = 'Nenhum diagnóstico explica o sintoma escolhido. A captura pode não ter pego o momento do problema: refaça durante a falha.';
    return { diagnoses: D, limits: limits, symptom: sym, symptomNote: symNote };
  }

  function sevLabel(s) { return { alta: 'ALTA', media: 'MÉDIA', baixa: 'BAIXA', info: 'INFO' }[s]; }
  function toText(R, fileName, opts) {
    var L = [], DG = diagnose(R, opts || {});
    L.push('Análise de captura' + (fileName ? ': ' + fileName : '') + '  (Rota das Redes, uma iniciativa de Miqueias Landim)');
    L.push('Formato ' + R.format + ' · enlace ' + R.linkName + ' · ' + R.packets.toLocaleString('pt-BR') + ' pacotes · ' + (R.duration).toFixed(2) + ' s');
    L.push('Achados: ' + R.counts.alta + ' alta(s), ' + R.counts.media + ' média(s), ' + R.counts.baixa + ' baixa(s), ' + R.counts.info + ' informativo(s)');
    L.push('');
    L.push('DIAGNÓSTICO PROVÁVEL' + (DG.symptom ? ' (sintoma informado: ' + (SYMPTOMS.filter(function (x) { return x[0] === DG.symptom; })[0] || ['', DG.symptom])[1] + ')' : ''));
    DG.diagnoses.forEach(function (d, i) {
      L.push((i + 1) + '. ' + d.title + ' [confiança ' + d.confidence + ']');
      L.push('   Causa provável: ' + d.cause);
      d.why.forEach(function (w) { L.push('   - ' + w); });
      d.steps.forEach(function (st, k) { L.push('   ' + (k + 1) + ') ' + st); });
      if (d.confirm.length) L.push('   Comandos: ' + d.confirm.join(' ; '));
      if (d.caution) L.push('   Atenção: ' + d.caution);
      L.push('');
    });
    if (DG.symptomNote) { L.push(DG.symptomNote); L.push(''); }
    L.push('O QUE ESTA ANÁLISE NÃO ENXERGA');
    DG.limits.forEach(function (x) { L.push('- ' + x); });
    L.push('');
    L.push('EVIDÊNCIAS DETALHADAS');
    R.findings.forEach(function (f, i) {
      L.push((i + 1) + '. [' + sevLabel(f.sev) + '] ' + f.title);
      L.push('   ' + f.detail);
      f.evidence.forEach(function (e) { L.push('   - ' + e); });
      if (f.action) L.push('   O que fazer: ' + f.action);
      if (f.filter) L.push('   Filtro no Wireshark: ' + f.filter);
      L.push('');
    });
    L.push('Aviso: análise automática por heurísticas. Confirme no Wireshark antes de agir.');
    return L.join('\n');
  }

  return { MAX_CAPTURE_BYTES: MAX_CAPTURE_BYTES, open: open, decode: decode, createAnalyzer: createAnalyzer, analyze: analyze, toText: toText, diagnose: diagnose, SYMPTOMS: SYMPTOMS, LINK_NAMES: LINK_NAMES,
    comandoTshark: comandoTshark, filtroTerminalOk: filtroTerminalOk, _filtroTipado: { ehV4: ehV4, ehV6: ehV6, ehPorta: ehPorta, termoIP: termoIP, termoPorta: termoPorta, filtroE: filtroE } };
});
