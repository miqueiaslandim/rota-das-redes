/* Rota das Redes — saídas dos comandos show/ping/traceroute da Central de Operações.
   Cada função lê o estado derivado (lab.D) e a configuração; nada aqui é texto fixo independente do cenário.
   Formatos seguem a documentação Cisco (ver REFERENCIAS em sim-incidents.js). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim-core.js'));
  else { root.RR = root.RR || {}; root.RR.SimShow = factory(root.RR.Sim); }
})(typeof self !== 'undefined' ? self : this, function (S) {
  'use strict';
  var pad = function (s, n) { s = String(s); while (s.length < n) s += ' '; return s; };
  var lpad = function (s, n) { s = String(s); while (s.length < n) s = ' ' + s; return s; };
  var dev = function (lab, id) { return lab.devices[id]; };
  var isSw = function (d) { return d.kind === 'switch' || d.kind === 'l3switch'; };
  function hms(sec) { return S.uptime(sec); }
  /* idade de rota como no IOS: hh:mm:ss abaixo de 1 dia, depois XdYYh e, acima de 1 semana, XwYd */
  function rtAge(sec) { sec = Math.max(0, Math.floor(sec)); if (sec < 86400) return S.uptime(sec); var d = Math.floor(sec / 86400); if (d < 7) { var h = Math.floor(sec % 86400 / 3600); return d + 'd' + (h < 10 ? '0' : '') + h + 'h'; } return Math.floor(d / 7) + 'w' + (d % 7) + 'd'; }
  function routeAgeOf(lab, r, pf) { return typeof r.since === 'number' ? rtAge(lab.clock - r.since) : hms(Math.max(5, lab.clock + 120 + (S.ifHash(pf) % 600))); }
  function updown(sec) { sec = Math.max(0, Math.floor(sec)); if (sec >= 86400) { var d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600); return d + 'd' + (h < 10 ? '0' : '') + h + 'h'; } return S.uptime(sec); }
  function ifOrder(d) {
    var lo = d.cfg.order.filter(S.isLoop), vl = d.cfg.order.filter(S.isSvi), ph = d.cfg.order.filter(function (n) { return !S.isLoop(n) && !S.isSvi(n); });
    return lo.concat(ph).concat(vl);
  }
  function maskPfx(i) { return i.ip ? i.ip.a + '/' + S.lenOfMask(i.ip.m) : null; }

  /* ---------- running-config ---------- */
  function runningText(lab, id, cfgOverride) {
    var d = dev(lab, id), c = cfgOverride || d.cfg, L = [];
    L.push('!', 'version 15.9', 'service timestamps debug datetime msec', 'service timestamps log datetime msec', 'no service password-encryption', '!', 'hostname ' + c.hostname, '!');
    if (c.ipRouting && d.kind === 'l3switch') L.push('ip routing', '!');
    if (isSw(d) || d.kind === 'l3switch') Object.keys(c.vlans).map(Number).sort(function (a, b) { return a - b; }).forEach(function (v) { if (v === 1) return; L.push('vlan ' + v, ' name ' + c.vlans[v], '!'); });
    var ord = c.order.filter(S.isLoop).concat(c.order.filter(function (n) { return !S.isLoop(n) && !S.isSvi(n); })).concat(c.order.filter(S.isSvi));
    ord.forEach(function (n) { L.push.apply(L, ifaceLines(d, c, n)); L.push('!'); });
    if (c.ospf) {
      L.push('router ospf ' + c.ospf.pid); if (c.ospf.rid) L.push(' router-id ' + c.ospf.rid);
      if (c.ospf.passiveAll) { L.push(' passive-interface default'); c.ospf.passive.forEach(function (n) { L.push(' no passive-interface ' + n); }); }
      else c.ospf.passive.forEach(function (n) { L.push(' passive-interface ' + n); });
      c.ospf.nets.forEach(function (nt) { L.push(' network ' + nt.ip + ' ' + nt.wc + ' area ' + nt.area); }); L.push('!');
    }
    if (c.bgp) {
      /* IOS 15.x com "bgp default ipv4-unicast" (padrão): formato plano, sem bloco address-family; network antes dos vizinhos,
         vizinhos em ordem crescente de endereço */
      var b = c.bgp, ks = Object.keys(b.nbrs).sort(function (x, y) { return S.ip2n(x) - S.ip2n(y); }); L.push('router bgp ' + b.asn); if (b.rid) L.push(' bgp router-id ' + b.rid); L.push(' bgp log-neighbor-changes');
      b.nets.forEach(function (nt) { L.push(' network ' + nt.ip + ' mask ' + nt.mask); });
      ks.forEach(function (k) { var nb = b.nbrs[k]; L.push(' neighbor ' + k + ' remote-as ' + nb.remote); if (nb.desc) L.push(' neighbor ' + k + ' description ' + nb.desc); if (nb.shutdown) L.push(' neighbor ' + k + ' shutdown'); if (nb.nhs) L.push(' neighbor ' + k + ' next-hop-self'); });
      L.push('!');
    }
    c.statics.forEach(function (st) { L.push('ip route ' + st.ip + ' ' + S.maskOfLen(st.len) + ' ' + (st.null0 ? 'Null0' : st.nh)); }); if (c.statics.length) L.push('!');
    if (c.defaultGw && d.kind === 'switch') L.push('ip default-gateway ' + c.defaultGw, '!');
    L.push('end');
    return L;
  }
  function ifaceLines(d, c, n) {
    var i = c.ifaces[n], L = ['interface ' + n];
    if (i.desc) L.push(' description ' + i.desc);
    if (i.ip) L.push(' ip address ' + i.ip.a + ' ' + i.ip.m); else if (!isSw(d) || S.isSvi(n)) L.push(' no ip address');
    if (i.mtu !== 1500) L.push(' mtu ' + i.mtu);
    if (i.ipMtu) L.push(' ip mtu ' + i.ipMtu);
    var o = i.ospf;
    if (o.pid !== null && o.area !== null) L.push(' ip ospf ' + o.pid + ' area ' + o.area);
    if (o.net) L.push(' ip ospf network ' + (o.net === 'POINT_TO_POINT' ? 'point-to-point' : 'broadcast'));
    if (o.hello) L.push(' ip ospf hello-interval ' + o.hello);
    if (o.dead) L.push(' ip ospf dead-interval ' + o.dead);
    if (o.cost !== null) L.push(' ip ospf cost ' + o.cost);
    if (o.prio !== null) L.push(' ip ospf priority ' + o.prio);
    if (o.mtuIgnore) L.push(' ip ospf mtu-ignore');
    if (isSw(d) && !S.isSvi(n) && !S.isLoop(n)) {
      var s = i.sw;
      if (s.encap) L.push(' switchport trunk encapsulation ' + s.encap);
      if (s.mode === 'trunk') { if (s.native !== 1) L.push(' switchport trunk native vlan ' + s.native); if (s.allowed !== 'all') L.push(' switchport trunk allowed vlan ' + S.vlanRanges(s.allowed)); L.push(' switchport mode trunk'); if (s.noneg) L.push(' switchport nonegotiate'); }
      else if (s.mode === 'access') { if (s.access !== 1) L.push(' switchport access vlan ' + s.access); L.push(' switchport mode access'); }
    }
    if (i.shutdown) L.push(' shutdown');
    return L;
  }
  function showRunning(lab, id, sub) {
    var d = dev(lab, id), L = runningText(lab, id);
    if (sub && sub.iface) {
      var m = ['Building configuration...', '', 'Current configuration : ' + (ifaceLines(d, d.cfg, sub.iface).join('\n').length + 8) + ' bytes'].concat(ifaceLines(d, d.cfg, sub.iface), ['end']);
      return m.join('\n');
    }
    var body = L.join('\n');
    return 'Building configuration...\n\nCurrent configuration : ' + body.length + ' bytes\n' + body;
  }
  function showStartup(lab, id) {
    var d = dev(lab, id); if (!d.startup) return 'startup-config is not present';
    var body = runningText(lab, id, d.startup).join('\n');
    return 'Using ' + body.length + ' out of 262144 bytes\n' + body;
  }

  /* ---------- interfaces ---------- */
  function showIpIntBrief(lab, id) {
    var d = dev(lab, id), D = lab.D, L = ['Interface                  IP-Address      OK? Method Status                Protocol'];
    ifOrder(d).forEach(function (n) {
      var i = d.cfg.ifaces[n], s = D.ifs[id][n];
      if (isSw(d) && !S.isSvi(n) && !S.isLoop(n) && d.kind !== 'l3switch') { /* portas de switch L2 também aparecem, sem IP */ }
      L.push(pad(n, 27) + pad(i.ip ? i.ip.a : 'unassigned', 16) + 'YES ' + pad(i.ip ? 'manual' : 'unset', 7) + pad(s.line, 22) + s.proto);
    });
    return L.join('\n');
  }
  function counters(lab, id, n) { var h = S.ifHash(id + n); return { inP: 18000 + (h % 5000) + Math.floor(lab.clock * 3), outP: 16000 + (h % 4000) + Math.floor(lab.clock * 3) }; }
  function showInterface(lab, id, n) {
    var d = dev(lab, id), i = d.cfg.ifaces[n], s = lab.D.ifs[id][n], L = [], mac = S.macOf(id, n), c = counters(lab, id, n);
    var head = n + ' is ' + s.line + ', line protocol is ' + s.proto + ' ';
    L.push(head);
    if (S.isLoop(n)) { L.push('  Hardware is Loopback'); }
    else if (S.isSvi(n)) { L.push('  Hardware is EtherSVI, address is ' + mac + ' (bia ' + mac + ')'); }
    else L.push('  Hardware is iGbE, address is ' + mac + ' (bia ' + mac + ')');
    if (i.desc) L.push('  Description: ' + i.desc);
    L.push(i.ip ? '  Internet address is ' + maskPfx(i) : '  Internet protocol processing disabled');
    L.push('  MTU ' + i.mtu + ' bytes, BW ' + i.bw + ' Kbit/sec, DLY ' + (i.bw >= 1000000 ? 10 : 100) + ' usec, ', '     reliability 255/255, txload 1/255, rxload 1/255');
    L.push('  Encapsulation ' + (S.isLoop(n) ? 'LOOPBACK' : 'ARPA') + ', loopback not set');
    if (!S.isLoop(n) && !S.isSvi(n)) { L.push('  Keepalive set (10 sec)'); L.push('  Full Duplex, ' + (i.bw >= 1000000 ? '1000Mbps' : '100Mbps') + ', link type is auto, media type is RJ45'); L.push('  ARP type: ARPA, ARP Timeout 04:00:00'); }
    var up = s.proto === 'up';
    if (up) { L.push('  Last input 00:00:0' + (S.ifHash(id + n) % 9) + ', output 00:00:00, output hang never'); L.push('  Last clearing of "show interface" counters never'); L.push('  Input queue: 0/75/0/0 (size/max/drops/flushes); Total output drops: 0'); L.push('  Queueing strategy: fifo', '  Output queue: 0/40 (size/max)', '  5 minute input rate 1000 bits/sec, 1 packets/sec', '  5 minute output rate 1000 bits/sec, 1 packets/sec');
      L.push('     ' + c.inP + ' packets input, ' + (c.inP * 96) + ' bytes, 0 no buffer', '     Received 0 broadcasts (0 IP multicasts)', '     0 runts, 0 giants, 0 throttles', '     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored', '     0 watchdog, 0 multicast, 0 pause input', '     ' + c.outP + ' packets output, ' + (c.outP * 88) + ' bytes, 0 underruns', '     0 output errors, 0 collisions, 0 interface resets', '     0 unknown protocol drops', '     0 babbles, 0 late collision, 0 deferred', '     0 lost carrier, 0 no carrier, 0 pause output', '     0 output buffer failures, 0 output buffers swapped out'); }
    else { L.push('  Last input never, output never, output hang never'); L.push('  Last clearing of "show interface" counters never'); L.push('  Input queue: 0/75/0/0 (size/max/drops/flushes); Total output drops: 0'); L.push('     0 packets input, 0 bytes, 0 no buffer', '     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored', '     0 packets output, 0 bytes, 0 underruns', '     0 output errors, 0 collisions, 0 interface resets'); }
    return L.join('\n');
  }
  function showIpInterface(lab, id, n) {
    var d = dev(lab, id), i = d.cfg.ifaces[n], s = lab.D.ifs[id][n], L = [n + ' is ' + s.line + ', line protocol is ' + s.proto];
    if (!i.ip) { L.push('  Internet protocol processing disabled'); return L.join('\n'); }
    L.push('  Internet address is ' + maskPfx(i), '  Broadcast address is 255.255.255.255', '  Address determined by setup command', '  MTU is ' + S.ipMtuOf(i) + ' bytes', '  Helper address is not set', '  Directed broadcast forwarding is disabled', '  Outgoing Common access list is not set ', '  Outgoing access list is not set', '  Inbound Common access list is not set ', '  Inbound  access list is not set', '  Proxy ARP is enabled', '  Local Proxy ARP is disabled', '  Security level is default', '  Split horizon is enabled', '  ICMP redirects are always sent', '  ICMP unreachables are always sent', '  ICMP mask replies are never sent', '  IP fast switching is enabled', '  IP Flow switching is disabled', '  IP CEF switching is enabled', '  Router Discovery is disabled', '  IP output packet accounting is disabled', '  IP access violation accounting is disabled', '  TCP/IP header compression is disabled', '  Policy routing is disabled', '  Network address translation is disabled', '  BGP Policy Mapping is disabled');
    return L.join('\n');
  }
  function showIntStatus(lab, id) {
    var d = dev(lab, id), D = lab.D, L = ['Port      Name               Status       Vlan       Duplex  Speed Type'];
    d.cfg.order.filter(function (n) { return !S.isSvi(n) && !S.isLoop(n); }).forEach(function (n) {
      var i = d.cfg.ifaces[n], s = D.ifs[id][n], mode = D.opMode(id, n), st = s.line === 'administratively down' ? 'disabled' : s.proto === 'up' ? 'connected' : 'notconnect';
      var vl = mode === 'trunk' ? 'trunk' : (d.cfg.vlans[i.sw.access] ? String(i.sw.access) : 'inactive'); if (st === 'connected' && mode === 'access' && !d.cfg.vlans[i.sw.access]) st = 'inactive';
      L.push(pad(S.shortIf(n), 10) + pad((i.desc || '').slice(0, 18), 19) + pad(st, 13) + pad(vl, 11) + pad(st === 'connected' ? 'a-full' : 'auto', 8) + pad(st === 'connected' ? 'a-1000' : 'auto', 6) + ' RJ45');
    });
    return L.join('\n');
  }
  function trunkPorts(lab, id) { var d = dev(lab, id); return d.cfg.order.filter(function (n) { return !S.isSvi(n) && !S.isLoop(n) && lab.D.opMode(id, n) === 'trunk' && lab.D.ifs[id][n].proto === 'up'; }); }
  function showTrunk(lab, id) {
    var d = dev(lab, id), P = trunkPorts(lab, id); if (!P.length) return '';
    var act = function (n) { var i = d.cfg.ifaces[n]; return Object.keys(d.cfg.vlans).map(Number).filter(function (v) { return S.portAllows(i, v); }).sort(function (a, b) { return a - b; }); };
    var L = ['Port        Mode             Encapsulation  Status        Native vlan'];
    P.forEach(function (n) { var i = d.cfg.ifaces[n]; L.push(pad(S.shortIf(n), 12) + pad(i.sw.mode === 'trunk' ? 'on' : 'auto', 17) + pad(i.sw.mode === 'trunk' ? '802.1q' : 'n-802.1q', 15) + pad('trunking', 14) + i.sw.native); });
    L.push('', 'Port        Vlans allowed on trunk'); P.forEach(function (n) { var i = d.cfg.ifaces[n]; L.push(pad(S.shortIf(n), 12) + (i.sw.allowed === 'all' ? '1-4094' : (S.vlanRanges(i.sw.allowed) || 'none'))); });
    L.push('', 'Port        Vlans allowed and active in management domain'); P.forEach(function (n) { L.push(pad(S.shortIf(n), 12) + (S.vlanRanges(act(n)) || 'none')); });
    L.push('', 'Port        Vlans in spanning tree forwarding state and not pruned'); P.forEach(function (n) { L.push(pad(S.shortIf(n), 12) + (S.vlanRanges(act(n)) || 'none')); });
    return L.join('\n');
  }
  function showSwitchport(lab, id, n) {
    var d = dev(lab, id), i = d.cfg.ifaces[n], D = lab.D, am = i.sw.mode === 'trunk' ? 'trunk' : i.sw.mode === 'access' ? 'static access' : 'dynamic auto', om = D.ifs[id][n].proto === 'up' ? (D.opMode(id, n) === 'trunk' ? 'trunk' : 'static access') : 'down';
    var L = ['Name: ' + S.shortIf(n), 'Switchport: Enabled', 'Administrative Mode: ' + am, 'Operational Mode: ' + om, 'Administrative Trunking Encapsulation: ' + (i.sw.encap || 'negotiate'), 'Operational Trunking Encapsulation: ' + (om === 'trunk' ? 'dot1q' : 'native'),
      'Negotiation of Trunking: ' + (i.sw.mode === 'access' || i.sw.noneg ? 'Off' : 'On'), 'Access Mode VLAN: ' + i.sw.access + ' (' + (d.cfg.vlans[i.sw.access] || 'VLAN not created') + ')',
      'Trunking Native Mode VLAN: ' + i.sw.native + ' (' + (i.sw.native === 1 ? 'default' : (d.cfg.vlans[i.sw.native] || 'VLAN not created')) + ')', 'Administrative Native VLAN tagging: enabled', 'Voice VLAN: none',
      'Trunking VLANs Enabled: ' + (i.sw.allowed === 'all' ? 'ALL' : (S.vlanRanges(i.sw.allowed) || 'NONE')), 'Pruning VLANs Enabled: 2-1001', 'Capture Mode Disabled', 'Capture VLANs Allowed: ALL', '', 'Protected: false', 'Unknown unicast blocked: disabled', 'Unknown multicast blocked: disabled', 'Appliance trust: none'];
    return L.join('\n');
  }
  function wrapPorts(list, first, indent) { var out = [], line = '', w = 32; list.forEach(function (p, k) { var piece = p + (k < list.length - 1 ? ', ' : ''); if ((line + piece).length > w && line) { out.push(line.replace(/\s+$/, '')); line = ''; } line += piece; }); out.push(line); return out; }
  function showVlanBrief(lab, id) {
    var d = dev(lab, id), D = lab.D, L = ['VLAN Name                             Status    Ports', '---- -------------------------------- --------- -------------------------------'];
    var ids = Object.keys(d.cfg.vlans).map(Number).sort(function (a, b) { return a - b; });
    ids.forEach(function (v) {
      var ports = d.cfg.order.filter(function (n) { return !S.isSvi(n) && !S.isLoop(n) && D.opMode(id, n) === 'access' && d.cfg.ifaces[n].sw.access === v; }).map(S.shortIf), wr = wrapPorts(ports);
      L.push(pad(v, 5) + pad(d.cfg.vlans[v], 33) + pad('active', 10) + wr[0]); wr.slice(1).forEach(function (x) { L.push(pad('', 48) + x); });
    });
    [[1002, 'fddi-default'], [1003, 'token-ring-default'], [1004, 'fddinet-default'], [1005, 'trnet-default']].forEach(function (x) { L.push(pad(x[0], 5) + pad(x[1], 33) + pad('act/unsup', 10)); });
    return L.join('\n');
  }
  function macTable(lab, id) {
    /* MACs aprendidos: terminais (host/roteador/SVI) no mesmo domínio de camada 2, com a porta de entrada do caminho */
    var d = dev(lab, id), D = lab.D, rows = [];
    if (!isSw(d)) return rows;
    var vlans = Object.keys(d.cfg.vlans).map(Number);
    vlans.forEach(function (v) {
      var root = D.find('s|' + id + '|' + v);
      lab.order.forEach(function (o) {
        if (o === id) return; var od = lab.devices[o];
        od.cfg.order.forEach(function (n) {
          var seg = D.seg[o][n]; if (!seg || seg !== root || S.isLoop(n)) return;
          /* porta local por onde se chega até o dispositivo o: busca em largura por portas */
          var port = pathPort(lab, id, v, o, n); if (port) rows.push({ vlan: v, mac: S.macOf(o, n), port: port });
        });
      });
    });
    return rows;
  }
  function pathPort(lab, id, v, targetDev, targetIf) {
    var D = lab.D, seen = {}, q = [{ dev: id, first: null }]; seen[id] = 1;
    while (q.length) {
      var cur = q.shift(), d = lab.devices[cur.dev];
      var ports = d.cfg.order.filter(function (n) { return !S.isSvi(n) && !S.isLoop(n); });
      for (var k = 0; k < ports.length; k++) {
        var n = ports[k], lk = S.linkOf(lab, cur.dev, n); if (!lk || !lk.link.up) continue;
        if (isSw(d) && !D.carries(cur.dev, n, v)) continue;
        var peer = lk.peer, pd = lab.devices[peer.dev];
        var first = cur.first || n;
        if (!isSw(pd)) { if (peer.dev === targetDev && peer.name === targetIf) return cur.dev === id ? n : first; continue; }
        if (!D.carries(peer.dev, peer.name, v) || seen[peer.dev]) continue; seen[peer.dev] = 1; q.push({ dev: peer.dev, first: first });
      }
    }
    return null;
  }
  function showMac(lab, id, vlan) {
    var rows = macTable(lab, id).filter(function (r) { return !vlan || r.vlan === vlan; });
    var L = ['          Mac Address Table', '-------------------------------------------', '', 'Vlan    Mac Address       Type        Ports', '----    -----------       --------    -----'];
    rows.sort(function (a, b) { return a.vlan - b.vlan; }).forEach(function (r) { L.push(lpad(r.vlan, 4) + '    ' + pad(r.mac, 18) + pad('DYNAMIC', 12) + S.shortIf(r.port)); });
    L.push('Total Mac Addresses for this criterion: ' + rows.length); return L.join('\n');
  }

  /* ---------- rotas ---------- */
  var CODES = ['Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP', '       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area ', '       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2', '       E1 - OSPF external type 1, E2 - OSPF external type 2', '       i - IS-IS, su - IS-IS summary, L1 - IS-IS level-1, L2 - IS-IS level-2', '       ia - IS-IS inter area, * - candidate default, U - per-user static route', '       o - ODR, P - periodic downloaded static route, H - NHRP, l - LISP', '       a - application route', '       + - replicated route, % - next hop override', ''];
  function showRoute(lab, id, filter) {
    var d = dev(lab, id), rib = lab.D.rib[id].slice(), L = CODES.slice();
    if (filter && filter.proto) rib = rib.filter(function (r) { return r.proto === filter.proto; });
    var dfl = lab.D.rib[id].filter(function (r) { return r.l === 0 && r.proto !== 'B' || (r.l === 0); })[0];
    L.push(dfl && dfl.nh ? 'Gateway of last resort is ' + dfl.nh + ' to network 0.0.0.0' : 'Gateway of last resort is not set', '');
    var order = { C: 0, L: 1, S: 2, B: 3, O: 4 };
    rib.sort(function (a, b) { return a.n - b.n || a.l - b.l || order[a.proto] - order[b.proto]; });
    var groups = {}; rib.forEach(function (r) { var cl = S.netNum(S.n2ip(r.n), S.classfulLen(r.n)); if (r.l === 0) cl = -1; (groups[cl] = groups[cl] || []).push(r); });
    Object.keys(groups).map(Number).sort(function (a, b) { return a - b; }).forEach(function (g) {
      var G = groups[g], masks = {}; G.forEach(function (r) { masks[r.l] = 1; });
      var cll = g >= 0 ? S.classfulLen(g) : 0, flat = G.length === 1 && G[0].l === cll || g === -1;
      if (!flat) { var nm = Object.keys(masks).length; L.push('      ' + S.n2ip(g) + '/' + (nm === 1 ? Object.keys(masks)[0] : cll) + (nm === 1 ? ' is subnetted, ' + G.length + ' subnets' : ' is variably subnetted, ' + G.length + ' subnets, ' + nm + ' masks')); }
      G.forEach(function (r) { L.push(routeLine(lab, id, r, flat)); });
    });
    return L.join('\n');
  }
  function routeLine(lab, id, r, flat) {
    var code = r.proto === 'S' && r.l === 0 ? 'S*' : r.proto, head = flat ? pad(code, 6) : pad(code, 9), pf = S.pfxStr(r.n, r.l), age = routeAgeOf(lab, r, pf);
    if (r.proto === 'C' || r.proto === 'L') return head + pf + ' is directly connected, ' + r.iface;
    if (r.proto === 'S') return r.nullRoute ? head + pf + ' is directly connected, Null0' : head + pf + ' [' + r.ad + '/0] via ' + r.nh;
    if (r.proto === 'B') return head + pf + ' [' + r.ad + '/' + r.metric + '] via ' + r.nh + ', ' + age;
    return head + pf + ' [' + r.ad + '/' + r.metric + '] via ' + r.nh + ', ' + age + ', ' + r.iface;
  }
  function showRouteAddr(lab, id, ip) {
    var r = S.ribLookup(lab, id, ip); if (!r) return '% Network not in table';
    var L = ['Routing entry for ' + S.pfxStr(r.n, r.l)];
    var via = { C: 'connected', L: 'receive', S: 'static', B: 'bgp ' + (lab.devices[id].cfg.bgp ? lab.devices[id].cfg.bgp.asn : ''), O: 'ospf ' + (lab.devices[id].cfg.ospf ? lab.devices[id].cfg.ospf.pid : 1) }[r.proto];
    L.push('  Known via "' + via + '", distance ' + r.ad + ', metric ' + r.metric + (r.proto === 'O' ? ', type intra area' : r.proto === 'B' ? ', type ' + (r.ad === 20 ? 'external' : 'internal') : ' (connected, via interface)').replace(' (connected, via interface)', r.proto === 'C' ? ' (connected, via interface)' : ''));
    var ago = routeAgeOf(lab, r, S.pfxStr(r.n, r.l)) + ' ago';
    if (r.nh) { L.push('  Last update from ' + r.nh + ' ' + (r.proto === 'B' ? '' : 'on ' + r.iface + ', ') + ago, '  Routing Descriptor Blocks:', '  * ' + r.nh + (r.proto === 'B' ? '' : ', from ' + (r.from || r.nh)) + ', ' + ago + (r.proto === 'B' ? '' : ', via ' + r.iface), '      Route metric is ' + r.metric + ', traffic share count is 1'); }
    else { L.push('  Routing Descriptor Blocks:', '  * directly connected, via ' + r.iface, '      Route metric is 0, traffic share count is 1'); }
    return L.join('\n');
  }

  /* ---------- OSPF ---------- */
  function showOspfNeighbor(lab, id) {
    var N = lab.D.ospf.nbrs.filter(function (n) { return n.dev === id; }), L = [];
    if (!N.length) return '';
    L.push('Neighbor ID     Pri   State           Dead Time   Address         Interface');
    N.forEach(function (n) { L.push(pad(n.rid, 16) + lpad(n.pri, 3) + '   ' + pad(n.state + '/' + (n.role === '-' ? '  -' : n.role), 16) + pad(hms(n.dead), 12) + pad(n.addr, 16) + n.iface.replace('GigabitEthernet', 'GigabitEthernet')); });
    return L.join('\n');
  }
  function ospfState(lab, id, e) {
    var N = lab.D.ospf.nbrs.filter(function (n) { return n.dev === id && n.iface === e.name; }), rl = lab.D.ospf.roles[e.seg] || {};
    if (e.passive) return 'DOWN'; if (e.net === 'LOOPBACK') return 'LOOP'; if (e.net === 'POINT_TO_POINT') return 'P2P';
    if (rl.dr && rl.dr.dev === id && rl.dr.name === e.name) return 'DR'; if (rl.bdr && rl.bdr.dev === id && rl.bdr.name === e.name) return 'BDR';
    if (!N.length) return e.prio === 0 ? 'DROTH' : 'DR'; return 'DROTH';
  }
  function showOspfInterface(lab, id, name, brief) {
    var E = (lab.D.ospf.ifs[id] || []);
    if (name) E = E.filter(function (e) { return e.name === name; });
    var d = dev(lab, id);
    if (!E.length && !lab.devices[id].cfg.ospf) return '';
    if (brief) {
      var L = ['Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C'];
      E.forEach(function (e) { var N = lab.D.ospf.nbrs.filter(function (n) { return n.dev === id && n.iface === e.name; }); var f = N.filter(function (n) { return n.state === 'FULL'; }).length; L.push(pad(S.shortIf(e.name), 13) + pad(e.pid, 6) + pad(e.area, 16) + pad(e.ip + '/' + e.len, 19) + pad(e.cost, 6) + pad(ospfState(lab, id, e), 6) + f + '/' + N.length); });
      return L.join('\n');
    }
    var out = [];
    E.forEach(function (e) {
      var s = lab.D.ifs[id][e.name], N = lab.D.ospf.nbrs.filter(function (n) { return n.dev === id && n.iface === e.name; }), st = ospfState(lab, id, e), rl = lab.D.ospf.roles[e.seg] || {};
      var L = [e.name + ' is ' + s.line + ', line protocol is ' + s.proto + ' ', '  Internet Address ' + e.ip + '/' + e.len + ', Area ' + e.area + ', Attached via ' + e.how, '  Process ID ' + e.pid + ', Router ID ' + e.rid + ', Network Type ' + e.net.replace('POINT_TO_POINT', 'POINT_TO_POINT') + ', Cost: ' + e.cost,
        '  Topology-MTID    Cost    Disabled    Shutdown      Topology Name', '        0           ' + pad(e.cost, 8) + 'no          no            Base'];
      if (e.net === 'LOOPBACK') { L.push('  Loopback interface is treated as a stub Host'); out.push(L.join('\n')); return; }
      if (e.passive) { L.push('  No Hellos (Passive interface) '); out.push(L.join('\n')); return; }
      L.push('  Transmit Delay is 1 sec, State ' + st + ', Priority ' + e.prio);
      if (e.net !== 'POINT_TO_POINT') {
        var drn = rl.dr, bdr = rl.bdr;
        L.push(drn ? '  Designated Router (ID) ' + drn.rid + ', Interface address ' + drn.ip : '  No designated router on this network', bdr ? '  Backup Designated router (ID) ' + bdr.rid + ', Interface address ' + bdr.ip : '  No backup designated router on this network');
      }
      L.push('  Timer intervals configured, Hello ' + e.hello + ', Dead ' + e.dead + ', Wait ' + e.dead + ', Retransmit 5', '    oob-resync timeout ' + e.dead, '    Hello due in 00:00:0' + (e.hello - ((Math.floor(lab.clock) + S.ifHash(id + e.name)) % e.hello) - 1 + 1) % 10,
        '  Supports Link-local Signaling (LLS)', '  Cisco NSF helper support enabled', '  IETF NSF helper support enabled', '  Index 1/1/1, flood queue length 0', '  Next 0x0(0)/0x0(0)/0x0(0)', '  Last flood scan length is 1, maximum is 1', '  Last flood scan time is 0 msec, maximum is 0 msec');
      var f = N.filter(function (n) { return n.state === 'FULL'; });
      L.push('  Neighbor Count is ' + N.length + ', Adjacent neighbor count is ' + f.length + ' ');
      f.forEach(function (n) { L.push('    Adjacent with neighbor ' + n.rid + (n.role === 'DR' ? '  (Designated Router)' : n.role === 'BDR' ? '  (Backup Designated Router)' : '')); });
      L.push('  Suppress hello for 0 neighbor(s)'); out.push(L.join('\n'));
    });
    return out.join('\n');
  }
  function showOspf(lab, id) {
    var c = dev(lab, id).cfg.ospf; if (!c) return '';
    var rid = lab.D.ospf.rid[id], E = lab.D.ospf.ifs[id] || [], areas = {}; E.forEach(function (e) { areas[e.area] = (areas[e.area] || 0) + 1; });
    var L = [' Routing Process "ospf ' + c.pid + '" with ID ' + rid, ' Start time: 00:00:12.345, Time elapsed: ' + hms(lab.clock + 3600), ' Supports only single TOS(TOS0) routes', ' Supports opaque LSA', ' Supports Link-local Signaling (LLS)', ' Supports area transit capability', ' Event-log disabled', ' Router is not originating router-LSAs with maximum metric', ' Initial SPF schedule delay 5000 msecs', ' Minimum hold time between two consecutive SPFs 10000 msecs', ' Maximum wait time between two consecutive SPFs 10000 msecs', ' Incremental-SPF disabled', ' Minimum LSA interval 5 secs', ' Minimum LSA arrival 1000 msecs', ' LSA group pacing timer 240 secs', ' Interface flood pacing timer 33 msecs', ' Retransmission pacing timer 66 msecs', ' Number of external LSA 0. Checksum Sum 0x000000', ' Number of opaque AS LSA 0. Checksum Sum 0x000000', ' Number of DCbitless external and opaque AS LSA 0', ' Number of DoNotAge external and opaque AS LSA 0', ' Number of areas in this router is ' + Object.keys(areas).length + '. ' + Object.keys(areas).length + ' normal 0 stub 0 nssa', ' Number of areas transit capable is 0', ' External flood list length 0', ' IETF NSF helper support enabled', ' Cisco NSF helper support enabled', ' Reference bandwidth unit is 100 mbps'];
    Object.keys(areas).forEach(function (a) { L.push('    Area ' + (a === '0' ? 'BACKBONE(0)' : a), '        Number of interfaces in this area is ' + areas[a], '        Area has no authentication', '        SPF algorithm last executed 00:05:12.345 ago', '        SPF algorithm executed 4 times', '        Area ranges are', '        Number of LSA 3. Checksum Sum 0x01A2B3', '        Number of opaque link LSA 0. Checksum Sum 0x000000', '        Number of DCbitless LSA 0', '        Number of indication LSA 0', '        Number of DoNotAge LSA 0', '        Flood list length 0'); });
    return L.join('\n');
  }

  /* ---------- BGP ---------- */
  var BGP_HDR = ['Status codes: s suppressed, d damped, h history, * valid, > best, i - internal,', '              r RIB-failure, S Stale, m multipath, b backup-path, f RT-Filter, ', '              x best-external, a additional-path, c RIB-compressed, ', 'Origin codes: i - IGP, e - EGP, ? - incomplete', 'RPKI validation codes: V valid, I invalid, N Not found', ''];
  function bgpRows(lab, id, only) {
    var T = lab.D.bgp.tab[id] || {}, rows = [];
    Object.keys(T).map(function (k) { var p = k.split('/'); return { k: k, n: +p[0], l: +p[1] }; }).sort(function (a, b) { return a.n - b.n || a.l - b.l; }).forEach(function (o) {
      if (only && !only(o)) return;
      T[o.k].slice().sort(function (a, b) { return (b.best ? 1 : 0) - (a.best ? 1 : 0); }).forEach(function (p, idx) {
        var fl = '*' + (p.best ? '>' : ' ') + (p.ibgp ? 'i' : ' '); /* IOS: caminho com next-hop inacessível continua "valid" (*), mas não é o melhor (>) */
        rows.push(' ' + fl + ' ' + pad(idx === 0 ? S.pfxStr(o.n, o.l) : '', 17) + pad(p.nh, 20) + lpad(p.metric, 6) + ' ' + (p.ibgp && !p.local ? lpad(p.lp, 6) : pad('', 6)) + ' ' + lpad(p.weight, 6) + ' ' + (p.path.length ? p.path.join(' ') + ' ' : '') + p.origin);
      });
    });
    return rows;
  }
  /* versão da tabela BGP: cresce quando entram prefixos ou melhores caminhos (a mesma em todas as saídas do equipamento) */
  function tblVer(lab, id) { var T = lab.D.bgp.tab[id] || {}, v = 1; Object.keys(T).forEach(function (k) { v += 1 + (T[k].some(function (p) { return p.best; }) ? 1 : 0); }); return v; }
  function showBgp(lab, id) {
    var b = dev(lab, id).cfg.bgp; if (!b) return '% BGP not active';
    var rows = bgpRows(lab, id); if (!rows.length) return '';
    var L = ['BGP table version is ' + tblVer(lab, id) + ', local router ID is ' + lab.D.bgp.rid[id]].concat(BGP_HDR, ['     Network          Next Hop            Metric LocPrf Weight Path'], rows);
    return L.join('\n');
  }
  function showBgpPrefix(lab, id, ip, mask) {
    var b = dev(lab, id).cfg.bgp; if (!b) return '% BGP not active';
    var T = lab.D.bgp.tab[id] || {}, hit = null, len = mask ? S.lenOfMask(mask) : null;
    Object.keys(T).forEach(function (k) { var p = k.split('/'), n = +p[0], l = +p[1]; if (mask ? (S.netNum(ip, len) === n && len === l) : S.inNet(ip, n, l)) { if (!hit || l > hit.l) hit = { n: n, l: l, k: k }; } });
    if (!hit) return '% Network not in table';
    var P = T[hit.k], best = P.filter(function (p) { return p.best; })[0], L = ['BGP routing table entry for ' + S.pfxStr(hit.n, hit.l) + ', version ' + (3 + P.length)];
    L.push('Paths: (' + P.length + ' available, ' + (best ? 'best #' + (P.indexOf(best) + 1) + ', table default' : 'no best path') + ')');
    L.push(best ? '  Advertised to update-groups:' : '  Not advertised to any peer'); if (best) L.push('     1');
    P.forEach(function (p) {
      L.push('  Refresh Epoch 1'); L.push('  ' + (p.path.length ? p.path.join(' ') : 'Local'));
      var from = p.local ? '0.0.0.0 (via vrf default) from 0.0.0.0 (' + lab.D.bgp.rid[id] + ')' : p.nh + (p.ok ? '' : ' (inaccessible)') + ' from ' + p.from + ' (' + p.fromRid + ')';
      L.push('    ' + from);
      L.push('      Origin IGP, metric ' + p.metric + ', localpref ' + p.lp + ', ' + (p.local ? 'weight 32768, ' : '') + (p.ok ? 'valid' : 'valid') + ', ' + (p.local ? 'sourced, local' : p.ibgp ? 'internal' : 'external') + (p.best ? ', best' : ''), '      rx pathid: 0, tx pathid: ' + (p.best ? '0x0' : '0'));
    });
    return L.join('\n');
  }
  function showBgpSummary(lab, id) {
    var b = dev(lab, id).cfg.bgp; if (!b) return '% BGP not active';
    var S2 = lab.D.bgp.sess.filter(function (s) { return s.dev === id; }), T = lab.D.bgp.tab[id] || {}, pfx = Object.keys(T).length, paths = 0; Object.keys(T).forEach(function (k) { paths += T[k].length; });
    var L = ['BGP router identifier ' + lab.D.bgp.rid[id] + ', local AS number ' + b.asn, 'BGP table version is ' + tblVer(lab, id) + ', main routing table version ' + tblVer(lab, id), pfx + ' network entries using ' + (pfx * 248) + ' bytes of memory', paths + ' path entries using ' + (paths * 136) + ' bytes of memory', Math.max(1, paths) + '/' + Math.max(1, pfx) + ' BGP path/bestpath attribute entries using ' + (Math.max(1, paths) * 280) + ' bytes of memory', '0 BGP route-map cache entries using 0 bytes of memory', '0 BGP filter-list cache entries using 0 bytes of memory', 'BGP using ' + (pfx * 248 + paths * 136 + Math.max(1, paths) * 280) + ' total bytes of memory', 'BGP activity ' + pfx + '/0 prefixes, ' + paths + '/0 paths, scan interval 60 secs', ''];
    if (!S2.length) return L.join('\n');
    L.push('Neighbor        V           AS MsgRcvd MsgSent   TblVer  InQ OutQ Up/Down  State/PfxRcd');
    S2.sort(function (x, y) { return S.ip2n(x.nbr) - S.ip2n(y.nbr); }).forEach(function (s) {
      var rcv = 0; if (s.est) Object.keys(T).forEach(function (k) { T[k].forEach(function (p) { if (!p.local && p.from === s.nbr) rcv++; }); });
      var up = s.est ? updown(lab.clock - s.since) : 'never', age = s.est ? Math.max(3, Math.floor((lab.clock - s.since) / 60) + 5) : 0;
      L.push(pad(s.nbr, 16) + '4' + lpad(s.remoteAs, 12) + lpad(age, 8) + lpad(age + 1, 8) + lpad(s.est ? tblVer(lab, id) : 1, 8) + lpad(0, 5) + lpad(0, 5) + ' ' + pad(up, 9) + (s.est ? rcv : s.state));
    });
    return L.join('\n');
  }
  function showBgpNeighbor(lab, id, ip, what) {
    var b = dev(lab, id).cfg.bgp; if (!b) return '% BGP not active'; var nb = b.nbrs[ip]; if (!nb) return '% No such neighbor';
    var s = lab.D.bgp.sess.filter(function (x) { return x.dev === id && x.nbr === ip; })[0], T = lab.D.bgp.tab[id] || {};
    if (what === 'advertised-routes') {
      if (!s || !s.est) return '%No such neighbor or address family';
      var out = bgpRows(lab, id, function (o) { return T[o.k].some(function (p) { return p.best && !(p.ibgp && s.ibgp) && !(p.from === s.nbr); }); }); var cnt = out.length;
      var rows = [];
      Object.keys(T).map(function (k) { var q = k.split('/'); return { k: k, n: +q[0], l: +q[1] }; }).sort(function (a, c) { return a.n - c.n || a.l - c.l; }).forEach(function (o) { T[o.k].forEach(function (p) { if (!p.best || (p.ibgp && s.ibgp) || p.from === s.nbr) return; var nh = s.ibgp ? ((nb.nhs || p.local) ? s.localIp : p.nh) : s.localIp; var shown = p.local ? '0.0.0.0' : nh; rows.push(' *> ' + pad(S.pfxStr(o.n, o.l), 17) + pad(shown, 20) + lpad(p.metric, 6) + ' ' + pad(s.ibgp ? lpad(p.lp, 6) : '', 6) + ' ' + lpad(p.local ? 32768 : 0, 6) + ' ' + (p.path.length ? p.path.join(' ') + ' ' : '') + p.origin); }); });
      void cnt; return ['BGP table version is ' + tblVer(lab, id) + ', local router ID is ' + lab.D.bgp.rid[id]].concat(BGP_HDR, ['     Network          Next Hop            Metric LocPrf Weight Path'], rows, ['', 'Total number of prefixes ' + rows.length]).join('\n');
    }
    if (what === 'routes' || what === 'received-routes') {
      if (!s || !s.est) return '%No such neighbor or address family';
      var r2 = []; Object.keys(T).map(function (k) { var q = k.split('/'); return { k: k, n: +q[0], l: +q[1] }; }).sort(function (a, c) { return a.n - c.n || a.l - c.l; }).forEach(function (o) { T[o.k].forEach(function (p) { if (p.local || p.from !== s.nbr) return; r2.push(' *' + (p.best ? '>' : ' ') + (p.ibgp ? 'i' : ' ') + ' ' + pad(S.pfxStr(o.n, o.l), 17) + pad(p.nh, 20) + lpad(p.metric, 6) + ' ' + (p.ibgp ? lpad(p.lp, 6) : pad('', 6)) + ' ' + lpad(p.weight, 6) + ' ' + (p.path.length ? p.path.join(' ') + ' ' : '') + p.origin); }); });
      return ['BGP table version is ' + tblVer(lab, id) + ', local router ID is ' + lab.D.bgp.rid[id]].concat(BGP_HDR, ['     Network          Next Hop            Metric LocPrf Weight Path'], r2, ['', 'Total number of prefixes ' + r2.length]).join('\n');
    }
    var L = ['BGP neighbor is ' + ip + ',  remote AS ' + nb.remote + ', ' + (nb.remote === b.asn ? 'internal' : 'external') + ' link'];
    if (nb.desc) L.push(' Description: ' + nb.desc);
    var est = s && s.est;
    L.push('  BGP version 4, remote router ID ' + (est ? (lab.devices[s.peerDev].cfg.bgp ? lab.D.bgp.rid[s.peerDev] : '0.0.0.0') : '0.0.0.0'), '  BGP state = ' + (s ? s.state : 'Idle') + (est ? ', up for ' + updown(lab.clock - s.since) : (nb.shutdown ? ' (Admin)' : '')));
    if (est) L.push('  Last read 00:00:12, last write 00:00:21, hold time is 180, keepalive interval is 60 seconds');
    if (est) L.push('  Neighbor sessions:', '    1 active, is not multisession capable (disabled)', '  Neighbor capabilities:', '    Route refresh: advertised and received(new)', '    Four-octets ASN Capability: advertised and received', '    Address family IPv4 Unicast: advertised and received');
    L.push('  For address family: IPv4 Unicast'); if (nb.nhs) L.push('  NEXT_HOP is always this router for eBGP paths');
    if (est) { var rc = 0; Object.keys(T).forEach(function (k) { T[k].forEach(function (p) { if (!p.local && p.from === s.nbr) rc++; }); }); L.push('  Prefixes Current:      ' + lpad(0, 10) + lpad(rc, 10), '  Connections established 1; dropped 0', '  Last reset never', '  Local host: ' + s.localIp + ', Local port: ' + (40000 + S.ifHash(ip) % 20000), '  Foreign host: ' + ip + ', Foreign port: 179'); }
    else L.push('  Connections established 0; dropped 0', '  Last reset never');
    return L.join('\n');
  }
  function showProtocols(lab, id) {
    var d = dev(lab, id), L = ['*** IP Routing is NSF aware ***', ''];
    if (d.cfg.ospf) {
      var o = d.cfg.ospf, N = lab.D.ospf.nbrs.filter(function (n) { return n.dev === id && n.state === 'FULL'; });
      L.push('Routing Protocol is "ospf ' + o.pid + '"', '  Outgoing update filter list for all interfaces is not set', '  Incoming update filter list for all interfaces is not set', '  Router ID ' + lab.D.ospf.rid[id], '  Number of areas in this router is 1. 1 normal 0 stub 0 nssa', '  Maximum path: 4', '  Routing for Networks:');
      o.nets.forEach(function (nt) { L.push('    ' + nt.ip + ' ' + nt.wc + ' area ' + nt.area); });
      var pas = (lab.D.ospf.ifs[id] || []).filter(function (e) { return e.passive; }).map(function (e) { return e.name; }); if (pas.length) { L.push('  Passive Interface(s):'); pas.forEach(function (p) { L.push('    ' + p); }); }
      L.push('  Routing Information Sources:', '    Gateway         Distance      Last Update'); N.forEach(function (n) { L.push('    ' + pad(n.rid, 16) + pad(110, 14) + hms(lab.clock + 300)); }); L.push('  Distance: (default is 110)', '');
    }
    if (d.cfg.bgp) {
      var b = d.cfg.bgp; L.push('Routing Protocol is "bgp ' + b.asn + '"', '  Outgoing update filter list for all interfaces is not set', '  Incoming update filter list for all interfaces is not set', '  IGP synchronization is disabled', '  Automatic route summarization is disabled', '  Neighbor(s):', '    Address          FiltIn FiltOut DistWeight RouteMap');
      Object.keys(b.nbrs).forEach(function (k) { L.push('    ' + k); }); L.push('  Maximum path: 1', '  Routing Information Sources:', '    Gateway         Distance      Last Update');
      lab.D.bgp.sess.filter(function (s) { return s.dev === id && s.est; }).forEach(function (s) { L.push('    ' + pad(s.nbr, 16) + pad(s.ibgp ? 200 : 20, 14) + hms(lab.clock - s.since + 600)); });
      L.push('  Distance: external 20 internal 200 local 200', '');
    }
    if (!d.cfg.ospf && !d.cfg.bgp) L.push('');
    return L.join('\n').replace(/\n+$/, '');
  }

  /* ---------- CDP, logs, versão ---------- */
  function showCdp(lab, id) {
    var d = dev(lab, id), L = ['Capability Codes: R - Router, T - Trans Bridge, B - Source Route Bridge', '                  S - Switch, H - Host, I - IGMP, r - Repeater, P - Phone, ', '                  D - Remote, C - CVTA, M - Two-port Mac Relay ', '', 'Device ID        Local Intrfce     Holdtme    Capability  Platform  Port ID'], n = 0;
    d.cfg.order.forEach(function (ifn) {
      var lk = S.linkOf(lab, id, ifn); if (!lk || !lk.link.up) return; var pd = lab.devices[lk.peer.dev]; if (pd.kind === 'host') return; n++;
      var cap = pd.kind === 'router' ? 'R B' : pd.kind === 'l3switch' ? 'R S I' : 'S I';
      L.push(pad(pd.cfg.hostname, 17) + pad(S.midIf(ifn), 18) + pad(120 + (S.ifHash(id + ifn) % 40), 11) + pad(cap, 12) + pad(pd.kind === 'router' ? 'IOSv' : 'IOSvL2', 10) + S.midIf(lk.peer.name));
    });
    L.push('', 'Total cdp entries displayed : ' + n); return L.join('\n');
  }
  function showLogging(lab, id, dbgOn) {
    var L = ['Syslog logging: enabled (0 messages dropped, 0 messages rate-limited, 0 flushes, 0 overruns, xml disabled, filtering disabled)', '', 'No Active Message Discriminator.', '', 'No Inactive Message Discriminator.', '', '    Console logging: level debugging, ' + lab.logs.filter(function (l) { return l.dev === id; }).length + ' messages logged, xml disabled,', '                     filtering disabled', '    Monitor logging: level debugging, 0 messages logged, xml disabled,', '                     filtering disabled', '    Buffer logging:  level debugging, ' + lab.logs.filter(function (l) { return l.dev === id; }).length + ' messages logged, xml disabled,', '                     filtering disabled', '    Exception Logging: size (4096 bytes)', '    Count and timestamp logging messages: disabled', '    Persistent logging: disabled', '', 'No active filter modules.', '', '    Trap logging: level informational, 0 message lines logged', '', 'Log Buffer (8192 bytes):', ''];
    var entries = lab.logs.filter(function (l) { return l.dev === id && l.t <= lab.clock; }).sort(function (a, b) { return a.t - b.t || a.n - b.n; });
    entries.forEach(function (l) { L.push(S.stamp(lab, l.t) + ': ' + l.text); });
    void dbgOn; return L.join('\n');
  }
  function showVersion(lab, id) {
    var d = dev(lab, id), rtr = d.kind === 'router';
    return ['Cisco IOS Software, ' + (rtr ? 'IOSv Software (VIOS-ADVENTERPRISEK9-M)' : 'vios_l2 Software (vios_l2-ADVENTERPRISEK9-M)') + ', Version 15.9(3)M (SIMULADO - Rota das Redes)', 'Technical Support: http://www.cisco.com/techsupport', 'Copyright (c) 1986-2020 by Cisco Systems, Inc.', '', 'ROM: Bootstrap program is simulated', '', d.cfg.hostname + ' uptime is 2 days, 3 hours, 12 minutes', 'System image file is "flash0:simulado"', '', 'AVISO: este terminal é uma simulação educacional. Não é um IOS real.'].join('\n');
  }

  /* ---------- ping / traceroute ---------- */
  function rtt(hops, seed) { var base = Math.max(1, hops * 2); return [base, base + 1 + (seed % 2), base + 3 + (seed % 3)]; }
  function ping(lab, id, dst, o) {
    o = o || {}; var cnt = o.repeat || 5, size = o.size || 100, D = lab.D;
    var srcIp = o.source || null, fwd = S.trace(lab, id, dst, { df: o.df, size: size, srcIp: srcIp }), line = '', ok = 0, res = { out: '', ok: false, dt: 6, fwd: fwd, back: null };
    var hdr = ['Type escape sequence to abort.', 'Sending ' + cnt + ', ' + size + '-byte ICMP Echos to ' + dst + ', timeout is 2 seconds:'];
    if (srcIp) hdr.push('Packet sent with a source address of ' + srcIp);
    if (o.df) hdr.push('Packet sent with the DF bit set');
    if (S.owns(lab, D, id, dst)) { ok = cnt; line = Array(cnt + 1).join('!'); res.dt = 1; }
    else if (fwd.status === 'delivered') {
      var sip = srcIp || fwd.srcIp, back = sip ? S.trace(lab, fwd.at, sip, { srcIp: dst }) : { status: 'noroute-local' }; res.back = back;
      if (back.status === 'delivered') { ok = cnt; line = Array(cnt + 1).join('!'); res.dt = 1; } else { line = Array(cnt + 1).join('.'); res.dt = 2 * cnt; }
    } else if (fwd.status === 'unreach') { line = ''; for (var k = 0; k < cnt; k++) line += (k % 2 === 0 ? 'U' : '.'); res.dt = 2 * cnt; }
    else if (fwd.status === 'mtu') { line = Array(cnt + 1).join('M'); res.dt = 2; }
    else { line = Array(cnt + 1).join('.'); res.dt = 2 * cnt; }
    var pct = Math.floor(ok * 100 / cnt), hops = fwd.hops.length;
    var out = hdr.concat([line, 'Success rate is ' + pct + ' percent (' + ok + '/' + cnt + ')' + (ok ? ', round-trip min/avg/max = ' + (function (r) { return r[0] + '/' + r[1] + '/' + r[2]; })(rtt(hops, S.ifHash(id + dst))) + ' ms' : '')]);
    res.out = out.join('\n'); res.ok = ok === cnt; res.pct = pct; return res;
  }
  function traceroute(lab, id, dst) {
    var fwd = S.trace(lab, id, dst, {}), L = ['Type escape sequence to abort.', 'Tracing the route to ' + dst, 'VRF info: (vrf in name/id, vrf out name/id)'], n = 0;
    fwd.hops.forEach(function (h, k) { n++; var r = rtt(k + 1, S.ifHash(id + h.ip)); L.push(lpad(k + 1, 3) + ' ' + h.ip + ' ' + r[0] + ' msec ' + r[1] + ' msec ' + r[2] + ' msec'); });
    var ok = fwd.status === 'delivered', sip = fwd.srcIp;
    if (ok && sip) { var back = S.trace(lab, fwd.at, sip, { srcIp: dst }); if (back.status !== 'delivered') { ok = false; fwd.status = 'noreturn'; } }
    if (ok) return { out: L.join('\n'), dt: 3 + n, ok: true, fwd: fwd };
    if (fwd.status === 'unreach' || fwd.status === 'noroute-local') { var at = fwd.hops.length ? fwd.hops[fwd.hops.length - 1].ip : null; if (fwd.status === 'unreach') L.push(lpad(n + 1, 3) + ' ' + (fwd.hops.length ? fwd.hops[n - 1].ip : '*') + ' !N  !N  !N'); else L.push(lpad(1, 3) + ' * * *'); void at; }
    else { for (var k2 = n + 1; k2 <= n + 3; k2++) L.push(lpad(k2, 3) + ' *  *  *'); L.push('(a simulação interrompe a contagem após 3 saltos sem resposta; o IOS real continuaria até o TTL 30)'); }
    return { out: L.join('\n'), dt: 12, ok: false, fwd: fwd };
  }

  return { runningText: runningText, ifaceLines: ifaceLines, showRunning: showRunning, showStartup: showStartup, showIpIntBrief: showIpIntBrief, showInterface: showInterface, showIpInterface: showIpInterface,
    showIntStatus: showIntStatus, showTrunk: showTrunk, showSwitchport: showSwitchport, showVlanBrief: showVlanBrief, showMac: showMac, macTable: macTable, showRoute: showRoute, showRouteAddr: showRouteAddr,
    showOspfNeighbor: showOspfNeighbor, showOspfInterface: showOspfInterface, showOspf: showOspf, showBgp: showBgp, showBgpPrefix: showBgpPrefix, showBgpSummary: showBgpSummary, showBgpNeighbor: showBgpNeighbor,
    showProtocols: showProtocols, showCdp: showCdp, showLogging: showLogging, showVersion: showVersion, ping: ping, traceroute: traceroute, pad: pad, lpad: lpad };
});
