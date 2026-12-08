// Central de Operações — consolidação: retomada (persistência por registro de ações), modo avaliação às cegas,
// metodologia (brechas fechadas), XP, validação técnica dos cenários e testes adversariais do terminal.
const assert = require('assert');
const S = require(__dirname + '/../../js/sim-core.js');
const I = require(__dirname + '/../../js/sim-incidents.js');
const SS = require(__dirname + '/../../js/sim-session.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e); } };
const ids = I.list.map(d => d.id);
const cfgMode = (s, dev, ...lines) => ['enable', 'configure terminal', ...lines, 'end'].map(l => s.run(dev, l));
const dim = (r, id) => r.dims.find(d => d.id === id).pts;
/* rubrica 2: hipóteses, diagnóstico e autonomia continuam calculados (sustentam a causa raiz) e ficam em r.componentes */
const comp = (r, id) => r.componentes.find(d => d.id === id).pts;
const rt = rec => JSON.parse(JSON.stringify(rec));
/* imita a página: 1 s por "tick" e leitura das mensagens de console de todos os terminais abertos */
const tick = (s, k) => { for (let i = 0; i < k; i++) { s.tick(1); Object.keys(s.clis).forEach(d => s.drain(d)); } };

/* ======================= retomada ======================= */
const ROTEIRO = {
  'inc-ospf-filial': s => { s.run('PC', 'ping 10.10.1.10'); tick(s, 3); s.run('R3', 'enable'); s.run('R3', 'debug ip ospf adj'); tick(s, 12); const e = s.run('R3', 'show ip ospf neighbor'); s.pin(e.n, 'EXSTART'); tick(s, 7);
    const lg = s.lab.logs.find(l => /Too many/.test(l.text) && l.t <= s.lab.clock); s.pinLog(lg.n); s.setHyp('h-mtu', 'analise', [s.pins[0].id]); cfgMode(s, 'R3', 'interface gi0/0', 'ip ospf hello-interval 5'); tick(s, 4); s.undo(); tick(s, 30);
    cfgMode(s, 'R3', 'interface gi0/0', 'no ip mtu'); s.wait(10); s.validate(); s.hint(); s.setDiag('d-mtu'); for (let i = 0; i < 30; i++) s.setDoc({ causa: 'ip mtu 1400 '.slice(0, i % 12) }); tick(s, 9); },
  'inc-vlan-andar2': s => { s.run('FIN2', 'ping 10.20.20.1'); tick(s, 5); s.run('CORE', 'en'); const e = s.run('CORE', 'show interfaces trunk'); s.pin(e.n); cfgMode(s, 'CORE', 'int gi0/2', 'switchport trunk allowed vlan 20'); tick(s, 2); s.revertAll(); tick(s, 11);
    cfgMode(s, 'CORE', 'int gi0/2', 'switchport trunk allowed vlan add 20'); s.run('CORE', 'write memory'); s.unpin(s.pins[0].id); s.setDoc({ acao: 'allowed vlan add 20 no Gi0/2 do SW-CORE' }); tick(s, 3); },
  'inc-bgp-parceiro': s => { s.run('PC', 'traceroute 203.0.113.10'); s.run('R2', 'en'); tick(s, 2); const e = s.run('R2', 'show ip bgp'); s.pin(e.n); s.notePin(s.pins[0].id, 'sem >'); s.notePin(s.pins[0].id, 'sem > e inaccessible');
    cfgMode(s, 'R1', 'router bgp 65010', 'neighbor 10.30.12.2 next-hop-self'); tick(s, 20); s.run('PC', 'ping 203.0.113.10'); }
};
ids.forEach(id => t('retomada reproduz exatamente o atendimento: ' + id, () => {
  const s = SS.create(id); ROTEIRO[id](s);
  const r = SS.restore(rt(s.toRecord())); assert.ok(r.sess, r.error); assert.deepStrictEqual(r.warn, []);
  const a = r.sess;
  assert.strictEqual(a.lab.clock, s.lab.clock); assert.strictEqual(a.lab.seq, s.lab.seq);
  assert.strictEqual(JSON.stringify(a.log.map(x => [x.n, x.line, x.out, x.async])), JSON.stringify(s.log.map(x => [x.n, x.line, x.out, x.async])));
  assert.strictEqual(JSON.stringify(a.report()), JSON.stringify(s.report()));
  assert.deepStrictEqual(a.pins.map(p => [p.id, p.note]), s.pins.map(p => [p.id, p.note]));
  assert.strictEqual(JSON.stringify(S.snapshotCfg(a.lab)), JSON.stringify(S.snapshotCfg(s.lab)));
  Object.keys(a.clis).forEach(d => assert.strictEqual(a.cli(d).prompt(), s.cli(d).prompt()));
  Object.keys(a.clis).forEach(d => assert.deepStrictEqual(a.drain(d), [], 'sem despejo de logs antigos ao retomar'));
}));
t('retomada: o atendimento continua de onde parou (comandos seguintes iguais ao original)', () => {
  const s = SS.create('inc-ospf-filial'); s.run('R3', 'enable'); s.run('R3', 'configure terminal'); s.run('R3', 'interface gi0/0'); tick(s, 5);
  const a = SS.restore(rt(s.toRecord())).sess; assert.strictEqual(a.cli('R3').prompt(), 'R3-FILIAL(config-if)#');
  ['no ip mtu', 'end', 'show ip ospf neighbor'].forEach(l => { const x = s.run('R3', l), y = a.run('R3', l); assert.strictEqual(y.out, x.out, l); });
  assert.deepStrictEqual(a.cli('R3').history, s.cli('R3').history);
});
t('retomada: edições de texto seguidas viram uma ação só (registro compacto)', () => {
  const s = SS.create('inc-ospf-filial'); for (let i = 0; i < 200; i++) s.setDoc({ causa: 'x'.repeat(i) }); s.setDoc({ acao: 'y' }); s.setHyp('h-mtu', 'analise');
  for (let i = 0; i < 50; i++) s.setDoc({ prevencao: 'z' + i });
  assert.strictEqual(s.acts.length, 3); const a = SS.restore(rt(s.toRecord())).sess; assert.deepStrictEqual(a.doc, s.doc);
});
t('retomada: registros inválidos ou corrompidos são recusados sem exceção', () => {
  const base = rt(SS.create('inc-ospf-filial').toRecord());
  const bad = [null, 5, 'x', {}, Object.assign({}, base, { v: 2 }), Object.assign({}, base, { id: 'inc-nao-existe' }), Object.assign({}, base, { mode: 'hack' }), Object.assign({}, base, { acts: 'x' }),
    Object.assign({}, base, { clock: 'NaN' }), Object.assign({}, base, { acts: [['eval', 0, 'alert(1)']] }), Object.assign({}, base, { acts: [['r', 0, 'NAO-EXISTE', 'show run']] }),
    Object.assign({}, base, { acts: [['r', 0, 'R1', { x: 1 }]] }), Object.assign({}, base, { acts: new Array(20001).fill(['w', 0, 1]) }), Object.assign({}, base, { acts: [['__proto__', 0]] })];
  bad.forEach((b, i) => { const r = SS.restore(b); assert.ok(r.error && !r.sess, 'caso ' + i); });
});
t('retomada: registro adulterado ou de outra versão é retomado com aviso', () => {
  const s = SS.create('inc-ospf-filial'); s.run('R3', 'enable'); s.run('R3', 'show ip ospf neighbor');
  const a = rt(s.toRecord()); a.acts[1][3] = 'show ip route'; assert.deepStrictEqual(SS.restore(a).warn, ['divergencia']);
  const b = rt(s.toRecord()); b.eng = 'central-0.9'; assert.ok(SS.restore(b).warn.indexOf('versao') >= 0);
});
t('retomada: relógio absurdo não trava (limite de 1 dia, avanço rápido, aviso)', () => {
  const rec = rt(SS.create('inc-vlan-andar2').toRecord()); rec.clock = 1e12; const t0 = Date.now(), r = SS.restore(rec);
  assert.ok(r.sess && r.warn.indexOf('divergencia') >= 0); assert.ok(Date.now() - t0 < 15000, (Date.now() - t0) + ' ms');
});
t('retomada: textos longos e linhas gigantes são truncados', () => {
  const s = SS.create('inc-ospf-filial'); s.run('R1', 'show ' + 'x'.repeat(5000)); s.setDoc({ causa: 'c'.repeat(9000) }); s.notePin('nao', 'x');
  assert.ok(s.log[0].line.length <= 300); assert.strictEqual(s.doc.causa.length, 2000); assert.ok(JSON.stringify(s.toRecord()).length < 5000);
});

/* ======================= modo avaliação ======================= */
const PROIBIDO = { 'inc-ospf-filial': /ospf|mtu|desempenho/i, 'inc-vlan-andar2': /tronco|trunk|802\.1q|vlan|allowed/i, 'inc-bgp-parceiro': /bgp|next.?hop|as ?650|ebgp|ibgp/i };
t('avaliação: textos neutros não antecipam protocolo nem tecnologia', () => {
  I.list.forEach(d => {
    const N = I.neutral(d), re = PROIBIDO[d.id];
    assert.ok(!re.test(N.descricao), d.id + ' descrição: ' + N.descricao); assert.ok(!re.test(N.contexto), d.id + ' contexto'); assert.ok(!re.test(d.titulo), d.id + ' título');
    d.devices.forEach(x => { assert.ok(!re.test(N.role(x.id)), d.id + ' papel ' + x.id + ': ' + N.role(x.id)); assert.ok(!re.test(x.label), d.id + ' nome ' + x.label); });
    SS.create(d.id, { mode: 'avaliacao' }).alerts().forEach(a => assert.ok(!re.test(a.text), d.id + ' alerta ' + a.text));
  });
});
t('avaliação: catálogo geral único para todos os chamados, sem dicas e sem diagnóstico de múltipla escolha', () => {
  const opts = ids.map(id => JSON.stringify(SS.create(id, { mode: 'avaliacao' }).hypOptions())); assert.ok(opts.every(o => o === opts[0]));
  I.list.forEach(d => assert.strictEqual(d.hipoteses.filter(h => h.certa).every(h => I.HIPOTESES.some(g => g.id === h.g)), true));
  const s = SS.create('inc-ospf-filial', { mode: 'avaliacao' }); assert.strictEqual(s.hint(), null); s.setDiag('d-mtu'); assert.strictEqual(s.diag, null);
  s.setHyp('h-mtu', 'confirmada'); assert.deepStrictEqual(s.hyps, {}, 'ids do treino não valem na avaliação');
});
function avalIdeal(id, blind) {
  const s = SS.create(id, { mode: 'avaliacao', blind: blind !== false }), P = [];
  if (id === 'inc-bgp-parceiro') {
    P.push(s.run('PC', 'ping 203.0.113.10').n); s.run('R2', 'enable'); P.push(s.run('R2', 'show ip bgp summary').n); P.push(s.run('R2', 'show ip bgp 203.0.113.0').n); P.push(s.run('R2', 'show ip route 198.51.100.1').n);
    s.run('R1', 'enable'); P.push(s.run('R1', 'show ip bgp').n); P.forEach(x => s.pin(x));
    const pid = r => s.pins.find(p => p.rules.indexOf(r) >= 0).id;
    s.setHyp('g-bgp-nh', 'confirmada', [pid('e-nh'), pid('e-rib')]); s.setHyp('g-bgp-sessao', 'descartada', [pid('e-sess')]); s.setHyp('g-bgp-anuncio', 'descartada', [pid('e-borda')]);
    s.setDiagEval({ dev: 'R1', cat: 'bgp', txt: 'R1 repassa a rota iBGP sem next-hop-self; R2 não alcança o next-hop 198.51.100.1' });
    cfgMode(s, 'R1', 'router bgp 65010', 'neighbor 10.30.12.2 next-hop-self'); s.wait(10); s.run('R2', 'show ip bgp'); s.run('PC', 'ping 203.0.113.10'); s.run('R1', 'write memory');
    s.setDoc({ causa: 'faltava next-hop-self em R1 para o vizinho iBGP R2', acao: 'neighbor 10.30.12.2 next-hop-self em R1 e write memory', validacao: 'R2 com *>i 203.0.113.0/24 e ping do PC ao portal sem perda', prevencao: 'modelo padrão revisado com next-hop-self e checklist pós-troca' });
  }
  return s;
}
t('avaliação: atendimento completo às cegas tira nota alta, "resolveu e compreendeu" e XP de avaliação', () => {
  const r = avalIdeal('inc-bgp-parceiro').close(); assert.ok(r.total >= 85, r.total + ' ' + JSON.stringify(r.dims.map(d => d.id + ':' + d.pts)));
  assert.ok(r.compreendeu && r.resolvido && r.asCegas); assert.strictEqual(comp(r, 'diagnostico'), 15); assert.strictEqual(comp(r, 'autonomia'), 5); assert.ok(dim(r, 'causa') >= 22, String(dim(r, 'causa')));
  assert.ok(SS.xpFor(r).some(x => /:avaliacao$/.test(x[1])));
  const r2 = avalIdeal('inc-bgp-parceiro', false).close(); assert.ok(!r2.asCegas); assert.ok(!SS.xpFor(r2).some(x => /:avaliacao$/.test(x[1])), 'sem XP de avaliação se não foi às cegas');
});
t('avaliação: diagnóstico estruturado com crédito parcial', () => {
  const s = SS.create('inc-bgp-parceiro', { mode: 'avaliacao' });
  // 0.6: só as escolhas estruturadas pontuam (tecnologia 8, equipamento 7 ou 3 se relacionado); o texto livre não muda a nota
  s.setDiagEval({ dev: 'R2', cat: 'bgp', txt: 'o next-hop do provedor não é alcançável a partir do R2' }); assert.strictEqual(comp(s.report(), 'diagnostico'), 11);
  s.setDiagEval({ txt: 'qualquer coisa sem relação' }); assert.strictEqual(comp(s.report(), 'diagnostico'), 11, 'texto livre não altera o diagnóstico');
  s.setDiagEval({ dev: 'R2', cat: 'ospf' }); assert.strictEqual(comp(s.report(), 'diagnostico'), 3);
  s.setDiagEval({ dev: 'PC', cat: 'servidor', txt: 'portal fora do ar' }); assert.strictEqual(comp(s.report(), 'diagnostico'), 0);
  s.setDiagEval({ dev: 'NAO', cat: 'zzz', txt: 5 }); assert.strictEqual(s.diagEval.dev, 'PC', 'valores inválidos ignorados');
});
t('avaliação: tentativa e erro e interrupções em produção custam pontos; no treino só aparecem no relatório', () => {
  const play = mode => { const s = SS.create('inc-ospf-filial', { mode });
    ['ip ospf hello-interval 5', 'ip ospf network point-to-point', 'ip ospf cost 50', 'ip ospf priority 0'].forEach(c => { cfgMode(s, 'R3', 'int gi0/0', c); s.undo(); });
    cfgMode(s, 'R1', 'int gi0/0', 'shutdown'); s.undo(); cfgMode(s, 'R3', 'int gi0/0', 'no ip mtu'); return s.report(); };
  const tr = play('treino'), av = play('avaliacao');
  assert.strictEqual(comp(tr, 'correcao'), 20); assert.ok(comp(av, 'correcao') <= 20 - 3 - 3, String(comp(av, 'correcao')));
  assert.strictEqual(dim(tr, 'correcao'), 30); assert.strictEqual(dim(av, 'correcao'), Math.round(comp(av, 'correcao') * 1.5));
  assert.strictEqual(av.impactos.length, 1); assert.ok(/R1-MATRIZ/.test(av.impactos[0].dev)); assert.strictEqual(tr.impactos.length, 1);
  assert.strictEqual(av.numeros.desfeitas, 5);
});
t('avaliação: hipótese do catálogo que não se aplica — descartar não pontua, confirmar tira pontos', () => {
  const s = SS.create('inc-ospf-filial', { mode: 'avaliacao' }); s.setHyp('g-tronco', 'descartada'); s.setHyp('g-bgp-nh', 'descartada'); assert.strictEqual(comp(s.report(), 'hipoteses'), 0);
  s.setHyp('g-ospf-mtu', 'confirmada'); const a = comp(s.report(), 'hipoteses'); s.setHyp('g-bgp-sessao', 'confirmada'); assert.strictEqual(comp(s.report(), 'hipoteses'), Math.max(0, a - 3));
});

/* ======================= metodologia: brechas fechadas ======================= */
t('brecha: fixar tudo indiscriminadamente reduz a nota de evidências', () => {
  const s = SS.create('inc-ospf-filial'); ['R1', 'R2', 'R3'].forEach(d => s.run(d, 'enable'));
  const ruido = ['show version', 'show clock', 'show cdp neighbors', 'show ip interface brief', 'show running-config', 'show ip protocols'];
  ['R1', 'R2'].forEach(d => ruido.forEach(c => s.pin(s.run(d, c).n)));
  [s.run('R3', 'show ip ospf neighbor'), s.run('R3', 'show ip interface GigabitEthernet0/0')].forEach(e => s.pin(e.n));
  const focado = SS.create('inc-ospf-filial'); focado.run('R3', 'enable'); [focado.run('R3', 'show ip ospf neighbor'), focado.run('R3', 'show ip interface GigabitEthernet0/0')].forEach(e => focado.pin(e.n));
  const a = s.report(), b = focado.report(); assert.ok(dim(a, 'evidencias') < dim(b, 'evidencias'), dim(a, 'evidencias') + ' < ' + dim(b, 'evidencias'));
  assert.ok(a.dims.find(d => d.id === 'evidencias').notas.join(' ').indexOf('sem relação') >= 0);
});
t('brecha: associar todas as evidências a todas as hipóteses não maximiza a nota', () => {
  const build = careful => { const s = SS.create('inc-ospf-filial'); ['R2', 'R3'].forEach(d => s.run(d, 'enable'));
    ['show version', 'show clock', 'show cdp neighbors', 'show ip protocols'].forEach(c => s.pin(s.run('R2', c).n));
    const mtu = s.pin(s.run('R3', 'show ip interface GigabitEthernet0/0').n), adj = s.pin(s.run('R3', 'show ip ospf neighbor').n), par = s.pin(s.run('R2', 'show ip ospf interface GigabitEthernet0/1').n);
    const all = s.pins.map(p => p.id);
    s.setHyp('h-mtu', 'confirmada', careful ? [mtu.id, adj.id] : all); s.setHyp('h-timers', 'descartada', careful ? [par.id] : all); s.setHyp('h-area', 'descartada', careful ? [par.id] : all);
    return comp(s.report(), 'hipoteses'); };
  assert.ok(build(false) < build(true), build(false) + ' < ' + build(true));
});
t('brecha: descartar todas as hipóteses sem evidência não pontua', () => {
  const s = SS.create('inc-vlan-andar2'); I.get('inc-vlan-andar2').hipoteses.filter(h => !h.certa).forEach(h => s.setHyp(h.id, 'descartada'));
  assert.strictEqual(comp(s.report(), 'hipoteses'), 0);
});
t('brecha: texto de enchimento e campos repetidos na documentação', () => {
  const s = SS.create('inc-ospf-filial'); const txt = 'ip mtu 1400 em R3 causou EXSTART no OSPF';
  // 0.6: comentário único; partes repetidas contam uma vez (1 de 4 → 3 pontos de 10)
  s.setComment('Problema: ' + txt + '\nCausa raiz: ' + txt + '\nAções: ' + txt + '\nResultado: ' + txt); let r = s.report(); assert.strictEqual(dim(r, 'documentacao'), 3, 'só uma parte conta');
  s.setComment('Problema: aaaaaaaaaaaaaaaaaaaaaaaaaaaaa\nCausa raiz: x x x x x x x x x x x x\nAções: ....................\nResultado:'); r = s.report(); assert.strictEqual(dim(r, 'documentacao'), 0);
  // atendimentos salvos antes da 0.6 (quatro campos) viram comentário com rótulos
  const old = SS.create('inc-ospf-filial'); old.setDoc({ causa: txt, acao: txt, validacao: txt, prevencao: txt }); assert.strictEqual(dim(old.report(), 'documentacao'), 3);
  assert.deepStrictEqual(SS.docQuality({ causa: txt, acao: 'no ip mtu na Gi0/0 de R3 e write memory', validacao: '', prevencao: txt }), { causa: 'ok', acao: 'ok', validacao: 'curto', prevencao: 'repetido' });
});
t('brecha: encerrar sem fazer nada não dá XP e tira nota baixa', () => {
  ids.forEach(id => { const r = SS.create(id).close(); assert.ok(r.total <= 10, id + ' ' + r.total); assert.deepStrictEqual(SS.xpFor(r), []); });
});
t('XP: chute certo sem investigação não dá XP; contorno também não', () => {
  // 0.6: sem investigação registrada e sem comentário o atendimento não é válido: o chute certo não dá XP
  const s = SS.create('inc-ospf-filial'); cfgMode(s, 'R3', 'int gi0/0', 'no ip mtu'); assert.deepStrictEqual(SS.xpFor(s.close()), []);
  const c = SS.create('inc-ospf-filial'); cfgMode(c, 'R3', 'int gi0/0', 'ip ospf mtu-ignore'); assert.deepStrictEqual(SS.xpFor(c.close()), []);
});

/* ======================= validação técnica dos cenários ======================= */
t('técnico I1: retransmissões e "Ignore timer expired" nas duas pontas, no ritmo do IOS (≈125 s + 60 s)', () => {
  const s = SS.create('inc-ospf-filial'), L = s.lab.logs;
  ['R3', 'R2'].forEach(d => { const tm = L.filter(l => l.dev === d && /Too many retransmissions/.test(l.text)), ig = L.filter(l => l.dev === d && /from DOWN to DOWN, Neighbor Down: Ignore timer expired/.test(l.text));
    assert.ok(tm.length >= 2 && ig.length >= 2, d); assert.strictEqual(tm[1].t - tm[0].t, 185); assert.ok(ig.some(g => g.t - tm[0].t === 60)); });
  assert.ok(/EXSTART to DOWN/.test(L.find(l => l.dev === 'R3' && /Too many/.test(l.text)).text)); assert.ok(/EXCHANGE to DOWN/.test(L.find(l => l.dev === 'R2' && /Too many/.test(l.text)).text));
});
t('técnico I1: MTU da interface (show interfaces) ≠ IP MTU (show ip interface)', () => {
  const s = SS.create('inc-ospf-filial'); s.run('R3', 'enable');
  assert.ok(/MTU 1500 bytes/.test(s.run('R3', 'show interfaces GigabitEthernet0/0').out)); assert.ok(/MTU is 1400 bytes/.test(s.run('R3', 'show ip interface GigabitEthernet0/0').out));
});
t('técnico I2: tronco exige encapsulação antes de "switchport mode trunk" (vIOS-L2) e a configuração mostra a encapsulação', () => {
  const s = SS.create('inc-vlan-andar2'); const out = cfgMode(s, 'A2', 'int fa0/2', 'switchport mode trunk')[3].out;
  assert.ok(/Command rejected: An interface whose trunk encapsulation is "Auto" can not be configured to "trunk" mode\./.test(out), out); assert.strictEqual(s.netDeltas().length, 0);
  s.run('A1', 'enable'); assert.ok(/switchport trunk encapsulation dot1q\n switchport trunk native vlan 99\n switchport mode trunk/.test(s.run('A1', 'show running-config interface GigabitEthernet0/1').out));
});
t('técnico I2: o lado de acesso encaminha a VLAN 20 no tronco; o núcleo não', () => {
  const s = SS.create('inc-vlan-andar2'); s.run('A2', 'enable'); s.run('CORE', 'enable');
  assert.ok(/forwarding state and not pruned\nGi0\/1\s+1,10,20/.test(s.run('A2', 'show interfaces trunk').out)); assert.ok(/forwarding state and not pruned\nGi0\/1\s+10,20,30\nGi0\/2\s+10,30/.test(s.run('CORE', 'show interfaces trunk').out));
});
t('técnico I3: caminho com next-hop inacessível aparece como válido não-melhor ("* i") e "no best path"', () => {
  const s = SS.create('inc-bgp-parceiro'); s.run('R2', 'enable');
  assert.ok(/^ \* i 203\.0\.113\.0\/24\s+198\.51\.100\.1/m.test(s.run('R2', 'show ip bgp').out));
  const p = s.run('R2', 'show ip bgp 203.0.113.0').out; assert.ok(/no best path/.test(p) && /198\.51\.100\.1 \(inaccessible\)/.test(p), p);
  assert.ok(/% Network not in table/.test(s.run('R2', 'show ip route 198.51.100.1').out));
});
t('técnico I3: rota padrão estática torna o next-hop resolvível (comportamento do IOS) e é classificada como contorno', () => {
  const s = SS.create('inc-bgp-parceiro'); cfgMode(s, 'R2', 'ip route 0.0.0.0 0.0.0.0 10.30.12.1'); s.wait(10);
  assert.ok(/\*>i 203\.0\.113\.0\/24/.test(s.run('R2', 'show ip bgp').out)); assert.strictEqual(s.report().tipoCorrecao, 'contorno');
});
t('técnico: show clock com o dia da semana certo em cada cenário', () => {
  const day = id => { const s = SS.create(id); s.run(Object.keys(s.lab.devices).find(d => s.lab.devices[d].kind !== 'host'), 'enable'); return s.run(Object.keys(s.lab.devices).find(d => s.lab.devices[d].kind !== 'host'), 'show clock').out; };
  assert.ok(/Tue Dec 1 2026/.test(day('inc-ospf-filial'))); assert.ok(/Mon Dec 7 2026/.test(day('inc-vlan-andar2'))); assert.ok(/Thu Dec 3 2026/.test(day('inc-bgp-parceiro')));
});

/* ======================= terminal: entradas adversariais ======================= */
t('terminal: comandos reais não simulados respondem explicitamente (não "Invalid input")', () => {
  const s = SS.create('inc-ospf-filial'); s.run('R2', 'enable');
  ['show ip ospf database', 'show ip arp', 'show arp', 'show ip ospf neighbor detail', 'show access-lists', 'show ip cef', 'show processes cpu', 'show tech-support'].forEach(c => {
    const e = s.run('R2', c); assert.ok(/existe no IOS, mas não é simulado/.test(e.out), c + ' → ' + e.out); });
  assert.ok(/Description/.test(s.run('R2', 'show interfaces description').out));
});
t('terminal (estação): opções comuns aceitas e mudanças recusadas como no Linux sem privilégio', () => {
  const s = SS.create('inc-ospf-filial');
  assert.ok(/^traceroute to 10\.10\.1\.10/.test(s.run('PC', 'traceroute -n 10.10.1.10').out)); assert.ok(/Operation not permitted/.test(s.run('PC', 'ip route add 1.1.1.0/24 via 10.30.1.1').out));
});
t('fuzz: 6000 linhas aleatórias em todos os equipamentos sem exceção, saídas sempre texto e relógio limitado', () => {
  let seed = 12345; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % k; };
  const V = ['show', 'sh', 'ip', 'int', 'interface', 'route', 'ospf', 'bgp', 'neighbor', 'brief', 'run', 'conf', 't', 'terminal', 'no', 'do', 'end', 'exit', 'router', 'network', 'area', '0', '1', 'vlan', '20',
    'switchport', 'trunk', 'allowed', 'add', 'remove', 'mode', 'access', 'mtu', '1400', 'ping', 'traceroute', 'gi0/0', 'Gi0/1', 'fa0/1', 'lo0', '10.10.1.10', '203.0.113.10', '255.255.255.0', '|', 'i', 'include',
    'begin', 'count', '?', '(', '[', '*', '\\', '%', '"', "'", '<script>', 'enable', 'write', 'clear', 'debug', 'undebug', 'all', 'shutdown', 'description', 'hostname', 'repeat', '100000', 'size', '-c', 'ççã', '\t'];
  ids.forEach(id => { const s = SS.create(id), devs = Object.keys(s.lab.devices), c0 = s.lab.clock;
    for (let i = 0; i < 2000; i++) {
      const dev = devs[rnd(devs.length)], k = 1 + rnd(7), line = Array.from({ length: k }, () => rnd(9) === 0 ? String.fromCharCode(33 + rnd(90)) : V[rnd(V.length)]).join(rnd(5) ? ' ' : '');
      const e = s.run(dev, line); assert.ok(e && typeof e.out === 'string' && typeof s.cli(dev).prompt() === 'string', id + ' ' + JSON.stringify(line));
    }
    assert.ok(s.lab.clock - c0 < 2000 * 40, 'relógio limitado'); assert.ok(typeof s.report().total === 'number');
    const r = SS.restore(rt(s.toRecord())); assert.ok(r.sess && r.warn.length === 0, id + ' retomada após fuzz ' + JSON.stringify(r.warn || r.error));
  });
});

