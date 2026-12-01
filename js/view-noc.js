/* Rota das Redes — aba Central: Central de Operações de Redes (simulada).
   Fila de chamados → atendimento (chamado, alertas, topologia, terminal, logs, evidências, hipóteses, correção, validação, fechamento) → avaliação.
   O estado de um atendimento fica só na memória da página; só o resultado final vai para o progresso salvo. */
(function () {
  'use strict';
  var W = window; W.RR_VIEWS = W.RR_VIEWS || {};
  var Sim = W.RR && W.RR.Sim, INC = W.RR && W.RR.SimIncidents, SESS = W.RR && W.RR.SimSession;
  var NS = 'http://www.w3.org/2000/svg';

  /* estado do módulo: sobrevive à troca de abas */
  var M = { sess: null, dev: null, panel: 'evid', layer: { addr: false, proto: false }, outs: {}, hist: {}, timer: null, confirm: null, report: null, logFilter: { dev: '', q: '' } };

  function svg(tag, attrs, kids) { var e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(function (k) { if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]); }); (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }); return e; }
  function clockOf(lab) { return Sim.stamp(lab, lab.clock).replace(/^\w+\s+\d+\s+/, '').replace(/\.\d+$/, ''); }
  function sevClass(sev) { return sev === 'critico' ? 'bad' : sev === 'aviso' ? 'warn' : 'good'; }
  function sevText(sev) { return sev === 'critico' ? 'Crítico' : sev === 'aviso' ? 'Aviso' : 'OK'; }
  var KIND = { router: 'roteador', l3switch: 'switch multicamada', switch: 'switch', host: 'estação' };

  W.RR_VIEWS.noc = function (ctx) {
    var h = ctx.h, btn = ctx.btn, S = ctx.state();
    if (!Sim || !INC || !SESS) return h('div', { class: 'page' }, h('p', null, 'A Central de Operações não carregou. Recarregue a página.'));
    if (M.sess && M.sess.closed && M.report) return reportView(ctx);
    return M.sess ? workspace(ctx) : lobby(ctx);

    /* ====================== fila de chamados ====================== */
    function lobby() {
      var noc = S.noc || {};
      var rows = INC.list.map(function (d) {
        var r = noc[d.id], st = r ? (r.r && r.u ? 'Resolvido e compreendido' : r.r ? 'Resolvido' : 'Atendido, sem resolver') : 'Novo';
        return h('li', { class: 'noc-q' },
          h('div', { class: 'noc-q-main' },
            h('p', { class: 'noc-q-id' }, d.chamado.id + ' · ' + d.area + ' · ' + d.nivel),
            h('h3', { class: 'h-sm' }, d.titulo),
            h('p', { class: 'muted' }, d.empresa + '. ' + d.impacto)),
          h('div', { class: 'noc-q-side' },
            h('span', { class: 'tagc ' + (/S2/.test(d.severidade.nivel) ? 'warn' : '') }, d.severidade.nivel),
            h('span', { class: 'tagc' + (r && r.r ? ' good' : '') }, st + (r ? ' · melhor nota ' + r.sc : '')),
            btn(r ? 'Atender de novo' : 'Atender', function () { open(d.id); }, 'primary small')));
      });
      return h('div', { class: 'page' },
        h('div', null, h('h1', { class: 'page-title' }, 'Central de Operações'),
          h('p', { class: 'lvinfo' }, 'Atenda chamados reais em uma rede simulada: investigue com o terminal, registre evidências e hipóteses, corrija, valide e documente. A causa não é revelada: você descobre.')),
        h('section', { 'aria-labelledby': 'noc-fila' }, h('h2', { id: 'noc-fila' }, 'Fila de chamados'), h('ul', { class: 'noc-queue' }, rows)),
        h('section', { class: 'card', 'aria-labelledby': 'noc-como' }, h('h2', { id: 'noc-como', class: 'h-sm' }, 'Como você é avaliado'),
          h('ul', null,
            h('li', null, 'Evidências que você registra, hipóteses que confirma ou descarta com base nelas, diagnóstico, escolha da correção, validação depois da mudança e documentação.'),
            h('li', null, 'Comandos de investigação nunca tiram pontos. Dicas custam pouco. Mudanças desnecessárias e contornos custam.'),
            h('li', null, 'O relatório separa "resolveu" de "compreendeu": restaurar o serviço por tentativa e erro não é o mesmo que entender a causa.'),
            h('li', null, 'XP é só um complemento. A nota do atendimento é o que mede o raciocínio.'))),
        limitsBox());
    }
    function limitsBox() {
      return h('details', { class: 'card noc-limits' }, h('summary', null, h('b', null, 'Limites da simulação (leia antes)')),
        h('ul', null, INC.SIM_LIMITES.map(function (x) { return h('li', null, x); })),
        h('p', { class: 'muted' }, 'Plataforma de referência: Cisco IOS 15.x (IOSv / vIOS-L2). Endereços públicos de documentação (RFC 5737) e ASNs privados (RFC 6996). Empresas e chamados são fictícios.'));
    }
    function open(id) { stop(); M.sess = SESS.create(id); M.dev = null; M.outs = {}; M.hist = {}; M.panel = 'evid'; M.report = null; M.confirm = null; M.logFilter = { dev: '', q: '' }; ctx.rerender(false); }

    /* ====================== atendimento ====================== */
    function workspace() {
      var s = M.sess, d = s.def, lab = s.lab;
      if (!M.dev) M.dev = (d.sondas && d.sondas[0] && d.sondas[0].from) || d.devices[0].id;
      var root = h('div', { class: 'page noc-wide' });
      var clock = h('span', { class: 'noc-clock', 'aria-label': 'Relógio simulado' }, clockOf(lab));
      var head = h('header', { class: 'noc-head' },
        h('div', null,
          btn('← Fila de chamados', function () { stop(); M.sess = null; ctx.rerender(false); }, 'small'),
          h('p', { class: 'noc-q-id' }, d.chamado.id + ' · ' + d.area + ' · aberto ' + d.chamado.aberto + ' · relógio ', clock),
          h('h1', { class: 'noc-title' }, d.titulo)),
        h('div', { class: 'row' }, h('span', { class: 'tagc warn' }, d.severidade.nivel)));
      /* chamado */
      var ticket = h('section', { class: 'card noc-ticket', 'aria-labelledby': 'noc-tk' },
        h('h2', { id: 'noc-tk', class: 'h-sm' }, 'Chamado ' + d.chamado.id),
        h('p', null, d.chamado.descricao),
        h('p', { class: 'muted' }, h('b', null, 'Impacto: '), d.impacto, ' ', h('b', null, 'Severidade: '), d.severidade.nivel + ' — ' + d.severidade.motivo),
        h('details', null, h('summary', null, 'Contexto da empresa'), h('p', null, d.empresa + '. ' + d.contexto), h('p', { class: 'muted' }, 'Solicitante: ' + d.chamado.solicitante + ' · Canal: ' + d.chamado.canal)));
      var alertsBox = h('ul', { class: 'noc-alerts', 'aria-live': 'polite' });
      var alerts = h('section', { class: 'card', 'aria-labelledby': 'noc-al' }, h('h2', { id: 'noc-al', class: 'h-sm' }, 'Monitoramento'), alertsBox);
      /* topologia */
      var topoBox = h('div', { class: 'noc-topo' });
      var layers = h('div', { class: 'row noc-layers', role: 'group', 'aria-label': 'Camadas da topologia' },
        layerBtn('addr', 'Endereços e VLANs'), layerBtn('proto', 'Vizinhanças OSPF/BGP'));
      var topo = h('section', { class: 'card', 'aria-labelledby': 'noc-tp' }, h('div', { class: 'row', style: 'justify-content:space-between' }, h('h2', { id: 'noc-tp', class: 'h-sm' }, 'Topologia'), layers), topoBox,
        h('p', { class: 'muted noc-small' }, 'Clique (ou Enter) em um equipamento para abrir o terminal dele. Linha contínua: enlace ativo; tracejada: enlace inativo.'));
      /* terminal */
      var term = terminal();
      /* caderno */
      var nb = notebook();
      root.append(head, h('div', { class: 'noc-grid' }, h('div', { class: 'noc-col' }, ticket, alerts, topo), h('div', { class: 'noc-col' }, term.el)), nb.el);
      function layerBtn(k, label) { return h('button', { type: 'button', class: 'chip', 'aria-pressed': M.layer[k] ? 'true' : 'false', onClick: function () { M.layer[k] = !M.layer[k]; this.setAttribute('aria-pressed', M.layer[k] ? 'true' : 'false'); drawTopo(); } }, label); }
      function refreshLive() { clock.textContent = clockOf(s.lab); drawAlerts(); drawTopo(); term.drainAll(); nb.live(); }
      var sigA = '', sigT = '';
      function drawAlerts() {
        var list = s.alerts(), sg = JSON.stringify(list); if (sg === sigA) return; sigA = sg; alertsBox.replaceChildren.apply(alertsBox, list.map(function (a) { return h('li', { class: 'noc-al ' + sevClass(a.sev) }, h('span', { class: 'tagc ' + sevClass(a.sev) }, sevText(a.sev)), ' ', a.text); }));
      }
      function drawTopo() {
        var sg = JSON.stringify([s.lab.links.map(function (l) { return [l.up, s.lab.D.ifs[l.a.dev][l.a.name].line, s.lab.D.ifs[l.b.dev][l.b.name].line]; }), M.layer, M.dev, M.layer.proto ? s.overlay() : 0, M.layer.addr ? Object.keys(s.lab.devices).map(function (k) { return JSON.stringify(s.lab.devices[k].cfg.ifaces); }) : 0]);
        if (sg === sigT) return; sigT = sg; var hadFocus = document.activeElement && topoBox.contains(document.activeElement) ? document.activeElement.getAttribute('data-dev') : null;
        topoBox.replaceChildren(topology(s, M, function (id) { term.select(id); sigT = ''; drawTopo(); }));
        if (hadFocus) { var n = topoBox.querySelector('[data-dev="' + hadFocus + '"]'); if (n) n.focus(); }
      }
      drawAlerts(); drawTopo();
      start(function () { if (!document.body.contains(root)) { stop(); return; } s.tick(1); refreshLive(); });
      M.refresh = refreshLive;
      return root;
    }

    /* ---------- terminal ---------- */
    function terminal() {
      var s = M.sess, d = s.def;
      var chips = h('div', { class: 'noc-devs', role: 'group', 'aria-label': 'Equipamento do terminal' });
      var screen = h('div', { class: 'term-screen' });
      var promptEl = h('span', { class: 'term-prompt', 'aria-hidden': 'true' });
      var input = h('input', { type: 'text', class: 'term-in', id: 'noc-cmd', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-describedby': 'noc-cmd-help' });
      var label = h('label', { for: 'noc-cmd', class: 'sr-only' });
      var tools = h('div', { class: 'row noc-tools' });
      var el = h('section', { class: 'card noc-term', 'aria-labelledby': 'noc-tm' },
        h('div', { class: 'row', style: 'justify-content:space-between' }, h('h2', { id: 'noc-tm', class: 'h-sm' }, 'Terminal'), chips),
        screen,
        h('form', { class: 'term-line', onSubmit: function (ev) { ev.preventDefault(); exec(input.value); } }, label, promptEl, input),
        h('p', { id: 'noc-cmd-help', class: 'muted noc-small' }, 'Enter executa · ? ajuda no ponto atual · Tab completa · ↑/↓ histórico · Ctrl+Z sai do modo de configuração. Plataforma simulada: ', h('span', { class: 'noc-plat' })),
        tools);
      input.addEventListener('keydown', function (ev) {
        var c = s.cli(M.dev), hs = M.hist[M.dev] = M.hist[M.dev] || { i: -1 };
        if (ev.key === '?' && s.lab.devices[M.dev].kind !== 'host') { ev.preventDefault(); var v = input.value; exec(v + '?', true); input.value = v; return; }
        if (ev.key === 'Tab') { ev.preventDefault(); input.value = c.complete(input.value); return; }
        if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
          ev.preventDefault(); var H = c.history; if (!H.length) return;
          if (hs.i < 0) hs.i = H.length; hs.i = Math.max(0, Math.min(H.length, hs.i + (ev.key === 'ArrowUp' ? -1 : 1))); input.value = H[hs.i] || ''; return;
        }
        if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'z' || ev.key === 'Z')) { ev.preventDefault(); exec('end'); }
      });
      function outFor(dev) {
        if (!M.outs[dev]) {
          var lab = s.lab, dv = lab.devices[dev], o = h('div', { class: 'term-out', role: 'log', 'aria-label': 'Saída do terminal de ' + dv.cfg.hostname, tabindex: '0' });
          o.append(h('pre', { class: 'tsys' }, 'Conectado a ' + dv.cfg.hostname + ' (' + (dv.kind === 'host' ? 'terminal Linux simplificado' : 'console simulado, estilo Cisco IOS') + '). Digite ' + (dv.kind === 'host' ? '"help"' : '"?"') + ' para ajuda.'));
          s.cli(dev); M.outs[dev] = o;
        }
        return M.outs[dev];
      }
      function select(dev, focus) {
        M.dev = dev; var dv = s.lab.devices[dev], def = d.devices.filter(function (x) { return x.id === dev; })[0];
        chips.replaceChildren.apply(chips, d.devices.map(function (x) { return h('button', { type: 'button', class: 'chip', 'aria-pressed': x.id === dev ? 'true' : 'false', onClick: function () { select(x.id, true); } }, s.lab.devices[x.id].cfg.hostname); }));
        var o = outFor(dev); screen.replaceChildren(o); drainOne(dev);
        promptEl.textContent = s.cli(dev).prompt(); label.textContent = 'Comando em ' + dv.cfg.hostname;
        el.querySelector('.noc-plat').textContent = def.platform + ' — ' + def.role + '.';
        o.scrollTop = o.scrollHeight; tools.replaceChildren.apply(tools, toolsButtons()); if (focus) input.focus({ preventScroll: true });
        var tp = document.querySelector('.noc-topo'); if (tp) { tp.querySelectorAll('.tn').forEach(function (g) { g.classList.toggle('sel', g.getAttribute('data-dev') === dev); }); }
      }
      function drainOne(dev) { var lines = s.drain(dev); if (!lines.length) return; var o = outFor(dev), atEnd = o.scrollHeight - o.scrollTop - o.clientHeight < 40; lines.forEach(function (l) { o.append(h('pre', { class: 'tasync' }, l)); }); trim(o); if (atEnd) o.scrollTop = o.scrollHeight; }
      function trim(o) { while (o.children.length > 400) o.firstChild.remove(); }
      function exec(line, isHelp) {
        var dev = M.dev, e = s.run(dev, line), o = outFor(dev);
        var blk = h('div', { class: 'tblock' + (e.error ? ' err' : '') }, h('pre', { class: 'tcmd' }, e.prompt + line + (e.out ? '\n' + e.out : '')));
        if (e.kind === 'cmd' && !e.help && !e.error && (e.out || '').trim() && !e.changed) blk.append(pinBtn(e));
        (e.async || []).forEach(function (l) { blk.append(h('pre', { class: 'tasync' }, l)); });
        o.append(blk); trim(o); o.scrollTop = o.scrollHeight;
        if (!isHelp) input.value = '';
        M.hist[dev] = { i: -1 };
        promptEl.textContent = s.cli(dev).prompt();
        if (e.changed) { tools.replaceChildren.apply(tools, toolsButtons()); }
        if (M.refresh) M.refresh();
      }
      function pinBtn(e) {
        var pinned = s.pins.some(function (p) { return p.src === 'cmd' && p.n === e.n; });
        var b = h('button', { type: 'button', class: 'pin', 'aria-label': (pinned ? 'Evidência fixada: ' : 'Fixar como evidência: ') + e.line + ' em ' + s.devLabel(e.dev), disabled: pinned ? true : null }, pinned ? 'Fixada ✓' : 'Fixar evidência');
        b.addEventListener('click', function () { if (s.pin(e.n)) { b.textContent = 'Fixada ✓'; b.disabled = true; b.setAttribute('aria-label', 'Evidência fixada: ' + e.line); ctx.toast('Evidência registrada no caderno.'); if (M.refresh) M.refresh(); } });
        return b;
      }
      function toolsButtons() {
        var canUndo = s.undoStack.length > 0;
        return [
          btn('Aguardar 10 s', function () { s.wait(10); M.refresh(); input.focus(); }, 'small'),
          h('button', { type: 'button', class: 'btn small', disabled: canUndo ? null : true, onClick: function () { var u = s.undo(); if (u) { ctx.toast('Desfeito: ' + u.line + ' (' + s.devLabel(u.dev) + ')'); tools.replaceChildren.apply(tools, toolsButtons()); M.refresh(); } } }, 'Desfazer última alteração'),
          confirmBtn('revert', 'Reverter todas as alterações', 'Confirmar: reverter tudo', function () { s.revertAll(); ctx.toast('Configurações voltaram ao início do chamado. Suas anotações foram mantidas.'); tools.replaceChildren.apply(tools, toolsButtons()); M.refresh(); }),
          confirmBtn('reset', 'Reiniciar cenário', 'Confirmar: reiniciar do zero', function () { M.sess.reset(); M.outs = {}; M.hist = {}; M.dev = null; ctx.toast('Cenário reiniciado.'); ctx.rerender(false); })
        ];
      }
      function confirmBtn(key, label, confirmLabel, fn) {
        var b = h('button', { type: 'button', class: 'btn small' }, M.confirm === key ? confirmLabel : label);
        b.addEventListener('click', function () { if (M.confirm !== key) { M.confirm = key; b.textContent = confirmLabel; setTimeout(function () { if (M.confirm === key) { M.confirm = null; b.textContent = label; } }, 4000); return; } M.confirm = null; fn(); });
        return b;
      }
      select(M.dev, false);
      return { el: el, select: function (id) { select(id, true); }, drainAll: function () { drainOne(M.dev); promptEl.textContent = s.cli(M.dev).prompt(); } };
    }

    /* ---------- caderno: evidências, hipóteses, logs, mudanças, dicas, fechamento ---------- */
    function notebook() {
      var s = M.sess, d = s.def;
      var TABS_ = [['evid', 'Evidências'], ['hip', 'Hipóteses'], ['logs', 'Logs'], ['mud', 'Mudanças'], ['dicas', 'Dicas'], ['fech', 'Diagnóstico e fechamento']];
      var tabsEl = h('div', { class: 'seg noc-tabs', role: 'tablist', 'aria-label': 'Caderno do atendimento' }), body = h('div', { class: 'noc-panel', role: 'tabpanel', id: 'noc-panel', tabindex: '0' });
      var el = h('section', { class: 'card noc-nb', 'aria-label': 'Caderno do atendimento' }, tabsEl, body);
      var lastLogs = -1;
      function count(k) { return k === 'evid' ? ' (' + s.pins.length + ')' : k === 'hip' ? ' (' + Object.keys(s.hyps).length + ')' : k === 'mud' ? ' (' + s.netDeltas().length + ')' : k === 'dicas' ? ' (' + s.hintsUsed + '/' + d.dicas.length + ')' : ''; }
      var sigTabs = '';
      function drawTabs(force) {
        var sg = M.panel + TABS_.map(function (t) { return count(t[0]); }).join(); if (!force && sg === sigTabs) return; sigTabs = sg;
        tabsEl.replaceChildren.apply(tabsEl, TABS_.map(function (t) {
          return h('button', { type: 'button', role: 'tab', id: 'noc-tab-' + t[0], 'aria-selected': M.panel === t[0] ? 'true' : 'false', 'aria-controls': 'noc-panel', tabindex: M.panel === t[0] ? '0' : '-1', class: 'seg-btn' + (M.panel === t[0] ? ' on' : ''),
            onClick: function () { M.panel = t[0]; draw(); }, onKeydown: function (ev) { var i = TABS_.findIndex(function (x) { return x[0] === M.panel; }); if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); M.panel = TABS_[(i + (ev.key === 'ArrowRight' ? 1 : TABS_.length - 1)) % TABS_.length][0]; draw(); var b = document.getElementById('noc-tab-' + M.panel); if (b) b.focus(); } } }, t[1] + count(t[0]));
        }));
        body.setAttribute('aria-labelledby', 'noc-tab-' + M.panel);
      }
      function draw(focusId) { drawTabs(true); body.replaceChildren(panel()); lastLogs = s.lab.logs.length; if (focusId) { var f = document.getElementById(focusId); if (f) f.focus(); } }
      function panel() {
        if (M.panel === 'evid') return evidPanel();
        if (M.panel === 'hip') return hipPanel();
        if (M.panel === 'logs') return logsPanel();
        if (M.panel === 'mud') return mudPanel();
        if (M.panel === 'dicas') return dicasPanel();
        return fechPanel();
      }
      function evidPanel() {
        if (!s.pins.length) return h('p', { class: 'muted' }, 'Nenhuma evidência ainda. No terminal, use "Fixar evidência" nas saídas que sustentam ou descartam uma hipótese; na aba Logs, fixe linhas do syslog.');
        return h('ol', { class: 'noc-pins' }, s.pins.map(function (p) {
          var note = h('textarea', { class: 'field noc-note', rows: '2', 'aria-label': 'Anotação sobre a evidência ' + p.line, placeholder: 'O que esta evidência mostra? (opcional)' }); note.value = p.note || '';
          note.addEventListener('change', function () { s.notePin(p.id, note.value); });
          var lines = p.text.split('\n'), short = lines.length > 14 ? lines.slice(0, 14).join('\n') + '\n…' : p.text;
          return h('li', { class: 'noc-pin' },
            h('div', { class: 'row', style: 'justify-content:space-between' }, h('b', null, s.devLabel(p.dev) + ' — ' + p.line), btn('Remover', function () { s.unpin(p.id); draw(); }, 'small')),
            h('pre', { class: 'code noc-pre', tabindex: '0', 'aria-label': 'Saída fixada: ' + p.line }, short), note);
        }));
      }
      function hipPanel() {
        var states = [['', '—'], ['analise', 'Em análise'], ['descartada', 'Descartada'], ['confirmada', 'Confirmada']];
        return h('div', { class: 'stack' },
          h('p', { class: 'muted' }, 'Marque o que você está investigando, o que descartou e o que confirmou. Associe evidências: uma hipótese confirmada ou descartada sem evidência vale menos.'),
          h('ul', { class: 'noc-hyps' }, d.hipoteses.map(function (hp) {
            var cur = s.hyps[hp.id], sel = h('select', { class: 'field noc-sel', id: 'hs-' + hp.id, 'aria-label': 'Situação da hipótese: ' + hp.txt });
            states.forEach(function (o) { var op = h('option', { value: o[0] }, o[1]); if ((cur ? cur.state : '') === o[0]) op.selected = true; sel.append(op); });
            sel.addEventListener('change', function () { s.setHyp(hp.id, sel.value || null); draw('hs-' + hp.id); });
            var evBox = cur ? h('details', { class: 'noc-hev' }, h('summary', null, 'Evidências associadas (' + cur.ev.length + ')'),
              s.pins.length ? h('div', { class: 'stack' }, s.pins.map(function (p) {
                var cb = h('input', { type: 'checkbox', id: 'hv-' + hp.id + '-' + p.id, checked: cur.ev.indexOf(p.id) >= 0 ? true : null });
                cb.addEventListener('change', function () { var ev = s.hyps[hp.id].ev.filter(function (x) { return x !== p.id; }); if (cb.checked) ev.push(p.id); s.setHyp(hp.id, s.hyps[hp.id].state, ev); drawTabs(); cbSummary(); });
                return h('label', { class: 'check', for: 'hv-' + hp.id + '-' + p.id }, cb, h('span', null, s.devLabel(p.dev) + ' — ' + p.line));
              })) : h('p', { class: 'muted' }, 'Fixe evidências no terminal ou nos logs para associá-las.')) : null;
            function cbSummary() { if (evBox) evBox.querySelector('summary').textContent = 'Evidências associadas (' + s.hyps[hp.id].ev.length + ')'; }
            return h('li', { class: 'noc-hyp' + (cur ? ' st-' + cur.state : '') }, h('p', null, hp.txt), h('div', { class: 'row' }, sel), evBox);
          })));
      }
      function logsPanel() {
        var lab = s.lab, devSel = h('select', { class: 'field noc-sel', 'aria-label': 'Filtrar por equipamento' }), q = h('input', { class: 'field', type: 'search', placeholder: 'Filtrar texto (ex.: OSPF, %LINK)', 'aria-label': 'Filtrar texto dos logs' });
        devSel.append(h('option', { value: '' }, 'Todos os equipamentos')); lab.order.forEach(function (id) { if (lab.devices[id].kind === 'host') return; var op = h('option', { value: id }, lab.devices[id].cfg.hostname); if (M.logFilter.dev === id) op.selected = true; devSel.append(op); });
        q.value = M.logFilter.q;
        var list = h('ol', { class: 'noc-logs', 'aria-label': 'Linhas do syslog central' });
        function fill() {
          var re = null; try { re = M.logFilter.q ? new RegExp(M.logFilter.q, 'i') : null; } catch (e) { re = null; }
          var L = lab.logs.filter(function (l) { return l.tag !== 'debug' && l.t <= lab.clock && (!M.logFilter.dev || l.dev === M.logFilter.dev) && (!re || re.test(l.text)); }).sort(function (a, b) { return a.t - b.t || a.n - b.n; }).slice(-150);
          if (!L.length) { list.replaceChildren(h('li', { class: 'muted' }, 'Nenhuma linha com esse filtro.')); return; }
          list.replaceChildren.apply(list, L.map(function (l) {
            var pinned = s.pins.some(function (p) { return p.src === 'log' && p.n === l.n; });
            var b = h('button', { type: 'button', class: 'pin', disabled: pinned ? true : null, 'aria-label': 'Fixar como evidência a linha de log de ' + lab.devices[l.dev].cfg.hostname + ': ' + l.text }, pinned ? 'Fixada ✓' : 'Fixar');
            b.addEventListener('click', function () { if (s.pinLog(l.n)) { b.textContent = 'Fixada ✓'; b.disabled = true; drawTabs(); } });
            return h('li', null, h('code', null, Sim.stamp(lab, l.t).replace(/\.\d+$/, '') + ' ' + lab.devices[l.dev].cfg.hostname + ' ' + l.text), b);
          }));
          var sc = function () { list.scrollTop = list.scrollHeight; }; sc(); setTimeout(sc, 0); /* a lista pode ainda não estar no documento */
        }
        M.logFill = fill; devSel.addEventListener('change', function () { M.logFilter.dev = devSel.value; fill(); });
        q.addEventListener('input', function () { M.logFilter.q = q.value; fill(); });
        fill();
        return h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Syslog central (como um coletor de logs): mostra o que os equipamentos registraram, inclusive antes de você chegar. As mesmas linhas aparecem em "show logging" de cada equipamento.'),
          h('div', { class: 'row' }, devSel, q), list);
      }
      function mudPanel() {
        var net = s.netDeltas(), hist = s.changes.slice().reverse();
        return h('div', { class: 'stack' },
          h('p', { class: 'muted' }, 'O que está diferente da configuração do início do chamado (é isto que conta na avaliação). Desfazer, reverter e reiniciar ficam abaixo do terminal.'),
          net.length ? h('ul', null, net.map(function (x) { return h('li', null, h('code', { class: 'inline' }, SESS.describeDelta(x, s.devLabel(x.dev)))); })) : h('p', null, 'Nenhuma alteração em relação ao início.'),
          hist.length ? h('details', null, h('summary', null, 'Histórico de comandos de mudança (' + hist.length + ')'), h('ol', null, hist.map(function (c) { return h('li', null, c.kind === 'change' ? s.devLabel(c.dev) + ': ' + c.line : c.kind === 'undo' ? 'Desfeito: ' + c.line : 'Reverteu todas as alterações'); }))) : null,
          s.validations.length ? h('p', { class: 'muted' }, 'Validações feitas: ' + s.validations.length + '.') : null);
      }
      function dicasPanel() {
        var shown = d.dicas.slice(0, s.hintsUsed);
        return h('div', { class: 'stack' },
          h('p', { class: 'muted' }, 'Cada dica custa um pouco da nota de autonomia (até 5 pontos no total). Elas orientam o raciocínio; nenhuma entrega a resposta.'),
          shown.length ? h('ol', null, shown.map(function (x) { return h('li', null, x); })) : null,
          s.hintsUsed < d.dicas.length ? btn(s.hintsUsed ? 'Pedir outra dica' : 'Pedir uma dica', function () { s.hint(); draw(); }, 'small') : h('p', null, 'Você já viu todas as dicas.'));
      }
      function fechPanel() {
        var valBox = h('div', { class: 'noc-val', 'aria-live': 'polite' });
        var diag = h('fieldset', { class: 'noc-diag' }, h('legend', null, 'Diagnóstico: qual é a causa raiz?'), d.diagnosticos.map(function (x) {
          var r = h('input', { type: 'radio', name: 'noc-diag', id: 'dg-' + x.id, value: x.id, checked: s.diag === x.id ? true : null });
          r.addEventListener('change', function () { s.setDiag(x.id); });
          return h('label', { class: 'check', for: 'dg-' + x.id }, r, h('span', null, x.txt));
        }));
        var F = [['causa', 'Causa raiz (o que estava errado e por que causava o sintoma)'], ['acao', 'O que foi alterado (equipamento, comando)'], ['validacao', 'Como foi validado (comandos e resultados)'], ['prevencao', 'Prevenção e risco residual']];
        var doc = h('div', { class: 'stack' }, h('h3', { class: 'h-sm' }, 'Registro do incidente'), F.map(function (f) {
          var ta = h('textarea', { class: 'field noc-doc', id: 'doc-' + f[0], rows: '3' }); ta.value = s.doc[f[0]] || '';
          ta.addEventListener('input', function () { var o = {}; o[f[0]] = ta.value; s.setDoc(o); });
          return h('div', null, h('label', { class: 'lbl', for: 'doc-' + f[0] }, f[1]), ta);
        }));
        function validar() {
          var v = s.validate(); if (M.refresh) M.refresh();
          valBox.replaceChildren(h('p', null, h('b', null, v.resolvido ? 'Serviço restaurado e nada que funcionava foi quebrado.' : v.servicoOk ? 'O serviço voltou, mas algo que funcionava foi afetado.' : 'O serviço ainda não foi restaurado.')),
            h('ul', null, v.servico.concat(v.protecao).map(function (c) { return h('li', { class: c.ok ? 'ok' : 'bad' }, (c.ok ? '✓ ' : '✗ ') + c.label); })),
            h('p', { class: 'muted' }, 'A validação considera a rede depois de convergir. Ela não diz se a causa raiz foi corrigida: isso aparece no relatório final.'));
        }
        return h('div', { class: 'stack' }, diag, doc,
          h('div', { class: 'row' }, btn('Validar resolução', validar, 'small'),
            btn('Encerrar atendimento e ver avaliação', function () { closeIncident(); }, 'primary')),
          valBox,
          h('p', { class: 'muted noc-small' }, 'Antes de encerrar: confirme o serviço a partir de quem tinha o problema, confira o protocolo envolvido e salve a configuração (write memory).'));
      }
      draw();
      var sigBody = '';
      return { el: el, live: function () { drawTabs(); var sb = M.panel + '|' + s.pins.length + '|' + s.netDeltas().length + '|' + s.changes.length;
        if (sb !== sigBody) { var keep = document.activeElement && body.contains(document.activeElement) && /TEXTAREA|INPUT|SELECT/.test(document.activeElement.tagName); sigBody = sb; if (!keep && (M.panel === 'evid' || M.panel === 'mud' || M.panel === 'hip')) { body.replaceChildren(panel()); return; } } if (M.panel === 'logs' && s.lab.logs.length !== lastLogs && M.logFill) { var ul = body.querySelector('.noc-logs'); if (ul && document.activeElement && ul.contains(document.activeElement)) return; lastLogs = s.lab.logs.length; M.logFill(); } } };
    }

    function closeIncident() {
      var s = M.sess, r = s.close(); M.report = r; stop();
      var noc = S.noc = S.noc || {}, prev = noc[s.def.id] || { sc: 0, r: 0, u: 0, n: 0 };
      noc[s.def.id] = { sc: Math.max(prev.sc || 0, r.total), r: Math.max(prev.r || 0, r.resolvido ? 1 : 0), u: Math.max(prev.u || 0, r.compreendeu ? 1 : 0), n: (prev.n || 0) + 1 };
      ctx.save();
      ctx.award(10, 'noc:' + s.def.id + ':atendido', true);
      if (r.resolvido) ctx.award(20, 'noc:' + s.def.id + ':resolvido', true);
      if (r.compreendeu) ctx.award(20, 'noc:' + s.def.id + ':compreendeu', true);
      ctx.rerender(false);
    }

    /* ====================== relatório ====================== */
    function reportView() {
      var s = M.sess, d = s.def, r = M.report;
      var CL = { fix: ['Correção', 'good'], fixalt: ['Correção alternativa', 'good'], workaround: ['Contorno', 'warn'], hygiene: ['Higiene (não relacionada)', ''], unnecessary: ['Desnecessária', 'warn'], harmful: ['Prejudicial', 'bad'], effective: ['Efetiva, não prevista', ''] };
      return h('div', { class: 'page' },
        h('div', null, btn('← Fila de chamados', function () { M.sess = null; M.report = null; ctx.rerender(false); }, 'small'),
          h('p', { class: 'noc-q-id' }, d.chamado.id + ' · ' + d.area), h('h1', { class: 'page-title' }, 'Avaliação do atendimento'), h('p', { class: 'lvinfo' }, d.titulo)),
        h('section', { class: 'card noc-score', 'aria-label': 'Resultado' },
          h('div', { class: 'noc-total' }, h('strong', null, String(r.total)), h('span', null, 'de 100')),
          h('div', null, h('p', { class: 'h-sm' }, r.quadrante),
            h('p', { class: 'muted' }, (r.resolvido ? 'Serviço restaurado' : 'Serviço não restaurado') + ' · ' + (r.raizCorrigida ? 'causa raiz corrigida' : 'causa raiz ainda presente') + ' · ' + r.numeros.comandos + ' comandos (' + r.numeros.investigacao + ' de investigação) · ' + r.numeros.mudancas + ' mudanças · ' + r.numeros.dicas + ' dicas · ' + Math.round(r.numeros.tempo / 60) + ' min simulados'))),
        h('section', { class: 'card', 'aria-labelledby': 'rp-dims' }, h('h2', { id: 'rp-dims', class: 'h-sm' }, 'Por critério'),
          h('table', { class: 'noc-table' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Critério'), h('th', { scope: 'col' }, 'Pontos'), h('th', { scope: 'col' }, 'Observações'))),
            h('tbody', null, r.dims.map(function (x) { return h('tr', null, h('th', { scope: 'row' }, x.label), h('td', null, x.pts + ' / ' + x.max), h('td', null, x.notas.filter(Boolean).join(' '))); })))),
        h('section', { class: 'card', 'aria-labelledby': 'rp-ev' }, h('h2', { id: 'rp-ev', class: 'h-sm' }, 'Evidências do incidente'),
          h('ul', { class: 'noc-evlist' }, r.evidencias.map(function (e) { return h('li', null, h('span', { class: 'tagc ' + (e.fixada ? 'good' : e.observada ? 'warn' : '') }, e.fixada ? 'Registrada' : e.observada ? 'Vista, não registrada' : 'Não encontrada'), ' ', e.label, e.chave ? h('span', { class: 'muted' }, ' (chave)') : null); }))),
        h('section', { class: 'card', 'aria-labelledby': 'rp-hy' }, h('h2', { id: 'rp-hy', class: 'h-sm' }, 'Hipóteses e diagnóstico'),
          h('ul', null, r.hipoteses.filter(function (x) { return x.state || x.certa; }).map(function (x) { return h('li', null, h('b', null, (x.certa ? 'Correta: ' : 'Incorreta: ')), x.txt, ' — ', x.avaliacao || 'não considerada'); })),
          h('p', null, h('b', null, 'Seu diagnóstico: '), r.diagnostico.escolhido || 'nenhum'), h('p', null, h('b', null, 'Causa raiz: '), r.diagnostico.correto)),
        h('section', { class: 'card', 'aria-labelledby': 'rp-mu' }, h('h2', { id: 'rp-mu', class: 'h-sm' }, 'Suas mudanças'),
          r.mudancas.length ? h('ul', { class: 'noc-evlist' }, r.mudancas.map(function (m) { var c = CL[m.cls] || ['?', '']; return h('li', null, h('span', { class: 'tagc ' + c[1] }, c[0]), ' ', h('code', { class: 'inline' }, m.desc), h('br'), h('span', { class: 'muted' }, m.label)); })) : h('p', null, 'Nenhuma alteração ficou na configuração.')),
        h('section', { class: 'card', 'aria-labelledby': 'rp-res' }, h('h2', { id: 'rp-res', class: 'h-sm' }, 'Resolução comentada'),
          h('ol', { class: 'noc-res' }, r.resolucao.map(function (x) { return h('li', null, x); })),
          h('h3', { class: 'h-sm' }, 'Referências'), h('ul', null, d.referencias.concat(['ref-rfc5737']).map(function (k) { var x = INC.REFERENCIAS[k]; return h('li', null, h('a', { href: x.u, target: '_blank', rel: 'noopener noreferrer' }, x.t)); }))),
        h('div', { class: 'row' }, btn('Atender este chamado de novo', function () { open(d.id); }, 'primary'), btn('Voltar à fila', function () { M.sess = null; M.report = null; ctx.rerender(false); })),
        limitsBox());
    }
  };

  /* ---------- relógio da página (1 s simulado por segundo real) ---------- */
  function start(fn) { stop(); M.timer = setInterval(function () { if (document.hidden) return; try { fn(); } catch (e) { stop(); if (W.console) console.error(e); } }, 1000); }
  function stop() { if (M.timer) { clearInterval(M.timer); M.timer = null; } }

  /* ---------- topologia em SVG, derivada do estado ---------- */
  function topology(s, st, onPick) {
    var lab = s.lab, d = s.def, Wd = 640, Hd = 430, P = {};
    d.devices.forEach(function (x) { P[x.id] = { x: 50 + x.pos.x / 100 * (Wd - 100), y: 34 + x.pos.y / 100 * (Hd - 84) }; });
    var g = svg('svg', { viewBox: '0 0 ' + Wd + ' ' + Hd, class: 'noc-svg', role: 'group', 'aria-label': 'Topologia do incidente ' + d.chamado.id });
    g.appendChild(svg('title', {}, ['Topologia: ' + d.devices.map(function (x) { return lab.devices[x.id].cfg.hostname; }).join(', ')]));
    lab.links.forEach(function (l) {
      var A = P[l.a.dev], B = P[l.b.dev], sa = lab.D.ifs[l.a.dev][l.a.name], sb = lab.D.ifs[l.b.dev][l.b.name], up = l.up && sa.proto === 'up' && sb.proto === 'up';
      var admin = sa.admin || sb.admin;
      g.appendChild(svg('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: 'tl ' + (up ? 'up' : admin ? 'admin' : 'down') }, [svg('title', {}, [lab.devices[l.a.dev].cfg.hostname + ' ' + l.a.name + ' ↔ ' + lab.devices[l.b.dev].cfg.hostname + ' ' + l.b.name + ': ' + (up ? 'ativo' : admin ? 'desligado administrativamente' : 'inativo')])]));
      if (st.layer.addr) { /* sub-rede do enlace, uma vez, no meio da linha */
        var ia = lab.devices[l.a.dev].cfg.ifaces[l.a.name], ib = lab.devices[l.b.dev].cfg.ifaces[l.b.name], ipx = (ia.ip && lab.devices[l.a.dev].kind !== 'host') ? ia.ip : ib.ip && lab.devices[l.b.dev].kind !== 'host' ? ib.ip : null;
        if (ipx) { var ln = Sim.lenOfMask(ipx.m), mx0 = (A.x + B.x) / 2, my0 = (A.y + B.y) / 2, vert = Math.abs(B.x - A.x) < Math.abs(B.y - A.y);
          g.appendChild(svg('text', { x: mx0 + (vert ? 8 : 0), y: my0 + (vert ? 4 : 22), class: 'tif tnet', 'text-anchor': vert ? 'start' : 'middle' }, [Sim.n2ip(Sim.netNum(ipx.a, ln)) + '/' + ln])); }
      }
      var LX = B.x - A.x, LY = B.y - A.y, LL = Math.sqrt(LX * LX + LY * LY) || 1, nx = -LY / LL, ny = LX / LL; if (ny > 0) { nx = -nx; ny = -ny; } /* normal apontando para cima */
      [[l.a, A, B, 1], [l.b, B, A, -1]].forEach(function (t) {
        /* rótulo de cada ponta: perto do seu equipamento, uma ponta acima e a outra abaixo da linha (não se sobrepõem) */
        var e = t[0], p = t[1], q = t[2], sd = t[3], ux = (q.x - p.x) / LL, uy = (q.y - p.y) / LL, horiz = Math.abs(ux) > 0.6;
        var dist = horiz ? 26 : (uy > 0.6 ? Math.min(66, LL * 0.45) : Math.min(52, LL * 0.4)), off = 9;
        var x = p.x + ux * dist + nx * off, y = p.y + uy * dist + ny * off + 2, ifc = lab.devices[e.dev].cfg.ifaces[e.name];
        var anchor = horiz ? (ux > 0 ? 'start' : 'end') : nx > 0.35 ? 'start' : nx < -0.35 ? 'end' : 'middle';
        var txt = Sim.shortIf(e.name); if (st.layer.addr) { if (ifc.ip) txt += ' .' + ifc.ip.a.split('.')[3]; else if (ifc.sw && lab.devices[e.dev].kind !== 'host' && lab.devices[e.dev].kind !== 'router') { var m = lab.D.opMode(e.dev, e.name); txt += m === 'trunk' ? ' tronco' : ' v' + ifc.sw.access; } }
        if (lab.devices[e.dev].kind === 'host') { if (!st.layer.addr || !ifc.ip) return; x = p.x; y = p.y + 47; anchor = 'middle'; txt = ifc.ip.a; }
        g.appendChild(svg('text', { x: x, y: y, class: 'tif', 'text-anchor': anchor }, [txt]));
      });
    });
    if (st.layer.proto) {
      var per = {};
      s.overlay().forEach(function (o) {
        var A = P[o.a], B = P[o.b]; if (!A || !B) return; var pk = [o.a, o.b].sort().join('|'), k = per[pk] = (per[pk] || 0) + 1;
        var mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2 - 10 - k * 22, path = 'M' + A.x + ',' + A.y + ' Q' + mx + ',' + (2 * my - (A.y + B.y) / 2) + ' ' + B.x + ',' + B.y;
        g.appendChild(svg('path', { d: path, class: 'tadj ' + (o.ok ? 'ok' : 'bad') }));
        g.appendChild(svg('text', { x: mx, y: my - 4, class: 'tadjl ' + (o.ok ? 'ok' : 'bad'), 'text-anchor': 'middle' }, [o.proto + ': ' + o.state]));
      });
    }
    d.devices.forEach(function (x) {
      var p = P[x.id], dv = lab.devices[x.id], name = dv.cfg.hostname, sel = st.dev === x.id, shape;
      if (x.kind === 'router') shape = svg('circle', { cx: p.x, cy: p.y, r: 20, class: 'tshape' });
      else if (x.kind === 'host') shape = svg('rect', { x: p.x - 18, y: p.y - 13, width: 36, height: 26, rx: 5, class: 'tshape host' });
      else shape = svg('rect', { x: p.x - 26, y: p.y - 15, width: 52, height: 30, rx: 7, class: 'tshape' + (x.kind === 'l3switch' ? ' l3' : '') });
      var glyph = svg('text', { x: p.x, y: p.y + 5, class: 'tglyph', 'text-anchor': 'middle', 'aria-hidden': 'true' }, [x.kind === 'router' ? 'R' : x.kind === 'host' ? '▭' : x.kind === 'l3switch' ? 'L3' : 'SW']);
      var node = svg('g', { class: 'tn' + (sel ? ' sel' : ''), 'data-dev': x.id, role: 'button', tabindex: '0', 'aria-label': name + ', ' + KIND[x.kind] + ' — ' + x.role + '. Abrir terminal.' },
        [shape, glyph, svg('text', { x: p.x, y: p.y + (x.kind === 'router' ? 37 : 32), class: 'tlabel', 'text-anchor': 'middle' }, [name])]);
      node.addEventListener('click', function () { onPick(x.id); });
      node.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onPick(x.id); } });
      g.appendChild(node);
    });
    return g;
  }
})();
