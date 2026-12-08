/* Rota das Redes — aba PCAP: análise local de capturas (.pcap / .pcapng). O arquivo é lido no navegador e o site não o envia. */
(function () {
  'use strict';
  var W = (typeof window !== 'undefined') ? window : (globalThis.window = globalThis.window || {});
  W.RR_VIEWS = W.RR_VIEWS || {};

  var MAX_BYTES = 100 * 1024 * 1024;

  /* ------------------------------------------------------------------
     Captura de exemplo, montada aqui mesmo (sem baixar nada).
     Contém: retransmissões TCP, varredura de portas, dois MACs para o
     mesmo IP (ARP) e consultas DNS que voltam NXDOMAIN.
     ------------------------------------------------------------------ */
  function buildSample() {
    var pk = [], t = 1700000000;
    var MAC = { gw: [0x02, 0, 0, 0, 0, 0x01], cli: [0x02, 0, 0, 0, 0, 0x10], srv: [0x02, 0, 0, 0, 0, 0x50], bad: [0x02, 0, 0, 0, 0, 0x99], scn: [0x02, 0, 0, 0, 0, 0x66] };
    var IP = { gw: [10, 0, 0, 1], cli: [10, 0, 0, 10], srv: [10, 0, 0, 50], scn: [10, 0, 0, 66], dns: [10, 0, 0, 53] };
    function eth(dst, src, type, body) { return [].concat(dst, src, [type >> 8, type & 255], body); }
    function b16(n) { return [(n >> 8) & 255, n & 255]; }
    function b32(n) { return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]; }
    function ip(proto, src, dst, payload, id) {
      var len = 20 + payload.length;
      return [0x45, 0].concat(b16(len), b16(id || 0), [0x40, 0, 64, proto, 0, 0], src, dst, payload);
    }
    function tcp(sp, dp, seq, ack, flags, win, dataLen) {
      var d = []; for (var i = 0; i < dataLen; i++) d.push(0x41 + (i % 26));
      return [].concat(b16(sp), b16(dp), b32(seq), b32(ack), [0x50, flags], b16(win), [0, 0, 0, 0], d);
    }
    function udp(sp, dp, data) { return [].concat(b16(sp), b16(dp), b16(8 + data.length), [0, 0], data); }
    function dnsName(n) { var o = []; n.split('.').forEach(function (p) { o.push(p.length); for (var i = 0; i < p.length; i++) o.push(p.charCodeAt(i)); }); o.push(0); return o; }
    function dns(id, name, resp, rcode) { return [].concat(b16(id), b16(resp ? 0x8180 | rcode : 0x0100), [0, 1, 0, 0, 0, 0, 0, 0], dnsName(name), [0, 1, 0, 1]); }
    function arp(op, smac, sip, tmac, tip) { return [0, 1, 8, 0, 6, 4, 0, op].concat(smac, sip, tmac, tip); }
    var BC = [255, 255, 255, 255, 255, 255], ZERO = [0, 0, 0, 0, 0, 0];
    function add(frame, dt) { t += dt; pk.push({ t: t, f: frame }); }

    /* ARP: o gateway responde, e depois alguém com outro MAC também diz ser o 10.0.0.1 */
    add(eth(BC, MAC.cli, 0x0806, arp(1, MAC.cli, IP.cli, ZERO, IP.gw)), 0.001);
    add(eth(MAC.cli, MAC.gw, 0x0806, arp(2, MAC.gw, IP.gw, MAC.cli, IP.cli)), 0.001);
    add(eth(MAC.cli, MAC.bad, 0x0806, arp(2, MAC.bad, IP.gw, MAC.cli, IP.cli)), 0.4);
    add(eth(MAC.cli, MAC.bad, 0x0806, arp(2, MAC.bad, IP.gw, MAC.cli, IP.cli)), 0.5);

    /* DNS: algumas consultas dão NXDOMAIN */
    ['rede.exemplo.com', 'erro-digitado.exemplo.com', 'sistema-antigo.exemplo.local', 'wpad.exemplo.com', 'api.exemplo.com', 'sumiu.exemplo.com'].forEach(function (n, i) {
      var nx = (i !== 0 && i !== 4);
      add(eth(MAC.gw, MAC.cli, 0x0800, ip(17, IP.cli, IP.dns, udp(40000 + i, 53, dns(100 + i, n, false, 0)), 200 + i)), 0.2);
      add(eth(MAC.cli, MAC.gw, 0x0800, ip(17, IP.dns, IP.cli, udp(53, 40000 + i, dns(100 + i, n, true, nx ? 3 : 0)), 300 + i)), 0.01);
    });

    /* TCP 10.0.0.10 -> 10.0.0.50:443 com 8 segmentos retransmitidos */
    var cs = 1000, ss = 5000, id = 1000;
    function cli(flags, seq, ack, n) { add(eth(MAC.gw, MAC.cli, 0x0800, ip(6, IP.cli, IP.srv, tcp(50000, 443, seq, ack, flags, 64000, n), id++)), 0.004); }
    function srv(flags, seq, ack, n) { add(eth(MAC.cli, MAC.gw, 0x0800, ip(6, IP.srv, IP.cli, tcp(443, 50000, seq, ack, flags, 64000, n), id++)), 0.004); }
    cli(0x02, cs, 0, 0); srv(0x12, ss, cs + 1, 0); cli(0x10, cs + 1, ss + 1, 0);
    var seq = cs + 1;
    for (var i = 0; i < 60; i++) {
      cli(0x18, seq, ss + 1, 500);
      if (i % 7 === 3) { t += 0.2; cli(0x18, seq, ss + 1, 500); }          /* retransmissão após 200 ms */
      seq += 500;
      srv(0x10, ss + 1, seq, 0);
    }
    cli(0x11, seq, ss + 1, 0); srv(0x11, ss + 1, seq + 1, 0); cli(0x10, seq + 1, ss + 2, 0);

    /* varredura de portas: 10.0.0.66 -> 10.0.0.50, portas 1 a 60, a maioria recusada com RST */
    for (var p = 1; p <= 60; p++) {
      var sp = 41000 + p;
      add(eth(MAC.srv, MAC.scn, 0x0800, ip(6, IP.scn, IP.srv, tcp(sp, p * 17, 777, 0, 0x02, 1024, 0), id++)), 0.002);
      add(eth(MAC.scn, MAC.srv, 0x0800, ip(6, IP.srv, IP.scn, tcp(p * 17, sp, 0, 778, 0x14, 0, 0), id++)), 0.001);
    }
    pk.sort(function (a, b) { return a.t - b.t; });

    var total = 24; pk.forEach(function (x) { total += 16 + x.f.length; });
    var u8 = new Uint8Array(total), dv = new DataView(u8.buffer), o = 0;
    dv.setUint32(0, 0xa1b2c3d4, true); dv.setUint16(4, 2, true); dv.setUint16(6, 4, true); dv.setUint32(16, 65535, true); dv.setUint32(20, 1, true); o = 24;
    pk.forEach(function (x) {
      var s = Math.floor(x.t), us = Math.round((x.t - s) * 1e6);
      if (us >= 1e6) { s++; us -= 1e6; }
      dv.setUint32(o, s, true); dv.setUint32(o + 4, us, true); dv.setUint32(o + 8, x.f.length, true); dv.setUint32(o + 12, x.f.length, true); o += 16;
      u8.set(x.f, o); o += x.f.length;
    });
    return u8;
  }
  W.RR_VIEWS.pcapSample = buildSample;

  /* ------------------------------------------------------------------
     Análise em fatias, para a página não travar em capturas grandes.
     ------------------------------------------------------------------ */
  function analyzeAsync(u8, onProgress, isCancelled) {
    return new Promise(function (resolve) {
      var P = W.Pcap, r = P.open(u8);
      if (r.error) return resolve({ error: r.error });
      var A = P.createAnalyzer(), n = 0, t0 = Date.now();
      function slice() {
        if (isCancelled && isCancelled()) return resolve({ cancelled: true });
        var end = Date.now() + 12, rec;
        while (Date.now() < end) {
          rec = r.next(64);
          if (rec === null) return resolve(r.finish(A));
          if (rec === undefined) break;
          A.add(u8, rec); n++;
        }
        onProgress(n, t0);
        setTimeout(slice, 0);
      }
      slice();
    });
  }

  function fmtBytes(b) {
    if (b >= 1073741824) return (b / 1073741824).toFixed(2).replace('.', ',') + ' GB';
    if (b >= 1048576) return (b / 1048576).toFixed(1).replace('.', ',') + ' MB';
    if (b >= 1024) return (b / 1024).toFixed(1).replace('.', ',') + ' KB';
    return b + ' B';
  }
  function fmtN(n) { return Number(n).toLocaleString('pt-BR'); }
  function fmtBps(b) { return b >= 1e6 ? (b / 1e6).toFixed(1).replace('.', ',') + ' Mbps' : b >= 1e3 ? (b / 1e3).toFixed(1).replace('.', ',') + ' kbps' : Math.round(b) + ' bps'; }
  function fmtDur(s) { return s >= 120 ? Math.floor(s / 60) + ' min ' + Math.round(s % 60) + ' s' : s.toFixed(2).replace('.', ',') + ' s'; }

  W.RR_VIEWS.pcap = function (ctx) {
    var h = ctx.h, ui = ctx.ui;
    ui.pc = ui.pc || { phase: 'idle', R: null, name: '', err: '', symptom: '' };
    var PC = ui.pc;
    var page = h('div', { class: 'page' });
    page.append(h('h1', { class: 'page-title' }, 'Analisador de captura (PCAP)'),
      h('p', { class: 'lead small' }, 'Envie um arquivo .pcap ou .pcapng e receba uma leitura dos comportamentos suspeitos: retransmissões, varredura de portas, ARP estranho, loop de camada 2, DNS com erro e mais.'));
    page.append(h('div', { class: 'explain-box' },
      h('p', null, h('b', null, 'Privacidade: '), 'o arquivo é lido dentro do seu navegador e o site não envia a captura nem o resultado para servidor nenhum, nem para o projeto. Mesmo assim, capturas reais podem conter dados sensíveis: use as de laboratório ou sanitize antes.'),
      h('p', null, h('b', null, 'Honestidade: '), 'a análise é por regras (heurísticas). Ela entrega a hipótese mais bem apoiada pelos pacotes, com passos para confirmar, mas não substitui o Wireshark nem o seu julgamento. Cada ponto traz o filtro para você conferir lá.')));
    var symSel = h('select', { id: 'pc-sym', class: 'field', style: 'max-width:320px' }, W.Pcap.SYMPTOMS.map(function (x) { return h('option', { value: x[0], selected: PC.symptom === x[0] }, x[1]); }));
    symSel.addEventListener('change', function () { PC.symptom = symSel.value; ctx.rerender(true); });
    page.append(h('div', null, h('label', { class: 'lbl', for: 'pc-sym' }, 'O que o usuário relata? (opcional, ajuda a priorizar)'), symSel));

    function startWith(bytes, name, isSample) {
      PC.phase = 'run'; PC.name = name; PC.R = null; PC.err = ''; PC.id = (PC.id || 0) + 1;
      var my = PC.id, generation = ctx.generation();
      ctx.rerender(true);
      Promise.resolve(bytes).then(function (u8) {
        if (PC.id !== my) return { cancelled: true };
        return analyzeAsync(u8, function (n) {
          var el = document.getElementById('pc-prog');
          if (el) el.textContent = fmtN(n) + ' pacotes lidos…';
        }, function () { return PC.id !== my; });
      }).then(function (R) {
        if (R.cancelled || PC.id !== my) return;
        if (R.error) { PC.phase = 'error'; PC.err = R.error; ctx.rerender(true); return; }
        PC.R = R; PC.phase = 'done'; PC.sample = !!isSample;
        ctx.rerender(true);
        if (!R.partialFile && R.decodedPackets > 0 && generation !== null && generation === ctx.generation()) {
          return ctx.withProgressLock(function () {
            if (generation !== ctx.generation()) return;
            var S = ctx.state();
            S.pcapN = (S.pcapN || 0) + 1;
            if (!isSample) {
              S.gm.pcaps = (S.gm.pcaps || 0) + 1;
              if (ctx.award(30, 'pcap') === null) ctx.save();
            } else ctx.save();
            ctx.sync();
          }).catch(function () {
            ctx.toast('Não consegui registrar esta análise no progresso.');
          });
        }
      }).catch(function () {
        if (PC.id !== my) return;
        PC.phase = 'error'; PC.err = 'Não consegui ler ou processar o arquivo.'; ctx.rerender(true);
      });
    }
    function readFile(f) {
      if (!f) return;
      if (f.size > MAX_BYTES) {
        PC.id = (PC.id || 0) + 1;
        PC.phase = 'error'; PC.err = 'O arquivo tem ' + fmtBytes(f.size) + '. O limite aqui é 100 MB. Divida com: editcap -c 500000 grande.pcap parte.pcap'; ctx.rerender(true); return;
      }
      startWith(f.arrayBuffer().then(function (buf) { return new Uint8Array(buf); }), f.name, false);
    }

    /* ----- zona de envio ----- */
    var input = h('input', { type: 'file', id: 'pc-file', accept: '.pcap,.pcapng,.cap', class: 'sr-only', 'aria-label': 'Escolher arquivo de captura' });
    input.addEventListener('change', function () { readFile(input.files && input.files[0]); });
    var drop = h('div', { class: 'drop' },
      h('strong', null, 'Solte o arquivo aqui'), h('span', { class: 'muted' }, 'ou escolha no seu aparelho · .pcap, .pcapng · até 100 MB'),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn primary', onClick: function () { input.click(); } }, 'Escolher arquivo'),
        h('button', { type: 'button', class: 'btn', id: 'pc-sample', onClick: function () { startWith(buildSample(), 'captura-de-exemplo.pcap', true); } }, 'Ver com uma captura de exemplo')),
      input);
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; readFile(f); });
    page.append(drop);

    if (PC.phase === 'run') page.append(h('div', { class: 'card', role: 'status' }, h('p', { id: 'pc-prog', class: 'mono' }, 'Lendo ' + PC.name + '…')));
    if (PC.phase === 'error') page.append(h('div', { class: 'card', role: 'alert', style: 'border-color:var(--bad)' }, h('p', null, h('b', null, 'Não deu para analisar: '), PC.err)));
    if (PC.phase === 'done' && PC.R) page.append(result(PC.R, PC.name, PC.sample));

    page.append(howTo());
    return page;

    /* ------------------------------------------------------------ */
    function result(R, name, sample) {
      var box = h('div', { class: 'stack', id: 'pc-result' });
      if (sample) box.append(h('p', { class: 'callout' }, 'Esta é uma captura de exemplo gerada no próprio navegador, com problemas plantados para você ver a ferramenta funcionando.'));
      box.append(h('h2', { class: 'sub' }, 'Resumo de ' + name));
      box.append(h('div', { class: 'card' }, h('div', { class: 'kv' },
        kv(fmtN(R.packets), 'pacotes'), kv(fmtBytes(R.bytes), 'volume'), kv(fmtDur(R.duration), 'duração'),
        kv(fmtN(Math.round(R.pps)) + ' pps', 'média'), kv(fmtBps(R.bps), 'taxa média'), kv(R.formatLabel || (R.format + ' · ' + R.linkName), 'formato · enlace'))));
      if (R.partialFile) box.append(h('p', { class: 'callout' }, (R.fileIssue || 'Parte da captura não pôde ser lida.') + ' O resumo mostra os registros lidos. Esta captura parcial não conta como atividade.'));
      if (!R.decodedPackets) {
        box.append(h('p', { class: 'callout' }, R.packets
          ? 'Nenhum pacote pôde ser decodificado para análise. Esta abertura não conta como atividade.'
          : 'Nenhum pacote nesta captura válida. Esta abertura não conta como atividade.'));
        return box;
      }

      var c = R.counts;
      box.append(h('div', { class: 'chips', 'aria-label': 'Achados por severidade' },
        sevChip('alta', c.alta), sevChip('media', c.media), sevChip('baixa', c.baixa), sevChip('info', c.info)));

      var DG = W.Pcap.diagnose(R, { symptom: PC.symptom });
      box.append(h('h2', { class: 'sub' }, 'Diagnóstico provável'));
      if (DG.symptomNote) box.append(h('p', { class: 'callout' }, DG.symptomNote));
      DG.diagnoses.forEach(function (d, i) { box.append(dxCard(d, i)); });
      box.append(h('details', { class: 'card' }, h('summary', null, 'O que esta análise não enxerga'), h('ul', { class: 'stack', style: 'margin-top:10px;padding-left:18px' }, DG.limits.map(function (x) { return h('li', null, x); }))));

      box.append(h('h2', { class: 'sub' }, 'Evidências detalhadas'));
      var list = R.findings.filter(function (f) { return f.sev !== 'info'; });
      if (!list.length) box.append(h('div', { class: 'card' }, h('p', null, h('b', null, 'Nenhuma heurística disparou. '), 'Isso não prova que a captura está limpa: só que nenhuma regra conhecida encontrou algo.')));
      list.forEach(function (f) { box.append(finding(f)); });
      var infos = R.findings.filter(function (f) { return f.sev === 'info'; });
      if (infos.length) {
        box.append(h('details', { class: 'card' }, h('summary', null, 'Observações informativas (' + infos.length + ')'),
          h('div', { class: 'stack', style: 'margin-top:10px' }, infos.map(finding))));
      }

      box.append(h('h2', { class: 'sub' }, 'Tráfego ao longo do tempo'));
      box.append(h('div', { class: 'card' }, spark(R)));
      box.append(h('h2', { class: 'sub' }, 'Protocolos e aplicações'));
      var cardP = h('div', { class: 'card' }, bars(R.categories.slice(0, 8).map(function (x) { return [x.name, x.pk]; }), R.packets));
      box.append(cardP);
      if (R.apps.length) box.append(h('div', { class: 'card' }, h('p', { class: 'muted' }, 'Aplicações por porta conhecida'), bars(R.apps.slice(0, 8).map(function (x) { return [x.name, x.pk]; }), R.packets)));

      box.append(h('h2', { class: 'sub' }, 'Quem mais fala'));
      box.append(table(['IP', 'Pacotes', 'Volume'], R.talkers.map(function (x) { return [x.ip, fmtN(x.pk), fmtBytes(x.by)]; })));
      box.append(table(['Conversa', 'Pacotes', 'Volume'], R.convs.map(function (x) { return [x.c, fmtN(x.pk), fmtBytes(x.by)]; })));

      var txt = W.Pcap.toText(R, name, { symptom: PC.symptom });
      box.append(h('div', { class: 'row' },
        ctx.copyBtn(txt, 'Copiar relatório'),
        h('button', { type: 'button', class: 'btn small', onClick: function () {
          var a = document.createElement('a'), u = URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' }));
          a.href = u; a.download = 'relatorio-captura.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
        } }, 'Baixar relatório (.txt)'),
        h('button', { type: 'button', class: 'btn small', onClick: function () { PC.phase = 'idle'; PC.R = null; PC.id = (PC.id || 0) + 1; ctx.rerender(true); } }, 'Limpar')));
      return box;
    }

    function dxCard(d, i) {
      var L = { alta: 'Confiança alta', media: 'Confiança média', baixa: 'Confiança baixa', info: 'Sem achado' }[d.confidence];
      return h('article', { class: 'card dx c-' + d.confidence, id: 'dx-' + d.id },
        h('div', { class: 'row' }, h('span', { class: 'conf ' + d.confidence }, L), d.match ? h('span', { class: 'chip streak' }, 'Combina com o sintoma') : null, i === 0 && d.confidence !== 'info' ? h('span', { class: 'chip' }, 'Hipótese principal') : null),
        h('h3', { style: 'margin:0' }, d.title),
        h('p', null, h('b', null, 'Causa provável: '), d.cause),
        d.why.length ? h('div', null, h('p', { class: 'lbl' }, 'Por que eu penso assim'), h('ul', { class: 'why' }, d.why.map(function (x) { return h('li', null, x); }))) : null,
        h('div', null, h('p', { class: 'lbl' }, 'O que fazer, em ordem'), h('ol', { class: 'steps' }, d.steps.map(function (x) { return h('li', null, x); }))),
        (d.confirm.length || d.filter) ? h('details', null, h('summary', null, 'Comandos e filtro para confirmar'),
          h('div', { class: 'stack', style: 'margin-top:8px' }, d.confirm.map(function (c) { return ctx.codeBlock(c); }), d.filter ? h('div', null, h('p', { class: 'lbl' }, 'Filtro no Wireshark (cole na barra de filtro de exibição)'), ctx.codeBlock(d.filter), tsharkBloco(d.filter, function (c) { return [h('p', { class: 'lbl' }, 'Mesmo filtro no tshark (linha de comando do Wireshark, em shell POSIX)'), ctx.codeBlock(c)]; })) : null)) : null,
        d.caution ? h('p', { class: 'callout' }, h('b', null, 'Atenção: '), d.caution) : null);
    }
    /* CQL-01: a linha do tshark só aparece quando o filtro cabe no contrato de Pcap.comandoTshark; senão, um aviso curto. */
    function tsharkBloco(f, montar) {
      var c = W.Pcap.comandoTshark(f);
      return c ? montar(c) : h('p', { class: 'muted tshark-omitido' }, 'Linha do tshark omitida: este filtro tem um termo fora do formato que a página passa ao terminal com segurança. Use o filtro acima no Wireshark.');
    }
    function kv(v, l) { return h('div', null, h('b', null, v), h('span', null, l)); }
    function sevChip(k, n) { var L = { alta: 'Alta', media: 'Média', baixa: 'Baixa', info: 'Info' }[k]; return h('span', { class: 'sev ' + k }, n + ' ' + L); }

    function finding(f) {
      var L = { alta: 'Alta', media: 'Média', baixa: 'Baixa', info: 'Info' }[f.sev];
      return h('article', { class: 'card finding ' + f.sev },
        h('div', { class: 'row' }, h('span', { class: 'sev ' + f.sev }, L), h('h3', { style: 'margin:0' }, f.title)),
        h('p', null, f.detail),
        f.evidence && f.evidence.length ? h('ul', { class: 'ev' }, f.evidence.map(function (e) { return h('li', null, e); })) : null,
        f.action ? h('p', { class: 'act' }, h('b', null, 'O que fazer: '), f.action) : null,
        f.filter ? h('div', { class: 'copyline' }, h('span', { class: 'muted' }, 'Filtro no Wireshark'), ctx.codeBlock(f.filter), tsharkBloco(f.filter, function (c) { return [h('span', { class: 'muted' }, 'ou no tshark (shell POSIX)'), ctx.codeBlock(c)]; })) : null);
    }

    function bars(rows, total) {
      var max = rows.reduce(function (m, r) { return Math.max(m, r[1]); }, 1);
      return h('div', null, rows.map(function (r) {
        return h('div', { class: 'hbar' }, h('span', { class: 'nm', title: r[0] }, r[0]),
          h('span', { class: 'tr' }, h('i', { style: 'width:' + Math.max(2, Math.round(100 * r[1] / max)) + '%' })),
          h('span', { class: 'vl' }, ctx.pct(r[1], total) + '% · ' + fmtN(r[1])));
      }));
    }

    function table(head, rows) {
      if (!rows.length) return h('span');
      return h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'Tabela: use as setas para rolar' }, h('table', { class: 'tbl' },
        h('thead', null, h('tr', null, head.map(function (x) { return h('th', null, x); }))),
        h('tbody', null, rows.map(function (r) { return h('tr', null, r.map(function (x, i) { return h('td', { class: i === 0 ? 'mono' : '' }, x); })); }))));
    }

    function spark(R) {
      var bins = R.timeline && R.timeline.bins ? R.timeline.bins : [];
      var NS = 'http://www.w3.org/2000/svg', W2 = 600, H2 = 110, pad = 18;
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + W2 + ' ' + H2); svg.setAttribute('class', 'spark'); svg.setAttribute('role', 'img');
      var peak = bins.reduce(function (m, b) { return Math.max(m, b.pk); }, 1);
      svg.setAttribute('aria-label', 'Pacotes por intervalo. Pico de ' + fmtN(peak) + ' pacotes em ' + R.timeline.w.toFixed(2).replace('.', ',') + ' segundo(s) por barra.');
      var bw = (W2 - 2) / Math.max(1, bins.length);
      bins.forEach(function (b, i) {
        var hh = Math.max(b.pk ? 1.5 : 0, (H2 - pad - 4) * b.pk / peak);
        var r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', String(1 + i * bw)); r.setAttribute('y', String(H2 - pad - hh)); r.setAttribute('width', String(Math.max(1, bw - 1))); r.setAttribute('height', String(hh));
        svg.appendChild(r);
      });
      function tx(x, y, s, anchor) { var t = document.createElementNS(NS, 'text'); t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('text-anchor', anchor); t.textContent = s; svg.appendChild(t); }
      tx(1, H2 - 3, '0 s', 'start'); tx(W2 - 1, H2 - 3, fmtDur(R.duration), 'end'); tx(W2 / 2, H2 - 3, 'pico: ' + fmtN(peak) + ' pacotes por barra', 'middle');
      return svg;
    }

    function howTo() {
      return h('details', { class: 'card', open: PC.phase === 'idle' },
        h('summary', null, 'Como capturar tráfego para analisar'),
        h('div', { class: 'stack', style: 'margin-top:10px' },
          h('p', null, h('b', null, 'No próprio Wireshark (Windows, macOS ou Linux):')),
          h('p', { class: 'muted' }, 'Menu Capture > Options, escolha a interface e preencha o campo "Capture filter for selected interfaces". Ele usa a mesma sintaxe do tcpdump (BPF) e grava só o que casa, o que reduz muito o tamanho do arquivo. Exemplos:'),
          ctx.codeBlock('host 10.0.0.5\nhost 10.0.0.5 and port 443\nnet 192.168.10.0/24\nnot port 22\nudp port 53 or udp port 67 or udp port 68\nicmp or arp'),
          h('p', { class: 'muted' }, 'Depois de capturar, a barra de filtro no topo usa outra sintaxe, o filtro de exibição. Ele só esconde pacotes na tela e não apaga nada. Não confunda os dois. Exemplos:'),
          ctx.codeBlock('ip.addr == 10.0.0.5\ntcp.port == 443\ntcp.analysis.flags\ntcp.flags.syn == 1 && tcp.flags.ack == 0\ndns || dhcp || arp\nicmp.type == 3'),
          h('p', { class: 'muted' }, 'Dica: depois de filtrar, use File > Export Specified Packets para salvar só o trecho relevante e enviar para cá.'),
          h('p', null, h('b', null, 'Pela linha de comando do Wireshark (tshark):')),
          ctx.codeBlock('tshark -D\ntshark -i 1 -f "host 10.0.0.5" -w captura.pcap\ntshark -r captura.pcap -Y "tcp.analysis.retransmission"\ntshark -r captura.pcap -Y "dns" -w so-dns.pcap'),
          h('p', { class: 'muted' }, 'tshark -D lista as interfaces e seus números. -f é o filtro de captura, -Y é o filtro de exibição e -w grava o arquivo. Para capturas longas, use -b filesize:100000 -b files:10 e fique com os últimos 10 arquivos de 100 MB. As linhas de tshark que esta página monta a partir da captura são testadas em shells POSIX (bash e dash); no PowerShell e no cmd do Windows, as aspas podem precisar de ajuste.'),
          h('p', null, h('b', null, 'No Linux ou no servidor (tcpdump):')),
          ctx.codeBlock('sudo tcpdump -i eth0 -s 0 -w captura.pcap\nsudo tcpdump -i eth0 -s 0 -w captura.pcap host 10.0.0.5 and port 443'),
          h('p', { class: 'muted' }, 'Pare com Ctrl+C. Para limitar o tamanho, acrescente -c 100000 (100 mil pacotes). O filtro vai no fim do comando, na sintaxe de captura.'),
          h('p', null, h('b', null, 'No switch Cisco (SPAN), espelhando uma porta para um notebook com Wireshark:')),
          ctx.codeBlock('monitor session 1 source interface Gi0/1 both\nmonitor session 1 destination interface Gi0/24'),
          h('p', null, h('b', null, 'No próprio roteador (Embedded Packet Capture, IOS XE):')),
          h('p', { class: 'muted' }, 'A sintaxe muda entre plataformas e versões. Confira na documentação da sua versão antes de usar em produção. Capturas no plano de dados consomem CPU.'),
          h('p', null, h('b', null, 'Boas práticas: '), 'capture perto do problema, filtre por host quando possível, e nunca compartilhe capturas de produção sem sanitizar (senhas e tokens podem estar em texto claro).')));
    }
  };
})();
