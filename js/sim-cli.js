/* Rota das Redes — terminal simulado estilo Cisco IOS (subconjunto) e terminal de host Linux.
   Gramática em árvore: abreviações não ambíguas, '?' contextual, modos (user/priv/config/if/router/vlan), 'no', 'do', filtros '|'.
   Os handlers de configuração só alteram o modelo (lab.devices[x].cfg); as saídas vêm de sim-show.js, que lê o estado derivado.
   NÃO é um IOS completo: comandos fora do escopo respondem como inválidos. UMD. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim-core.js'), require('./sim-show.js'));
  else { root.RR = root.RR || {}; root.RR.SimCli = factory(root.RR.Sim, root.RR.SimShow); }
})(typeof self !== 'undefined' ? self : this, function (S, V) {
  'use strict';

  /* ---------- gramática ---------- */
  /* NEGARGS: na forma "no", o IOS aceita (e ignora) os argumentos da forma positiva: "no ip mtu 1400", "no switchport access vlan 20" */
  var NEGARGS = [];
  function K(w, h, n, run, o) { var x = { w: w, h: h, n: n === NEGARGS ? [] : (n || []), run: run || null }; if (n === NEGARGS) x.negArgs = true; if (o) Object.keys(o).forEach(function (k) { x[k] = o[k]; }); return x; }
  function P(p, h, n, run, o) { var x = { p: p, h: h, n: n === NEGARGS ? [] : (n || []), run: run || null }; if (n === NEGARGS) x.negArgs = true; if (o) Object.keys(o).forEach(function (k) { x[k] = o[k]; }); return x; }
  var PLABEL = { IP: 'A.B.C.D', MASK: 'A.B.C.D', WC: 'A.B.C.D', IFACE: 'WORD', WORD: 'WORD', LINE: 'LINE', VLANS: 'WORD' };
  function pLabel(n) { if (n.p.indexOf('NUM') === 0) { var m = /NUM:(\d+)-(\d+)/.exec(n.p); return m ? '<' + m[1] + '-' + m[2] + '>' : '<number>'; } return PLABEL[n.p] || n.p; }
  function accepts(n, t) {
    var p = n.p;
    if (p === 'IP' || p === 'MASK' || p === 'WC') return S.ip2n(t) !== null;
    if (p === 'IFACE') return S.canonIf(t) !== null;
    if (p === 'WORD' || p === 'LINE') return true;
    if (p === 'VLANS') return /^[0-9,\-]+$/.test(t);
    if (p.indexOf('NUM') === 0) { var m = /NUM:(\d+)-(\d+)/.exec(p), v = /^\d+$/.test(t) ? +t : -1; return m ? v >= +m[1] && v <= +m[2] : v >= 0; }
    return false;
  }
  function visible(n, ctx) { if (n.k && n.k.indexOf(ctx.dev.kind) < 0) return false; if (n.priv && ctx.cli.level === 'user') return false; if (n.userOnly && ctx.cli.level !== 'user') return false; if (n.hideInExec && ctx.cli.mode() === 'exec') return false; return true; }

  /* resultado do casamento: {node, args, canon, err:{pos,type}} */
  function walk(tree, tokens, ctx, startIdx) {
    var list = tree, args = [], canon = [], cur = null, i = startIdx || 0;
    for (; i < tokens.length; i++) {
      var t = tokens[i].s, vis = list.filter(function (n) { return visible(n, ctx); });
      /* "gigabitEthernet 0/0": junta tipo e número quando há parâmetro de interface neste ponto */
      var hasIf = vis.some(function (n) { return n.p === 'IFACE'; });
      var consumed = 1;
      if (hasIf && /^[a-z]+$/i.test(t) && tokens[i + 1] && /^[0-9][0-9\/.]*$/.test(tokens[i + 1].s) && S.canonIf(t + tokens[i + 1].s)) { t = t + tokens[i + 1].s; consumed = 2; }
      var kw = vis.filter(function (n) { return n.w; }), exact = kw.filter(function (n) { return n.w.toLowerCase() === t.toLowerCase(); }), pre = kw.filter(function (n) { return n.w.toLowerCase().indexOf(t.toLowerCase()) === 0; });
      var par = vis.filter(function (n) { return n.p && accepts(n, t); }), node = null;
      if (exact.length === 1) node = exact[0];
      else if (pre.length === 1) node = pre[0];
      else if (pre.length > 1) return { err: { pos: tokens[i].at, type: 'ambiguous', text: tokens.slice(0, i + 1).map(function (x) { return x.s; }).join(' ') } };
      else if (par.length) node = par[0];
      else if (!vis.length && cur && cur.negArgs && cur.run) break;
      else return { err: { pos: tokens[i].at, type: 'invalid' } };
      if (node.p === 'LINE') { args.push(ctx.rest ? ctx.rest(tokens[i].at) : tokens.slice(i).map(function (x) { return x.s; }).join(' ')); canon.push(args[args.length - 1]); cur = node; i = tokens.length; break; }
      if (node.p) { args.push(t); canon.push(node.p === 'IFACE' ? (S.canonIf(t) || t) : t); } else canon.push(node.w);
      cur = node; list = node.n; i += consumed - 1;
    }
    return { node: cur, args: args, canon: canon.join(' ') };
  }
  function tokenize(line) { var out = [], re = /\S+/g, m; while ((m = re.exec(line))) out.push({ s: m[0], at: m.index }); return out; }
  function listHelp(list, ctx) {
    var vis = list.filter(function (n) { return visible(n, ctx); }), rows = [];
    vis.sort(function (a, b) { var x = a.w || '~' + a.p, y = b.w || '~' + b.p; return x < y ? -1 : 1; });
    vis.forEach(function (n) { rows.push([n.w || pLabel(n), n.h || '']); });
    return rows;
  }
  function fmtHelp(rows, hasCr) {
    var w = 0; rows.forEach(function (r) { if (r[0].length > w) w = r[0].length; }); if (hasCr && w < 4) w = 4;
    var out = rows.map(function (r) { return '  ' + r[0] + new Array(w - r[0].length + 3).join(' ') + r[1]; }); if (hasCr) out.push('  <cr>'); return out.join('\n');
  }

  /* ---------- utilitários de configuração ---------- */
  function ifaceCheck(ctx, name, create) {
    var d = ctx.dev, c = d.cfg;
    if (c.ifaces[name]) return c.ifaces[name];
    if (create && S.isLoop(name)) { var i = S.ensureIface(d, name); i.shutdown = false; return i; }
    if (create && S.isSvi(name) && (d.kind === 'switch' || d.kind === 'l3switch')) { var s = S.ensureIface(d, name); s.shutdown = false; return s; }
    return null;
  }
  function overlapMsg(ctx, name, ip, mask) {
    var l = S.lenOfMask(mask), n = S.netNum(ip, l), c = ctx.dev.cfg, hit = null;
    c.order.forEach(function (o) { var i = c.ifaces[o]; if (o === name || !i.ip || hit) return; var l2 = S.lenOfMask(i.ip.m), n2 = S.netNum(i.ip.a, l2), m = Math.min(l, l2); if (S.netNum(ip, m) === S.netNum(i.ip.a, m)) hit = o; void n; void n2; });
    return hit;
  }
  function parseVlans(s) { return S.vlanList(s); }
  function eachSel(ctx, fn) { (ctx.cli.sel || []).forEach(function (n) { var i = ctx.dev.cfg.ifaces[n]; if (i) fn(i, n); }); }
  function parseRange(str) {
    var m = /^([a-z]+)\s*(\d+)\/(\d+)\s*(?:-\s*(\d+))?$/i.exec(str.trim()), out = [];
    if (m) { var base = S.canonIf(m[1] + m[2] + '/' + m[3]); if (!base) return null; var pre = base.replace(/\d+$/, ''), a = +m[3], b = m[4] ? +m[4] : a; if (b < a || b - a > 47) return null; for (var k = a; k <= b; k++) out.push(pre + k); return out; }
    var parts = str.split(','); parts.forEach(function (p) { var c = S.canonIf(p.trim()); if (c) out.push(c); }); return out.length === parts.length ? out : null;
  }

  /* ---------- show ---------- */
  /* comandos que existem no IOS e um analista experiente usa, mas que esta Central não simula: resposta explícita (não "Invalid input") */
  function NS(w, h, full, o) { var f = function () { return '% "' + full + '" existe no IOS, mas não é simulado nesta Central (ver "Limites da simulação").'; }; return K(w, h, [P('LINE', 'Opções', [], f)], f, o); }
  function ifDescr(c) {
    var pad = function (x, n) { x = String(x); return x + new Array(Math.max(1, n - x.length + 1)).join(' '); }, out = [pad('Interface', 31) + pad('Status', 15) + pad('Protocol', 9) + 'Description'];
    c.dev.cfg.order.forEach(function (n) { var st = c.lab.D.ifs[c.id][n] || {}, i = c.dev.cfg.ifaces[n]; out.push(pad(S.shortIf(n), 31) + pad(st.line === 'administratively down' ? 'admin down' : st.line || 'down', 15) + pad(st.proto || 'down', 9) + (i.desc || '')); });
    return out.join('\n');
  }
  var showTree = K('show', 'Show running system information', [
    K('running-config', 'Current operating configuration', [K('interface', 'Show interface configuration', [P('IFACE', 'Interface', [], function (c, a) { var n = S.canonIf(a[0]); return c.dev.cfg.ifaces[n] ? V.showRunning(c.lab, c.id, { iface: n }) : null; })])], function (c) { return V.showRunning(c.lab, c.id); }, { priv: true }),
    K('startup-config', 'Contents of startup configuration', [], function (c) { return V.showStartup(c.lab, c.id); }, { priv: true }),
    K('ip', 'IP information', [
      K('interface', 'IP interface status and configuration', [K('brief', 'Brief summary of IP status and configuration', [], function (c) { return V.showIpIntBrief(c.lab, c.id); }), P('IFACE', 'Interface', [], function (c, a) { var n = S.canonIf(a[0]); return c.dev.cfg.ifaces[n] ? V.showIpInterface(c.lab, c.id, n) : null; })], function (c) { return V.showIpIntBrief(c.lab, c.id).replace('Interface   ', 'Interface   '); }),
      K('route', 'IP routing table', [P('IP', 'Network to display information about', [], function (c, a) { return V.showRouteAddr(c.lab, c.id, a[0]); }), NS('summary', 'Summary of all routes', 'show ip route summary'), K('connected', 'Connected', [], function (c) { return V.showRoute(c.lab, c.id, { proto: 'C' }); }), K('static', 'Static routes', [], function (c) { return V.showRoute(c.lab, c.id, { proto: 'S' }); }), K('ospf', 'Open Shortest Path First (OSPF)', [], function (c) { return V.showRoute(c.lab, c.id, { proto: 'O' }); }, { k: ['router', 'l3switch'] }), K('bgp', 'Border Gateway Protocol (BGP)', [], function (c) { return V.showRoute(c.lab, c.id, { proto: 'B' }); }, { k: ['router', 'l3switch'] })], function (c) { return V.showRoute(c.lab, c.id); }, { k: ['router', 'l3switch'] }),
      K('ospf', 'OSPF information', [
        K('neighbor', 'Neighbor list', [NS('detail', 'Detail of all neighbors', 'show ip ospf neighbor detail')], function (c) { return V.showOspfNeighbor(c.lab, c.id); }),
        NS('database', 'Database summary', 'show ip ospf database'), NS('border-routers', 'Border and boundary router information', 'show ip ospf border-routers'),
        K('interface', 'Interface information', [K('brief', 'Brief summary', [], function (c) { return V.showOspfInterface(c.lab, c.id, null, true); }), P('IFACE', 'Interface', [], function (c, a) { var n = S.canonIf(a[0]); return c.dev.cfg.ifaces[n] ? V.showOspfInterface(c.lab, c.id, n, false) : null; })], function (c) { return V.showOspfInterface(c.lab, c.id, null, false); })
      ], function (c) { return V.showOspf(c.lab, c.id); }, { k: ['router', 'l3switch'] }),
      K('bgp', 'BGP information', [
        K('summary', 'Summary of BGP neighbor status', [], function (c) { return V.showBgpSummary(c.lab, c.id); }),
        K('neighbors', 'Detailed information on TCP and BGP neighbor connections', [P('IP', 'Neighbor to display information about', [K('advertised-routes', 'Display the routes advertised to a BGP neighbor', [], function (c, a) { return V.showBgpNeighbor(c.lab, c.id, a[0], 'advertised-routes'); }), K('received-routes', 'Display the received routes from neighbor', [], function (c, a) { return V.showBgpNeighbor(c.lab, c.id, a[0], 'received-routes'); }), K('routes', 'Display routes learned from neighbor', [], function (c, a) { return V.showBgpNeighbor(c.lab, c.id, a[0], 'routes'); })], function (c, a) { return V.showBgpNeighbor(c.lab, c.id, a[0], ''); })]),
        P('IP', 'Network in the BGP routing table to display', [P('MASK', 'Network mask', [], function (c, a) { return V.showBgpPrefix(c.lab, c.id, a[0], a[1]); })], function (c, a) { return V.showBgpPrefix(c.lab, c.id, a[0]); })
      ], function (c) { return V.showBgp(c.lab, c.id); }, { k: ['router', 'l3switch'] }),
      K('protocols', 'IP routing protocol process parameters and statistics', [], function (c) { return V.showProtocols(c.lab, c.id); }, { k: ['router', 'l3switch'] }),
      NS('arp', 'IP ARP table', 'show ip arp'), NS('cef', 'Cisco Express Forwarding', 'show ip cef'), NS('access-lists', 'List IP access lists', 'show ip access-lists'), NS('nat', 'IP NAT information', 'show ip nat', { k: ['router'] })
    ]),
    K('interfaces', 'Interface status and configuration', [
      K('trunk', 'Interface trunk information', [], function (c) { return V.showTrunk(c.lab, c.id); }, { k: ['switch', 'l3switch'] }),
      K('status', 'Interface line status', [], function (c) { return V.showIntStatus(c.lab, c.id); }, { k: ['switch', 'l3switch'] }),
      K('description', 'Show interface description', [], ifDescr),
      P('IFACE', 'Interface', [K('switchport', 'Show interface switchport information', [], function (c, a) { var n = S.canonIf(a[0]); return c.dev.cfg.ifaces[n] && !S.isSvi(n) && !S.isLoop(n) ? V.showSwitchport(c.lab, c.id, n) : null; }, { k: ['switch', 'l3switch'] })], function (c, a) { var n = S.canonIf(a[0]); return c.dev.cfg.ifaces[n] ? V.showInterface(c.lab, c.id, n) : null; })
    ], function (c) { return c.dev.cfg.order.map(function (n) { return V.showInterface(c.lab, c.id, n); }).join('\n'); }),
    K('vlan', 'VTP VLAN status', [K('brief', 'VTP all VLAN status in brief', [], function (c) { return V.showVlanBrief(c.lab, c.id); }), K('id', 'VTP VLAN status by VLAN id', [P('NUM:1-4094', 'VLAN id', [], function (c, a) { return V.showVlanBrief(c.lab, c.id); })])], function (c) { return V.showVlanBrief(c.lab, c.id); }, { k: ['switch', 'l3switch'] }),
    K('mac', 'MAC configuration', [K('address-table', 'MAC forwarding table', [K('vlan', 'Show entries for the specified VLAN', [P('NUM:1-4094', 'VLAN id', [], function (c, a) { return V.showMac(c.lab, c.id, +a[0]); })])], function (c) { return V.showMac(c.lab, c.id, 0); })], null, { k: ['switch', 'l3switch'] }),
    K('mac-address-table', 'MAC forwarding table', [K('vlan', 'Show entries for the specified VLAN', [P('NUM:1-4094', 'VLAN id', [], function (c, a) { return V.showMac(c.lab, c.id, +a[0]); })])], function (c) { return V.showMac(c.lab, c.id, 0); }, { k: ['switch', 'l3switch'] }),
    K('cdp', 'CDP information', [K('neighbors', 'CDP neighbor entries', [NS('detail', 'Show detailed information', 'show cdp neighbors detail')], function (c) { return V.showCdp(c.lab, c.id); })], null, { k: ['router', 'switch', 'l3switch'] }),
    K('logging', 'Show the contents of logging buffers', [], function (c) { return V.showLogging(c.lab, c.id); }),
    K('version', 'System hardware and software status', [], function (c) { return V.showVersion(c.lab, c.id); }),
    K('clock', 'Display the system clock', [], function (c) { var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(c.lab.epoch + Math.floor(c.lab.clock) * 1000).getUTCDay()], yr = new Date(c.lab.epoch).getUTCFullYear(); return '*' + S.stamp(c.lab, c.lab.clock).replace(/^(\w+)\s+(\d+)\s+(.*)\.(\d+)$/, function (m, mo, d, t, ms) { return t + '.' + ms + ' UTC ' + wd + ' ' + mo + ' ' + d + ' ' + yr; }); }),
    K('spanning-tree', 'Spanning tree topology', [P('LINE', 'Opções')], function () { return '% Spanning tree não é simulado nesta versão da Central de Operações (ver limites da simulação).'; }, { k: ['switch', 'l3switch'] }),
    NS('arp', 'ARP table', 'show arp'), NS('access-lists', 'List access lists', 'show access-lists'), NS('etherchannel', 'EtherChannel information', 'show etherchannel', { k: ['switch', 'l3switch'] }),
    NS('vtp', 'VTP information', 'show vtp', { k: ['switch', 'l3switch'] }), NS('standby', 'Hot standby protocol information', 'show standby', { k: ['router', 'l3switch'] }),
    NS('users', 'Display information about terminal lines', 'show users'), NS('processes', 'Active process statistics', 'show processes'), NS('inventory', 'Show the physical inventory', 'show inventory'),
    NS('tech-support', 'Show system information for Tech-Support', 'show tech-support')
  ]);
  /* alguns nós precisam de run em 'show interface <x>' quando a interface não existe */
  function wrapNull(fn) { return fn; }
  void wrapNull;

  /* ---------- ping / traceroute / ações do exec ---------- */
  function doPing(c, a) {
    var ip = a[0], opt = { repeat: 5, size: 100 }, rest = (a[1] || '').split(/\s+/).filter(Boolean);
    for (var i = 0; i < rest.length; i++) {
      var w = rest[i].toLowerCase();
      if (w === 'source' && rest[i + 1]) { var sv = rest[++i], ifn = S.canonIf(sv); if (ifn && c.dev.cfg.ifaces[ifn] && c.dev.cfg.ifaces[ifn].ip) opt.source = c.dev.cfg.ifaces[ifn].ip.a; else if (S.ip2n(sv) !== null) opt.source = sv; else return '% Invalid source address ' + sv; }
      else if (w === 'size' && rest[i + 1]) { opt.size = Math.max(36, Math.min(18024, +rest[++i] || 100)); }
      else if (w === 'repeat' && rest[i + 1]) { opt.repeat = Math.max(1, Math.min(20, +rest[++i] || 5)); }
      else if (w === 'df-bit') opt.df = true;
      else if (w === 'timeout') i++;
    }
    var r = V.ping(c.lab, c.id, ip, opt); c.dt = r.dt; c.act = { kind: 'ping', target: ip, ok: r.ok }; return r.out;
  }
  function doTrace(c, a) { var r = V.traceroute(c.lab, c.id, a[0]); c.dt = r.dt; c.act = { kind: 'traceroute', target: a[0], ok: r.ok }; return r.out; }
  function writeMem(c) { c.dev.startup = S.clone(c.dev.cfg); c.act = { kind: 'save' }; return 'Building configuration...\n[OK]'; }
  function resetOspf(c) {
    Object.keys(c.lab.since).forEach(function (k) { if (k.indexOf('ospf|') === 0 && k.indexOf(c.id + ':') >= 0) delete c.lab.since[k]; }); c.act = { kind: 'clear-ospf', disruptive: true };
    c.lab.D.ospf.nbrs.filter(function (n) { return n.dev === c.id && n.state === 'FULL'; }).forEach(function (n) { S.addLog(c.lab, c.id, '%OSPF-5-ADJCHG: Process ' + c.dev.cfg.ospf.pid + ', Nbr ' + n.rid + ' on ' + n.iface + ' from FULL to DOWN, Neighbor Down: Adjacency forced to reset'); });
    return '';
  }
  function resetBgp(c, a) {
    var which = a[0], sess = c.lab.D.bgp.sess.filter(function (s) { return s.dev === c.id && (which === '*' || s.nbr === which); });
    if (which !== '*' && S.ip2n(which) === null) return null; if (!sess.length) return '%BGP: No active neighbor';
    var soft = /soft/.test(a[1] || '') || /\bin\b|\bout\b/.test(a[1] || '');
    sess.forEach(function (s) { if (!soft) { delete c.lab.since[s.key]; S.addLog(c.lab, c.id, '%BGP-5-ADJCHANGE: neighbor ' + s.nbr + ' Down User reset'); } });
    c.act = { kind: 'clear-bgp', disruptive: !soft }; return '';
  }
  var DBG = function (flag, on) { return function (c) { c.lab.debug[c.id] = c.lab.debug[c.id] || {}; c.lab.debug[c.id][flag] = on; c.act = { kind: 'debug' }; return on ? 'OSPF adjacency events debugging is on' : 'All possible debugging has been turned off'; }; };

  var execCmds = [
    showTree,
    K('ping', 'Send echo messages', [P('IP', 'Ping destination address or hostname', [P('LINE', 'Opções (source, size, repeat, df-bit)', [], doPing)], function (c, a) { return doPing(c, [a[0], '']); }), K('ip', 'IP echo', [P('IP', 'Ping destination address or hostname', [P('LINE', 'Opções', [], doPing)], function (c, a) { return doPing(c, [a[0], '']); })])], null),
    K('traceroute', 'Trace route to destination', [P('IP', 'Trace route to destination address or hostname', [], doTrace), K('ip', 'IP Trace', [P('IP', 'Trace route to destination address or hostname', [], doTrace)])]),
    K('configure', 'Enter configuration mode', [K('terminal', 'Configure from the terminal', [], function (c) { c.cli.push('config'); return 'Enter configuration commands, one per line.  End with CNTL/Z.'; })], null, { priv: true }),
    K('enable', 'Turn on privileged commands', [], function (c) { c.cli.level = 'priv'; c.cli.stack = [{ mode: 'exec' }]; return ''; }, { userOnly: true }),
    K('disable', 'Turn off privileged commands', [], function (c) { c.cli.level = 'user'; return ''; }, { priv: true }),
    K('write', 'Write running configuration to memory, network, or terminal', [K('memory', 'Write to NV memory', [], writeMem)], writeMem, { priv: true }),
    K('copy', 'Copy from one file to another', [K('running-config', 'Copy from current system configuration', [K('startup-config', 'Copy to startup configuration', [], function (c) { return 'Destination filename [startup-config]? \n' + writeMem(c); })])], null, { priv: true }),
    K('clear', 'Reset functions', [
      K('ip', 'IP', [K('ospf', 'OSPF clear commands', [K('process', 'Reset all OSPF processes', [], resetOspf)], null, { k: ['router', 'l3switch'] }), K('bgp', 'Clear BGP neighbors', [P('WORD', 'Neighbor address or *', [P('LINE', 'soft [in|out]', [], function (c, a) { return resetBgp(c, [a[0], a[1]]); })], function (c, a) { return resetBgp(c, [a[0], '']); })], null, { k: ['router', 'l3switch'] })])
    ], null, { priv: true }),
    K('debug', 'Debugging functions', [K('ip', 'IP information', [K('ospf', 'OSPF information', [K('adj', 'OSPF adjacency events', [], DBG('ospfadj', true))], null, { k: ['router', 'l3switch'] })])], null, { priv: true }),
    K('undebug', 'Disable debugging functions', [K('all', 'Disable all debugging', [], DBG('ospfadj', false))], null, { priv: true }),
    K('terminal', 'Set terminal line parameters', [K('length', 'Set number of lines on a screen', [P('NUM:0-512', 'Number of lines on screen (0 for no pausing)', [], function () { return ''; })]), K('monitor', 'Copy debug output to the current terminal line', [], function () { return ''; })]),
    K('reload', 'Halt and perform a cold restart', [], function () { return '% O reload não é simulado. Use "Reiniciar cenário" para voltar ao estado inicial do chamado.'; }, { priv: true }),
    K('exit', 'Exit from the EXEC', [], function (c) { c.cli.exitMode(); return ''; }),
    K('logout', 'Exit from the EXEC', [], function (c) { c.cli.exitMode(); return ''; }),
    K('end', 'Exit from configure mode', [], function (c) { c.cli.exitMode(); return ''; }, { hideInExec: true })
  ];
  /* comandos que existem no IOS mas não são simulados: mantêm as abreviações tão ambíguas quanto no equipamento real */
  ['connect:Open a terminal connection', 'send:Send a message to other tty lines', 'setup:Run the SETUP command facility', 'ssh:Open a secure shell client connection', 'telnet:Open a telnet connection'].forEach(function (x) {
    var p = x.split(':'); execCmds.push(K(p[0], p[1], [P('LINE', 'Argumentos', [], function () { return '% "' + p[0] + '" existe no IOS, mas não é simulado nesta Central.'; })], function () { return '% "' + p[0] + '" existe no IOS, mas não é simulado nesta Central.'; }, p[0] === 'setup' || p[0] === 'send' ? { priv: true } : null));
  });
  /* 'no debug all' */
  var noDebug = K('no', 'Negate a command or set its defaults', [K('debug', 'Disable debugging functions', [K('all', 'Disable all debugging', [], DBG('ospfadj', false))])], null, { priv: true });
  execCmds.push(noDebug);
  /* sobe-nível: 'enable' só no user */
  execCmds.forEach(function (n) { if (n.userOnly) n.k2 = 1; });

  /* ---------- configuração ---------- */
  function mk(neg) { return neg; }
  void mk;
  var NO = function (neg, a, b) { return neg ? a : b; };
  function setAddr(c, a) {
    var l = S.lenOfMask(a[1]); if (l === null || S.ip2n(a[0]) === null) return null;
    var out = '', n0 = S.netNum(a[0], l), ipn = S.ip2n(a[0]), bc = (n0 | (~S.ip2n(a[1]) >>> 0)) >>> 0;
    eachSel(c, function (i, n) {
      if ((c.dev.kind === 'switch' || c.dev.kind === 'l3switch') && !S.isSvi(n) && !S.isLoop(n)) { out = '% IP addresses may not be configured on L2 links.'; return; }
      if (l < 31 && (ipn === n0 || ipn === bc)) { out = 'Bad mask /' + l + ' for address ' + a[0]; return; }
      var ov = overlapMsg(c, n, a[0], a[1]); if (ov) { out = '% ' + S.n2ip(n0) + ' overlaps with ' + ov; return; }
      i.ip = { a: a[0], m: a[1] };
    });
    if (!out) c.chg(); return out;
  }
  function ifaceCmds(neg) {
    return [
      K('description', 'Interface specific description', [P('LINE', 'Up to 240 characters describing this interface', [], function (c, a) { eachSel(c, function (i) { i.desc = neg ? '' : a[0]; }); c.chg(); return ''; })], neg ? function (c) { eachSel(c, function (i) { i.desc = ''; }); c.chg(); return ''; } : null),
      K('shutdown', 'Shutdown the selected interface', [], function (c) { eachSel(c, function (i) { i.shutdown = !neg; }); c.chg(); return ''; }),
      K('ip', 'Interface Internet Protocol config commands', [
        K('address', 'Set the IP address of an interface', neg ? NEGARGS : [P('IP', 'IP address', [P('MASK', 'IP subnet mask', [], setAddr)])], neg ? function (c) { eachSel(c, function (i) { i.ip = null; }); c.chg(); return ''; } : null),
        K('mtu', 'Set IP Maximum Transmission Unit', neg ? NEGARGS : [P('NUM:68-9216', 'MTU (bytes)', [], function (c, a) { eachSel(c, function (i) { i.ipMtu = +a[0]; }); c.chg(); return ''; })], neg ? function (c) { eachSel(c, function (i) { i.ipMtu = null; }); c.chg(); return ''; } : null),
        K('ospf', 'OSPF interface commands', ospfIfCmds(neg), null, { k: ['router', 'l3switch'] })
      ]),
      K('mtu', 'Set the interface Maximum Transmission Unit (MTU)', neg ? NEGARGS : [P('NUM:64-9216', 'MTU size in bytes', [], function (c, a) { eachSel(c, function (i) { i.mtu = +a[0]; }); c.chg(); return ''; })], neg ? function (c) { eachSel(c, function (i) { i.mtu = 1500; }); c.chg(); return ''; } : null),
      K('switchport', 'Set switching mode characteristics', swCmds(neg), neg ? function () { return '% Este comando não é suportado nesta simulação.'; } : null, { k: ['switch', 'l3switch'] })
    ];
  }
  function ospfIfCmds(neg) {
    var set = function (field, parse) { return function (c, a) { eachSel(c, function (i) { i.ospf[field] = neg ? (field === 'mtuIgnore' ? false : null) : (parse ? parse(a[0]) : true); }); c.chg(); return ''; }; };
    var num = function (h, min, max, field) { return K(field.w, h, neg ? NEGARGS : [P('NUM:' + min + '-' + max, h, [], set(field.f, function (v) { return +v; }))], neg ? set(field.f) : null); };
    return [
      num('Time between HELLO packets', 1, 65535, { w: 'hello-interval', f: 'hello' }), num('Interval after which a neighbor is declared dead', 1, 65535, { w: 'dead-interval', f: 'dead' }),
      num('Interface cost', 1, 65535, { w: 'cost', f: 'cost' }), num('Router priority', 0, 255, { w: 'priority', f: 'prio' }),
      K('mtu-ignore', 'Ignores the MTU in DBD packets', [], set('mtuIgnore')),
      K('network', 'Network type', neg ? NEGARGS : [K('point-to-point', 'Specify OSPF point-to-point network', [], function (c) { eachSel(c, function (i) { i.ospf.net = 'POINT_TO_POINT'; }); c.chg(); return ''; }), K('broadcast', 'Specify OSPF broadcast multi-access network', [], function (c) { eachSel(c, function (i) { i.ospf.net = 'BROADCAST'; }); c.chg(); return ''; })], neg ? set('net') : null),
      P('NUM:1-65535', 'Process ID', [K('area', 'Set the OSPF area ID', [P('NUM:0-4294967295', 'OSPF area ID as a decimal value', [], function (c, a) { var rid = c.dev.cfg.ospf; if (!rid || rid.pid !== +a[0]) return '% OSPF: Process ' + a[0] + ' não existe. Crie com "router ospf ' + a[0] + '".'; eachSel(c, function (i) { i.ospf.pid = neg ? null : +a[0]; i.ospf.area = neg ? null : +a[1]; }); c.chg(); return ''; })])])
    ];
  }
  function swCmds(neg) {
    /* vIOS-L2 / Catalyst com suporte a ISL: tronco fixo exige escolher a encapsulação antes */
    var mode = function (m) { return K(m.w, m.h, [], function (c) {
      var bad = false; if (m.v === 'trunk') eachSel(c, function (i) { if (!i.sw.encap) bad = true; });
      if (bad) return 'Command rejected: An interface whose trunk encapsulation is "Auto" can not be configured to "trunk" mode.';
      eachSel(c, function (i) { i.sw.mode = m.v; }); c.chg(); return ''; }); };
    return [
      K('mode', 'Set trunking mode of the interface', neg ? NEGARGS : [mode({ w: 'access', h: 'Set trunking mode to ACCESS unconditionally', v: 'access' }), mode({ w: 'trunk', h: 'Set trunking mode to TRUNK unconditionally', v: 'trunk' }),
        K('dynamic', 'Set trunking mode to dynamically negotiate access or trunk mode', [mode({ w: 'auto', h: 'Set trunking mode dynamic negotiation parameter to AUTO', v: null }), mode({ w: 'desirable', h: 'Set trunking mode dynamic negotiation parameter to DESIRABLE', v: null })])], neg ? function (c) { eachSel(c, function (i) { i.sw.mode = null; }); c.chg(); return ''; } : null),
      K('access', 'Set access mode characteristics of the interface', [K('vlan', 'Set VLAN when interface is in access mode', neg ? NEGARGS : [P('NUM:1-4094', 'VLAN ID of the VLAN when this port is in access mode', [], function (c, a) {
        var out = ''; if (!c.dev.cfg.vlans[+a[0]]) { c.dev.cfg.vlans[+a[0]] = 'VLAN' + (('0000' + a[0]).slice(-4)); out = '% Access VLAN does not exist. Creating vlan ' + a[0]; }
        eachSel(c, function (i) { i.sw.access = +a[0]; }); c.chg(); return out; })], neg ? function (c) { eachSel(c, function (i) { i.sw.access = 1; }); c.chg(); return ''; } : null)]),
      K('trunk', 'Set trunking characteristics of the interface', [
        K('allowed', 'Set allowed VLAN characteristics when interface is in trunking mode', [K('vlan', 'Set allowed VLANs when interface is in trunking mode', neg ? NEGARGS : [
          P('VLANS', 'VLAN IDs of the allowed VLANs when this port is in trunking mode', [], function (c, a) { var L = parseVlans(a[0]); if (!L.length) return '% Invalid input'; eachSel(c, function (i) { i.sw.allowed = L; }); c.chg(); return ''; }),
          K('add', 'add VLANs to the current list', [P('VLANS', 'VLAN IDs of the allowed VLANs when this port is in trunking mode', [], function (c, a) { var L = parseVlans(a[0]); eachSel(c, function (i) { var cur = i.sw.allowed === 'all' ? null : i.sw.allowed; if (cur) i.sw.allowed = cur.concat(L).filter(function (v, k, r) { return r.indexOf(v) === k; }).sort(function (x, y) { return x - y; }); }); c.chg(); return ''; })]),
          K('remove', 'remove VLANs from the current list', [P('VLANS', 'VLAN IDs of disallowed VLANS when this port is in trunking mode', [], function (c, a) { var L = parseVlans(a[0]); eachSel(c, function (i) { var cur = i.sw.allowed === 'all' ? S.vlanList('1-4094') : i.sw.allowed; i.sw.allowed = cur.filter(function (v) { return L.indexOf(v) < 0; }); }); c.chg(); return ''; })]),
          K('except', 'all VLANs except the following', [P('VLANS', 'VLAN IDs of disallowed VLANS when this port is in trunking mode', [], function (c, a) { var L = parseVlans(a[0]); eachSel(c, function (i) { i.sw.allowed = S.vlanList('1-4094').filter(function (v) { return L.indexOf(v) < 0; }); }); c.chg(); return ''; })]),
          K('all', 'all VLANs', [], function (c) { eachSel(c, function (i) { i.sw.allowed = 'all'; }); c.chg(); return ''; }),
          K('none', 'no VLANs', [], function (c) { eachSel(c, function (i) { i.sw.allowed = []; }); c.chg(); return ''; })
        ], neg ? function (c) { eachSel(c, function (i) { i.sw.allowed = 'all'; }); c.chg(); return ''; } : null)]),
        K('native', 'Set trunking native characteristics when interface is in trunking mode', [K('vlan', 'Set native VLAN when interface is in trunking mode', neg ? NEGARGS : [P('NUM:1-4094', 'VLAN ID', [], function (c, a) { eachSel(c, function (i) { i.sw.native = +a[0]; }); c.chg(); return ''; })], neg ? function (c) { eachSel(c, function (i) { i.sw.native = 1; }); c.chg(); return ''; } : null)]),
        K('encapsulation', 'Set trunking encapsulation when interface is in trunking mode', neg ? NEGARGS : [K('dot1q', 'Interface uses only 802.1q trunking encapsulation when trunking', [], function (c) { eachSel(c, function (i) { i.sw.encap = 'dot1q'; }); c.chg(); return ''; })], neg ? function (c) { eachSel(c, function (i) { delete i.sw.encap; }); c.chg(); return ''; } : null)
      ]),
      K('nonegotiate', 'Device will not engage in negotiation protocol on this interface', [], function (c) { eachSel(c, function (i) { if (neg) delete i.sw.noneg; else i.sw.noneg = true; }); c.chg(); return ''; })
    ];
  }
  function ospfCmds(neg) {
    return [
      K('router-id', 'router-id for this OSPF process', neg ? NEGARGS : [P('IP', 'OSPF router-id in IP address format', [], function (c, a) { c.dev.cfg.ospf.rid = a[0]; c.chg(); return '% OSPF: Reload or use "clear ip ospf process" command, for this to take effect'; })], neg ? function (c) { c.dev.cfg.ospf.rid = null; c.chg(); return ''; } : null),
      K('network', 'Enable routing on an IP network', [P('IP', 'Network number', [P('WC', 'OSPF wild card bits', [K('area', 'Set the OSPF area ID', [P('NUM:0-4294967295', 'OSPF area ID as a decimal value', [], function (c, a) {
        var o = c.dev.cfg.ospf, key = a[0] + ' ' + a[1] + ' ' + (+a[2]); o.nets = o.nets.filter(function (n) { return (n.ip + ' ' + n.wc + ' ' + n.area) !== key; }); if (!neg) o.nets.push({ ip: a[0], wc: a[1], area: +a[2] }); c.chg(); return '';
      })])])])]),
      K('passive-interface', 'Suppress routing updates on an interface', [K('default', 'Suppress routing updates on all interfaces', [], function (c) { var o = c.dev.cfg.ospf; o.passiveAll = !neg; o.passive = []; c.chg(); return ''; }),
        P('IFACE', 'Interface', [], function (c, a) { var n = S.canonIf(a[0]), o = c.dev.cfg.ospf; if (!c.dev.cfg.ifaces[n]) return null; var on = neg ? o.passiveAll : !o.passiveAll; var has = o.passive.indexOf(n) >= 0; if (on && !has) o.passive.push(n); if (!on && has) o.passive = o.passive.filter(function (x) { return x !== n; }); c.chg(); return ''; })]),
      K('auto-cost', 'Calculate OSPF interface cost according to bandwidth', [K('reference-bandwidth', 'Use reference bandwidth method to assign OSPF cost', [P('NUM:1-4294967', 'The reference bandwidth in terms of Mbits per second', [], function () { return '% OSPF: Reference bandwidth não é alterável nesta simulação.'; })])]),
      K('log-adjacency-changes', 'Log changes in adjacency state', [], function () { return ''; })
    ];
  }
  function bgpCmds(neg) {
    var nbr = function (ipS, fn) { return function (c, a) { var b = c.dev.cfg.bgp; if (S.ip2n(a[0]) === null) return null; return fn(c, b, a); }; };
    return [
      K('bgp', 'BGP specific commands', [K('router-id', 'Override configured router identifier', neg ? NEGARGS : [P('IP', 'Manually configured router identifier', [], function (c, a) { c.dev.cfg.bgp.rid = a[0]; c.chg(); return ''; })], neg ? function (c) { c.dev.cfg.bgp.rid = null; c.chg(); return ''; } : null), K('log-neighbor-changes', 'Log neighbor up/down and reset reason', [], function () { return ''; })]),
      K('neighbor', 'Specify a neighbor router', [P('IP', 'Neighbor address', [
        K('remote-as', 'Specify a BGP neighbor', neg ? NEGARGS : [P('NUM:1-4294967295', 'AS of remote neighbor', [], nbr('', function (c, b, a) { if (b.nbrs[a[0]] && b.nbrs[a[0]].remote !== +a[1]) return '% Cannot change the remote-as of an existing neighbor. Use "no neighbor ' + a[0] + '" first.'; b.nbrs[a[0]] = b.nbrs[a[0]] || { remote: +a[1], nhs: false, desc: '', shutdown: false }; b.nbrs[a[0]].remote = +a[1]; c.chg(); return ''; }))], neg ? nbr('', function (c, b, a) { delete b.nbrs[a[0]]; c.chg(); return ''; }) : null),
        K('description', 'Neighbor specific description', [P('LINE', 'Up to 80 characters describing this neighbor', [], nbr('', function (c, b, a) { if (!b.nbrs[a[0]]) return '% Specify remote-as or peer-group commands first'; b.nbrs[a[0]].desc = neg ? '' : a[1]; c.chg(); return ''; }))]),
        K('next-hop-self', 'Disable the next hop calculation for this neighbor', [], nbr('', function (c, b, a) { if (!b.nbrs[a[0]]) return '% Specify remote-as or peer-group commands first'; b.nbrs[a[0]].nhs = !neg; c.chg(); return ''; })),
        K('shutdown', 'Administratively shut down this neighbor', [], nbr('', function (c, b, a) { if (!b.nbrs[a[0]]) return '% Specify remote-as or peer-group commands first'; b.nbrs[a[0]].shutdown = !neg; c.chg(); return ''; })),
        K('activate', 'Enable the Address Family for this Neighbor', [], nbr('', function (c, b, a) { if (!b.nbrs[a[0]]) return '% Specify remote-as or peer-group commands first'; return ''; }))
      ], neg ? nbr('', function (c, b, a) { delete b.nbrs[a[0]]; c.chg(); return ''; }) : null)]),
      K('network', 'Specify a network to announce via BGP', [P('IP', 'Network number', [K('mask', 'Network mask', [P('MASK', 'Network mask', [], function (c, a) { var b = c.dev.cfg.bgp; if (S.lenOfMask(a[1]) === null) return null; b.nets = b.nets.filter(function (n) { return !(n.ip === a[0] && n.mask === a[1]); }); if (!neg) b.nets.push({ ip: a[0], mask: a[1] }); c.chg(); return ''; })])])]),
      K('address-family', 'Enter Address Family command mode', neg ? NEGARGS : [K('ipv4', 'Address family', [K('unicast', 'Address Family modifier', [], function (c) { c.cli.push('bgpaf'); return ''; })], function (c) { c.cli.push('bgpaf'); return ''; })]),
      K('exit-address-family', 'Exit from Address Family configuration mode', [], function (c) { c.cli.exitMode(); return ''; }, { afOnly: true })
    ];
  }
  var configCmds = function (neg) {
    return [
      K('hostname', 'Set system\'s network name', neg ? NEGARGS : [P('WORD', 'This system\'s network name', [], function (c, a) { c.dev.cfg.hostname = a[0]; c.chg(); return ''; })], neg ? function (c) { c.dev.cfg.hostname = c.dev.kind === 'router' ? 'Router' : 'Switch'; c.chg(); return ''; } : null),
      K('interface', 'Select an interface to configure', neg ? NEGARGS : [K('range', 'interface range command', [P('LINE', 'Interface range', [], function (c, a) { var L = parseRange(a[0]); if (!L || L.some(function (n) { return !c.dev.cfg.ifaces[n]; })) return null; c.cli.push('if', L); return ''; })], null, { k: ['switch', 'l3switch'] }), P('IFACE', 'Interface', [], function (c, a) {
        var n = S.canonIf(a[0]), i = ifaceCheck(c, n, true); if (!i) return null; c.cli.push('if', [n]); if (S.isSvi(n) || S.isLoop(n)) c.chg(); return '';
      })], neg ? null : null),
      K('vlan', 'Configure VLAN parameters', neg ? [P('NUM:2-4094', 'ISL VLAN IDs 1-4094', [], function (c, a) { delete c.dev.cfg.vlans[+a[0]]; c.chg(); return ''; })] : [P('NUM:1-4094', 'ISL VLAN IDs 1-4094', [], function (c, a) { if (!c.dev.cfg.vlans[+a[0]]) { c.dev.cfg.vlans[+a[0]] = 'VLAN' + ('0000' + a[0]).slice(-4); c.chg(); } c.cli.push('vlan', [+a[0]]); return ''; })], null, { k: ['switch', 'l3switch'] }),
      K('router', 'Enable a routing process', neg ? [
        K('ospf', 'Open Shortest Path First (OSPF)', [P('NUM:1-65535', 'Process ID', [], function (c, a) { if (c.dev.cfg.ospf && c.dev.cfg.ospf.pid === +a[0]) { c.dev.cfg.ospf = null; c.chg(); } return ''; })]),
        K('bgp', 'Border Gateway Protocol (BGP)', [P('NUM:1-4294967295', 'AS number', [], function (c, a) { if (c.dev.cfg.bgp && c.dev.cfg.bgp.asn === +a[0]) { c.dev.cfg.bgp = null; c.chg(); } return ''; })])
      ] : [
        K('ospf', 'Open Shortest Path First (OSPF)', [P('NUM:1-65535', 'Process ID', [], function (c, a) { var cfg = c.dev.cfg; if (!cfg.ospf) { cfg.ospf = { pid: +a[0], rid: null, nets: [], passive: [], passiveAll: false }; c.chg(); } else if (cfg.ospf.pid !== +a[0]) return '% Esta simulação suporta um único processo OSPF por equipamento (já existe o processo ' + cfg.ospf.pid + ').'; c.cli.push('ospf'); return ''; })], null, { k: ['router', 'l3switch'] }),
        K('bgp', 'Border Gateway Protocol (BGP)', [P('NUM:1-4294967295', 'AS number', [], function (c, a) { var cfg = c.dev.cfg; if (!cfg.bgp) { cfg.bgp = { asn: +a[0], rid: null, nbrs: {}, nets: [] }; c.chg(); } else if (cfg.bgp.asn !== +a[0]) return 'BGP is already running; AS is ' + cfg.bgp.asn; c.cli.push('bgp'); return ''; })], null, { k: ['router', 'l3switch'] })]),
      K('ip', 'Global IP configuration subcommands', [
        K('route', 'Establish static routes', [P('IP', 'Destination prefix', [P('MASK', 'Destination prefix mask', [K('Null0', 'Null interface', [], function (c, a) { return staticRoute(c, a, true, neg); }), P('IP', 'Forwarding router\'s address', [], function (c, a) { return staticRoute(c, a, false, neg); })])])], null, { k: ['router', 'l3switch'] }),
        K('default-gateway', 'Specify default gateway (if not routing IP)', [P('IP', 'IP address of default gateway', [], function (c, a) { c.dev.cfg.defaultGw = neg ? null : a[0]; c.chg(); return ''; })], null, { k: ['switch'] }),
        K('routing', 'Enable IP routing', [], function (c) { c.dev.cfg.ipRouting = !neg; c.chg(); return ''; }, { k: ['l3switch'] }),
        K('domain-lookup', 'Enable IP Domain Name System hostname translation', [], function () { return ''; }),
        K('domain-name', 'Define the default domain name', [P('WORD', 'Default domain name', [], function () { return ''; })])
      ]),
      K('service', 'Modify use of network based services', [P('LINE', 'Opções', [], function () { return ''; })]),
      K('logging', 'Modify message logging facilities', [P('LINE', 'Opções', [], function () { return ''; })]),
      K('line', 'Configure a terminal line', [P('LINE', 'Linha', [], function (c) { c.cli.push('line'); return ''; })]),
      K('do', 'To run exec commands in config mode', [P('LINE', 'Comando exec', [], function (c, a) { return c.cli.runExec(a[0]); })], null, { notNeg: true })
    ];
  };
  function staticRoute(c, a, null0, neg) {
    var l = S.lenOfMask(a[1]); if (l === null) return null; var cfg = c.dev.cfg, key = function (s) { return s.ip + '/' + s.len + '|' + (s.null0 ? 'Null0' : s.nh); };
    var st = { ip: S.n2ip(S.netNum(a[0], l)), len: l, nh: null0 ? null : a[2], null0: !!null0 }; if (!null0 && S.ip2n(a[2]) === null) return null;
    cfg.statics = cfg.statics.filter(function (s) { return key(s) !== key(st); }); if (!neg) cfg.statics.push(st); c.chg(); return '';
  }
  function modeTree(mode, kind) {
    var common = [K('exit', 'Exit from current mode', [], function (c) { c.cli.exitMode(); return ''; }), K('end', 'Exit from configure mode', [], function (c) { c.cli.exitAll(); return ''; }), K('do', 'To run exec commands in config mode', [P('LINE', 'Comando exec', [], function (c, a) { return c.cli.runExec(a[0]); })])];
    var no = function (list) { return K('no', 'Negate a command or set its defaults', list); };
    if (mode === 'config') { var cc = configCmds(false).filter(function (n) { return n.w !== 'do'; }), cn = configCmds(true).filter(function (n) { return !n.notNeg && n.w !== 'do'; }); return cc.concat([no(cn)], common); }
    if (mode === 'if') return ifaceCmds(false).concat([no(ifaceCmds(true))], common);
    if (mode === 'ospf') return ospfCmds(false).concat([no(ospfCmds(true))], common);
    if (mode === 'bgp' || mode === 'bgpaf') return bgpCmds(false).filter(function (n) { return mode === 'bgpaf' || !n.afOnly; }).concat([no(bgpCmds(true).filter(function (n) { return n.w !== 'address-family' && !n.afOnly; }))], common);
    if (mode === 'vlan') return [K('name', 'Ascii name of the VLAN', [P('WORD', 'The ascii name for the VLAN', [], function (c, a) { c.dev.cfg.vlans[c.cli.sel[0]] = a[0]; c.chg(); return ''; })])].concat(common);
    if (mode === 'line') return [P('LINE', 'Opções', [], function () { return ''; })].concat(common);
    return [];
  }
  var TREES = {};
  function treeFor(mode) { return TREES[mode] || (TREES[mode] = mode === 'exec' ? execCmds : modeTree(mode)); }

  /* ---------- terminal ---------- */
  function applyFilter(text, spec) {
    var m = /^([a-z]+)\s+(.*)$/i.exec(spec.trim()); if (!m) return null;
    var kinds = ['include', 'exclude', 'begin', 'section', 'count'].filter(function (k) { return k.indexOf(m[1].toLowerCase()) === 0; }); if (kinds.length !== 1) return null;
    var re; try { re = new RegExp(m[2]); } catch (e) { re = new RegExp(m[2].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); }
    var lines = text.split('\n'), kind = kinds[0];
    if (kind === 'include') return lines.filter(function (l) { return re.test(l); }).join('\n');
    if (kind === 'exclude') return lines.filter(function (l) { return !re.test(l); }).join('\n');
    if (kind === 'begin') { var k = lines.findIndex(function (l) { return re.test(l); }); return k < 0 ? '' : lines.slice(k).join('\n'); }
    if (kind === 'count') return 'Number of lines which match regexp = ' + lines.filter(function (l) { return re.test(l); }).length;
    var out = [], on = false; lines.forEach(function (l) { if (/^\S/.test(l)) { on = re.test(l); } if (on || (/^\s/.test(l) && on)) out.push(l); }); return out.join('\n');
  }
  var MODEPROMPT = { exec: '', config: '(config)', if: '(config-if)', ospf: '(config-router)', bgp: '(config-router)', bgpaf: '(config-router-af)', vlan: '(config-vlan)', line: '(config-line)' };

  function create(lab, id) {
    var dev = lab.devices[id];
    if (dev.kind === 'host') return createHost(lab, id);
    var cli = { lab: lab, id: id, dev: dev, level: 'user', stack: [{ mode: 'exec' }], sel: null, history: [], mark: lab.seq - 1, changedSince: false };
    cli.top = function () { return cli.stack[cli.stack.length - 1]; };
    cli.mode = function () { return cli.top().mode; };
    cli.push = function (m, sel) { cli.stack.push({ mode: m, sel: sel || null }); cli.sel = sel || null; };
    cli.exitMode = function () {
      if (cli.stack.length > 1) { cli.stack.pop(); var t = cli.top(); cli.sel = t.sel || null; if (cli.stack.length === 1 && cli.cfgDirty) { S.addLog(lab, id, '%SYS-5-CONFIG_I: Configured from console by console'); cli.cfgDirty = false; } return; }
      if (cli.level === 'priv') cli.level = 'user';
    };
    cli.exitAll = function () { while (cli.stack.length > 1) cli.exitMode(); };
    cli.prompt = function () { var m = cli.mode(), h = dev.cfg.hostname; if (m === 'exec') return h + (cli.level === 'user' ? '>' : '#'); return h + MODEPROMPT[m] + '#'; };
    cli.chg = null;
    cli.runExec = function (line) { var saveStack = cli.stack, saveLevel = cli.level, lv = cli.level; cli.level = 'priv'; cli.stack = [{ mode: 'exec' }]; var r = runLine(cli, line, true); cli.stack = saveStack; cli.level = lv; void saveLevel; return r.out; };
    cli.exec = function (line) { return execLine(cli, line); };
    cli.help = function (line) { return helpFor(cli, line); };
    cli.complete = function (line) { return completeFor(cli, line); };
    return cli;
  }

  function newCtx(cli) {
    var ctx = { lab: cli.lab, id: cli.id, dev: cli.dev, cli: cli, dt: 1, act: null, changed: false, scope: '' };
    ctx.chg = function () { ctx.changed = true; };
    ctx.rest = null; return ctx;
  }
  function errText(cli, line, err) {
    var p = cli.prompt();
    if (err.type === 'ambiguous') return '% Ambiguous command:  "' + err.text + '"';
    return new Array(p.length + err.pos + 1).join(' ') + '^\n% Invalid input detected at \'^\' marker.';
  }
  function runLine(cli, line, nested) {
    var ctx = newCtx(cli), pipeAt = line.indexOf('|'), spec = null;
    if (pipeAt >= 0) { spec = line.slice(pipeAt + 1); line = line.slice(0, pipeAt); }
    var tokens = tokenize(line); if (!tokens.length) return { out: '', ctx: ctx };
    if (tokens[0].s.charAt(0) === '!') return { out: '', ctx: ctx }; /* comentário do IOS (linhas "!" de um running-config colado) */
    ctx.rest = function (at) { return line.slice(at).trim(); };
    var tree = treeFor(cli.mode()), r = walk(tree, tokens, ctx, 0);
    /* no modo config, comandos do exec acessíveis só via 'do'; em modos de interface, 'interface' etc. também valem (IOS permite) */
    if (r.err && (cli.mode() === 'if' || cli.mode() === 'ospf' || cli.mode() === 'bgp' || cli.mode() === 'bgpaf' || cli.mode() === 'vlan' || cli.mode() === 'line')) {
      var r2 = walk(treeFor('config'), tokens, ctx, 0); if (!r2.err && r2.node && ['interface', 'router', 'vlan', 'hostname', 'ip', 'service', 'logging', 'line'].indexOf(r2.canon.split(' ')[0]) >= 0) { r = r2; ctx.viaConfig = true; while (cli.mode() !== 'config') cli.exitMode(); }
    }
    if (r.err) { return { out: errText(cli, line, r.err), ctx: ctx, error: true }; }
    var node = r.node;
    if (!node.run) {
      var ch = node.n.filter(function (n) { return visible(n, ctx); });
      return { out: '% Incomplete command.', ctx: ctx, error: true, incomplete: !!ch.length };
    }
    if (cli.mode() === 'exec' && cli.level === 'user' && node.priv) return { out: errText(cli, line, { pos: tokens[0].at, type: 'invalid' }), ctx: ctx, error: true };
    ctx.scope = cli.mode() === 'if' ? 'interface ' + (cli.sel || []).join(',') : cli.mode() === 'ospf' ? 'router ospf' : cli.mode() === 'bgp' || cli.mode() === 'bgpaf' ? 'router bgp' : cli.mode() === 'vlan' ? 'vlan ' + (cli.sel || [''])[0] : cli.mode() === 'config' ? 'global' : '';
    var out = node.run(ctx, r.args);
    if (out === null) { return { out: errText(cli, line, { pos: tokens[Math.max(0, tokens.length - 1)].at, type: 'invalid' }), ctx: ctx, error: true }; }
    if (out === undefined) out = '';
    if (spec !== null && out) { var f = applyFilter(out, spec); if (f === null) return { out: errText(cli, line, { pos: line.length + 1, type: 'invalid' }), ctx: ctx, error: true }; out = f; }
    var canon = r.canon; if (ctx.viaConfig) ctx.scope = 'global';
    void nested; return { out: out, ctx: ctx, canon: canon };
  }
  function execLine(cli, line) {
    var lab = cli.lab, id = cli.id, raw = line;
    var res = { cmd: raw, prompt: cli.prompt(), out: '', changed: false, mode: cli.mode(), dt: 1, canon: '', scope: '', act: null, error: false, async: [] };
    if (!/\S/.test(raw)) { res.nextPrompt = cli.prompt(); return res; }
    if (/\?\s*$/.test(raw)) { res.out = helpFor(cli, raw); res.help = true; res.nextPrompt = cli.prompt(); return res; }
    cli.history.push(raw.trim()); if (cli.history.length > 100) cli.history.shift();
    var r = runLine(cli, raw, false), ctx = r.ctx;
    if (/\?\s*$/.test(raw) && !r.canon) { }
    res.out = r.out; res.error = !!r.error; res.canon = r.canon || ''; res.scope = ctx.scope; res.act = ctx.act; res.changed = ctx.changed; res.dt = ctx.dt || 1;
    if (ctx.changed) cli.cfgDirty = true;
    if (ctx.changed) S.refresh(lab, false);
    S.advance(lab, res.dt);
    var fresh = lab.logs.filter(function (l) { return l.dev === id && l.n > cli.mark && l.t <= lab.clock; }).sort(function (a, b) { return a.t - b.t || a.n - b.n; });
    if (fresh.length) { cli.mark = Math.max.apply(null, fresh.map(function (l) { return l.n; })); }
    fresh.forEach(function (l) { res.async.push(S.stamp(lab, l.t) + ': ' + l.text); });
    res.nextPrompt = cli.prompt(); res.mode = cli.mode();
    return res;
  }
  function helpFor(cli, line) {
    var ctx = newCtx(cli), body = line.replace(/\?\s*$/, ''), spaced = /\s$/.test(body) || body === '';
    var tokens = tokenize(body), tree = treeFor(cli.mode());
    var toks = spaced ? tokens : tokens.slice(0, -1), last = spaced ? null : tokens[tokens.length - 1];
    var r = walk(tree, toks, ctx, 0);
    if (r.err) return errText(cli, line, r.err);
    var list = r.node ? r.node.n : tree;
    if (!toks.length && cli.mode() !== 'exec') list = tree;
    if (last) { var vis = list.filter(function (n) { return visible(n, ctx) && n.w && n.w.toLowerCase().indexOf(last.s.toLowerCase()) === 0; }); return vis.length ? vis.map(function (n) { return n.w; }).sort().join('  ') : '% Unrecognized command'; }
    var rows = listHelp(list, ctx), cr = r.node ? !!r.node.run : false; if (!rows.length && !cr) return '% Unrecognized command';
    return fmtHelp(rows, cr);
  }
  function completeFor(cli, line) {
    var ctx = newCtx(cli), tokens = tokenize(line); if (!tokens.length || /\s$/.test(line)) return line;
    var toks = tokens.slice(0, -1), last = tokens[tokens.length - 1], r = walk(treeFor(cli.mode()), toks, ctx, 0); if (r.err) return line;
    var list = (toks.length ? (r.node ? r.node.n : []) : treeFor(cli.mode())).filter(function (n) { return visible(n, ctx) && n.w && n.w.toLowerCase().indexOf(last.s.toLowerCase()) === 0; });
    if (list.length !== 1) return line; return line.slice(0, last.at) + list[0].w + ' ';
  }

  /* ---------- terminal de host (Linux) ---------- */
  function createHost(lab, id) {
    var dev = lab.devices[id], cli = { lab: lab, id: id, dev: dev, host: true, history: [], mark: lab.seq - 1 };
    cli.prompt = function () { return 'usuario@' + dev.cfg.hostname + ':~$'; };
    cli.help = function () { return 'Comandos: ping [-c N] [-s TAM] IP | traceroute [-n] IP | ip addr | ip route | help'; };
    cli.complete = function (l) { return l; };
    cli.exec = function (line) {
      var res = { cmd: line, prompt: cli.prompt(), out: '', changed: false, dt: 1, canon: '', scope: '', act: null, error: false, async: [] }, t = line.trim().split(/\s+/);
      if (!t[0]) { res.nextPrompt = cli.prompt(); return res; }
      cli.history.push(line.trim()); res.canon = t.join(' ');
      var iface = dev.cfg.order[0], ifc = dev.cfg.ifaces[iface], st = lab.D.ifs[id][iface];
      if (t[0] === 'ping') {
        var cnt = 4, size = 56, ip = null; for (var i = 1; i < t.length; i++) { if (t[i] === '-c') cnt = Math.max(1, Math.min(10, +t[++i] || 4)); else if (t[i] === '-s') size = +t[++i] || 56; else ip = t[i]; }
        if (!ip || S.ip2n(ip) === null) res.out = 'ping: ' + (ip || '') + ': Name or service not known'; else res.out = hostPing(lab, id, ip, cnt, size, res);
      } else if (t[0] === 'traceroute' || t[0] === 'tracepath') {
        var d2 = null; for (var j = 1; j < t.length; j++) { if (/^-[mqwfp]$/.test(t[j])) j++; else if (t[j].charAt(0) !== '-') d2 = t[j]; } /* opções comuns são aceitas e ignoradas */
        if (!d2 || S.ip2n(d2) === null) res.out = 'traceroute: unknown host ' + (d2 || ''); else res.out = hostTrace(lab, id, d2, res);
      } else if (t[0] === 'ip' && /^a(ddr)?$/.test(t[1] || '')) {
        res.out = '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536\n    inet 127.0.0.1/8 scope host lo\n2: eth0: <BROADCAST,MULTICAST,' + (st.proto === 'up' ? 'UP,LOWER_UP' : 'NO-CARRIER') + '> mtu ' + ifc.mtu + ' state ' + (st.proto === 'up' ? 'UP' : 'DOWN') + '\n    link/ether ' + S.macOf(id, iface).replace(/\./g, '').replace(/(..)(?=.)/g, '$1:') + ' brd ff:ff:ff:ff:ff:ff' + (ifc.ip ? '\n    inet ' + ifc.ip.a + '/' + S.lenOfMask(ifc.ip.m) + ' brd ' + S.n2ip((S.netNum(ifc.ip.a, S.lenOfMask(ifc.ip.m)) | (~S.ip2n(ifc.ip.m) >>> 0)) >>> 0) + ' scope global eth0' : '');
      } else if (t[0] === 'ip' && /^(a(ddr)?|r(oute)?)$/.test(t[1] || '') && /^(add|del|delete|change|replace|flush|append)$/.test(t[2] || '')) {
        res.out = 'RTNETLINK answers: Operation not permitted'; res.error = true; /* usuário comum; a Central não simula mudanças nas estações */
      } else if (t[0] === 'ip' && /^r(oute)?$/.test(t[1] || '')) {
        res.out = (dev.cfg.defaultGw ? 'default via ' + dev.cfg.defaultGw + ' dev eth0\n' : '') + (ifc.ip ? S.n2ip(S.netNum(ifc.ip.a, S.lenOfMask(ifc.ip.m))) + '/' + S.lenOfMask(ifc.ip.m) + ' dev eth0 proto kernel scope link src ' + ifc.ip.a : '');
      } else if (t[0] === 'help') res.out = cli.help();
      else { res.out = t[0] + ': comando não encontrado (terminal de host simplificado: ping, traceroute, ip addr, ip route)'; res.error = true; }
      S.advance(lab, res.dt);
      var fresh = lab.logs.filter(function (l) { return l.dev === id && l.n > cli.mark && l.t <= lab.clock; }); if (fresh.length) cli.mark = Math.max.apply(null, fresh.map(function (l) { return l.n; }));
      res.nextPrompt = cli.prompt(); return res;
    };
    return cli;
  }
  function hostPing(lab, id, ip, cnt, size, res) {
    var fwd = S.trace(lab, id, ip, { size: size }), out = ['PING ' + ip + ' (' + ip + ') ' + size + '(' + (size + 28) + ') bytes of data.'], ok = 0, myIp = lab.devices[id].cfg.ifaces[lab.devices[id].cfg.order[0]].ip;
    if (S.owns(lab, lab.D, id, ip)) fwd = { status: 'delivered', hops: [], at: id, srcIp: ip };
    var back = fwd.status === 'delivered' && fwd.srcIp && fwd.at !== id ? S.trace(lab, fwd.at, fwd.srcIp, { srcIp: ip }) : { status: 'delivered' };
    var good = fwd.status === 'delivered' && back.status === 'delivered', hops = fwd.hops.length;
    for (var i = 1; i <= cnt; i++) {
      if (good) { ok++; out.push((size + 8) + ' bytes from ' + ip + ': icmp_seq=' + i + ' ttl=' + (64 - hops) + ' time=' + (hops * 1.6 + 0.4 + (i % 3) * 0.2).toFixed(2) + ' ms'); }
      else if (fwd.status === 'noroute-local') { out.push('ping: connect: Network is unreachable'); break; }
      else if (fwd.status === 'arpfail') out.push('From ' + (myIp ? myIp.a : '?') + ' icmp_seq=' + i + ' Destination Host Unreachable');
      else if (fwd.status === 'unreach') out.push('From ' + (fwd.hops.length ? fwd.hops[fwd.hops.length - 1].ip : '?') + ' icmp_seq=' + i + ' Destination Net Unreachable');
    }
    out.push('', '--- ' + ip + ' ping statistics ---', cnt + ' packets transmitted, ' + ok + ' received, ' + Math.round((cnt - ok) * 100 / cnt) + '% packet loss, time ' + ((cnt - 1) * 1000 + 6) + 'ms');
    if (ok) out.push('rtt min/avg/max/mdev = ' + (hops * 1.6 + 0.4).toFixed(3) + '/' + (hops * 1.6 + 0.6).toFixed(3) + '/' + (hops * 1.6 + 0.8).toFixed(3) + '/0.141 ms');
    res.dt = good ? cnt : cnt * 2; res.act = { kind: 'ping', target: ip, ok: good }; return out.join('\n');
  }
  function hostTrace(lab, id, ip, res) {
    var fwd = S.trace(lab, id, ip, {}), out = ['traceroute to ' + ip + ' (' + ip + '), 30 hops max, 60 byte packets'];
    if (fwd.status === 'noroute-local') { res.dt = 1; res.act = { kind: 'traceroute', target: ip, ok: false }; return 'connect: Network is unreachable'; }
    var un = fwd.status === 'unreach';
    fwd.hops.forEach(function (h, k) { var x = un && k === fwd.hops.length - 1 ? ' !N' : ''; out.push(V.lpad(k + 1, 2) + '  ' + h.ip + ' (' + h.ip + ')  ' + (1.1 + k * 0.9).toFixed(3) + ' ms' + x + '  ' + (1.3 + k * 0.9).toFixed(3) + ' ms' + x + '  ' + (1.6 + k * 0.9).toFixed(3) + ' ms' + x); });
    var ok = fwd.status === 'delivered' && (fwd.at === id || S.trace(lab, fwd.at, fwd.srcIp, { srcIp: ip }).status === 'delivered');
    if (!ok && !un) { var n = fwd.hops.length; for (var k = n + 1; k <= n + 3; k++) out.push(V.lpad(k, 2) + '  * * *'); out.push('(a simulação interrompe após 3 saltos sem resposta)'); }
    res.dt = ok ? 4 : 12; res.act = { kind: 'traceroute', target: ip, ok: ok }; return out.join('\n');
  }

  /* ---------- carga de configuração (usada pelos cenários) ---------- */
  function applyConfig(lab, id, text) {
    var cli = create(lab, id); if (cli.host) return [];
    cli.level = 'priv'; cli.stack = [{ mode: 'exec' }]; cli.stack.push({ mode: 'config' }); var errs = [];
    text.split('\n').forEach(function (raw) {
      var l = raw.replace(/\s+$/, ''); if (!l.trim() || /^\s*!/.test(l)) return;
      var ctx = newCtx(cli);
      if (!/^\s/.test(l) && cli.mode() !== 'config') { while (cli.mode() !== 'config') cli.exitMode(); }
      var r = runLine(cli, l.trim(), false); if (r.error) errs.push(id + ': ' + l.trim() + ' -> ' + r.out.split('\n').pop()); void ctx;
    });
    return errs;
  }

  return { create: create, applyConfig: applyConfig, walk: walk, tokenize: tokenize, treeFor: treeFor };
});