/* ======================= fidelidade ao IOS (revisão técnica da consolidação) ======================= */
t('IOS 15: running-config do BGP em formato plano, network antes dos vizinhos, vizinhos em ordem de endereço', () => {
  const s = SS.create('inc-bgp-parceiro'); s.run('R1', 'enable'); const o = s.run('R1', 'show running-config | section bgp').out;
  assert.ok(!/address-family|exit-address-family|activate/.test(o), o);
  const L = o.split('\n'); assert.ok(L.indexOf(' network 192.0.2.0 mask 255.255.255.0') < L.indexOf(' neighbor 10.30.12.2 remote-as 65010'));
  assert.ok(L.indexOf(' neighbor 10.30.12.2 remote-as 65010') < L.indexOf(' neighbor 198.51.100.1 remote-as 65000'));
  cfgMode(s, 'R1', 'router bgp 65010', 'neighbor 10.30.12.2 next-hop-self');
  const o2 = s.run('R1', 'show running-config | section bgp').out.split('\n'); assert.strictEqual(o2[o2.indexOf(' neighbor 10.30.12.2 description R2-NUCLEO') + 1], ' neighbor 10.30.12.2 next-hop-self');
});
t('show ip bgp summary: vizinhos em ordem de endereço e mesma versão de tabela que show ip bgp', () => {
  const s = SS.create('inc-bgp-parceiro'); s.run('R1', 'enable'); const o = s.run('R1', 'show ip bgp summary').out, b = s.run('R1', 'show ip bgp').out;
  assert.ok(o.indexOf('10.30.12.2 ') < o.indexOf('198.51.100.1 '));
  assert.strictEqual(/BGP table version is (\d+)/.exec(o)[1], /BGP table version is (\d+)/.exec(b)[1]);
  assert.ok(/\*>\s+192\.0\.2\.0\/24\s+0\.0\.0\.0\s+0\s{9}32768 i/.test(b), 'rota local sem LocPrf na tabela:\n' + b);
});
t('versão da tabela BGP cresce quando o caminho passa a ser o melhor', () => {
  const s = SS.create('inc-bgp-parceiro'); s.run('R2', 'enable'); const v0 = +/version is (\d+)/.exec(s.run('R2', 'show ip bgp').out)[1];
  cfgMode(s, 'R1', 'router bgp 65010', 'neighbor 10.30.12.2 next-hop-self'); s.wait(30); const v1 = +/version is (\d+)/.exec(s.run('R2', 'show ip bgp').out)[1];
  assert.ok(v1 > v0, v0 + ' → ' + v1);
});
t('show interfaces switchport: tronco com DTP (Negotiation On), acesso Off, nonegotiate Off; encapsulamento padrão "negotiate"', () => {
  const s = SS.create('inc-vlan-andar2'); s.run('A2', 'enable');
  const tr = s.run('A2', 'show interfaces GigabitEthernet0/1 switchport').out, ac = s.run('A2', 'show interfaces FastEthernet0/1 switchport').out;
  assert.ok(/Negotiation of Trunking: On/.test(tr) && /Administrative Trunking Encapsulation: dot1q/.test(tr));
  assert.ok(/Negotiation of Trunking: Off/.test(ac) && /Administrative Trunking Encapsulation: negotiate/.test(ac));
  cfgMode(s, 'A2', 'interface GigabitEthernet0/1', 'switchport nonegotiate');
  assert.ok(/Negotiation of Trunking: Off/.test(s.run('A2', 'show interfaces GigabitEthernet0/1 switchport').out));
  assert.ok(/ switchport mode trunk\n switchport nonegotiate/.test(s.run('A2', 'show running-config interface GigabitEthernet0/1').out));
  cfgMode(s, 'A2', 'interface GigabitEthernet0/1', 'no switchport nonegotiate');
  assert.ok(/Negotiation of Trunking: On/.test(s.run('A2', 'show interfaces GigabitEthernet0/1 switchport').out));
});
t('forma "no" aceita os argumentos da forma positiva (como o IOS): no ip mtu 1400, no switchport trunk allowed vlan, no ip ospf ...', () => {
  const s = SS.create('inc-ospf-filial'); const r = cfgMode(s, 'R3', 'interface gi0/0', 'no ip mtu 1400', 'no ip ospf hello-interval 10');
  r.forEach(e => assert.ok(!/%/.test(e.out), e.line + ' → ' + e.out)); assert.strictEqual(s.lab.devices.R3.cfg.ifaces['GigabitEthernet0/0'].ipMtu, null);
  s.wait(60); s.run('R3', 'show ip ospf neighbor'); assert.ok(/FULL/.test(s.run('R3', 'show ip ospf neighbor').out));
  const v = SS.create('inc-vlan-andar2'); cfgMode(v, 'CORE', 'interface gi0/2', 'no switchport trunk allowed vlan 10,30');
  assert.strictEqual(v.lab.devices.CORE.cfg.ifaces['GigabitEthernet0/2'].sw.allowed, 'all');
  assert.ok(/% Invalid input/.test(cfgMode(s, 'R3', 'interface gi0/0', 'no shutdown agora')[3].out), 'comando sem argumentos continua rejeitando sobras');
});
t('no router ospf/bgp remove o processo; no hostname volta ao padrão', () => {
  const s = SS.create('inc-bgp-parceiro'); cfgMode(s, 'R2', 'no router bgp 65999'); assert.ok(s.lab.devices.R2.cfg.bgp, 'AS diferente: nada muda');
  cfgMode(s, 'R2', 'no router bgp 65010'); assert.strictEqual(s.lab.devices.R2.cfg.bgp, null);
  assert.ok(/BGP not active/.test(s.run('R2', 'show ip bgp').out));
  const o = SS.create('inc-ospf-filial'); cfgMode(o, 'R3', 'no router ospf 1'); assert.strictEqual(o.lab.devices.R3.cfg.ospf, null);
  assert.ok(o.impacts.length >= 1, 'remover o OSPF quebra uma proteção (LAN passiva) e conta como impacto'); assert.strictEqual(o.run('R3', 'show ip ospf neighbor').out, '');
  o.run('R3', 'configure terminal'); o.run('R3', 'no hostname'); assert.strictEqual(o.cli('R3').prompt(), 'Router(config)#');
});
t('idade das rotas: rota recém-aprendida aparece com segundos; rotas antigas seguem a vizinhança/sessão que as trouxe', () => {
  const s = SS.create('inc-ospf-filial'); s.run('R1', 'enable'); assert.ok(/\[110\/21\] via 10\.10\.12\.2, 3d00h/.test(s.run('R1', 'show ip route').out));
  cfgMode(s, 'R3', 'interface gi0/0', 'no ip mtu'); s.wait(60);
  const d = s.run('R3', 'show ip route 10.10.1.10').out; const m = /Last update from 10\.10\.23\.1 on GigabitEthernet0\/0, 00:00:(\d\d) ago/.exec(d); assert.ok(m, d);
  const b = SS.create('inc-bgp-parceiro'); b.run('R2', 'enable'); const rt2 = b.run('R2', 'show ip route').out;
  assert.ok(/O\s+10\.255\.0\.1\/32 \[110\/2\] via 10\.30\.12\.1, 09:2\d:\d\d/.test(rt2) && /B\s+192\.0\.2\.0\/24 \[200\/0\] via 10\.30\.12\.1, 09:2\d:\d\d/.test(rt2), rt2);
});
console.log(`${n}/${n + f}`); process.exit(f ? 1 : 0);
