/* Rota das Redes — motor de simulação (Central de Operações).
   Uma única fonte de verdade: o MODELO DE CONFIGURAÇÃO de cada equipamento. Tudo o mais (estado das interfaces,
   domínios de camada 2, vizinhanças OSPF, sessões e tabela BGP, tabela de rotas, logs, ping/traceroute) é DERIVADO
   dele por compute(). O terminal só altera a configuração; as saídas dos comandos leem o estado derivado.
   Limites: ver ARCHITECTURE.md e SIM-LIMITES em sim-incidents.js. UMD: roda no navegador e em Node (testes). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.RR = root.RR || {}; root.RR.Sim = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- IPv4 ---------- */
  function ip2n(s) {
    var p = String(s).split('.'); if (p.length !== 4) return null; var n = 0;
    for (var i = 0; i < 4; i++) { if (!/^\d{1,3}$/.test(p[i])) return null; var v = +p[i]; if (v > 255) return null; n = n * 256 + v; }
    return n;
  }
  function n2ip(n) { n = n >>> 0; return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'); }
  function maskOfLen(l) { return n2ip(l <= 0 ? 0 : ((0xFFFFFFFF << (32 - l)) >>> 0)); }
  function lenOfMask(m) {
    var n = ip2n(m); if (n === null) return null; var l = 0; while (l < 32 && ((n >>> (31 - l)) & 1)) l++;
    return ((l === 0 ? 0 : (0xFFFFFFFF << (32 - l)) >>> 0) === n) ? l : null;
  }
  function netNum(ip, len) { return (ip2n(ip) & (len <= 0 ? 0 : ((0xFFFFFFFF << (32 - len)) >>> 0))) >>> 0; }
  function inNet(ip, n, l) { return netNum(ip, l) === (n >>> 0); }
  function pfxStr(n, l) { return n2ip(n) + '/' + l; }
  function classfulLen(n) { var a = n >>> 24; return a < 128 ? 8 : a < 192 ? 16 : 24; }

  /* ---------- nomes de interface ---------- */
  var IF_KINDS = [['gigabitethernet', 'GigabitEthernet', 'Gi'], ['fastethernet', 'FastEthernet', 'Fa'], ['tengigabitethernet', 'TenGigabitEthernet', 'Te'],
    ['loopback', 'Loopback', 'Lo'], ['vlan', 'Vlan', 'Vl'], ['ethernet', 'Ethernet', 'Et']];
  function canonIf(s) {
    var m = /^([a-z]+)\s*([0-9][0-9\/.]*)$/i.exec(String(s || '').trim()); if (!m) return null;
    var p = m[1].toLowerCase(), hit = null;
    for (var i = 0; i < IF_KINDS.length; i++) { var k = IF_KINDS[i]; if (p.length >= 2 && k[0].indexOf(p) === 0 && (p !== 'e' )) { hit = k; break; } }
    if (!hit && p === 'g') hit = IF_KINDS[0];
    if (!hit && p === 'f') hit = IF_KINDS[1];
    if (!hit && p === 'l') hit = IF_KINDS[3];
    if (!hit && p === 'e') hit = IF_KINDS[5];
    return hit ? hit[1] + m[2] : null;
  }
  function shortIf(n) { for (var i = 0; i < IF_KINDS.length; i++) if (n.indexOf(IF_KINDS[i][1]) === 0) return IF_KINDS[i][2] + n.slice(IF_KINDS[i][1].length); return n; }
  function midIf(n) { for (var i = 0; i < IF_KINDS.length; i++) if (n.indexOf(IF_KINDS[i][1]) === 0) return (IF_KINDS[i][2] === 'Gi' ? 'Gig ' : IF_KINDS[i][2] === 'Fa' ? 'Fas ' : IF_KINDS[i][2] + ' ') + n.slice(IF_KINDS[i][1].length); return n; }
  function isSvi(n) { return /^Vlan\d+$/.test(n); }
  function isLoop(n) { return /^Loopback\d+$/.test(n); }

  /* ---------- modelo ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function newIface(name, kind) {
    var bw = /^(GigabitEthernet)/.test(name) ? 1000000 : /^FastEthernet/.test(name) ? 100000 : /^TenGig/.test(name) ? 10000000 : /^Loopback/.test(name) ? 8000000 : /^Vlan/.test(name) ? 1000000 : 1000000;
    return { name: name, desc: '', shutdown: kind === 'router' && !isLoop(name) && !isSvi(name), ip: null, mtu: 1500, ipMtu: null, bw: bw,
      ospf: { cost: null, hello: null, dead: null, prio: null, mtuIgnore: false, net: null, pid: null, area: null },
      sw: { mode: null, access: 1, allowed: 'all', native: 1 } };
  }
  /* kind: router | l3switch | switch | host */
  function newDevice(def) {
    var kind = def.kind, cfg = { hostname: def.hostname || def.id, ifaces: {}, order: [], vlans: {}, ipRouting: kind === 'router' || kind === 'l3switch', defaultGw: null,
      statics: [], ospf: null, bgp: null };
    if (kind === 'switch' || kind === 'l3switch') cfg.vlans[1] = 'default';
    (def.ifaces || []).forEach(function (n) { cfg.ifaces[n] = newIface(n, kind); cfg.order.push(n); });
    return { id: def.id, kind: kind, label: def.label || def.id, role: def.role || '', platform: def.platform || '', cfg: cfg, startup: null, pos: def.pos || null };
  }
  function ensureIface(dev, name) {
    var c = dev.cfg; if (!c.ifaces[name]) { c.ifaces[name] = newIface(name, dev.kind); c.order.push(name); } return c.ifaces[name];
  }
  function createLab(def) {
    var lab = { id: def.id, title: def.title || '', devices: {}, order: [], links: [], clock: 0, epoch: def.epoch || Date.UTC(2026, 11, 1, 9, 41, 0), logs: [], since: {}, prev: {}, debug: {}, mark: {}, D: null, periodicSeen: 0, seq: 1 };
    (def.devices || []).forEach(function (d) { lab.devices[d.id] = newDevice(d); lab.order.push(d.id); });
    (def.links || []).forEach(function (l) { addLink(lab, l[0], l[1]); });
    return lab;
  }
  function parseEnd(s) { var i = s.indexOf(':'); return { dev: s.slice(0, i), name: canonIf(s.slice(i + 1)) || s.slice(i + 1) }; }
  function addLink(lab, a, b) {
    var A = parseEnd(a), B = parseEnd(b);
    ensureIface(lab.devices[A.dev], A.name); ensureIface(lab.devices[B.dev], B.name);
    lab.links.push({ id: 'L' + (lab.links.length + 1), a: A, b: B, up: false });
  }
  function linkOf(lab, dev, name) {
    for (var i = 0; i < lab.links.length; i++) { var l = lab.links[i]; if ((l.a.dev === dev && l.a.name === name)) return { link: l, me: l.a, peer: l.b }; if (l.b.dev === dev && l.b.name === name) return { link: l, me: l.b, peer: l.a }; }
    return null;
  }
  function snapshotCfg(lab) { var o = {}; lab.order.forEach(function (id) { o[id] = clone(lab.devices[id].cfg); }); return o; }
  function restoreCfg(lab, snap) { Object.keys(snap).forEach(function (id) { lab.devices[id].cfg = clone(snap[id]); }); lab.D = null; }

  /* ---------- relógio, logs ---------- */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function stamp(lab, t) {
    var d = new Date(lab.epoch + Math.round(t * 1000)), p = function (n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; };
    var day = String(d.getUTCDate()); if (day.length < 2) day = ' ' + day;
    return MON[d.getUTCMonth()] + ' ' + day + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds()) + '.' + p(d.getUTCMilliseconds(), 3);
  }
  function addLog(lab, dev, text, t, tag) {
    var when = t === undefined ? lab.clock : t;
    lab.logs.push({ t: when, dev: dev, text: text, tag: tag || '', n: lab.seq++ });
  }
  function uptime(sec) { sec = Math.max(0, Math.floor(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60, p = function (n) { return (n < 10 ? '0' : '') + n; }; return p(h) + ':' + p(m) + ':' + p(s); }

  /* ---------- helpers de configuração ---------- */
  function vlanList(spec) { /* '10,20,30-32' -> [10,20,30,31,32] */
    var out = []; String(spec).split(',').forEach(function (p) { p = p.trim(); if (!p) return; var m = /^(\d+)(?:-(\d+))?$/.exec(p); if (!m) return; var a = +m[1], b = m[2] ? +m[2] : a; for (var i = a; i <= b && i <= 4094; i++) out.push(i); });
    return out.filter(function (v, i, arr) { return arr.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
  }
  function vlanRanges(list) {
    var s = [], i = 0; list = list.slice().sort(function (a, b) { return a - b; });
    while (i < list.length) { var j = i; while (j + 1 < list.length && list[j + 1] === list[j] + 1) j++; s.push(j > i ? list[i] + '-' + list[j] : String(list[i])); i = j + 1; }
    return s.join(',');
  }
  function allowedSet(port) { return port.sw.allowed === 'all' ? null : port.sw.allowed; }
  function portAllows(port, v) { var a = allowedSet(port); return a === null || a.indexOf(v) >= 0; }
  function ipMtuOf(ifc) { return ifc.ipMtu || ifc.mtu; }
  function ospfCost(ifc) { if (ifc.ospf.cost !== null) return ifc.ospf.cost; return Math.max(1, Math.floor(100000 / ifc.bw)); }
  function ifHash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function macOf(dev, name) {
    var h = ifHash(dev + '|' + name), x = function (n) { var t = (n >>> 0).toString(16); while (t.length < 4) t = '0' + t; return t.slice(-4); };
    return '5254.' + x(h >>> 16) + '.' + x(h & 0xffff);
  }
  function ridOf(d, explicit, ifState) {
    if (explicit) return explicit; var best = null, loop = null, c = d.cfg;
    c.order.forEach(function (n) { var i = c.ifaces[n]; if (!i.ip || i.shutdown) return; var v = ip2n(i.ip.a); if (isLoop(n)) { if (loop === null || v > loop) loop = v; } else if (ifState && ifState[n] && ifState[n].proto === 'up') { if (best === null || v > best) best = v; } });
    return loop !== null ? n2ip(loop) : best !== null ? n2ip(best) : null;
  }

  /* ---------- derivação ---------- */
  var OSPF_SEQ = ['INIT', '2WAY', 'EXSTART', 'EXCHANGE', 'LOADING', 'FULL'], OSPF_T = [0, 2, 5, 8, 11, 14];
  function ospfStageAt(el) { var s = 0; for (var i = 0; i < OSPF_T.length; i++) if (el >= OSPF_T[i]) s = i; return s; }
  var BGP_T = [0, 3, 6]; /* OpenSent, OpenConfirm, Established */

  function touch(lab, key, ok) { if (ok) { if (lab.since[key] === undefined) lab.since[key] = lab.clock; return lab.clock - lab.since[key]; } delete lab.since[key]; return -1; }

  function compute(lab) {
    var D = { ifs: {}, seg: {}, ospf: { ifs: {}, nbrs: [], rid: {} }, rib: {}, bgp: { sess: [], tab: {}, rid: {} }, periodic: [], endpoints: [], active: {} };
    var ids = lab.order, devs = lab.devices;

    /* 1) estado físico e de enlace das interfaces */
    lab.links.forEach(function (l) {
      var A = devs[l.a.dev].cfg.ifaces[l.a.name], B = devs[l.b.dev].cfg.ifaces[l.b.name]; l.up = !A.shutdown && !B.shutdown;
    });
    ids.forEach(function (id) {
      var d = devs[id], st = D.ifs[id] = {};
      d.cfg.order.forEach(function (n) {
        var i = d.cfg.ifaces[n], lk = linkOf(lab, id, n), line, proto;
        if (isSvi(n)) { st[n] = { line: 'down', proto: 'down', admin: i.shutdown }; return; } /* decidido após as portas */
        if (i.shutdown) { st[n] = { line: 'administratively down', proto: 'down', admin: true }; return; }
        if (isLoop(n)) { st[n] = { line: 'up', proto: 'up' }; return; }
        if (lk && lk.link.up) { line = 'up'; proto = 'up'; } else { line = 'down'; proto = 'down'; }
        st[n] = { line: line, proto: proto };
      });
    });
    /* 2) VLANs ativas por porta; SVIs sobem se houver porta ativa na VLAN */
    function opMode(id, n) {
      var d = devs[id]; if (d.kind !== 'switch' && d.kind !== 'l3switch') return null;
      var i = d.cfg.ifaces[n]; if (i.sw.mode === 'trunk') return 'trunk'; if (i.sw.mode === 'access') return 'access';
      var lk = linkOf(lab, id, n); if (lk) { var pd = devs[lk.peer.dev]; if (pd.cfg.ifaces[lk.peer.name].sw.mode === 'trunk' && (pd.kind === 'switch' || pd.kind === 'l3switch')) return 'trunk'; }
      return 'access';
    }
    function carries(id, n, v) {
      var d = devs[id], i = d.cfg.ifaces[n], m = opMode(id, n); if (!m || isSvi(n) || isLoop(n)) return false;
      if (!d.cfg.vlans[v]) return false;
      return m === 'access' ? i.sw.access === v : portAllows(i, v);
    }
    ids.forEach(function (id) {
      var d = devs[id]; if (d.kind !== 'switch' && d.kind !== 'l3switch') return;
      d.cfg.order.forEach(function (n) {
        if (!isSvi(n)) return; var v = +n.slice(4), i = d.cfg.ifaces[n], s = D.ifs[id][n];
        if (i.shutdown) { s.line = 'administratively down'; s.proto = 'down'; return; }
        var ok = !!d.cfg.vlans[v] && d.cfg.order.some(function (p) { return !isSvi(p) && !isLoop(p) && D.ifs[id][p].proto === 'up' && carries(id, p, v); });
        s.line = ok ? 'up' : 'down'; s.proto = ok ? 'up' : 'down';
      });
    });
    D.opMode = opMode; D.carries = carries;

    /* 3) segmentos de camada 2 (união de nós) */
    var uf = {}; function find(x) { if (uf[x] === undefined) uf[x] = x; while (uf[x] !== x) { uf[x] = uf[uf[x]]; x = uf[x]; } return x; }
    function union(a, b) { a = find(a); b = find(b); if (a !== b) uf[a] = b; }
    function isSw(id) { return devs[id].kind === 'switch' || devs[id].kind === 'l3switch'; }
    lab.links.forEach(function (l) {
      if (!l.up) return; var a = l.a, b = l.b, ia = devs[a.dev].cfg.ifaces[a.name], ib = devs[b.dev].cfg.ifaces[b.name], sa = isSw(a.dev), sb = isSw(b.dev);
      if (!sa && !sb) { union('p|' + a.dev + '|' + a.name, 'p|' + b.dev + '|' + b.name); return; }
      if (sa !== sb) { /* roteador/host ligado a porta de switch: só porta de acesso */
        var sw = sa ? a : b, ot = sa ? b : a, swp = devs[sw.dev].cfg.ifaces[sw.name];
        if (opMode(sw.dev, sw.name) === 'access' && devs[sw.dev].cfg.vlans[swp.sw.access]) union('p|' + ot.dev + '|' + ot.name, 's|' + sw.dev + '|' + swp.sw.access);
        return;
      }
      var ma = opMode(a.dev, a.name), mb = opMode(b.dev, b.name), vl = [];
      if (ma === 'access' && mb === 'access') { if (ia.sw.access === ib.sw.access) vl = [ia.sw.access]; }
      else if (ma === 'trunk' && mb === 'trunk') { if (ia.sw.native === ib.sw.native) { Object.keys(devs[a.dev].cfg.vlans).forEach(function (v) { v = +v; if (portAllows(ia, v) && portAllows(ib, v)) vl.push(v); }); } else { Object.keys(devs[a.dev].cfg.vlans).forEach(function (v) { v = +v; if (v !== ia.sw.native && v !== ib.sw.native && portAllows(ia, v) && portAllows(ib, v)) vl.push(v); }); } }
      else { var ac = ma === 'access' ? ia : ib, tr = ma === 'access' ? ib : ia; if (ac.sw.access === tr.sw.native && portAllows(tr, ac.sw.access)) vl = [ac.sw.access]; }
      vl.forEach(function (v) { if (devs[a.dev].cfg.vlans[v] && devs[b.dev].cfg.vlans[v]) union('s|' + a.dev + '|' + v, 's|' + b.dev + '|' + v); });
    });
    ids.forEach(function (id) {
      var d = devs[id]; D.seg[id] = {};
      d.cfg.order.forEach(function (n) {
        var i = d.cfg.ifaces[n], s = D.ifs[id][n];
        if (!i.ip || s.proto !== 'up') return;
        if (isLoop(n)) { D.seg[id][n] = 'lo|' + id + '|' + n; return; }
        if (isSvi(n)) { D.seg[id][n] = find('s|' + id + '|' + n.slice(4)); return; }
        if (isSw(id)) return; /* porta de switch sem 'no switchport' não tem IP */
        D.seg[id][n] = find('p|' + id + '|' + n);
      });
    });
    D.find = find;
    lab.links.forEach(function (l) {
      var a = l.a, b = l.b, ok = false; if (l.up && isSw(a.dev) && isSw(b.dev) && opMode(a.dev, a.name) === 'trunk' && opMode(b.dev, b.name) === 'trunk') ok = devs[a.dev].cfg.ifaces[a.name].sw.native !== devs[b.dev].cfg.ifaces[b.name].sw.native;
      var el = touch(lab, 'cdpnv|' + l.id, ok); if (!ok) return;
      [[a, b], [b, a]].forEach(function (t) { D.periodic.push({ key: 'cdpnv|' + l.id + '|' + t[0].dev, dev: t[0].dev, since: lab.since['cdpnv|' + l.id] + 20, every: 60, text: '%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on ' + t[0].name + ' (' + devs[t[0].dev].cfg.ifaces[t[0].name].sw.native + '), with ' + devs[t[1].dev].cfg.hostname + ' ' + t[1].name + ' (' + devs[t[1].dev].cfg.ifaces[t[1].name].sw.native + ').' }); });
      void el;
    });

    /* 4) OSPF */
    ospfCompute(lab, D);
    /* 5) tabela de rotas sem BGP, depois BGP, depois tabela final */
    ribCompute(lab, D);
    bgpCompute(lab, D);
    ids.forEach(function (id) { D.rib[id] = D.ribFinal[id]; });
    routeAges(lab, D);
    return D;
  }
  /* idade das rotas aprendidas (O e B): desde quando a rota (prefixo + próximo salto) existe na tabela, nunca mais antiga
     que a vizinhança OSPF ou a sessão BGP que a trouxe. Uma rota que acabou de entrar aparece com idade de segundos. */
  function routeAges(lab, D) {
    var seen = {};
    lab.order.forEach(function (id) {
      (D.rib[id] || []).forEach(function (r) {
        if (r.proto !== 'O' && r.proto !== 'B') return;
        var k = 'rt|' + id + '|' + r.proto + '|' + r.n + '/' + r.l + '|' + r.nh, dep = null; seen[k] = 1;
        if (lab.since[k] === undefined) lab.since[k] = lab.clock;
        if (r.proto === 'B' && r.bgpFrom) dep = lab.since['bgp|' + id + '|' + r.bgpFrom];
        if (r.proto === 'O') D.ospf.nbrs.forEach(function (nb) { if (nb.dev === id && nb.iface === r.iface && nb.addr === r.nh && nb.since !== undefined) dep = nb.since; });
        r.since = typeof dep === 'number' ? Math.max(lab.since[k], dep) : lab.since[k];
      });
    });
    Object.keys(lab.since).forEach(function (k) { if (k.indexOf('rt|') === 0 && !seen[k]) delete lab.since[k]; });
  }

  function owns(lab, D, id, ip) {
    var d = lab.devices[id], r = null; d.cfg.order.some(function (n) { var i = d.cfg.ifaces[n]; if (i.ip && i.ip.a === ip && D.ifs[id][n].proto === 'up') { r = n; return true; } return false; }); return r;
  }
  function neighborOnLink(lab, D, id, ifn, targetIp) {
    var seg = D.seg[id][ifn]; if (!seg) return null; var hit = null;
    lab.order.some(function (o) { if (o === id) return false; var d = lab.devices[o]; return d.cfg.order.some(function (n) { var i = d.cfg.ifaces[n]; if (i.ip && i.ip.a === targetIp && D.seg[o][n] === seg && D.ifs[o][n].proto === 'up') { hit = { dev: o, name: n, ip: targetIp }; return true; } return false; }); });
    return hit;
  }

  /* --- OSPF --- */
  function ospfCompute(lab, D) {
    var devs = lab.devices, enabled = {}; /* dev -> [iface infos] */
    lab.order.forEach(function (id) {
      var d = devs[id], o = d.cfg.ospf; if (!o) return;
      var rid = ridOf(d, o.rid, D.ifs[id]); D.ospf.rid[id] = rid; enabled[id] = [];
      d.cfg.order.forEach(function (n) {
        var i = d.cfg.ifaces[n], s = D.ifs[id][n]; if (!i.ip || s.proto !== 'up') return;
        var area = null, how = '';
        if (i.ospf.area !== null && i.ospf.pid === o.pid) { area = i.ospf.area; how = 'Interface Config'; }
        else { for (var k = 0; k < o.nets.length; k++) { var nt = o.nets[k], wc = ip2n(nt.wc), a = ip2n(i.ip.a); if (((a | wc) >>> 0) === ((ip2n(nt.ip) | wc) >>> 0)) { area = nt.area; how = 'Network Statement'; break; } } }
        if (area === null) return;
        var passive = o.passiveAll ? o.passive.indexOf(n) < 0 : o.passive.indexOf(n) >= 0;
        var hello = i.ospf.hello || 10, dead = i.ospf.dead || hello * 4;
        enabled[id].push({ dev: id, name: n, ip: i.ip.a, mask: i.ip.m, len: lenOfMask(i.ip.m), area: area, how: how, passive: passive, hello: hello, dead: dead, helloSet: !!i.ospf.hello, deadSet: !!i.ospf.dead,
          cost: ospfCost(i), prio: i.ospf.prio === null ? 1 : i.ospf.prio, net: i.ospf.net || (isLoop(n) ? 'LOOPBACK' : 'BROADCAST'), mtu: ipMtuOf(i), mtuIgnore: i.ospf.mtuIgnore, pid: o.pid, rid: rid, seg: D.seg[id][n] });
      });
    });
    D.ospf.ifs = enabled;
    /* candidatos de vizinhança por segmento */
    var bySeg = {}; Object.keys(enabled).forEach(function (id) { enabled[id].forEach(function (e) { if (isLoop(e.name) || e.passive) return; (bySeg[e.seg] = bySeg[e.seg] || []).push(e); }); });
    var pairs = [];
    Object.keys(bySeg).forEach(function (seg) {
      var L = bySeg[seg];
      for (var x = 0; x < L.length; x++) for (var y = x + 1; y < L.length; y++) {
        var A = L[x], B = L[y]; if (A.dev === B.dev) continue;
        var why = null;
        if (A.len !== B.len || netNum(A.ip, A.len) !== netNum(B.ip, B.len)) why = 'subnet';
        else if (A.area !== B.area) why = 'area';
        else if (A.hello !== B.hello || A.dead !== B.dead) why = 'timers';
        else if (A.rid === B.rid) why = 'ridDup';
        else if ((A.net === 'POINT_TO_POINT') !== (B.net === 'POINT_TO_POINT')) why = 'nettype';
        var small = null; if (!why && A.mtu !== B.mtu) { small = A.mtu < B.mtu ? A : B; }
        var okAll = !why && (!small || small.mtuIgnore);
        pairs.push({ A: A, B: B, why: why, mtuBad: !!small && !small.mtuIgnore, small: small, okAll: okAll, ok: !why, seg: seg });
      }
    });
    /* DR/BDR por segmento (somente redes broadcast) */
    var roles = {};
    Object.keys(bySeg).forEach(function (seg) {
      var L = bySeg[seg].filter(function (e) { return e.net !== 'POINT_TO_POINT'; }), cand = {};
      pairs.forEach(function (p) { if (p.seg === seg && p.ok) { cand[p.A.dev + '|' + p.A.name] = p.A; cand[p.B.dev + '|' + p.B.name] = p.B; } });
      var C = Object.keys(cand).map(function (k) { return cand[k]; }).filter(function (e) { return e.prio > 0; });
      C.sort(function (a, b) { return b.prio - a.prio || ip2n(b.rid) - ip2n(a.rid); });
      var dr = C[0] || null, bdr = C[1] || null; if (dr && !bdr) { bdr = null; }
      roles[seg] = { dr: dr, bdr: bdr };
    });
    D.ospf.roles = roles;
    /* estados com tempo de convergência */
    var nbrs = [], full = [], seenK = {};
    pairs.forEach(function (p) {
      var key = 'ospf|' + [p.A.dev + ':' + p.A.name, p.B.dev + ':' + p.B.name].sort().join('|');
      var bad = key + '|mtubad', wasBad = lab.since[bad] !== undefined, sn = lab.since; seenK[key] = seenK[bad] = 1;
      if (!p.ok) { delete sn[key]; delete sn[bad]; return; }
      /* o MTU só é conferido na troca de DBD: uma adjacência que JÁ está FULL não cai se o MTU mudar depois; o problema aparece no próximo reinício */
      if (p.mtuBad && !wasBad && sn[key] !== undefined && lab.clock - sn[key] >= OSPF_T[5]) { p.mtuBad = false; p.mtuLatent = true; p.okAll = true; }
      if (p.mtuBad) { if (!wasBad) sn[bad] = lab.clock; sn[key] = sn[bad]; }
      else { if (wasBad) { delete sn[bad]; sn[key] = lab.clock; } else if (sn[key] === undefined) sn[key] = lab.clock; }
      var el = lab.clock - sn[key];
      var stage = ospfStageAt(el), cap = [stage, stage];
      if (p.mtuBad) { var big = p.small === p.A ? p.B : p.A; cap[p.small === p.A ? 0 : 1] = Math.min(stage, 2); cap[p.small === p.A ? 1 : 0] = Math.min(stage, 3); void big; }
      [[p.A, p.B, cap[0]], [p.B, p.A, cap[1]]].forEach(function (t) {
        var me = t[0], nb = t[1], st = t[2], rl = roles[p.seg] || {}, role = '-';
        if (me.net !== 'POINT_TO_POINT') {
          var nbIsDr = rl.dr && rl.dr.dev === nb.dev && rl.dr.name === nb.name, nbIsBdr = rl.bdr && rl.bdr.dev === nb.dev && rl.bdr.name === nb.name;
          role = nbIsDr ? 'DR' : nbIsBdr ? 'BDR' : 'DROTHER';
        }
        var meIsDrb = rl.dr && ((rl.dr.dev === me.dev && rl.dr.name === me.name) || (rl.bdr && rl.bdr.dev === me.dev && rl.bdr.name === me.name));
        var nbIsDrb = role === 'DR' || role === 'BDR';
        var adjacent = me.net === 'POINT_TO_POINT' || meIsDrb || nbIsDrb;
        var stateIdx = (!adjacent && st >= 1) ? 1 : st; /* DROTHER x DROTHER fica em 2WAY */
        var state = OSPF_SEQ[stateIdx];
        var hello = me.hello, dead = me.dead;
        var rem = dead - (((lab.clock - lab.since[key]) % hello) + (ifHash(me.dev + nb.dev) % 3)); if (rem < 1) rem = dead - 1;
        nbrs.push({ dev: me.dev, iface: me.name, rid: nb.rid, addr: nb.ip, pri: nb.prio, state: state, role: role, dead: Math.min(rem, dead), key: key, since: lab.since[key], mtuBad: p.mtuBad, myMtu: me.mtu, nbMtu: nb.mtu, nbDev: nb.dev, nbIface: nb.name, full: state === 'FULL' || (stateIdx === 1 && !adjacent), seg: p.seg });
      });
      if (p.okAll && ospfStageAt(el) === 5) full.push(p);
      /* log periódico enquanto a adjacência não passa de EXSTART/EXCHANGE por MTU */
      if (p.mtuBad && el >= 8) {
        var smallS = p.small, bigS = p.small === p.A ? p.B : p.A;
        /* IOS: a vizinhança cai depois de 25 retransmissões (intervalo de 5 s ≈ 125 s) e o vizinho fica ignorado por 60 s (Cisco, Doc 119433) */
        D.periodic.push({ key: key + '|small', dev: smallS.dev, since: lab.since[key] + 125, every: 185, text: '%OSPF-5-ADJCHG: Process ' + smallS.pid + ', Nbr ' + bigS.rid + ' on ' + smallS.name + ' from EXSTART to DOWN, Neighbor Down: Too many retransmissions' });
        D.periodic.push({ key: key + '|smallig', dev: smallS.dev, since: lab.since[key] + 185, every: 185, text: '%OSPF-5-ADJCHG: Process ' + smallS.pid + ', Nbr ' + bigS.rid + ' on ' + smallS.name + ' from DOWN to DOWN, Neighbor Down: Ignore timer expired' });
        D.periodic.push({ key: key + '|big', dev: bigS.dev, since: lab.since[key] + 127, every: 185, text: '%OSPF-5-ADJCHG: Process ' + bigS.pid + ', Nbr ' + smallS.rid + ' on ' + bigS.name + ' from EXCHANGE to DOWN, Neighbor Down: Too many retransmissions' });
        D.periodic.push({ key: key + '|bigig', dev: bigS.dev, since: lab.since[key] + 187, every: 185, text: '%OSPF-5-ADJCHG: Process ' + bigS.pid + ', Nbr ' + smallS.rid + ' on ' + bigS.name + ' from DOWN to DOWN, Neighbor Down: Ignore timer expired' });
        D.periodic.push({ key: key + '|dbg', dev: smallS.dev, since: lab.since[key] + 8, every: 5, debug: 'ospfadj', text: 'OSPF-' + smallS.pid + ' ADJ   ' + shortIf(smallS.name) + ': Rcv DBD from ' + bigS.rid + ' seq 0x' + (0x1A00 + ifHash(smallS.dev) % 255).toString(16).toUpperCase() + ' opt 0x52 flag 0x7 len 32  mtu ' + bigS.mtu + ' state EXSTART' });
        D.periodic.push({ key: key + '|dbg2', dev: smallS.dev, since: lab.since[key] + 8, every: 5, debug: 'ospfadj', text: 'OSPF-' + smallS.pid + ' ADJ   ' + shortIf(smallS.name) + ': Nbr ' + bigS.rid + ' has larger interface MTU' });
      }
    });
    D.ospf.nbrs = nbrs;
    Object.keys(lab.since).forEach(function (k) { if (k.indexOf('ospf|') === 0 && !seenK[k]) delete lab.since[k]; }); /* par que sumiu (interface down, rede removida): recomeça do zero quando voltar */
    /* SPF (grafo de adjacências FULL) */
    var adj = {}; /* dev -> [{to, cost, nhIp, iface}] */
    full.forEach(function (p) {
      [[p.A, p.B], [p.B, p.A]].forEach(function (t) { (adj[t[0].dev] = adj[t[0].dev] || []).push({ to: t[1].dev, cost: t[0].cost, nh: t[1].ip, iface: t[0].name }); });
    });
    D.ospf.routes = {};
    Object.keys(enabled).forEach(function (src) {
      var dist = {}, first = {}, done = {}; dist[src] = 0; first[src] = null;
      for (;;) {
        var u = null; Object.keys(dist).forEach(function (k) { if (!done[k] && (u === null || dist[k] < dist[u])) u = k; }); if (u === null) break; done[u] = true;
        (adj[u] || []).forEach(function (e) { var nd = dist[u] + e.cost; if (dist[e.to] === undefined || nd < dist[e.to]) { dist[e.to] = nd; first[e.to] = u === src ? { nh: e.nh, iface: e.iface } : first[u]; } });
      }
      var best = {};
      Object.keys(dist).forEach(function (x) {
        if (x === src || !enabled[x]) return;
        enabled[x].forEach(function (e) {
          var n = netNum(e.ip, e.len), key = n + '/' + e.len, m = dist[x] + e.cost;
          var mine = enabled[src].some(function (m2) { return netNum(m2.ip, m2.len) === n && m2.len === e.len; }); if (mine) return;
          if (!best[key] || m < best[key].metric) best[key] = { proto: 'O', n: n, l: e.len, ad: 110, metric: m, nh: first[x].nh, iface: first[x].iface, from: x };
        });
      });
      D.ospf.routes[src] = Object.keys(best).map(function (k) { return best[k]; });
    });
  }

  /* --- RIB --- */
  function lookup(rib, ipStr, skipProto) {
    var a = ip2n(ipStr), best = null;
    for (var i = 0; i < rib.length; i++) {
      var r = rib[i]; if (skipProto && r.proto === skipProto) continue; if (!inNet(ipStr, r.n, r.l)) continue;
      if (!best || r.l > best.l || (r.l === best.l && (r.ad < best.ad || (r.ad === best.ad && r.metric < best.metric)))) best = r;
    }
    void a; return best;
  }
  function ribCompute(lab, D) {
    var rib0 = {};
    lab.order.forEach(function (id) {
      var d = lab.devices[id], R = [];
      d.cfg.order.forEach(function (n) {
        var i = d.cfg.ifaces[n], s = D.ifs[id][n]; if (!i.ip || s.proto !== 'up') return; var l = lenOfMask(i.ip.m);
        if (l === null) return;
        R.push({ proto: 'C', n: netNum(i.ip.a, l), l: l, ad: 0, metric: 0, iface: n, nh: null });
        if (l !== 32) R.push({ proto: 'L', n: ip2n(i.ip.a), l: 32, ad: 0, metric: 0, iface: n, nh: null });
      });
      if (d.kind === 'host' && d.cfg.defaultGw) { var gwIf = null; d.cfg.order.forEach(function (n) { var i = d.cfg.ifaces[n]; if (i.ip && D.ifs[id][n].proto === 'up' && inNet(d.cfg.defaultGw, netNum(i.ip.a, lenOfMask(i.ip.m)), lenOfMask(i.ip.m))) gwIf = n; }); if (gwIf) R.push({ proto: 'S', n: 0, l: 0, ad: 1, metric: 0, nh: d.cfg.defaultGw, iface: gwIf }); }
      else if (d.kind === 'switch' && d.cfg.defaultGw) { var g2 = null; d.cfg.order.forEach(function (n) { var i = d.cfg.ifaces[n]; if (i.ip && D.ifs[id][n].proto === 'up' && inNet(d.cfg.defaultGw, netNum(i.ip.a, lenOfMask(i.ip.m)), lenOfMask(i.ip.m))) g2 = n; }); if (g2) R.push({ proto: 'S', n: 0, l: 0, ad: 1, metric: 0, nh: d.cfg.defaultGw, iface: g2 }); }
      rib0[id] = R;
    });
    /* estáticas (passo 1: próximo salto conectado) */
    function addStatics(pass) {
      lab.order.forEach(function (id) {
        var d = lab.devices[id], R = rib0[id];
        d.cfg.statics.forEach(function (st, idx) {
          var key = st.ip + '/' + st.len + '|' + (st.nh || st.iface || 'Null0'); if (R.some(function (r) { return r.sKey === key; })) return;
          var n = netNum(st.ip, st.len);
          if (st.null0) { R.push({ proto: 'S', n: n, l: st.len, ad: st.ad || 1, metric: 0, iface: 'Null0', nh: null, sKey: key, nullRoute: true }); return; }
          var res = lookup(R.filter(function (r) { return r.sKey !== key; }), st.nh);
          if (res && res.proto !== 'L' && !(res.proto === 'S' && res.l === st.len && res.n === n)) R.push({ proto: 'S', n: n, l: st.len, ad: st.ad || 1, metric: 0, nh: st.nh, iface: res.iface || res.viaIface, sKey: key });
        });
        void pass;
      });
    }
    addStatics(1);
    lab.order.forEach(function (id) { (D.ospf.routes[id] || []).forEach(function (r) { rib0[id].push({ proto: 'O', n: r.n, l: r.l, ad: 110, metric: r.metric, nh: r.nh, iface: r.iface, since: r.since }); }); });
    addStatics(2);
    D.rib0 = rib0; D.ribFinal = {};
    lab.order.forEach(function (id) { D.ribFinal[id] = rib0[id].slice(); });
  }

  /* --- BGP --- */
  function bgpCompute(lab, D) {
    var devs = lab.devices, speakers = lab.order.filter(function (id) { return devs[id].cfg.bgp; });
    D.bgp.sess = []; D.bgp.tab = {}; if (!speakers.length) return;
    speakers.forEach(function (id) { var b = devs[id].cfg.bgp; D.bgp.rid[id] = ridOf(devs[id], b.rid, D.ifs[id]); D.bgp.tab[id] = {}; });
    function localIfFor(id, nbIp) { /* interface local que alcança o vizinho (conectado) */
      var d = devs[id], hit = null; d.cfg.order.forEach(function (n) { var i = d.cfg.ifaces[n]; if (hit || !i.ip || D.ifs[id][n].proto !== 'up') return; var l = lenOfMask(i.ip.m); if (l !== null && inNet(nbIp, netNum(i.ip.a, l), l)) hit = n; }); return hit;
    }
    /* sessões */
    speakers.forEach(function (id) {
      var d = devs[id], b = d.cfg.bgp;
      Object.keys(b.nbrs).forEach(function (ipS) {
        var nb = b.nbrs[ipS], s = { dev: id, nbr: ipS, remoteAs: nb.remote, state: 'Idle', peerDev: null, localIp: null, localIf: null, since: -1, why: '', ibgp: nb.remote === b.asn, key: 'bgp|' + id + '|' + ipS };
        if (nb.shutdown) { s.state = 'Idle'; s.why = 'Admin'; touch(lab, s.key, false); D.bgp.sess.push(s); return; }
        var lif = localIfFor(id, ipS), peer = null;
        if (lif) { var hit = neighborOnLink(lab, D, id, lif, ipS); if (hit) { peer = hit; s.localIf = lif; s.localIp = d.cfg.ifaces[lif].ip.a; } }
        if (!peer) { /* alcance por rotas (iBGP via loopback) */
          var r = lookup(D.rib0[id], ipS); if (r && r.proto !== 'L') { var own = null; speakers.some(function (o) { if (o === id) return false; var nm = owns(lab, D, o, ipS); if (nm) { own = { dev: o, name: nm }; return true; } return false; }); if (own && nb.remote === b.asn) { peer = own; s.localIf = r.iface; s.localIp = d.cfg.ifaces[r.iface] ? d.cfg.ifaces[r.iface].ip.a : null; } }
        }
        if (!peer) { s.state = 'Active'; s.why = 'unreach'; touch(lab, s.key, false); D.bgp.sess.push(s); return; }
        s.peerDev = peer.dev;
        var pb = devs[peer.dev].cfg.bgp, back = pb ? pb.nbrs[s.localIp] : null;
        if (!pb || !back) { s.state = 'Active'; s.why = 'nopeer'; touch(lab, s.key, false); D.bgp.sess.push(s); return; }
        if (back.shutdown) { s.state = 'Active'; s.why = 'peerShut'; touch(lab, s.key, false); D.bgp.sess.push(s); return; }
        if (nb.remote !== pb.asn || back.remote !== b.asn) { s.state = 'Idle'; s.why = 'badAs'; touch(lab, s.key, false); D.bgp.sess.push(s); return; }
        var el = touch(lab, s.key, true); s.since = lab.since[s.key];
        s.state = el >= 6 ? 'Established' : el >= 3 ? 'OpenConfirm' : 'OpenSent'; s.est = s.state === 'Established'; s.peerIp = s.localIp;
        D.bgp.sess.push(s);
      });
    });
    var liveK = {}; D.bgp.sess.forEach(function (s) { liveK[s.key] = 1; }); Object.keys(lab.since).forEach(function (k) { if (k.indexOf('bgp|') === 0 && !liveK[k]) delete lab.since[k]; });
    /* tabela: originação */
    function localPaths(id) {
      var b = devs[id].cfg.bgp, out = [];
      b.nets.forEach(function (nt) {
        var l = lenOfMask(nt.mask); if (l === null) return; var n = netNum(nt.ip, l), has = D.rib0[id].some(function (r) { return r.n === n && r.l === l; });
        if (has) out.push({ n: n, l: l, nh: '0.0.0.0', from: 'local', fromRid: D.bgp.rid[id], path: [], origin: 'i', metric: 0, lp: 100, weight: 32768, ibgp: false, local: true, ok: true });
      });
      return out;
    }
    var rounds = 8, tab = D.bgp.tab;
    speakers.forEach(function (id) { tab[id] = {}; localPaths(id).forEach(function (p) { tab[id][p.n + '/' + p.l] = [p]; }); });
    function reachable(id, nh) { if (nh === '0.0.0.0') return true; var r = lookup(D.rib0[id], nh); return !!r && !(r.proto === 'S' && r.nullRoute); }
    function selectBest(id) {
      Object.keys(tab[id]).forEach(function (k) {
        var P = tab[id][k]; P.forEach(function (p) { p.ok = reachable(id, p.nh); p.best = false; });
        var C = P.filter(function (p) { return p.ok; }); if (!C.length) return;
        C.sort(function (a, b) {
          return (b.weight - a.weight) || (b.lp - a.lp) || ((b.local ? 1 : 0) - (a.local ? 1 : 0)) || (a.path.length - b.path.length) || ((a.ibgp ? 1 : 0) - (b.ibgp ? 1 : 0)) || (ip2n(a.fromRid) - ip2n(b.fromRid));
        });
        C[0].best = true;
      });
    }
    for (var it = 0; it < rounds; it++) {
      var changed = false;
      speakers.forEach(function (id) { selectBest(id); });
      D.bgp.sess.forEach(function (s) {
        if (!s.est) return; var A = s.dev, B = s.peerDev, ab = devs[A].cfg.bgp, bb = devs[B].cfg.bgp, nbCfg = ab.nbrs[s.nbr];
        Object.keys(tab[A]).forEach(function (k) {
          tab[A][k].forEach(function (p) {
            if (!p.best) return;
            if (p.ibgp && s.ibgp) return; /* iBGP não reanuncia rota aprendida por iBGP */
            var np = { n: p.n, l: p.l, from: s.localIp, fromRid: D.bgp.rid[A], origin: p.origin, metric: p.metric, weight: 0 };
            if (s.ibgp) { np.path = p.path.slice(); np.nh = (nbCfg.nhs || p.local) ? s.localIp : p.nh; np.lp = p.lp; np.ibgp = true; }
            else { np.path = [ab.asn].concat(p.path); np.nh = s.localIp; np.lp = 100; np.ibgp = false; }
            if (np.path.indexOf(bb.asn) >= 0) return; /* laço de AS_PATH */
            var list = tab[B][np.n + '/' + np.l] = tab[B][np.n + '/' + np.l] || [], ex = null;
            list.forEach(function (q) { if (!q.local && q.from === np.from) ex = q; });
            if (ex) { if (ex.nh !== np.nh || ex.path.join() !== np.path.join() || ex.lp !== np.lp) { Object.keys(np).forEach(function (f) { ex[f] = np[f]; }); changed = true; } }
            else { list.push(np); changed = true; }
          });
        });
        /* retirada: caminhos aprendidos de A que A já não anuncia */
        Object.keys(tab[B]).forEach(function (k) {
          tab[B][k] = tab[B][k].filter(function (q) { if (q.local || q.from !== s.localIp) return true; var src = tab[A][k]; var still = !!src && src.some(function (p) { return p.best && !(p.ibgp && s.ibgp); }); if (!still) changed = true; return still; });
          if (!tab[B][k].length) delete tab[B][k];
        });
      });
      if (!changed) break;
    }
    speakers.forEach(function (id) { selectBest(id); });
    /* sessões que caíram: remove caminhos aprendidos delas */
    speakers.forEach(function (id) {
      var live = {}; D.bgp.sess.forEach(function (s) { if (s.dev === id && s.est) live[s.nbr] = 1; }); /* q.from = endereço do vizinho que anunciou */
      Object.keys(tab[id]).forEach(function (k) { tab[id][k] = tab[id][k].filter(function (q) { return q.local || live[q.from]; }); if (!tab[id][k].length) delete tab[id][k]; });
    });
    /* instala na RIB */
    speakers.forEach(function (id) {
      Object.keys(tab[id]).forEach(function (k) {
        tab[id][k].forEach(function (p) {
          if (!p.best || p.local) return;
          var res = lookup(D.rib0[id], p.nh); if (!res) return;
          D.ribFinal[id].push({ proto: 'B', n: p.n, l: p.l, ad: p.ibgp ? 200 : 20, metric: p.metric, nh: p.nh, iface: res.iface, bgpFrom: p.from });
        });
      });
    });
  }

  /* ---------- consulta de rotas e encaminhamento ---------- */
  function ribLookup(lab, id, ip) {
    var rib = lab.D.rib[id], best = null;
    rib.forEach(function (r) { if (!inNet(ip, r.n, r.l)) return; if (!best || r.l > best.l || (r.l === best.l && (r.ad < best.ad || (r.ad === best.ad && r.metric < best.metric)))) best = r; });
    return best;
  }
  /* segue o pacote salto a salto. Retorna {status, hops, at, srcIp} */
  function trace(lab, srcDev, dstIp, opt) {
    opt = opt || {}; var D = lab.D, cur = srcDev, hops = [], res = { status: 'drop', hops: hops, at: srcDev, srcIp: opt.srcIp || null }, ttl = 0, maxTtl = opt.maxTtl || 30;
    for (;;) {
      if (owns(lab, D, cur, dstIp)) { res.status = 'delivered'; res.at = cur; return res; }
      if (ttl >= maxTtl) { res.status = 'ttl'; res.at = cur; return res; }
      var d = lab.devices[cur]; if (cur !== srcDev && !d.cfg.ipRouting) { res.status = 'drop'; res.at = cur; return res; }
      var r = ribLookup(lab, cur, dstIp);
      if (!r || r.proto === 'L') { res.status = cur === srcDev ? 'noroute-local' : 'unreach'; res.at = cur; return res; }
      if (r.nullRoute) { res.status = cur === srcDev ? 'noroute-local' : 'unreach'; res.at = cur; res.null0 = true; return res; }
      var eg = r.iface, target = r.proto === 'C' ? dstIp : r.nh;
      if (r.proto !== 'C') { /* próximo salto recursivo (estática/BGP/iBGP): resolve até um vizinho diretamente conectado */
        var hop = r.nh, g = 0, rs = null; eg = null;
        while (g++ < 8) { rs = ribLookup(lab, cur, hop); if (!rs || rs.proto === 'L' || rs.nullRoute) { rs = null; break; } if (rs.proto === 'C') { target = hop; eg = rs.iface; break; } hop = rs.nh; }
        if (!eg) { res.status = cur === srcDev ? 'noroute-local' : 'unreach'; res.at = cur; return res; }
      }
      if (!res.srcIp && cur === srcDev) { var ei = d.cfg.ifaces[eg]; res.srcIp = ei && ei.ip ? ei.ip.a : null; }
      var ifc = d.cfg.ifaces[eg]; if (!ifc) { res.status = 'drop'; res.at = cur; return res; }
      if (opt.df && opt.size && opt.size > ipMtuOf(ifc)) { res.status = 'mtu'; res.at = cur; res.mtu = ipMtuOf(ifc); return res; }
      var peer = neighborOnLink(lab, D, cur, eg, target);
      if (!peer) { res.status = 'arpfail'; res.at = cur; res.iface = eg; return res; }
      hops.push({ dev: peer.dev, ip: peer.ip, name: peer.name, from: cur, fromIf: eg }); cur = peer.dev; ttl++;
    }
  }

  /* ---------- avanço de tempo e eventos ---------- */
  function snapshotStates(lab, D) {
    var m = {};
    lab.order.forEach(function (id) { var d = lab.devices[id]; d.cfg.order.forEach(function (n) { var s = D.ifs[id][n]; m['if|' + id + '|' + n] = s.line + '/' + s.proto; }); });
    D.ospf.nbrs.forEach(function (n) { m['ospf|' + n.dev + '|' + n.rid + '|' + n.iface] = n.state; });
    D.bgp.sess.forEach(function (s) { m['bgp|' + s.dev + '|' + s.nbr] = s.state; });
    return m;
  }
  function emitTransitions(lab, D) {
    var cur = snapshotStates(lab, D), prev = lab.prev, first = !lab.primed;
    if (!first) {
      Object.keys(cur).forEach(function (k) {
        var a = prev[k], b = cur[k]; if (a === b) return; var p = k.split('|');
        if (p[0] === 'if') {
          var dev = p[1], n = p[2], was = a ? a.split('/') : ['', ''], now = b.split('/'), full = n;
          if (now[0] === 'administratively down') { addLog(lab, dev, '%LINK-5-CHANGED: Interface ' + full + ', changed state to administratively down'); }
          else if (was[0] !== now[0] || a === undefined) { if (!isSvi(n)) addLog(lab, dev, '%LINK-3-UPDOWN: Interface ' + full + ', changed state to ' + now[0]); }
          if (was[1] !== now[1]) addLog(lab, dev, '%LINEPROTO-5-UPDOWN: Line protocol on Interface ' + full + ', changed state to ' + now[1]);
        } else if (p[0] === 'ospf') {
          var o = lab.devices[p[1]].cfg.ospf, pid = o ? o.pid : 1;
          if (b === 'FULL') addLog(lab, p[1], '%OSPF-5-ADJCHG: Process ' + pid + ', Nbr ' + p[2] + ' on ' + p[3] + ' from LOADING to FULL, Loading Done');
          else if (a === 'FULL') addLog(lab, p[1], '%OSPF-5-ADJCHG: Process ' + pid + ', Nbr ' + p[2] + ' on ' + p[3] + ' from FULL to DOWN, Neighbor Down: Adjacency forced to reset');
        } else if (p[0] === 'bgp') {
          if (b === 'Established') addLog(lab, p[1], '%BGP-5-ADJCHANGE: neighbor ' + p[2] + ' Up');
          else if (a === 'Established') addLog(lab, p[1], '%BGP-5-ADJCHANGE: neighbor ' + p[2] + ' Down ' + (b === 'Idle' ? 'Peer closed the session' : 'BGP Notification sent'));
        }
      });
      Object.keys(prev).forEach(function (k) { /* vizinhos OSPF que sumiram */
        if (cur[k] !== undefined) return; var p = k.split('|');
        if (p[0] === 'ospf' && prev[k] === 'FULL') {
          var o = lab.devices[p[1]].cfg.ospf, pid = o ? o.pid : 1, st = D.ifs[p[1]][p[3]], why = st && st.proto !== 'up' ? 'Interface down or detached' : 'Dead timer expired';
          addLog(lab, p[1], '%OSPF-5-ADJCHG: Process ' + pid + ', Nbr ' + p[2] + ' on ' + p[3] + ' from FULL to DOWN, Neighbor Down: ' + why);
        }
      });
    }
    lab.prev = cur; lab.primed = true;
  }
  /* recalcula o estado derivado e registra transições */
  function refresh(lab, quiet) {
    var D = compute(lab); lab.D = D;
    if (quiet) { lab.prev = snapshotStates(lab, D); lab.primed = true; } else emitTransitions(lab, D);
    return D;
  }
  function advance(lab, dt) {
    var step = dt > 120 ? 2 : 1, left = dt;
    while (left > 0) {
      var s = Math.min(step, left), t0 = lab.clock; lab.clock += s; left -= s;
      var D = refresh(lab, false);
      (D.periodic || []).forEach(function (p) {
        var k = Math.floor((t0 - p.since) / p.every) + 1; if (t0 < p.since) k = 0;
        for (; ; k++) { var T = p.since + k * p.every; if (T <= t0) continue; if (T > lab.clock) break; if (p.debug && !(lab.debug[p.dev] && lab.debug[p.dev][p.debug])) continue; addLog(lab, p.dev, p.text, T, p.debug ? 'debug' : ''); }
      });
    }
    return lab.D;
  }
  function settle(lab) { /* leva o cenário ao estado estável sem gerar logs (início do chamado) */
    var D = refresh(lab, true), guard = 0;
    while (guard++ < 40) { lab.clock += 1; var before = JSON.stringify(snapshotStates(lab, D)); D = refresh(lab, true); if (before === JSON.stringify(snapshotStates(lab, D)) && lab.clock > 30) break; }
    return D;
  }
  /* envelhece o estado estável (o problema existe "desde ontem") e preenche os últimos minutos de logs periódicos */
  function age(lab, secs, only) { Object.keys(lab.since).forEach(function (k) { if (!only || only(k)) lab.since[k] -= secs; }); refresh(lab, true); }
  function backfill(lab, back) {
    (lab.D.periodic || []).forEach(function (p) {
      if (p.debug) return; var k = Math.ceil((lab.clock - back - p.since) / p.every); if (k < 0) k = 0;
      for (var T = p.since + k * p.every; T <= lab.clock; T += p.every) { if (T < lab.clock - back) continue; addLog(lab, p.dev, p.text, T, 'periodic'); }
    });
  }
  function logLines(lab, dev, since, opt) {
    opt = opt || {}; return lab.logs.filter(function (l) { return l.dev === dev && l.n > (since || 0) && (opt.debug || l.tag !== 'debug' || true); }).sort(function (a, b) { return a.t - b.t || a.n - b.n; });
  }

  return { ip2n: ip2n, n2ip: n2ip, maskOfLen: maskOfLen, lenOfMask: lenOfMask, netNum: netNum, inNet: inNet, pfxStr: pfxStr, classfulLen: classfulLen,
    canonIf: canonIf, shortIf: shortIf, midIf: midIf, isSvi: isSvi, isLoop: isLoop, clone: clone, newIface: newIface, ensureIface: ensureIface, createLab: createLab, addLink: addLink, linkOf: linkOf,
    snapshotCfg: snapshotCfg, restoreCfg: restoreCfg, stamp: stamp, addLog: addLog, uptime: uptime, vlanList: vlanList, vlanRanges: vlanRanges, portAllows: portAllows, ipMtuOf: ipMtuOf, ospfCost: ospfCost,
    macOf: macOf, ridOf: ridOf, compute: compute, refresh: refresh, advance: advance, settle: settle, lookup: lookup, ribLookup: ribLookup, trace: trace, owns: owns, neighborOnLink: neighborOnLink,
    logLines: logLines, age: age, backfill: backfill, ifHash: ifHash, OSPF_SEQ: OSPF_SEQ };
});
