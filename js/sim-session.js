/* Rota das Redes — Central de Operações: sessão de atendimento e avaliação.
   Registra o que o aluno faz (comandos, mudanças, evidências, hipóteses, dicas, diagnóstico, documentação), permite desfazer,
   reverter e reiniciar, valida a resolução num clone convergido do laboratório e calcula a avaliação.
   Princípios: comandos de investigação NUNCA tiram pontos; resolver ≠ compreender; dicas custam pouco; nada é revelado antes do fechamento. UMD. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim-core.js'), require('./sim-cli.js'), require('./sim-incidents.js'));
  else { root.RR = root.RR || {}; root.RR.SimSession = factory(root.RR.Sim, root.RR.SimCli, root.RR.SimIncidents); }
})(typeof self !== 'undefined' ? self : this, function (S, CLI, INC) {
  'use strict';

  /* ---------- diferenças de configuração ---------- */
  var OBJ_ARRAYS = { statics: 1, nets: 1 };
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function diffObj(dev, a, b, path, out) {
    var keys = {}; Object.keys(a || {}).forEach(function (k) { keys[k] = 1; }); Object.keys(b || {}).forEach(function (k) { keys[k] = 1; });
    Object.keys(keys).forEach(function (k) {
      if (path.length === 0 && k === 'order') return;
      var x = a ? a[k] : undefined, y = b ? b[k] : undefined, p = path.concat([k]);
      if (x === undefined) x = null; if (y === undefined) y = null;
      if (same(x, y)) return;
      if (isObj(x) && isObj(y) && !OBJ_ARRAYS[k]) diffObj(dev, x, y, p, out);
      else out.push({ dev: dev, path: p, from: x, to: y });
    });
  }
  function diffCfg(snapA, snapB) {
    var out = []; Object.keys(snapB).forEach(function (dev) { diffObj(dev, snapA[dev], snapB[dev], [], out); }); return out;
  }
  function setPath(obj, path, v) {
    var o = obj; for (var i = 0; i < path.length - 1; i++) { if (!isObj(o[path[i]])) o[path[i]] = {}; o = o[path[i]]; }
    if (v === null && isObj(o) && !(path[path.length - 1] in { ipMtu: 1, ip: 1, desc: 1, cost: 1, hello: 1, dead: 1, prio: 1, net: 1, pid: 1, area: 1, rid: 1, defaultGw: 1, ospf: 1, bgp: 1, mode: 1 })) delete o[path[path.length - 1]];
    else o[path[path.length - 1]] = S.clone(v);
  }
  var OSPF_IF = { hello: 'ip ospf hello-interval', dead: 'ip ospf dead-interval', cost: 'ip ospf cost', prio: 'ip ospf priority', mtuIgnore: 'ip ospf mtu-ignore', net: 'ip ospf network', area: 'ip ospf area', pid: 'ip ospf (processo)' };
  var SW_IF = { allowed: 'switchport trunk allowed vlan', native: 'switchport trunk native vlan', access: 'switchport access vlan', mode: 'switchport mode' };
  function fmtVal(path, v) {
    var k = path[path.length - 1];
    if (v === null || v === undefined) return '(padrão / ausente)';
    if (v === true) return 'ativado'; if (v === false) return 'desativado';
    if (k === 'allowed') return v === 'all' ? 'todas (padrão)' : v.length ? S.vlanRanges(v) : 'nenhuma';
    if (k === 'statics') return v.length ? v.map(function (r) { return r.ip + '/' + r.len + ' via ' + (r.null0 ? 'Null0' : r.nh); }).join('; ') : 'nenhuma';
    if (k === 'nets' && path[0] === 'ospf') return v.length ? v.map(function (n) { return n.ip + ' ' + n.wc + ' area ' + n.area; }).join('; ') : 'nenhuma';
    if (k === 'nets') return v.length ? v.map(function (n) { return n.ip + ' mask ' + n.mask; }).join('; ') : 'nenhuma';
    if (k === 'ip' && v.a) return v.a + ' ' + v.m;
    if (Array.isArray(v)) return v.length ? v.join(', ') : 'nenhum';
    if (typeof v === 'object') return 'configurado';
    return String(v);
  }
  function humanPath(p) {
    if (p[0] === 'ifaces') { var base = 'interface ' + p[1]; if (p.length === 2) return base; if (p[2] === 'ospf') return base + ' › ' + (OSPF_IF[p[3]] || p[3]); if (p[2] === 'sw') return base + ' › ' + (SW_IF[p[3]] || p[3]);
      return base + ' › ' + ({ ipMtu: 'ip mtu', mtu: 'mtu', shutdown: 'shutdown', ip: 'ip address', desc: 'description' }[p[2]] || p[2]); }
    if (p[0] === 'ospf') return 'router ospf' + (p[1] ? ' › ' + ({ nets: 'network', passive: 'passive-interface', passiveAll: 'passive-interface default', rid: 'router-id' }[p[1]] || p[1]) : '');
    if (p[0] === 'bgp') { if (p[1] === 'nbrs') return 'router bgp › neighbor ' + (p[2] || '') + (p[3] ? ' ' + ({ nhs: 'next-hop-self', shutdown: 'shutdown', remote: 'remote-as', desc: 'description' }[p[3]] || p[3]) : ''); return 'router bgp' + (p[1] ? ' › ' + ({ nets: 'network', rid: 'bgp router-id' }[p[1]] || p[1]) : ''); }
    if (p[0] === 'vlans') return 'vlan ' + p[1];
    if (p[0] === 'statics') return 'ip route (rotas estáticas)';
    return { hostname: 'hostname', ipRouting: 'ip routing', defaultGw: 'ip default-gateway' }[p[0]] || p.join(' › ');
  }
  function describeDelta(d, label) { return (label || d.dev) + ': ' + humanPath(d.path) + ': ' + fmtVal(d.path, d.from) + ' → ' + fmtVal(d.path, d.to); }

  /* ---------- clone convergido (para validar sem mexer no laboratório "ao vivo") ---------- */
  function cloneLab(lab) {
    var c = {}; Object.keys(lab).forEach(function (k) { if (k !== 'D' && k !== 'logs') c[k] = lab[k]; });
    c = S.clone(c); c.logs = []; c.D = null; return c;
  }
  function converge(lab) { var c = cloneLab(lab); S.refresh(c, true); for (var i = 0; i < 4; i++) { c.clock += 40; S.refresh(c, true); } return c; }
  function runChecks(list, lab, ini) { return (list || []).map(function (ch) { var ok = false; try { ok = !!ch.test(lab, ini); } catch (e) { ok = false; } return { id: ch.id, label: ch.label, ok: ok }; }); }
  function allOk(list) { return list.every(function (c) { return c.ok; }); }

  /* ---------- evidências ---------- */
  function evText(e) { return e.text != null ? e.text : (e.out || '') + (e.async && e.async.length ? '\n' + e.async.join('\n') : ''); }
  function evMatch(rule, e) {
    if (rule.devs && rule.devs.indexOf(e.dev) < 0) return false;
    if (rule.act) return !!rule.act(e.act, e);
    var canon = e.canon || '', text = evText(e);
    if (rule.cmd && !rule.cmd.test(canon)) return false;
    if (rule.out && !rule.out.test(text)) return false;
    if (rule.fn && !rule.fn({ out: text, canon: canon, dev: e.dev })) return false;
    return !!(rule.cmd || rule.out || rule.fn);
  }

  /* ---------- sessão ---------- */
  function create(def) {
    if (typeof def === 'string') def = INC.get(def);
    var s = { def: def };
    s.init = function () {
      s.lab = INC.build(def); s.clis = {}; s.log = []; s.undoStack = []; s.pins = []; s.hyps = {}; s.hintsUsed = 0; s.diag = null;
      s.doc = { causa: '', acao: '', validacao: '', prevencao: '' }; s.observed = {}; s.validations = []; s.closed = false; s.finalReport = null;
      s.changes = []; s.lastChangeN = 0; s.seq = 1; s.reverts = 0; s.undos = 0; s.t0 = s.lab.clock;
    };
    s.init();
    s.reset = function () { s.init(); return s; };
    s.cli = function (dev) { return s.clis[dev] || (s.clis[dev] = CLI.create(s.lab, dev)); };
    s.devLabel = function (dev) { return s.lab.devices[dev].cfg.hostname; };
    function record(e) { e.n = s.seq++; e.t = s.lab.clock; s.log.push(e); (def.evidencias || []).forEach(function (r) { if (!s.observed[r.id] && evMatch(r, e)) s.observed[r.id] = e.n; }); return e; }

    s.run = function (dev, line) {
      var host = s.lab.devices[dev].kind === 'host', snap = host ? null : S.snapshotCfg(s.lab), since0 = host ? null : S.clone(s.lab.since), c = s.cli(dev), r = c.exec(line);
      var e = record({ kind: 'cmd', dev: dev, prompt: r.prompt, line: line, out: r.out, async: r.async || [], canon: r.canon || '', error: !!r.error, help: !!r.help, changed: !!r.changed, act: r.act || null, nextPrompt: r.nextPrompt, mode: r.mode });
      if (r.changed && snap) {
        s.undoStack.push({ snap: snap, since: since0, n: e.n, line: line, dev: dev });
        var dl = diffCfg(snap, S.snapshotCfg(s.lab)); e.deltas = dl; s.changes.push({ n: e.n, dev: dev, line: line, deltas: dl, kind: 'change' }); s.lastChangeN = e.n;
      }
      return e;
    };
    /* mensagens de console (logs) novas para um equipamento, desde a última leitura do terminal */
    s.drain = function (dev) {
      var c = s.cli(dev), lab = s.lab, fresh = lab.logs.filter(function (l) { return l.dev === dev && l.n > c.mark && l.t <= lab.clock; }).sort(function (a, b) { return a.t - b.t || a.n - b.n; });
      if (fresh.length) c.mark = Math.max.apply(null, fresh.map(function (l) { return l.n; }));
      return fresh.map(function (l) { return S.stamp(lab, l.t) + ': ' + l.text; });
    };
    s.tick = function (dt) { S.advance(s.lab, dt || 1); };
    s.wait = function (secs) { S.advance(s.lab, secs); record({ kind: 'wait', dev: null, line: 'aguardar ' + secs + ' s', out: '', canon: 'wait' }); };

    s.undo = function () {
      var u = s.undoStack.pop(); if (!u) return null;
      /* desfaz "como se a mudança não tivesse acontecido": volta a configuração E o relógio dos protocolos daquele momento */
      S.restoreCfg(s.lab, u.snap); s.lab.since = S.clone(u.since); S.refresh(s.lab, false); S.advance(s.lab, 1);
      var e = record({ kind: 'undo', dev: u.dev, line: 'desfazer: ' + u.line, out: '', canon: 'undo' }); s.changes.push({ n: e.n, dev: u.dev, line: u.line, kind: 'undo' }); s.lastChangeN = e.n; s.undos++;
      return u;
    };
    s.revertAll = function () {
      S.restoreCfg(s.lab, s.lab.initial); s.lab.since = S.clone(s.lab.initialSince); S.refresh(s.lab, false); S.advance(s.lab, 1); s.undoStack = [];
      var e = record({ kind: 'revert', dev: null, line: 'reverter todas as alterações', out: '', canon: 'revert' }); s.changes.push({ n: e.n, kind: 'revert' }); s.lastChangeN = e.n; s.reverts++;
    };
    s.netDeltas = function () { return diffCfg(s.lab.initial, S.snapshotCfg(s.lab)); };

    /* evidências fixadas pelo aluno */
    s.pin = function (n, note) {
      var e = s.log.filter(function (x) { return x.n === n; })[0]; if (!e || e.kind !== 'cmd') return null;
      if (s.pins.some(function (p) { return p.src === 'cmd' && p.n === n; })) return null;
      var p = { id: 'ev' + (s.pins.length + 1) + '-' + n, src: 'cmd', n: n, dev: e.dev, canon: e.canon, line: e.line, text: evText(e), act: e.act, note: note || '' };
      p.rules = (def.evidencias || []).filter(function (r) { return evMatch(r, p); }).map(function (r) { return r.id; }); s.pins.push(p); return p;
    };
    s.pinLog = function (logN, note) {
      var l = s.lab.logs.filter(function (x) { return x.n === logN; })[0]; if (!l) return null;
      if (s.pins.some(function (p) { return p.src === 'log' && p.n === logN; })) return null;
      var p = { id: 'lg' + (s.pins.length + 1) + '-' + logN, src: 'log', n: logN, dev: l.dev, canon: 'syslog', line: 'syslog ' + s.devLabel(l.dev), text: S.stamp(s.lab, l.t) + ': ' + l.text, act: null, note: note || '' };
      p.rules = (def.evidencias || []).filter(function (r) { return evMatch(r, p); }).map(function (r) { return r.id; }); s.pins.push(p);
      (def.evidencias || []).forEach(function (r) { if (!s.observed[r.id] && p.rules.indexOf(r.id) >= 0) s.observed[r.id] = -logN; });
      return p;
    };
    s.unpin = function (id) { s.pins = s.pins.filter(function (p) { return p.id !== id; }); Object.keys(s.hyps).forEach(function (h) { s.hyps[h].ev = s.hyps[h].ev.filter(function (x) { return x !== id; }); }); };
    s.notePin = function (id, note) { s.pins.forEach(function (p) { if (p.id === id) p.note = String(note || '').slice(0, 500); }); };

    /* hipóteses: estado null | 'analise' | 'descartada' | 'confirmada'; ev = ids de evidências fixadas */
    s.setHyp = function (hid, state, ev) { if (!def.hipoteses.some(function (h) { return h.id === hid; })) return; if (!state) { delete s.hyps[hid]; return; } s.hyps[hid] = { state: state, ev: (ev || (s.hyps[hid] && s.hyps[hid].ev) || []).filter(function (x) { return s.pins.some(function (p) { return p.id === x; }); }) }; };
    s.hint = function () { if (s.hintsUsed >= def.dicas.length) return null; return def.dicas[s.hintsUsed++]; };
    s.setDiag = function (id) { s.diag = id; };
    s.setDoc = function (f) { Object.keys(s.doc).forEach(function (k) { if (f && typeof f[k] === 'string') s.doc[k] = f[k].slice(0, 2000); }); };

    /* validação num clone convergido */
    s.validate = function (record_) {
      var c = converge(s.lab), r = { servico: runChecks(def.servico, c, s.lab.initial), raiz: runChecks(def.raiz, c, s.lab.initial), protecao: runChecks(def.protecao, c, s.lab.initial) };
      r.servicoOk = allOk(r.servico); r.raizOk = allOk(r.raiz); r.protecaoOk = allOk(r.protecao); r.resolvido = r.servicoOk && r.protecaoOk;
      if (record_ !== false) { s.validations.push({ n: s.seq, t: s.lab.clock, servicoOk: r.servicoOk, protecaoOk: r.protecaoOk }); record({ kind: 'validate', dev: null, line: 'validar resolução', out: '', canon: 'validate' }); }
      return r;
    };

    /* sondas e alertas derivados do estado atual */
    s.alerts = function () {
      var lab = s.lab, out = [];
      (def.sondas || []).forEach(function (p) { var ok = INC.reach(lab, p.from, p.to); out.push({ id: 'probe-' + p.id, kind: 'sonda', sev: ok ? 'ok' : 'critico', text: (ok ? 'OK — ' : 'Falha — ') + p.label }); });
      lab.order.forEach(function (id) {
        var d = lab.devices[id]; if (d.kind === 'host') return;
        d.cfg.order.forEach(function (n) {
          var st = lab.D.ifs[id][n], lk = S.linkOf(lab, id, n); if (!lk && !S.isSvi(n)) return;
          if (st.line === 'administratively down') out.push({ id: 'if-' + id + '-' + n, kind: 'interface', sev: 'aviso', text: d.cfg.hostname + ' ' + n + ' administrativamente desligada' });
          else if (st.proto !== 'up' && lk) out.push({ id: 'if-' + id + '-' + n, kind: 'interface', sev: 'critico', text: d.cfg.hostname + ' ' + n + ' down' });
        });
      });
      return out;
    };
    s.overlay = function () {
      var lab = s.lab, D = lab.D, seen = {}, adj = [];
      (D.ospf.nbrs || []).forEach(function (n) { var k = [n.dev, n.nbDev].sort().join('|'); if (seen['o' + k]) return; seen['o' + k] = 1; var other = D.ospf.nbrs.filter(function (m) { return m.dev === n.nbDev && m.nbDev === n.dev; })[0]; adj.push({ proto: 'OSPF', a: n.dev, b: n.nbDev, state: n.state.split('/')[0] + (other ? ' / ' + other.state : ''), ok: n.full && (!other || other.full) }); });
      (D.bgp.sess || []).forEach(function (x) {
        var peer = x.peerDev; if (!peer) lab.order.some(function (o) { var d = lab.devices[o]; return d.cfg.order.some(function (nm) { var i = d.cfg.ifaces[nm]; if (i.ip && i.ip.a === x.nbr) { peer = o; return true; } return false; }); });
        if (!peer) return; var k = [x.dev, peer].sort().join('|'); if (seen['b' + k]) return; seen['b' + k] = 1; adj.push({ proto: x.ibgp ? 'iBGP' : 'eBGP', a: x.dev, b: peer, state: x.state, ok: x.est });
      });
      return adj;
    };

    /* ---------- avaliação ---------- */
    s.report = function () {
      var lab = s.lab, ev = def.evidencias || [], keyEv = ev.filter(function (r) { return r.chave; }), W = keyEv.reduce(function (a, r) { return a + r.peso; }, 0);
      var pinnedRules = {}; s.pins.forEach(function (p) { p.rules.forEach(function (r) { pinnedRules[r] = p.id; }); });
      var evList = ev.map(function (r) { return { id: r.id, label: r.label, chave: !!r.chave, peso: r.peso, observada: !!s.observed[r.id], fixada: !!pinnedRules[r.id] }; });
      var credit = 0; keyEv.forEach(function (r) { credit += pinnedRules[r.id] ? r.peso : s.observed[r.id] ? r.peso * 0.4 : 0; });
      var bonus = ev.filter(function (r) { return !r.chave && pinnedRules[r.id]; }).length;
      var ptsEv = Math.min(25, Math.round(25 * credit / (W || 1) + bonus));
      var notesEv = []; var keyPinned = keyEv.filter(function (r) { return pinnedRules[r.id]; }).length, keyObs = keyEv.filter(function (r) { return !pinnedRules[r.id] && s.observed[r.id]; }).length;
      notesEv.push(keyPinned + ' de ' + keyEv.length + ' evidências-chave registradas' + (keyObs ? '; outras ' + keyObs + ' apareceram nos seus comandos mas não foram registradas (crédito parcial)' : '') + '.');

      /* hipóteses */
      var hy = def.hipoteses, ptsH = 0, notesH = [], hypList = [];
      function pinMatches(pinId, ids) { var p = s.pins.filter(function (x) { return x.id === pinId; })[0]; return !!p && p.rules.some(function (r) { return ids.indexOf(r) >= 0; }); }
      hy.forEach(function (h) {
        var st = s.hyps[h.id], state = st ? st.state : null, evOk = false, item = { id: h.id, txt: h.txt, certa: h.certa, state: state, comEvidencia: false, avaliacao: '' };
        if (h.certa) {
          evOk = !!st && st.ev.some(function (x) { return pinMatches(x, h.apoia || []); }); item.comEvidencia = evOk;
          if (state === 'confirmada') { ptsH += evOk ? 9 : 4; item.avaliacao = evOk ? 'Confirmada com evidência que a sustenta.' : 'Confirmada, mas sem evidência que a sustente.'; }
          else if (state === 'descartada') { item.avaliacao = 'Era a hipótese correta, mas foi descartada.'; }
          else item.avaliacao = state ? 'Ficou em análise.' : 'Não foi considerada.';
        } else {
          evOk = !!st && st.ev.some(function (x) { return pinMatches(x, h.refuta || []); }); item.comEvidencia = evOk;
          if (state === 'descartada') { ptsH += evOk ? 2 : 1; item.avaliacao = evOk ? 'Descartada com evidência.' : 'Descartada sem evidência associada.'; }
          else if (state === 'confirmada') { ptsH -= 3; item.avaliacao = 'Confirmada, mas é incorreta.'; }
          else item.avaliacao = state ? 'Ficou em análise.' : '';
        }
        hypList.push(item);
      });
      var wrongDisc = hypList.filter(function (h) { return !h.certa && h.state === 'descartada'; }).length;
      var capWrong = Math.min(6, hypList.filter(function (h) { return !h.certa && h.state === 'descartada'; }).reduce(function (a, h) { return a + (h.comEvidencia ? 2 : 1); }, 0));
      var corr = hypList.filter(function (h) { return h.certa; })[0]; var base = corr.state === 'confirmada' ? (corr.comEvidencia ? 9 : 4) : 0, neg = 3 * hypList.filter(function (h) { return !h.certa && h.state === 'confirmada'; }).length;
      ptsH = Math.max(0, Math.min(15, base + capWrong - neg)); void wrongDisc;
      if (!Object.keys(s.hyps).length) notesH.push('Nenhuma hipótese registrada.');

      /* diagnóstico */
      var dg = def.diagnosticos.filter(function (d) { return d.id === s.diag; })[0], ptsD = dg && dg.certo ? 15 : 0;
      var certo = def.diagnosticos.filter(function (d) { return d.certo; })[0];

      /* mudanças e correção */
      var val = s.validate(false), deltas = s.netDeltas(), cls = deltas.map(function (d) {
        var hit = null; def.mudancas.some(function (m) { if (m.test(d, lab)) { hit = m; return true; } return false; });
        var item = { dev: d.dev, devLabel: s.devLabel(d.dev), desc: describeDelta(d, s.devLabel(d.dev)), cls: hit ? hit.cls : null, label: hit ? hit.label : '' };
        if (!hit) { /* ablação: desfaz só esta mudança num clone e observa o efeito */
          var c = cloneLab(lab), cf = c.devices[d.dev].cfg; setPath(cf, d.path, d.from); cf.order = cf.order.filter(function (n) { return !!cf.ifaces[n]; }); Object.keys(cf.ifaces).forEach(function (n) { if (cf.order.indexOf(n) < 0) cf.order.push(n); }); var cc = converge(c);
          var prot = allOk(runChecks(def.protecao, cc, lab.initial)), serv = allOk(runChecks(def.servico, cc, lab.initial));
          if (!val.protecaoOk && prot) { item.cls = 'harmful'; item.label = 'Prejudicial: esta mudança quebra algo que funcionava.'; }
          else if (val.servicoOk && !serv) { item.cls = 'effective'; item.label = 'Mudança não prevista que contribui para restaurar o serviço — confira se é a correção adequada.'; }
          else { item.cls = 'unnecessary'; item.label = 'Desnecessária: não tem efeito no incidente.'; }
        }
        return item;
      });
      var hasFix = cls.some(function (c) { return c.cls === 'fix'; }), hasAlt = cls.some(function (c) { return c.cls === 'fixalt'; }), works = cls.filter(function (c) { return c.cls === 'workaround'; }).length, unn = cls.filter(function (c) { return c.cls === 'unnecessary'; }).length, eff = cls.some(function (c) { return c.cls === 'effective'; });
      var ptsC = 0, notesC = [], tipo = 'nenhuma';
      if (!val.servicoOk) { ptsC = 0; tipo = deltas.length ? 'sem efeito' : 'nenhuma'; notesC.push('O serviço não foi restaurado.'); }
      else if (!val.protecaoOk) { ptsC = 4; tipo = 'prejudicial'; notesC.push('O serviço voltou, mas algo que funcionava foi quebrado.'); }
      else if (hasFix && val.raizOk) { ptsC = 20; tipo = 'correcao'; }
      else if (hasAlt && val.raizOk && !works) { ptsC = 16; tipo = 'correcao-alternativa'; notesC.push('Correção válida, mas não a mais recomendada: veja o comentário da resolução.'); }
      else if (val.raizOk && !works && eff) { ptsC = 16; tipo = 'correcao-nao-prevista'; notesC.push('Correção que não estava prevista no cenário: compare com a recomendada no comentário da resolução.'); }
      else { ptsC = 10; tipo = 'contorno'; notesC.push('O serviço voltou por um contorno: a causa raiz continua presente.'); }
      if (ptsC > 0) { if (hasFix && works) { ptsC -= 3 * works; notesC.push('Ficaram contornos desnecessários junto da correção.'); } if (unn) { ptsC -= Math.min(6, 2 * unn); notesC.push(unn + ' mudança(s) desnecessária(s) permaneceram na configuração.'); } }
      ptsC = Math.max(0, ptsC);
      if (s.undos || s.reverts) notesC.push('Tentativas desfeitas durante o atendimento: ' + (s.undos + s.reverts) + ' (não tiram pontos; o que conta é a configuração final).');

      /* validação feita pelo aluno após a última mudança */
      var after = s.log.filter(function (e) { return e.n > s.lastChangeN && e.kind === 'cmd'; }), A = def.alvoTeste || {};
      var e2e = after.some(function (e) { return e.act && (e.act.kind === 'ping' || e.act.kind === 'traceroute') && e.act.ok && (A.de || []).indexOf(e.dev) >= 0 && (A.para || []).indexOf(e.act.target) >= 0; });
      var stateChk = after.some(function (e) { return A.show && A.show.test(e.canon || '') && !e.error; });
      var changedDevs = {}; deltas.forEach(function (d) { changedDevs[d.dev] = 1; });
      var saved = Object.keys(changedDevs).length > 0 && Object.keys(changedDevs).every(function (d) { return same(lab.devices[d].startup, lab.devices[d].cfg); });
      var ptsV = deltas.length ? (e2e ? 4 : 0) + (stateChk ? 3 : 0) + (saved ? 3 : 0) : 0, notesV = [];
      if (deltas.length) { if (!e2e) notesV.push('Faltou um teste fim a fim (ping/traceroute) a partir de quem tinha o problema, depois da última mudança.'); if (!stateChk) notesV.push('Faltou conferir o estado do protocolo/tabela depois da última mudança.'); if (!saved) notesV.push('A configuração não foi salva (write memory): um reload desfaria a correção.'); }
      else notesV.push('Nenhuma mudança foi feita, então não há o que validar.');

      /* documentação */
      var docOk = ['causa', 'acao', 'validacao', 'prevencao'].filter(function (k) { return (s.doc[k] || '').trim().length >= 20; }), ptsDoc = docOk.length * 2 + (def.docChave && def.docChave.test(s.doc.causa || '') ? 2 : 0), notesDoc = [];
      if (docOk.length < 4) notesDoc.push('Campos com menos de 20 caracteres: ' + ['causa', 'acao', 'validacao', 'prevencao'].filter(function (k) { return docOk.indexOf(k) < 0; }).join(', ') + '.');
      if (def.docChave && !def.docChave.test(s.doc.causa || '')) notesDoc.push('A causa registrada não menciona o elemento técnico central do incidente (verificação automática por palavra-chave, aproximada).');

      var ptsA = [5, 3, 2, 0][Math.min(3, s.hintsUsed)];
      var dims = [
        { id: 'evidencias', label: 'Evidências', pts: ptsEv, max: 25, notas: notesEv },
        { id: 'hipoteses', label: 'Hipóteses', pts: ptsH, max: 15, notas: notesH },
        { id: 'diagnostico', label: 'Diagnóstico', pts: ptsD, max: 15, notas: [dg ? (dg.certo ? 'Diagnóstico correto.' : 'Diagnóstico incorreto: ' + (dg.porque || '')) : 'Nenhum diagnóstico registrado.'] },
        { id: 'correcao', label: 'Escolha da correção', pts: ptsC, max: 20, notas: notesC },
        { id: 'validacao', label: 'Validação pós-mudança', pts: ptsV, max: 10, notas: notesV },
        { id: 'documentacao', label: 'Documentação', pts: Math.min(10, ptsDoc), max: 10, notas: notesDoc },
        { id: 'autonomia', label: 'Autonomia (dicas)', pts: ptsA, max: 5, notas: [s.hintsUsed ? s.hintsUsed + ' dica(s) usada(s).' : 'Nenhuma dica usada.'] }
      ];
      var total = dims.reduce(function (a, d) { return a + d.pts; }, 0);
      var resolvido = val.servicoOk && val.protecaoOk, compreendeu = !!(dg && dg.certo) && corr.state === 'confirmada' && corr.comEvidencia && keyPinned >= 2;
      var quad = resolvido && compreendeu ? 'Resolveu e compreendeu' : resolvido ? 'Resolveu, mas sem demonstrar a compreensão da causa' : compreendeu ? 'Compreendeu a causa, mas não resolveu' : 'Ainda não resolveu nem demonstrou a causa';
      var inv = s.log.filter(function (e) { return e.kind === 'cmd' && !e.changed && !e.error && !e.help; }).length;
      return { incidente: def.id, total: total, dims: dims, resolvido: resolvido, compreendeu: compreendeu, quadrante: quad, raizCorrigida: val.raizOk, tipoCorrecao: tipo, validacao: val,
        evidencias: evList, hipoteses: hypList, diagnostico: { escolhido: dg ? dg.txt : null, certo: !!(dg && dg.certo), correto: certo.txt }, mudancas: cls,
        numeros: { comandos: s.log.filter(function (e) { return e.kind === 'cmd'; }).length, investigacao: inv, mudancas: s.changes.filter(function (c) { return c.kind === 'change'; }).length, desfeitas: s.undos + s.reverts, validacoes: s.validations.length, dicas: s.hintsUsed, tempo: s.lab.clock - s.t0 },
        resolucao: def.resolucao };
    };
    s.close = function () { s.finalReport = s.report(); s.closed = true; return s.finalReport; };
    s.summary = function () { var r = s.finalReport || s.report(); return { sc: r.total, r: r.resolvido, u: r.compreendeu }; };
    return s;
  }

  return { create: create, diffCfg: diffCfg, describeDelta: describeDelta, humanPath: humanPath, evMatch: evMatch, converge: converge, cloneLab: cloneLab, setPath: setPath };
});
