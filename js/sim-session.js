/* Rota das Redes — Central de Operações: sessão de atendimento e avaliação.
   Registra o que o aluno faz (comandos, mudanças, evidências, hipóteses, dicas, diagnóstico, documentação), permite desfazer,
   reverter e reiniciar, valida a resolução num clone convergido do laboratório e calcula a avaliação.
   Persistência: cada ação vira um registro compacto ([tipo, relógio, ...argumentos]). Como o motor é determinístico,
   reproduzir os registros reconstrói exatamente o mesmo atendimento; uma soma de verificação confirma isso na retomada.
   Modos: 'treino' (lista de hipóteses do incidente, dicas, validação assistida) e 'avaliacao' (às cegas: catálogo geral de
   hipóteses, diagnóstico estruturado, sem dicas, sem validação assistida, tentativa e erro custa pontos).
   Princípios: comandos de investigação NUNCA tiram pontos; resolver ≠ compreender; nada é revelado antes do fechamento. UMD. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim-core.js'), require('./sim-cli.js'), require('./sim-incidents.js'));
  else { root.RR = root.RR || {}; root.RR.SimSession = factory(root.RR.Sim, root.RR.SimCli, root.RR.SimIncidents); }
})(typeof self !== 'undefined' ? self : this, function (S, CLI, INC) {
  'use strict';

  /* versão do comportamento simulado: mude quando o motor ou os incidentes mudarem de um jeito que altere a reprodução */
  var ENGINE = 'central-1.1', RUBRICA = 3;
  var MAX_LINE = 300, MAX_ACTS = 20000, MAX_SPAN = 86400, EXACT_GAP = 3600;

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
    /* defesa em profundidade: os caminhos vêm de diferenças de configuração, mas nunca tocam no protótipo */
    if (!Array.isArray(path) || !path.length || path.some(function (k) { return k === '__proto__' || k === 'constructor' || k === 'prototype'; })) return;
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

  /* ---------- documentação: heurística simples contra texto de enchimento ---------- */
  var DOC_FIELDS = ['causa', 'acao', 'validacao', 'prevencao'];
  function normText(t) { return String(t || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function docQuality(doc) {
    var seen = {}, res = {};
    DOC_FIELDS.forEach(function (k) {
      var t = normText(doc[k]), words = t.match(/[a-z0-9à-ü\/.\-]{2,}/g) || [], uniq = {}; words.forEach(function (w) { uniq[w] = 1; });
      var ok = t.length >= 20 && Object.keys(uniq).length >= 4, dup = ok && !!seen[t]; if (ok) seen[t] = 1;
      res[k] = ok && !dup ? 'ok' : dup ? 'repetido' : 'curto';
    });
    return res;
  }

  /* ---------- 0.6: comentário técnico único com quatro rótulos-guia ----------
     Mede só presença e completude de cada parte. A correção técnica da causa vem do diagnóstico estruturado, das
     evidências e do estado do simulador, nunca de palavras-chave do texto. */
  var SECOES = [['problema', 'Problema'], ['causa', 'Causa raiz'], ['acoes', 'Ações'], ['resultado', 'Resultado']];
  var MODELO_COMENTARIO = 'Problema:\n\nCausa raiz:\n\nAções:\n\nResultado:\n';
  var RE_SEC = /^\s*(problema|causa(?:\s+raiz)?|a[cçCÇ][oõOÕ]es|a[cçCÇ][aãAÃ]o|resultado)\s*[:\-–]\s?(.*)$/i;
  function parseComment(txt) {
    var out = { problema: '', causa: '', acoes: '', resultado: '' }, cur = null, livre = [], achou = false;
    String(txt || '').split(/\r?\n/).forEach(function (line) {
      var m = line.match(RE_SEC);
      if (m) {
        var k = m[1].toLowerCase(); achou = true;
        cur = k.indexOf('causa') === 0 ? 'causa' : k.charAt(0) === 'a' ? 'acoes' : k;
        out[cur] += (out[cur] ? ' ' : '') + m[2];
      } else if (cur) out[cur] += (out[cur] ? ' ' : '') + line;
      else livre.push(line);
    });
    Object.keys(out).forEach(function (k) { out[k] = out[k].replace(/\s+/g, ' ').trim(); });
    return { secoes: out, rotulos: achou, livre: livre.join(' ').replace(/\s+/g, ' ').trim() };
  }
  function commentQuality(txt) {
    var p = parseComment(txt), seen = {}, res = {};
    SECOES.forEach(function (x) {
      var k = x[0], t = normText(p.secoes[k]), words = t.match(/[a-z0-9à-ü\/.\-]{2,}/g) || [], uniq = {}; words.forEach(function (w) { uniq[w] = 1; });
      /* repetição: mesmo conjunto de palavras de outra parte (pega cópia e cópia duplicada) */
      var chave = Object.keys(uniq).sort().join(' '), ok = t.length >= 20 && Object.keys(uniq).length >= 4, dup = ok && !!seen[chave]; if (ok) seen[chave] = 1;
      res[k] = ok && !dup ? 'ok' : dup ? 'repetido' : 'curto';
    });
    /* texto sem nenhum rótulo: vale como uma parte só, para não zerar quem escreveu tudo junto */
    if (!p.rotulos) { var t2 = normText(p.livre), w2 = t2.match(/[a-z0-9à-ü\/.\-]{2,}/g) || [], u2 = {}; w2.forEach(function (w) { u2[w] = 1; }); res.semRotulos = true; if (t2.length >= 20 && Object.keys(u2).length >= 4) res.problema = 'ok'; }
    res.ok = SECOES.filter(function (x) { return res[x[0]] === 'ok'; }).length;
    return res;
  }
  /* atendimentos salvos antes da 0.6 tinham quatro campos; viram um comentário com os rótulos novos */
  function legacyComment(doc) {
    doc = doc || {}; if (!doc.causa && !doc.acao && !doc.validacao && !doc.prevencao) return '';
    return 'Causa raiz: ' + (doc.causa || '') + '\nAções: ' + (doc.acao || '') + '\nResultado: ' + [doc.validacao || '', doc.prevencao || ''].join(' ').trim();
  }
  var STATUS = { resolvido: 'Resolvido', parcial: 'Parcialmente resolvido', 'nao-resolvido': 'Não resolvido', inconclusivo: 'Inconclusivo' };

  /* ---------- hash curto (verificação de integridade da retomada) ---------- */
  function fnv(str) { var h = 0x811c9dc5; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }
  function sigOf(def) { return fnv(JSON.stringify(def.configs) + '|' + JSON.stringify(def.hosts || {}) + '|' + ENGINE); }

  /* ---------- sessão ---------- */
  function create(def, opts) {
    if (typeof def === 'string') def = INC.get(def);
    opts = opts || {};
    var s = { def: def, mode: opts.mode === 'avaliacao' ? 'avaliacao' : 'treino', blind: !!opts.blind, onChange: null };
    var aval = s.mode === 'avaliacao';
    s.init = function () {
      s.lab = INC.build(def); s.clis = {}; s.log = []; s.undoStack = []; s.pins = []; s.hyps = {}; s.hintsUsed = 0; s.diag = null; s.diagEval = { dev: '', cat: '', txt: '' };
      s.doc = { causa: '', acao: '', validacao: '', prevencao: '' }; s.comment = ''; s.status = ''; s.observed = {}; s.validations = []; s.closed = false; s.finalReport = null;
      s.changes = []; s.lastChangeN = 0; s.seq = 1; s.reverts = 0; s.undos = 0; s.discarded = 0; s.impacts = []; s.protOk = true; s.t0 = s.lab.clock; s.acts = []; s.outHash = '0';
    };
    s.init();
    s.reset = function () { s.init(); if (s.onChange) try { s.onChange('reset'); } catch (e) { /* nada */ } return s; };
    s.cli = function (dev) { return s.clis[dev] || (s.clis[dev] = CLI.create(s.lab, dev)); };
    s.devLabel = function (dev) { return s.lab.devices[dev] ? s.lab.devices[dev].cfg.hostname : String(dev); };
    function record(e) { e.n = s.seq++; e.t = s.lab.clock; s.log.push(e); s.outHash = fnv(s.outHash + '|' + e.kind + '|' + (e.out || '') + '|' + (e.async || []).join('\n')); (def.evidencias || []).forEach(function (r) { if (!s.observed[r.id] && evMatch(r, e)) s.observed[r.id] = e.n; }); return e; }
    /* registro de ações (persistência); edições de texto seguidas viram uma só */
    function note(kind, args) {
      var last = s.acts[s.acts.length - 1];
      if (last && last[0] === kind && (kind === 'doc' || kind === 'de')) s.acts[s.acts.length - 1] = [kind, last[1], Object.assign({}, last[2], args[0])];
      else if (last && last[0] === kind && kind === 'cm') s.acts[s.acts.length - 1] = [kind, last[1], args[0]];
      else if (last && kind === 'np' && last[0] === 'np' && last[2] === args[0]) s.acts[s.acts.length - 1] = [kind, last[1]].concat(args);
      else s.acts.push([kind, s.lab.clock].concat(args));
      if (s.onChange) try { s.onChange(kind); } catch (e) { /* a UI trata */ }
    }

    s.run = function (dev, line) {
      if (!s.lab.devices[dev]) return null;
      line = String(line == null ? '' : line).replace(/[\r\n]+/g, ' ').slice(0, MAX_LINE);
      var c = s.cli(dev); note('r', [dev, line, c.mark]);
      var host = s.lab.devices[dev].kind === 'host', snap = host ? null : S.snapshotCfg(s.lab), since0 = host ? null : S.clone(s.lab.since), r = c.exec(line);
      var e = record({ kind: 'cmd', dev: dev, prompt: r.prompt, line: line, out: r.out, async: r.async || [], canon: r.canon || '', error: !!r.error, help: !!r.help, changed: !!r.changed, act: r.act || null, nextPrompt: r.nextPrompt, mode: r.mode });
      if (r.changed && snap) {
        s.undoStack.push({ snap: snap, since: since0, n: e.n, line: line, dev: dev });
        var dl = diffCfg(snap, S.snapshotCfg(s.lab)); e.deltas = dl; s.changes.push({ n: e.n, dev: dev, line: line, deltas: dl, kind: 'change' }); s.lastChangeN = e.n;
        checkImpact(e);
      }
      return e;
    };
    /* impacto em produção: a mudança quebrou algo que funcionava (mesmo que depois seja desfeita)? */
    function checkImpact(e) {
      var prot = runChecks(def.protecao, converge(s.lab), s.lab.initial), ok = allOk(prot);
      if (s.protOk && !ok) s.impacts.push({ n: e.n, dev: e.dev, line: e.line, falhas: prot.filter(function (c) { return !c.ok; }).map(function (c) { return c.label; }) });
      s.protOk = ok;
    }
    /* mensagens de console (logs) novas para um equipamento, desde a última leitura do terminal */
    s.drain = function (dev) {
      var c = s.cli(dev), lab = s.lab, fresh = lab.logs.filter(function (l) { return l.dev === dev && l.n > c.mark && l.t <= lab.clock; }).sort(function (a, b) { return a.t - b.t || a.n - b.n; });
      if (fresh.length) c.mark = Math.max.apply(null, fresh.map(function (l) { return l.n; }));
      return fresh.map(function (l) { return S.stamp(lab, l.t) + ': ' + l.text; });
    };
    s.tick = function (dt) { S.advance(s.lab, dt || 1); };
    s.wait = function (secs) { secs = Math.max(1, Math.min(600, Math.floor(+secs || 10))); note('w', [secs]); S.advance(s.lab, secs); record({ kind: 'wait', dev: null, line: 'aguardar ' + secs + ' s', out: '', canon: 'wait' }); };

    s.undo = function () {
      var u = s.undoStack.pop(); if (!u) return null;
      note('u', []);
      /* desfaz "como se a mudança não tivesse acontecido": volta a configuração E o relógio dos protocolos daquele momento */
      S.restoreCfg(s.lab, u.snap); s.lab.since = S.clone(u.since); S.refresh(s.lab, false); S.advance(s.lab, 1);
      var e = record({ kind: 'undo', dev: u.dev, line: 'desfazer: ' + u.line, out: '', canon: 'undo' }); s.changes.push({ n: e.n, dev: u.dev, line: u.line, kind: 'undo' }); s.lastChangeN = e.n; s.undos++; s.discarded++;
      s.protOk = allOk(runChecks(def.protecao, converge(s.lab), s.lab.initial));
      return u;
    };
    s.revertAll = function () {
      note('R', []);
      s.discarded += s.undoStack.length;
      S.restoreCfg(s.lab, s.lab.initial); s.lab.since = S.clone(s.lab.initialSince); S.refresh(s.lab, false); S.advance(s.lab, 1); s.undoStack = [];
      var e = record({ kind: 'revert', dev: null, line: 'reverter todas as alterações', out: '', canon: 'revert' }); s.changes.push({ n: e.n, kind: 'revert' }); s.lastChangeN = e.n; s.reverts++; s.protOk = true;
    };
    s.netDeltas = function () { return diffCfg(s.lab.initial, S.snapshotCfg(s.lab)); };

    /* evidências fixadas pelo aluno */
    s.pin = function (n, note_) {
      var e = s.log.filter(function (x) { return x.n === n; })[0]; if (!e || e.kind !== 'cmd') return null;
      if (s.pins.some(function (p) { return p.src === 'cmd' && p.n === n; })) return null;
      note('p', [n]);
      var p = { id: 'ev' + (s.pins.length + 1) + '-' + n, src: 'cmd', n: n, dev: e.dev, canon: e.canon, line: e.line, text: evText(e), act: e.act, note: '' };
      p.rules = (def.evidencias || []).filter(function (r) { return evMatch(r, p); }).map(function (r) { return r.id; }); s.pins.push(p);
      if (note_) s.notePin(p.id, note_);
      return p;
    };
    s.pinLog = function (logN, note_) {
      var l = s.lab.logs.filter(function (x) { return x.n === logN; })[0]; if (!l || l.t > s.lab.clock) return null;
      if (s.pins.some(function (p) { return p.src === 'log' && p.n === logN; })) return null;
      note('pl', [logN]);
      var p = { id: 'lg' + (s.pins.length + 1) + '-' + logN, src: 'log', n: logN, dev: l.dev, canon: 'syslog', line: 'syslog ' + s.devLabel(l.dev), text: S.stamp(s.lab, l.t) + ': ' + l.text, act: null, note: '' };
      p.rules = (def.evidencias || []).filter(function (r) { return evMatch(r, p); }).map(function (r) { return r.id; }); s.pins.push(p);
      (def.evidencias || []).forEach(function (r) { if (!s.observed[r.id] && p.rules.indexOf(r.id) >= 0) s.observed[r.id] = -logN; });
      if (note_) s.notePin(p.id, note_);
      return p;
    };
    s.unpin = function (id) { if (!s.pins.some(function (p) { return p.id === id; })) return; note('up', [id]); s.pins = s.pins.filter(function (p) { return p.id !== id; }); Object.keys(s.hyps).forEach(function (h) { s.hyps[h].ev = s.hyps[h].ev.filter(function (x) { return x !== id; }); }); };
    s.notePin = function (id, txt) { txt = String(txt || '').slice(0, 500); var p = s.pins.filter(function (x) { return x.id === id; })[0]; if (!p || p.note === txt) return; note('np', [id, txt]); p.note = txt; };

    /* hipóteses: estado null | 'analise' | 'descartada' | 'confirmada'; ev = ids de evidências fixadas */
    var HSTATES = { analise: 1, descartada: 1, confirmada: 1 };
    s.hypOptions = function () { return aval ? INC.HIPOTESES : def.hipoteses; };
    s.setHyp = function (hid, state, ev) {
      if (!s.hypOptions().some(function (h) { return h.id === hid; })) return;
      if (state && !HSTATES[state]) return;
      note('h', [hid, state || null, Array.isArray(ev) ? ev.slice(0, 50) : null]);
      if (!state) { delete s.hyps[hid]; return; }
      s.hyps[hid] = { state: state, ev: ((Array.isArray(ev) ? ev : null) || (s.hyps[hid] && s.hyps[hid].ev) || []).filter(function (x) { return s.pins.some(function (p) { return p.id === x; }); }) };
    };
    s.hint = function () { if (aval || s.hintsUsed >= def.dicas.length) return null; note('hint', []); return def.dicas[s.hintsUsed++]; };
    s.setDiag = function (id) { if (aval || !def.diagnosticos.some(function (d) { return d.id === id; })) return; note('d', [id]); s.diag = id; };
    s.setDiagEval = function (f) {
      if (!aval || !isObj(f)) return; var o = {};
      if (typeof f.dev === 'string' && (f.dev === '' || s.lab.devices[f.dev])) o.dev = f.dev;
      if (typeof f.cat === 'string' && (f.cat === '' || INC.CATEGORIAS.some(function (c) { return c[0] === f.cat; }))) o.cat = f.cat;
      if (typeof f.txt === 'string') o.txt = f.txt.slice(0, 1000);
      if (!Object.keys(o).length) return; note('de', [o]); Object.assign(s.diagEval, o);
    };
    s.setComment = function (txt) { txt = String(txt == null ? '' : txt).slice(0, 4000); if (txt === s.comment) return; note('cm', [txt]); s.comment = txt; };
    s.setStatus = function (st) { st = String(st || ''); if (st && !STATUS.hasOwnProperty(st)) return; if (st === s.status) return; note('st', [st]); s.status = st; };
    s.commentText = function () { return s.comment || legacyComment(s.doc); };
    s.setDoc = function (f) { if (!isObj(f)) return; var o = {}; DOC_FIELDS.forEach(function (k) { if (typeof f[k] === 'string') o[k] = f[k].slice(0, 2000); }); if (!Object.keys(o).length) return; note('doc', [o]); Object.assign(s.doc, o); };

    /* validação num clone convergido */
    s.validate = function (record_) {
      if (record_ !== false) note('v', []);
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

    /* modelo de hipóteses para a avaliação: chave → {certa, apoia, refuta, rel} */
    function hypModel() {
      var m = {};
      if (!aval) { def.hipoteses.forEach(function (h) { m[h.id] = { id: h.id, txt: h.txt, certa: !!h.certa, apoia: h.apoia || [], refuta: h.refuta || [], rel: true }; }); return m; }
      INC.HIPOTESES.forEach(function (g) { m[g.id] = { id: g.id, txt: g.txt, certa: false, apoia: [], refuta: [], rel: false }; });
      def.hipoteses.forEach(function (h) { var x = m[h.g]; if (!x) return; x.rel = true; if (h.certa) { x.certa = true; x.apoia = x.apoia.concat(h.apoia || []); } else x.refuta = x.refuta.concat(h.refuta || []); });
      return m;
    }
    /* qualidade da associação: quantas evidências associadas são pertinentes (rel) do total (tot) */
    function assocQuality(evIds, ids) {
      var assoc = (evIds || []).map(function (id) { return s.pins.filter(function (p) { return p.id === id; })[0]; }).filter(Boolean);
      var rel = assoc.filter(function (p) { return p.rules.some(function (r) { return ids.indexOf(r) >= 0; }); }).length;
      return { rel: rel, tot: assoc.length, good: rel >= 1 && rel * 2 >= assoc.length };
    }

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
      var relPins = s.pins.filter(function (p) { return p.rules.length; }).length, noise = s.pins.length - relPins;
      if (s.pins.length >= 6 && noise > 2 * relPins) { ptsEv = Math.round(ptsEv * 0.75); notesEv.push('Muitas evidências sem relação com o incidente (' + noise + ' de ' + s.pins.length + '): registre as que sustentam ou descartam hipóteses.'); }

      /* hipóteses */
      var model = hypModel(), ptsH, notesH = [], hypList = [], base = 0, disc = 0, neg = 0, corr = null;
      Object.keys(model).forEach(function (k) {
        var h = model[k], st = s.hyps[k], state = st ? st.state : null, item = { id: k, txt: h.txt, certa: h.certa, rel: h.rel, state: state, comEvidencia: false, avaliacao: '' };
        if (h.certa) {
          var q = assocQuality(st && st.ev, h.apoia); item.comEvidencia = q.good; corr = item;
          if (state === 'confirmada') { base = q.good ? 9 : q.rel ? 6 : 4; item.avaliacao = q.good ? 'Confirmada com evidência que a sustenta.' : q.rel ? 'Confirmada, mas junto de muitas evidências sem relação com ela.' : 'Confirmada, mas sem evidência que a sustente.'; }
          else if (state === 'descartada') item.avaliacao = 'Era a hipótese correta, mas foi descartada.';
          else item.avaliacao = state ? 'Ficou em análise.' : 'Não foi considerada.';
        } else if (h.rel) {
          var q2 = assocQuality(st && st.ev, h.refuta); item.comEvidencia = q2.good;
          if (state === 'descartada') { disc += q2.good ? 2 : q2.rel ? 1 : 0; item.avaliacao = q2.good ? 'Descartada com evidência.' : q2.rel ? 'Descartada, mas junto de evidências sem relação.' : 'Descartada sem evidência associada (não pontua).'; }
          else if (state === 'confirmada') { neg += 3; item.avaliacao = 'Confirmada, mas é incorreta.'; }
          else item.avaliacao = state ? 'Ficou em análise.' : '';
        } else {
          if (state === 'descartada') item.avaliacao = 'Descartada (não se aplica a este incidente; não pontua).';
          else if (state === 'confirmada') { neg += 3; item.avaliacao = 'Confirmada, mas não é a causa deste incidente.'; }
          else item.avaliacao = state ? 'Ficou em análise.' : '';
        }
        hypList.push(item);
      });
      ptsH = Math.max(0, Math.min(15, base + Math.min(6, disc) - neg));
      if (!Object.keys(s.hyps).length) notesH.push('Nenhuma hipótese registrada.');
      if (neg) notesH.push('Hipóteses incorretas confirmadas tiram pontos.');

      /* diagnóstico */
      var ptsD, diagCerto, notesD = [], escolhido = null, certo = def.diagnosticos.filter(function (d) { return d.certo; })[0];
      if (aval) {
        var A = def.diagAval || { devs: [], cats: [], chave: /$^/ }, de = s.diagEval || {}, txt = (de.txt || '').trim();
        /* 0.6: só as escolhas estruturadas pontuam; a descrição livre é registro, nunca critério por palavra-chave */
        var catOk = A.cats.indexOf(de.cat) >= 0, devOk = A.devs.indexOf(de.dev) >= 0, devPart = !devOk && (A.parcial || []).indexOf(de.dev) >= 0;
        ptsD = (catOk ? 8 : 0) + (devOk ? 7 : devPart ? 3 : 0); diagCerto = catOk && devOk;
        var catTxt = (INC.CATEGORIAS.filter(function (c) { return c[0] === de.cat; })[0] || [0, 'não informada'])[1];
        escolhido = de.dev || de.cat || txt ? 'Equipamento: ' + (de.dev ? s.devLabel(de.dev) : 'não informado') + ' · Tecnologia: ' + catTxt + (txt ? ' · "' + txt + '"' : '') : null;
        notesD.push(!escolhido ? 'Nenhum diagnóstico registrado.' : 'Tecnologia ' + (catOk ? 'correta' : 'incorreta') + '; equipamento ' + (devOk ? 'correto' : devPart ? 'relacionado, mas não é onde está a causa' : 'incorreto') + '.');
      } else {
        var dg = def.diagnosticos.filter(function (d) { return d.id === s.diag; })[0];
        ptsD = dg && dg.certo ? 15 : 0; diagCerto = !!(dg && dg.certo); escolhido = dg ? dg.txt : null;
        notesD.push(dg ? (dg.certo ? 'Diagnóstico correto.' : 'Diagnóstico incorreto: ' + (dg.porque || '')) : 'Nenhum diagnóstico registrado.');
      }

      /* mudanças e correção */
      var val = s.validate(false), deltas = s.netDeltas(), cls = deltas.map(function (d) {
        var hit = null; def.mudancas.some(function (m) { var ok = false; try { ok = !!m.test(d, lab); } catch (e) { ok = false; } if (ok) { hit = m; return true; } return false; });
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
      var impactos = s.impacts.map(function (x) { return { dev: s.devLabel(x.dev), line: x.line, falhas: x.falhas }; });
      if (impactos.length) notesC.push('Durante o atendimento, ' + impactos.length + ' mudança(s) quebraram algo que funcionava (ex.: "' + impactos[0].line + '" em ' + impactos[0].dev + ').');
      if (s.discarded) notesC.push('Mudanças feitas e depois desfeitas: ' + s.discarded + '.');
      if (aval && val.protecaoOk && ptsC > 0) {
        var pen = Math.min(4, Math.max(0, s.discarded - 2)) + Math.min(6, 3 * impactos.length);
        if (pen) { ptsC -= pen; notesC.push('No modo avaliação, tentativa e erro em produção e interrupções causadas durante o atendimento custam pontos (−' + pen + ').'); }
      } else if (!aval && (s.discarded || impactos.length)) notesC.push('No treino isso não tira pontos; no modo avaliação, tira.');
      ptsC = Math.max(0, ptsC);

      /* validação feita pelo aluno após a última mudança */
      var after = s.log.filter(function (e) { return e.n > s.lastChangeN && e.kind === 'cmd'; }), AT = def.alvoTeste || {};
      var e2e = after.some(function (e) { return e.act && (e.act.kind === 'ping' || e.act.kind === 'traceroute') && e.act.ok && (AT.de || []).indexOf(e.dev) >= 0 && (AT.para || []).indexOf(e.act.target) >= 0; });
      var stateChk = after.some(function (e) { return AT.show && (AT.estadoDe || []).indexOf(e.dev) >= 0 && AT.show.test(e.canon || '') && !e.error; });
      var changedDevs = {}; deltas.forEach(function (d) { changedDevs[d.dev] = 1; });
      var saved = Object.keys(changedDevs).length > 0 && Object.keys(changedDevs).every(function (d) { return same(lab.devices[d].startup, lab.devices[d].cfg); });
      var ptsV = deltas.length ? (e2e ? 4 : 0) + (stateChk ? 3 : 0) + (saved ? 3 : 0) : 0, notesV = [];
      if (deltas.length) { if (!e2e) notesV.push('Faltou um teste fim a fim (ping/traceroute) a partir de quem tinha o problema, depois da última mudança.'); if (!stateChk) notesV.push('Faltou conferir o estado do protocolo/tabela depois da última mudança.'); if (!saved) notesV.push('A configuração não foi salva (write memory): um reload desfaria a correção.'); }
      else notesV.push('Nenhuma mudança foi feita, então não há o que validar.');

      var ptsA = aval ? 5 : [5, 3, 2, 0][Math.min(3, s.hintsUsed)];
      /* comentário técnico (presença e completude) e resultado declarado x estado real */
      var cq = commentQuality(s.commentText()), notesDoc = [], LBL = { problema: 'Problema', causa: 'Causa raiz', acoes: 'Ações', resultado: 'Resultado' };
      var faltam = SECOES.filter(function (x) { return cq[x[0]] === 'curto'; }).map(function (x) { return LBL[x[0]]; }), reps = SECOES.filter(function (x) { return cq[x[0]] === 'repetido'; }).map(function (x) { return LBL[x[0]]; });
      if (cq.semRotulos && cq.ok) notesDoc.push('O comentário não usa os rótulos Problema, Causa raiz, Ações e Resultado: contou como uma parte só.');
      if (faltam.length) notesDoc.push('Partes vazias ou curtas demais (menos de 20 caracteres ou 4 palavras): ' + faltam.join(', ') + '.');
      if (reps.length) notesDoc.push('Partes com o mesmo texto de outra não contam: ' + reps.join(', ') + '.');
      notesDoc.push('O texto é avaliado só pela presença e completude. A correção técnica da causa vem do diagnóstico, das evidências e do estado da rede.');
      var realSt = val.servicoOk && val.protecaoOk && val.raizOk && tipo !== 'contorno'
        ? 'resolvido' : val.servicoOk ? 'parcial' : 'nao-resolvido';
      var decl = s.status || '', coerente = !decl ? null : decl === 'inconclusivo' ? realSt !== 'resolvido' : decl === realSt;
      var ptsV2 = deltas.length ? (e2e ? 6 : 0) + (stateChk ? 5 : 0) + (saved ? 4 : 0) : 0;
      if (decl === 'resolvido' && realSt !== 'resolvido') { ptsV2 = Math.max(0, ptsV2 - 5); notesV.push('Você declarou "Resolvido", mas o estado real é "' + STATUS[realSt] + '" (−5): confirme antes de afirmar.'); }
      else if (!decl) notesV.push('O resultado do atendimento não foi declarado no fechamento.');
      else if (coerente === false) notesV.push('Resultado declarado: "' + STATUS[decl] + '"; estado real: "' + STATUS[realSt] + '".');

      /* rubrica 3: mantém os pesos da v2 e distingue correção de contorno no resultado. */
      var hintPen = aval ? 0 : [0, 2, 3, 5][Math.min(3, s.hintsUsed)];
      var ptsRaiz = Math.max(0, Math.min(25, Math.round(25 * (ptsH + ptsD) / 30) - hintPen));
      var notesRaiz = notesD.concat(notesH); if (hintPen) notesRaiz.push(s.hintsUsed + ' dica(s) usada(s) (−' + hintPen + ').');
      var componentes = [
        { id: 'evidencias', label: 'Evidências (bruto)', pts: ptsEv, max: 25 }, { id: 'hipoteses', label: 'Hipóteses', pts: ptsH, max: 15 },
        { id: 'diagnostico', label: 'Diagnóstico', pts: ptsD, max: 15 }, { id: 'correcao', label: 'Correção (bruto)', pts: ptsC, max: 20 },
        { id: 'validacao', label: 'Validação (bruto)', pts: ptsV, max: 10 }, { id: 'autonomia', label: 'Autonomia (dicas)', pts: ptsA, max: 5 }
      ];
      var dims = [
        { id: 'causa', label: 'Causa raiz', pts: ptsRaiz, max: 25, notas: notesRaiz },
        { id: 'evidencias', label: 'Evidências', pts: Math.min(20, Math.round(ptsEv * 20 / 25)), max: 20, notas: notesEv },
        { id: 'correcao', label: 'Correção', pts: Math.min(30, Math.round(ptsC * 1.5)), max: 30, notas: notesC },
        { id: 'validacao', label: 'Validação', pts: ptsV2, max: 15, notas: notesV },
        { id: 'documentacao', label: 'Documentação', pts: Math.round(10 * cq.ok / 4), max: 10, notas: notesDoc }
      ];
      var total = dims.reduce(function (a, d) { return a + d.pts; }, 0);
      var resolvido = val.servicoOk && val.protecaoOk, compreendeu = diagCerto && !!corr && corr.state === 'confirmada' && corr.comEvidencia && keyPinned >= 2;
      var quad = realSt === 'resolvido'
        ? (compreendeu ? 'Resolveu e compreendeu' : 'Resolveu, mas sem demonstrar a compreensão da causa')
        : realSt === 'parcial' ? 'Restabeleceu o serviço com pendências'
        : (compreendeu ? 'Compreendeu a causa, mas não resolveu' : 'Ainda não resolveu nem demonstrou a causa');
      var investigacoes = new Set();
      s.log.forEach(function (e) {
        if (e.kind === 'cmd' && !e.changed && !e.error && !e.help &&
            /^(show|ping|traceroute|ip addr|ip route|debug)( |$)/.test(e.canon)) investigacoes.add(e.dev + '\n' + e.canon);
      });
      var inv = investigacoes.size;
      return { rubrica: RUBRICA, componentes: componentes, comentario: { qualidade: cq, ok: cq.ok }, status: { declarado: decl, real: realSt, coerente: coerente },
        validacaoAluno: { fimAFim: e2e, estado: stateChk, salvo: saved },
        incidente: def.id, modo: s.mode, asCegas: aval && s.blind, total: total, dims: dims, resolvido: resolvido, compreendeu: compreendeu, quadrante: quad, raizCorrigida: val.raizOk, tipoCorrecao: tipo, validacao: val,
        evidencias: evList, hipoteses: hypList, diagnostico: { escolhido: escolhido, certo: diagCerto, correto: certo.txt }, mudancas: cls, impactos: impactos,
        numeros: { comandos: s.log.filter(function (e) { return e.kind === 'cmd'; }).length, investigacao: inv, mudancas: s.changes.filter(function (c) { return c.kind === 'change'; }).length, desfeitas: s.discarded, validacoes: s.validations.length, dicas: s.hintsUsed, tempo: s.lab.clock - s.t0, evidenciasFixadas: s.pins.length },
        resolucao: def.resolucao };
    };
    s.close = function () { if (!s.closed) { s.finalReport = s.report(); s.closed = true; } return s.finalReport; };
    s.summary = function () { var r = s.finalReport || s.report(); return { sc: r.total, r: r.resolvido, u: r.compreendeu }; };

    /* ---------- persistência ---------- */
    s.toRecord = function () {
      return { v: 1, id: def.id, mode: s.mode, blind: s.blind, eng: ENGINE, sig: sigOf(def), acts: s.acts.slice(), clock: s.lab.clock, t0: s.t0,
        check: { seq: s.lab.seq, n: s.seq, out: s.outHash, cfg: fnv(JSON.stringify(S.snapshotCfg(s.lab))) } };
    };
    return s;
  }

  /* ---------- retomada: reproduz o registro de ações ---------- */
  var APPLY = {
    r: function (s, a) { if (typeof a[0] !== 'string' || typeof a[1] !== 'string' || !s.lab.devices[a[0]]) throw new Error('comando inválido'); var c = s.cli(a[0]); if (typeof a[2] === 'number' && isFinite(a[2])) c.mark = a[2]; s.run(a[0], a[1]); },
    w: function (s, a) { s.wait(a[0]); }, u: function (s) { s.undo(); }, R: function (s) { s.revertAll(); },
    p: function (s, a) { s.pin(a[0]); }, pl: function (s, a) { s.pinLog(a[0]); }, up: function (s, a) { s.unpin(a[0]); }, np: function (s, a) { s.notePin(a[0], a[1]); },
    h: function (s, a) { s.setHyp(a[0], a[1], a[2]); }, hint: function (s) { s.hint(); }, d: function (s, a) { s.setDiag(a[0]); }, de: function (s, a) { s.setDiagEval(a[0]); },
    doc: function (s, a) { s.setDoc(a[0]); }, v: function (s) { s.validate(); },
    cm: function (s, a) { s.setComment(a[0]); }, st: function (s, a) { s.setStatus(a[0]); }
  };
  function checkRecord(rec) {
    if (!rec || typeof rec !== 'object') return 'registro ausente';
    if (rec.v !== 1) return 'versão de registro desconhecida';
    if (typeof rec.id !== 'string' || !INC.get(rec.id)) return 'incidente desconhecido';
    if (rec.mode !== 'treino' && rec.mode !== 'avaliacao') return 'modo inválido';
    if (!Array.isArray(rec.acts) || rec.acts.length > MAX_ACTS) return 'registro de ações inválido';
    if (typeof rec.clock !== 'number' || !isFinite(rec.clock)) return 'relógio inválido';
    for (var i = 0; i < rec.acts.length; i++) {
      var a = rec.acts[i]; if (!Array.isArray(a) || !APPLY.hasOwnProperty(a[0]) || typeof a[1] !== 'number' || !isFinite(a[1])) return 'ação ' + i + ' inválida';
    }
    return null;
  }
  /* avança como a página avançou (1 s por vez); lacunas grandes (registro estranho) avançam de uma vez e marcam aproximação */
  function catchUp(lab, t, limit, st) {
    if (t > limit) { t = limit; st.approx = true; }
    var gap = t - lab.clock; if (gap <= 1e-9) return;
    if (gap > EXACT_GAP) { S.advance(lab, gap); st.approx = true; return; }
    while (lab.clock + 1e-9 < t) S.advance(lab, Math.min(1, t - lab.clock));
  }
  function restore(rec) {
    var err = checkRecord(rec); if (err) return { error: err };
    var def = INC.get(rec.id), s = create(def, { mode: rec.mode, blind: !!rec.blind }), warn = [], limit = s.lab.clock + MAX_SPAN, st = { approx: false };
    if (rec.eng !== ENGINE || rec.sig !== sigOf(def)) warn.push('versao');
    try {
      rec.acts.forEach(function (a) { catchUp(s.lab, a[1], limit, st); APPLY[a[0]](s, a.slice(2)); });
      catchUp(s.lab, rec.clock, limit, st);
    } catch (e) { return { error: 'não foi possível reproduzir o atendimento (' + (e && e.message ? e.message : 'erro') + ')' }; }
    var now = s.toRecord();
    if (st.approx || !rec.check || rec.check.seq !== now.check.seq || rec.check.n !== now.check.n || rec.check.cfg !== now.check.cfg || rec.check.out !== now.check.out) warn.push('divergencia');
    /* nada de "despejar" no terminal logs antigos ao retomar */
    Object.keys(s.clis).forEach(function (d) { s.clis[d].mark = s.lab.seq - 1; });
    return { sess: s, warn: warn };
  }

  /* ---------- XP (0.6): +5 por atendimento válido e +50 pela resolução correta, compreendida e validada ----------
     Por incidente, a meta é 5 ou 55. Só se concede a diferença entre a meta e o que já foi creditado, inclusive pelas
     chaves do modelo anterior (atendido 10, resolvido 20, compreendeu 20), então ninguém perde nem ganha em dobro.
     Cada concessão tem chave única (uma vez só): recarregar, repetir ou abrir em outra aba não gera XP de novo.
     "once" é o mapa de chaves já usadas (gm.once). O bônus de avaliação às cegas (+30) continua. */
  var XP_V1 = { atendido: 10, resolvido: 20, compreendeu: 20 };
  function validated(r) {
    var v = r.validacaoAluno;
    return Boolean(v && v.fimAFim && v.estado && v.salvo);
  }
  function xpFor(r, once) {
    once = once || {}; var pre = 'noc:' + r.incidente + ':', out = [], antigo = 0, v2 = 0;
    Object.keys(XP_V1).forEach(function (k) { if (once[pre + k]) antigo += XP_V1[k]; });
    [5, 55].forEach(function (t) { if (once[pre + 'v2:t' + t]) v2 = Math.max(v2, t); });
    var creditado = Math.max(antigo, v2), meta = 0;
    var valido = r.numeros.investigacao >= 3 && r.evidencias.some(function (e) { return e.fixada; }) &&
      !!(r.comentario && r.comentario.ok >= 1);
    if (valido) meta = 5;
    if (valido && r.status.real === 'resolvido' && r.compreendeu && validated(r)) meta = 55;
    if (meta > creditado) out.push([meta - creditado, pre + 'v2:t' + meta, meta === 55 ? 'resolução correta, compreendida e validada' : 'atendimento válido']);
    if (r.modo === 'avaliacao' && r.asCegas && r.total >= 70) out.push([30, pre + 'avaliacao', 'avaliação às cegas com nota 70 ou mais']);
    return out;
  }

  return { create: create, restore: restore, checkRecord: checkRecord, xpFor: xpFor, validated: validated, RUBRICA: RUBRICA, ENGINE: ENGINE, docQuality: docQuality,
    parseComment: parseComment, commentQuality: commentQuality, legacyComment: legacyComment, SECOES: SECOES, MODELO_COMENTARIO: MODELO_COMENTARIO, STATUS: STATUS,
    diffCfg: diffCfg, describeDelta: describeDelta, humanPath: humanPath, evMatch: evMatch, converge: converge, cloneLab: cloneLab, setPath: setPath };
});
