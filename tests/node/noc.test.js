// Central de Operações: os 3 incidentes, a sessão (desfazer/reverter/reiniciar), a validação e a avaliação.
const assert = require('assert');
const S = require(__dirname + '/../../js/sim-core.js');
const I = require(__dirname + '/../../js/sim-incidents.js');
const SS = require(__dirname + '/../../js/sim-session.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e); } };
const ids = I.list.map(d => d.id);
const sess = id => SS.create(id);
const run = (s, dev, ...lines) => lines.map(l => s.run(dev, l));
const cfgMode = (s, dev, ...lines) => run(s, dev, 'enable', 'configure terminal', ...lines, 'end');

/* ---------- integridade dos dados ---------- */
t('três incidentes, todos montam sem erro de configuração', () => {
  assert.strictEqual(I.list.length, 3);
  ids.forEach(id => { const lab = I.build(id); assert.deepStrictEqual(lab.errs, [], id); });
});
t('estrutura pedagógica completa em cada incidente', () => {
  I.list.forEach(d => {
    ['titulo', 'empresa', 'contexto', 'impacto'].forEach(k => assert.ok(typeof d[k] === 'string' && d[k].length > 10, d.id + ' ' + k));
    assert.ok(d.chamado.id && d.chamado.descricao.length > 60 && d.severidade.nivel, d.id);
    assert.ok(d.evidencias.filter(e => e.chave).length >= 3, d.id + ' evidências-chave');
    assert.strictEqual(d.hipoteses.filter(h => h.certa).length, 1, d.id); assert.ok(d.hipoteses.length >= 5);
    assert.strictEqual(d.diagnosticos.filter(x => x.certo).length, 1, d.id); d.diagnosticos.filter(x => !x.certo).forEach(x => assert.ok(x.porque, d.id + ' ' + x.id));
    assert.strictEqual(d.dicas.length, 3); assert.ok(d.resolucao.length >= 4); assert.ok(d.servico.length && d.raiz.length && d.protecao.length >= 3);
    d.referencias.forEach(r => assert.ok(I.REFERENCIAS[r] && /^https:\/\//.test(I.REFERENCIAS[r].u), d.id + ' ' + r));
    d.hipoteses.forEach(h => (h.apoia || []).concat(h.refuta || []).forEach(e => assert.ok(d.evidencias.some(x => x.id === e), d.id + ' ' + h.id + ' -> ' + e)));
  });
  assert.ok(I.SIM_LIMITES.length >= 6);
});
t('a causa raiz não aparece no título, nos alertas iniciais nem nos nomes da topologia', () => {
  const proibido = { 'inc-ospf-filial': /mtu/i, 'inc-vlan-andar2': /allowed|permitid|lista de vlan/i, 'inc-bgp-parceiro': /next.?hop/i };
  ids.forEach(id => {
    const d = I.get(id), s = sess(id), re = proibido[id];
    assert.ok(!re.test(d.titulo), id + ' título'); assert.ok(!re.test(d.chamado.descricao), id + ' chamado');
    s.alerts().forEach(a => assert.ok(!re.test(a.text), id + ' alerta: ' + a.text));
    d.devices.forEach(x => assert.ok(!re.test(x.label + ' ' + x.role), id + ' topologia'));
  });
});
t('estado inicial: serviço quebrado, causa presente, proteções íntegras', () => {
  ids.forEach(id => { const v = sess(id).validate(false); assert.ok(!v.servicoOk, id); assert.ok(!v.raizOk, id); assert.ok(v.protecaoOk, id + ' ' + JSON.stringify(v.protecao)); });
});
t('alertas derivados do estado: sonda do sintoma falha, as demais passam', () => {
  ids.forEach(id => { const a = sess(id).alerts(); assert.ok(a.filter(x => x.kind === 'sonda' && x.sev === 'critico').length >= 1, id); assert.ok(a.some(x => x.kind === 'sonda' && x.sev === 'ok'), id); });
});

/* ---------- incidente 1: OSPF ---------- */
t('I1: correção recomendada restaura o serviço e é classificada como correção', () => {
  const s = sess('inc-ospf-filial'); cfgMode(s, 'R3', 'interface gi0/0', 'no ip mtu');
  const v = s.validate(); assert.ok(v.servicoOk && v.raizOk && v.protecaoOk, JSON.stringify(v));
  const r = s.report(); assert.strictEqual(r.tipoCorrecao, 'correcao'); assert.strictEqual(r.mudancas[0].cls, 'fix');
});
t('I1: saídas mudam com o tempo depois da correção (EXSTART → FULL) e o caixa passa a alcançar o ERP', () => {
  const s = sess('inc-ospf-filial'); cfgMode(s, 'R3', 'interface gi0/0', 'no ip mtu');
  const before = s.run('R3', 'show ip ospf neighbor').out; assert.ok(!/FULL/.test(before), before);
  s.wait(20); assert.ok(/FULL/.test(s.run('R3', 'show ip ospf neighbor').out));
  assert.ok(/O\s+10\.10\.1\.0\/24/.test(s.run('R3', 'show ip route').out));
  assert.ok(s.run('PC', 'ping 10.10.1.10').act.ok);
  assert.ok(s.alerts().every(a => a.sev === 'ok'));
});
t('I1: "ip ospf mtu-ignore" restaura, mas é contorno (causa continua)', () => {
  const s = sess('inc-ospf-filial'); cfgMode(s, 'R3', 'int g0/0', 'ip ospf mtu-ignore');
  const v = s.validate(); assert.ok(v.servicoOk && !v.raizOk); const r = s.report(); assert.strictEqual(r.tipoCorrecao, 'contorno'); assert.strictEqual(r.mudancas[0].cls, 'workaround');
});
t('I1: baixar o MTU de R2 para 1400 também é contorno', () => {
  const s = sess('inc-ospf-filial'); cfgMode(s, 'R2', 'int g0/1', 'ip mtu 1400'); const r = s.report(); assert.strictEqual(r.tipoCorrecao, 'contorno');
});
t('I1: mudar timers só de um lado é prejudicial (derruba nada novo, mas não resolve) — classificada como desnecessária', () => {
  const s = sess('inc-ospf-filial'); cfgMode(s, 'R3', 'int g0/0', 'ip ospf hello-interval 5'); const r = s.report();
  assert.ok(!r.resolvido); assert.ok(['unnecessary', 'harmful'].indexOf(r.mudancas[0].cls) >= 0, r.mudancas[0].cls);
});
t('I1: desligar o enlace R1–R2 é detectado como prejudicial', () => {
  const s = sess('inc-ospf-filial'); cfgMode(s, 'R3', 'int g0/0', 'no ip mtu'); cfgMode(s, 'R1', 'int g0/0', 'shutdown');
  const r = s.report(); assert.ok(!r.validacao.protecaoOk); assert.ok(r.mudancas.some(m => m.dev === 'R1' && m.cls === 'harmful'), JSON.stringify(r.mudancas));
});
t('I1: "clear ip ospf process" não é mudança de configuração', () => {
  const s = sess('inc-ospf-filial'); run(s, 'R2', 'enable', 'clear ip ospf process'); assert.strictEqual(s.netDeltas().length, 0);
});

/* ---------- incidente 2: VLAN / trunk ---------- */
t('I2: "switchport trunk allowed vlan add 20" no núcleo resolve (correção)', () => {
  const s = sess('inc-vlan-andar2'); cfgMode(s, 'CORE', 'interface gi0/2', 'switchport trunk allowed vlan add 20');
  const v = s.validate(); assert.ok(v.servicoOk && v.raizOk && v.protecaoOk, JSON.stringify(v)); assert.strictEqual(s.report().tipoCorrecao, 'correcao');
  assert.ok(s.run('FIN2', 'ping 10.20.30.10').act.ok); assert.ok(/Gi0\/2\s+10,20,30/.test(s.run('CORE', 'show interfaces trunk').out));
});
t('I2: erro clássico "allowed vlan 20" (sem add) substitui a lista e quebra o Administrativo do 2º andar', () => {
  const s = sess('inc-vlan-andar2'); cfgMode(s, 'CORE', 'int gi0/2', 'switchport trunk allowed vlan 20');
  const v = s.validate(); assert.ok(v.servicoOk && !v.protecaoOk); assert.ok(!s.run('ADM2', 'ping 10.20.10.1').act.ok);
  assert.strictEqual(s.report().tipoCorrecao, 'prejudicial');
});
t('I2: liberar todas as VLANs é contorno; corrigir a native VLAN é higiene e não resolve', () => {
  const s = sess('inc-vlan-andar2'); cfgMode(s, 'CORE', 'int gi0/2', 'no switchport trunk allowed vlan'); assert.strictEqual(s.report().tipoCorrecao, 'contorno');
  const s2 = sess('inc-vlan-andar2'); cfgMode(s2, 'A1', 'int gi0/1', 'no switchport trunk native vlan'); const r2 = s2.report();
  assert.ok(!r2.resolvido); assert.strictEqual(r2.mudancas[0].cls, 'hygiene');
});
t('I2: mover o PC do Financeiro para a VLAN 10 quebra a segmentação (prejudicial)', () => {
  const s = sess('inc-vlan-andar2'); cfgMode(s, 'A2', 'int fa0/1', 'switchport access vlan 10'); const v = s.validate(); assert.ok(!v.protecaoOk);
});

/* ---------- incidente 3: BGP ---------- */
t('I3: next-hop-self em R1 resolve (correção) e R2 passa a mostrar *>i', () => {
  const s = sess('inc-bgp-parceiro'); cfgMode(s, 'R1', 'router bgp 65010', 'neighbor 10.30.12.2 next-hop-self');
  const v = s.validate(); assert.ok(v.servicoOk && v.raizOk && v.protecaoOk, JSON.stringify(v)); assert.strictEqual(s.report().tipoCorrecao, 'correcao');
  s.wait(5); assert.ok(/\*>i 203\.0\.113\.0\/24\s+10\.30\.12\.1/.test(s.run('R2', 'show ip bgp').out));
});
t('I3: anunciar o enlace do provedor no OSPF com passive-interface é alternativa válida; sem passive é contorno', () => {
  const s = sess('inc-bgp-parceiro'); cfgMode(s, 'R1', 'router ospf 1', 'passive-interface gi0/0', 'network 198.51.100.0 0.0.0.3 area 0');
  assert.strictEqual(s.report().tipoCorrecao, 'correcao');
  const s2 = sess('inc-bgp-parceiro'); cfgMode(s2, 'R1', 'router ospf 1', 'network 198.51.100.0 0.0.0.3 area 0'); assert.strictEqual(s2.report().tipoCorrecao, 'contorno');
});
t('I3: rota padrão estática em R2 é contorno (rota BGP continua inválida)', () => {
  const s = sess('inc-bgp-parceiro'); cfgMode(s, 'R2', 'ip route 0.0.0.0 0.0.0.0 10.30.12.1'); const r = s.report();
  assert.ok(r.resolvido); assert.strictEqual(r.tipoCorrecao, 'contorno'); assert.strictEqual(r.mudancas[0].cls, 'workaround');
});
t('I3: rota estática para o enlace do provedor é correção alternativa (citada pela Cisco), com nota menor que next-hop-self', () => {
  const s = sess('inc-bgp-parceiro'); cfgMode(s, 'R2', 'ip route 198.51.100.0 255.255.255.252 10.30.12.1'); const r = s.report();
  assert.ok(r.resolvido && r.raizCorrigida); assert.strictEqual(r.tipoCorrecao, 'correcao-alternativa');
  // rubrica 2: correção vale 30 (16 de 20 no cálculo bruto → 24 de 30)
  assert.strictEqual(r.componentes.find(d => d.id === 'correcao').pts, 16); assert.strictEqual(r.dims.find(d => d.id === 'correcao').pts, 24);
});
t('I3: mexer no equipamento do provedor viola a proteção; derrubar o eBGP é prejudicial', () => {
  const s = sess('inc-bgp-parceiro'); cfgMode(s, 'ISP', 'router bgp 65000', 'neighbor 198.51.100.2 description X'); assert.ok(!s.validate(false).protecaoOk);
  const s2 = sess('inc-bgp-parceiro'); cfgMode(s2, 'R1', 'router bgp 65010', 'neighbor 10.30.12.2 next-hop-self', 'neighbor 198.51.100.1 shutdown'); const r2 = s2.report();
  assert.ok(!r2.resolvido); assert.ok(r2.mudancas.some(m => m.cls === 'harmful' || m.cls === 'unnecessary'));
});

/* ---------- desfazer / reverter / reiniciar ---------- */
t('desfazer volta a configuração e o estado derivado', () => {
  const s = sess('inc-ospf-filial'); cfgMode(s, 'R3', 'int g0/0', 'no ip mtu'); assert.strictEqual(s.netDeltas().length, 1);
  s.wait(30); assert.ok(s.validate(false).servicoOk, 'corrigido e convergido');
  const u = s.undo(); assert.ok(u); assert.strictEqual(s.netDeltas().length, 0); s.wait(30);
  assert.ok(/EXSTART|EXCHANGE/.test(s.run('R3', 'show ip ospf neighbor').out)); assert.ok(!s.validate(false).servicoOk);
});
t('reverter todas as alterações e reiniciar o cenário', () => {
  const s = sess('inc-vlan-andar2'); cfgMode(s, 'CORE', 'int gi0/2', 'switchport trunk allowed vlan add 20'); cfgMode(s, 'A1', 'int gi0/1', 'switchport trunk native vlan 1');
  assert.strictEqual(s.netDeltas().length, 2); s.revertAll(); assert.strictEqual(s.netDeltas().length, 0); assert.ok(!s.validate(false).servicoOk);
  s.pin(s.run('FIN2', 'ping 10.20.20.1').n); s.setHyp('h-tronco', 'analise'); s.reset();
  assert.strictEqual(s.log.length, 0); assert.strictEqual(s.pins.length, 0); assert.deepStrictEqual(s.hyps, {}); assert.strictEqual(s.lab.clock, I.build('inc-vlan-andar2').clock);
});

/* ---------- evidências e caminhos diferentes de investigação ---------- */
t('I1: dois caminhos diferentes chegam às mesmas evidências-chave', () => {
  const a = sess('inc-ospf-filial'); run(a, 'R3', 'enable', 'show ip route', 'show ip ospf neighbor', 'show ip interface gi0/0');
  const b = sess('inc-ospf-filial'); run(b, 'R2', 'enable', 'show logging', 'show ip ospf neighbor'); run(b, 'R3', 'enable', 'show running-config interface GigabitEthernet0/0');
  ['e-adj', 'e-mtu'].forEach(k => { assert.ok(a.observed[k], 'A ' + k); assert.ok(b.observed[k], 'B ' + k); });
  assert.ok(b.observed['e-log'] && a.observed['e-rotas']);
});
t('fixar evidência associa as regras; log do syslog também vira evidência', () => {
  const s = sess('inc-ospf-filial'); const e = s.run('R3', 'enable'); void e; const nb = s.run('R3', 'show ip ospf neighbor');
  const p = s.pin(nb.n, 'parou em EXSTART'); assert.deepStrictEqual(p.rules, ['e-adj']); assert.strictEqual(s.pin(nb.n), null, 'sem duplicar');
  const lg = s.lab.logs.filter(l => /Too many retransmissions/.test(l.text))[0]; const pl = s.pinLog(lg.n); assert.ok(pl.rules.indexOf('e-log') >= 0);
  s.unpin(p.id); assert.strictEqual(s.pins.length, 1);
});
t('comandos de investigação não tiram pontos', () => {
  const a = sess('inc-ospf-filial'), b = sess('inc-ospf-filial');
  run(b, 'R1', 'enable', 'show ip route', 'show ip interface brief', 'show running-config', 'show ip ospf', 'show version', 'show cdp neighbors', 'ping 10.10.1.10', 'show logging');
  run(b, 'R2', 'enable', 'show ip route', 'show ip ospf neighbor', 'show ip protocols');
  [a, b].forEach(s => cfgMode(s, 'R3', 'int g0/0', 'no ip mtu'));
  const ra = a.report(), rb = b.report();
  ['causa', 'correcao', 'documentacao', 'validacao'].forEach(k => assert.ok(rb.dims.find(d => d.id === k).pts >= ra.dims.find(d => d.id === k).pts, k));
  ['diagnostico', 'hipoteses', 'autonomia'].forEach(k => assert.ok(rb.componentes.find(d => d.id === k).pts >= ra.componentes.find(d => d.id === k).pts, k));
});

/* ---------- avaliação: resolver × compreender ---------- */
function idealOspf() {
  const s = sess('inc-ospf-filial'); const P = [];
  P.push(s.run('PC', 'ping 10.10.1.10').n); s.run('R3', 'enable'); P.push(s.run('R3', 'show ip route').n); P.push(s.run('R3', 'show ip ospf neighbor').n);
  s.run('R2', 'enable'); P.push(s.run('R2', 'show ip ospf interface GigabitEthernet0/1').n); P.push(s.run('R3', 'show ip interface GigabitEthernet0/0').n); P.push(s.run('R3', 'show logging').n);
  P.forEach(x => s.pin(x)); const pid = r => s.pins.find(p => p.rules.indexOf(r) >= 0).id;
  s.setHyp('h-mtu', 'confirmada', [pid('e-mtu'), pid('e-adj')]); s.setHyp('h-timers', 'descartada', [pid('e-params')]); s.setHyp('h-area', 'descartada', [pid('e-params')]); s.setHyp('h-erp', 'descartada', [pid('e-rotas')]);
  s.setDiag('d-mtu'); cfgMode(s, 'R3', 'interface GigabitEthernet0/0', 'no ip mtu'); s.wait(20);
  s.run('R3', 'show ip ospf neighbor'); s.run('PC', 'ping 10.10.1.10'); s.run('R3', 'write memory');
  s.setDoc({ causa: 'ip mtu 1400 em R3 Gi0/0 diferente de R2 Gi0/1 (1500): OSPF travado em EXSTART/EXCHANGE', acao: 'no ip mtu em R3 Gi0/0 e write memory', validacao: 'vizinho FULL nos dois lados, rota O para 10.10.1.0/24, ping do caixa ao ERP', prevencao: 'checklist de MTU no plano de mudança e revisão por pares' });
  return s;
}
t('atendimento completo e bem documentado tira nota alta e "resolveu e compreendeu"', () => {
  const r = idealOspf().close(); assert.ok(r.total >= 90, r.total + ' ' + JSON.stringify(r.dims.map(d => d.id + ':' + d.pts)));
  assert.ok(r.resolvido && r.compreendeu); assert.strictEqual(r.quadrante, 'Resolveu e compreendeu');
});
t('corrigir "no chute" resolve, mas não demonstra compreensão', () => {
  const s = sess('inc-ospf-filial'); cfgMode(s, 'R3', 'int g0/0', 'no ip mtu'); const r = s.close();
  assert.ok(r.resolvido && !r.compreendeu); assert.ok(r.total < 50, String(r.total)); assert.strictEqual(r.quadrante, 'Resolveu, mas sem demonstrar a compreensão da causa');
});
t('diagnóstico correto sem resolver: compreendeu, mas não resolveu', () => {
  const s = idealOspf(); s.revertAll(); const r = s.close(); assert.ok(!r.resolvido && r.compreendeu);
});
t('hipótese incorreta confirmada tira pontos; dicas custam pouco', () => {
  const a = idealOspf(); const ra = a.report().componentes.find(d => d.id === 'hipoteses').pts, ca = a.report().dims.find(d => d.id === 'causa').pts;
  a.setHyp('h-rid', 'confirmada', []); const rb = a.report().componentes.find(d => d.id === 'hipoteses').pts; assert.ok(rb < ra, ra + ' > ' + rb);
  assert.ok(a.report().dims.find(d => d.id === 'causa').pts < ca, 'a causa raiz (rubrica 2) também cai');
  const b = idealOspf(), cb = b.report().dims.find(d => d.id === 'causa').pts; b.hint(); b.hint(); const rr = b.report(); assert.strictEqual(rr.componentes.find(d => d.id === 'autonomia').pts, 2);
  assert.strictEqual(rr.dims.find(d => d.id === 'causa').pts, cb - 3, 'duas dicas custam 3 pontos na causa raiz'); assert.strictEqual(b.hint() !== null, true); assert.strictEqual(b.hint(), null);
});
t('validação: sem teste fim a fim e sem salvar a configuração perde pontos', () => {
  const s = sess('inc-ospf-filial'); cfgMode(s, 'R3', 'int g0/0', 'no ip mtu'); const v = s.report().dims.find(d => d.id === 'validacao');
  assert.strictEqual(v.pts, 0); assert.ok(v.notas.join(' ').indexOf('write memory') >= 0);
});
t('resultado resumido para salvar (sem dados pessoais nem comandos)', () => {
  const sm = idealOspf(); sm.close(); const x = sm.summary(); assert.deepStrictEqual(Object.keys(x).sort(), ['r', 'sc', 'u']); assert.ok(x.sc >= 90 && x.r === true && x.u === true);
});
t('relatório traz a resolução comentada e a lista de mudanças legível', () => {
  const s = sess('inc-bgp-parceiro'); cfgMode(s, 'R1', 'router bgp 65010', 'neighbor 10.30.12.2 next-hop-self'); const r = s.close();
  assert.ok(r.resolucao.length >= 4); assert.ok(/R1-BORDA: router bgp › neighbor 10\.30\.12\.2 next-hop-self: desativado → ativado/.test(r.mudancas[0].desc), r.mudancas[0].desc);
});
t('topologia (sobreposição de protocolos) e terminal contam a mesma história', () => {
  const s = sess('inc-ospf-filial'); let ov = s.overlay().find(o => o.proto === 'OSPF' && [o.a, o.b].sort().join() === 'R2,R3');
  assert.ok(ov && !ov.ok); assert.ok(!/FULL/.test(s.run('R2', 'show ip ospf neighbor').out.split('\n').filter(l => /10\.255\.0\.3/.test(l)).join('')));
  cfgMode(s, 'R3', 'int g0/0', 'no ip mtu'); s.wait(20); ov = s.overlay().find(o => o.proto === 'OSPF' && [o.a, o.b].sort().join() === 'R2,R3');
  assert.ok(ov.ok); assert.ok(/10\.255\.0\.3\s+1\s+FULL/.test(s.run('R2', 'show ip ospf neighbor').out));
  const s3 = sess('inc-bgp-parceiro'); assert.ok(s3.overlay().filter(o => /BGP/.test(o.proto)).every(o => o.ok), 'sessões BGP estão de pé no I3');
});
console.log(`${n}/${n + f}`); process.exit(f ? 1 : 0);
