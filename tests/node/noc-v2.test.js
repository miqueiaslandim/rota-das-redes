// Central 0.6: comentário técnico único, resultado declarado x estado real, rubrica 3 (25/20/30/15/10) e XP por diferença.
// Usa os roteiros de simulador (tools/roteiro-simulador.js) para montar um atendimento completo de TODOS os incidentes.
const assert = require('assert');
const I = require(__dirname + '/../../js/sim-incidents.js');
const SS = require(__dirname + '/../../js/sim-session.js');
const G = require(__dirname + '/../../tools/roteiro-simulador.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.message); } };
const dim = (r, id) => r.dims.find(d => d.id === id).pts;

const COMENTARIO = id => 'Problema: usuários do chamado ' + id + ' sem acesso ao serviço desde a mudança da noite anterior\n' +
  'Causa raiz: configuração divergente entre as duas pontas do enlace afetado, confirmada pelas saídas registradas\n' +
  'Ações: ajuste da configuração no equipamento indicado pelas evidências e gravação com write memory\n' +
  'Resultado: teste fim a fim a partir de quem reclamou funcionando e protocolo estável depois da mudança';

/* atendimento completo, montado a partir do roteiro do incidente (sintoma → causa → correção → verificação) */
function completo(def, opts) {
  opts = opts || {};
  const s = SS.create(def.id), rot = G.ROTEIROS[def.id], pronto = {};
  rot.passos.forEach(p => {
    if (p.esperar) { s.wait(p.esperar); return; }
    const host = s.lab.devices[p.dev].kind === 'host';
    if (!host && !pronto[p.dev]) { s.run(p.dev, 'enable'); pronto[p.dev] = 1; }
    if (p.cfg) ['configure terminal'].concat(opts.correcao || p.cfg, ['end']).forEach(l => s.run(p.dev, l));
    else if (p.debug) { s.run(p.dev, p.cmd); for (let i = 0; i < p.debug; i++) s.tick(1); s.run(p.dev, 'undebug all'); }
    else if (p.fase !== 'Verificação' || opts.conferirEstado !== false) s.run(p.dev, p.cmd);
  });
  /* uma evidência registrada por regra, só com o que o próprio atendimento mostrou */
  (def.evidencias || []).forEach(rule => { const e = s.log.find(x => x.kind === 'cmd' && SS.evMatch(rule, x)); if (e && !s.pins.some(p => p.n === e.n && p.src === 'cmd')) s.pin(e.n); });
  const pid = r => (s.pins.find(p => p.rules.indexOf(r) >= 0) || {}).id;
  def.hipoteses.forEach(h => {
    const ev = (h.certa ? h.apoia : h.refuta || []).map(pid).filter(Boolean);
    s.setHyp(h.id, h.certa ? 'confirmada' : 'descartada', ev);
  });
  s.setDiag(def.diagnosticos.find(d => d.certo).id);
  /* validação feita pela pessoa: estado do protocolo e teste fim a fim depois da última mudança, e configuração salva */
  const AT = def.alvoTeste;
  if (opts.validar !== false) {
    const dv = AT.de.find(d => s.lab.devices[d].kind !== 'host') || AT.de[0];
    if (s.lab.devices[dv].kind !== 'host' && !pronto[dv]) { s.run(dv, 'enable'); pronto[dv] = 1; }
    const show = ['show ip ospf neighbor', 'show ip route', 'show interfaces trunk', 'show vlan', 'show ip bgp'].find(c => AT.show.test(c) && s.lab.devices[dv].kind !== 'host');
    if (show && opts.conferirEstado !== false) s.run(dv, show);
    s.run(AT.de[0], 'ping ' + AT.para[0]);
  }
  if (opts.salvar !== false) [...new Set(s.netDeltas().map(d => d.dev))].forEach(d => { if (!pronto[d]) s.run(d, 'enable'); s.run(d, 'write memory'); });
  if (opts.comentario !== false) s.setComment(COMENTARIO(def.id));
  if (opts.status !== undefined) s.setStatus(opts.status); else s.setStatus('resolvido');
  return s;
}

/* ---------------- comentário ---------------- */
t('comentário: rótulos com e sem acento, maiúsculas, conteúdo na mesma linha ou nas seguintes', () => {
  const p = SS.parseComment('PROBLEMA: caixa sem ERP\nCausa raiz - MTU\ndiferente nas pontas\nacoes: no ip mtu\nResultado:\nping ok');
  assert.deepStrictEqual(p.secoes, { problema: 'caixa sem ERP', causa: 'MTU diferente nas pontas', acoes: 'no ip mtu', resultado: 'ping ok' });
  assert.strictEqual(SS.parseComment('Ação: x').secoes.acoes, 'x');
  assert.strictEqual(SS.parseComment('Causa: y').secoes.causa, 'y');
  const livre = SS.parseComment('texto corrido sem rótulo nenhum'); assert.ok(!livre.rotulos); assert.strictEqual(livre.livre, 'texto corrido sem rótulo nenhum');
});
t('comentário: completude por parte; vazio, curto, repetido e sem rótulos', () => {
  const q = SS.commentQuality(COMENTARIO('x')); assert.strictEqual(q.ok, 4);
  assert.strictEqual(SS.commentQuality(SS.MODELO_COMENTARIO).ok, 0, 'o modelo em branco não conta');
  assert.strictEqual(SS.commentQuality('').ok, 0);
  const rep = 'mesma frase longa com várias palavras diferentes aqui'; assert.strictEqual(SS.commentQuality('Problema: ' + rep + '\nCausa raiz: ' + rep + ' ' + rep + '\nAções: ' + rep + '\nResultado: ' + rep).ok, 1);
  const sem = SS.commentQuality('o ip mtu de R3 estava em 1400 e travava o OSPF em EXSTART'); assert.ok(sem.semRotulos); assert.strictEqual(sem.ok, 1);
});
t('comentário: tamanho limitado, sem erro com tipos estranhos e reproduzido na retomada', () => {
  const s = SS.create('inc-ospf-filial'); s.setComment('a'.repeat(9000)); assert.strictEqual(s.comment.length, 4000);
  s.setComment(null); assert.strictEqual(s.comment, ''); s.setComment({ x: 1 }); assert.strictEqual(typeof s.comment, 'string');
  s.setComment('Problema: um\nCausa raiz: dois'); for (let i = 0; i < 30; i++) s.setComment('Problema: um ' + i);
  assert.strictEqual(s.acts.filter(a => a[0] === 'cm').length, 1, 'edições seguidas viram um registro só');
  s.setStatus('parcial'); s.setStatus('qualquer'); assert.strictEqual(s.status, 'parcial');
  const r = SS.restore(JSON.parse(JSON.stringify(s.toRecord()))); assert.ok(!r.error, r.error); assert.strictEqual(r.sess.comment, s.comment); assert.strictEqual(r.sess.status, 'parcial');
});

/* ---------------- rubrica 3 ---------------- */
t('rubrica 3: cinco critérios com máximos 25/20/30/15/10 e total até 100', () => {
  const r = SS.create('inc-ospf-filial').report();
  assert.strictEqual(r.rubrica, 3);
  assert.deepStrictEqual(r.dims.map(d => [d.id, d.max]), [['causa', 25], ['evidencias', 20], ['correcao', 30], ['validacao', 15], ['documentacao', 10]]);
  assert.strictEqual(r.dims.reduce((a, d) => a + d.max, 0), 100);
});
I.list.forEach(def => {
  t('todos os incidentes — ' + def.id + ': atendimento completo resolve, compreende, pontua alto e é determinístico', () => {
    const r = completo(def).close();
    assert.ok(r.resolvido && r.raizCorrigida, 'resolvido ' + r.resolvido + ' raiz ' + r.raizCorrigida);
    assert.ok(r.compreendeu, 'compreendeu');
    assert.ok(r.validacaoAluno.fimAFim && r.validacaoAluno.salvo, JSON.stringify(r.validacaoAluno));
    assert.ok(r.total >= 80, r.total + ' ' + JSON.stringify(r.dims.map(d => d.id + ':' + d.pts)));
    r.dims.forEach(d => assert.ok(d.pts >= 0 && d.pts <= d.max, d.id));
    assert.strictEqual(r.status.real, 'resolvido'); assert.strictEqual(r.status.coerente, true);
    assert.strictEqual(completo(def).close().total, r.total, 'mesmo atendimento, mesma nota');
    assert.deepStrictEqual(SS.xpFor(r, {}), [[55, 'noc:' + def.id + ':v2:t55', 'resolução correta, compreendida e validada']]);
  });
});
t('resultado declarado: "Resolvido" sem estar resolvido custa 5 pontos na validação; "Parcial" com contorno é coerente', () => {
  const def = I.get('inc-ospf-filial');
  const a = SS.create(def.id); ['enable', 'configure terminal', 'interface GigabitEthernet0/0', 'ip ospf mtu-ignore', 'end'].forEach(l => a.run('R3', l)); a.wait(60);
  a.run('R3', 'show ip ospf neighbor'); a.run('PC', 'ping 10.10.1.10'); a.run('R3', 'write memory');
  const base = a.report(); assert.strictEqual(base.status.real, 'parcial', 'contorno: serviço volta, causa raiz continua');
  a.setStatus('resolvido'); const r1 = a.report(); assert.strictEqual(dim(r1, 'validacao'), Math.max(0, dim(base, 'validacao') - 5)); assert.strictEqual(r1.status.coerente, false);
  a.setStatus('parcial'); const r2 = a.report(); assert.strictEqual(dim(r2, 'validacao'), dim(base, 'validacao')); assert.strictEqual(r2.status.coerente, true);
  a.setStatus('inconclusivo'); assert.strictEqual(a.report().status.coerente, true);
  const b = SS.create(def.id); b.setStatus('nao-resolvido'); const r3 = b.report(); assert.strictEqual(r3.status.real, 'nao-resolvido'); assert.strictEqual(r3.status.coerente, true);
});
t('documentação mede completude, não palavra-chave: texto técnico sem o termo central vale o mesmo', () => {
  const def = I.get('inc-ospf-filial');
  const a = completo(def); a.setComment(COMENTARIO('x').replace(/configuração divergente/, 'ip mtu 1400 em R3 contra 1500 em R2'));
  const b = completo(def); b.setComment(COMENTARIO('x'));
  assert.strictEqual(dim(a.report(), 'documentacao'), dim(b.report(), 'documentacao'));
  assert.strictEqual(dim(b.report(), 'documentacao'), 10);
});
t('investigar mais não tira pontos de nenhum critério', () => {
  const def = I.get('inc-vlan-andar2'), a = completo(def), b = completo(def);
  ['show version', 'show clock', 'show cdp neighbors', 'show ip interface brief'].forEach(c => b.run('CORE', c));
  const ra = a.report(), rb = b.report(); ra.dims.forEach(d => assert.ok(dim(rb, d.id) >= d.pts, d.id));
});

/* ---------------- XP por diferença ---------------- */
/* atendimento completo seguido de uma mudança depois do último teste: falta a validação fim a fim depois da última mudança */
function semValidacao() {
  const s = completo(I.get('inc-ospf-filial'));
  ['configure terminal', 'interface Loopback0', 'description teste', 'end', 'write memory'].forEach(l => s.run('R3', l));
  return s;
}
const aplicar = (once, lista) => { lista.forEach(x => { assert.ok(!once[x[1]], 'chave repetida: ' + x[1]); once[x[1]] = 1; }); return lista.reduce((a, x) => a + x[0], 0); };
t('XP: +5 por atendimento válido; +50 quando a resolução é correta, compreendida e validada', () => {
  const def = I.get('inc-ospf-filial');
  const valido = completo(def, { validar: false, salvar: false }); valido.revertAll(); const rv = valido.close();
  assert.deepStrictEqual(SS.xpFor(rv, {}).map(x => x[0]), [5]);
  const semComentario = completo(def, { comentario: false }).close(); assert.deepStrictEqual(SS.xpFor(semComentario, {}), [], 'comentário vazio: atendimento não é válido');
  const semValidar = semValidacao().close(); assert.ok(!semValidar.validacaoAluno.fimAFim); assert.deepStrictEqual(SS.xpFor(semValidar, {}).map(x => x[0]), [5], 'sem teste fim a fim: só o atendimento válido');
});
t('XP: só a diferença, uma vez por chave (repetir, recarregar ou outra aba não duplicam)', () => {
  const def = I.get('inc-ospf-filial'), once = {};
  const rv = semValidacao().close(), rc = completo(def).close();
  assert.strictEqual(aplicar(once, SS.xpFor(rv, once)), 5);
  assert.strictEqual(aplicar(once, SS.xpFor(rc, once)), 50, 'completa a meta de 55');
  assert.strictEqual(aplicar(once, SS.xpFor(rc, once)), 0, 'repetir o mesmo atendimento não dá nada');
  assert.strictEqual(aplicar(once, SS.xpFor(rv, once)), 0, 'atendimento pior depois do melhor não dá nada');
  /* outra aba com o mesmo estado antigo: a chave é a mesma, e o armazenamento junta as chaves (união) e o XP pelo maior valor */
  const abaA = {}, abaB = {}; const xa = aplicar(abaA, SS.xpFor(rc, abaA)), xb = aplicar(abaB, SS.xpFor(rc, abaB));
  assert.strictEqual(xa, 55); assert.strictEqual(xb, 55); assert.deepStrictEqual(Object.keys(abaA), Object.keys(abaB), 'mesma chave nas duas abas');
});
t('XP: quem já ganhou no modelo antigo recebe só o que falta (ninguém perde, ninguém ganha em dobro)', () => {
  const def = I.get('inc-ospf-filial'), rc = completo(def).close(), pre = 'noc:' + def.id + ':';
  assert.deepStrictEqual(SS.xpFor(rc, { [pre + 'atendido']: 1, [pre + 'resolvido']: 1, [pre + 'compreendeu']: 1 }).map(x => x[0]), [5]);
  assert.deepStrictEqual(SS.xpFor(rc, { [pre + 'atendido']: 1 }).map(x => x[0]), [45]);
  const rv = semValidacao().close();
  assert.deepStrictEqual(SS.xpFor(rv, { [pre + 'atendido']: 1 }), [], 'já tinha 10 do modelo antigo: meta 5 já coberta');
  assert.deepStrictEqual(SS.xpFor(rc, { [pre + 'v2:t55']: 1 }), []);
});
t('XP: avaliação às cegas mantém o bônus de +30 com nota 70 ou mais', () => {
  const s = SS.create('inc-ospf-filial', { mode: 'avaliacao', blind: true }); const r = s.close();
  assert.ok(!SS.xpFor(r, {}).some(x => /:avaliacao$/.test(x[1])), 'nota baixa não ganha o bônus');
});

t('FUNC-04: fim a fim sem configuração salva dá apenas +5 XP', () => {
  const r = completo(I.get('inc-ospf-filial'), { salvar: false }).close();
  assert.ok(r.resolvido && r.raizCorrigida && r.compreendeu && r.validacaoAluno.fimAFim && r.validacaoAluno.estado);
  assert.strictEqual(r.validacaoAluno.salvo, false);
  assert.deepStrictEqual(SS.xpFor(r, {}).map(x => x[0]), [5]);
});
t('FUNC-04: fim a fim sem checar a adjacência ou tabela dá apenas +5 XP', () => {
  const r = completo(I.get('inc-ospf-filial'), { conferirEstado: false }).close();
  assert.ok(r.resolvido && r.raizCorrigida && r.compreendeu && r.validacaoAluno.fimAFim && r.validacaoAluno.salvo);
  assert.strictEqual(r.validacaoAluno.estado, false);
  assert.deepStrictEqual(SS.xpFor(r, {}).map(x => x[0]), [5]);
});
t('FUNC-05: contorno BGP sem passividade é parcial e não dá bônus completo', () => {
  const r = completo(I.get('inc-bgp-parceiro'), { correcao: ['router ospf 1', 'network 198.51.100.0 0.0.0.3 area 0'], status: 'parcial' }).close();
  assert.ok(r.validacao.servicoOk && r.validacao.raizOk && r.compreendeu);
  assert.strictEqual(r.tipoCorrecao, 'contorno');
  assert.deepStrictEqual(r.status, { declarado: 'parcial', real: 'parcial', coerente: true });
  assert.deepStrictEqual(SS.xpFor(r, {}).map(x => x[0]), [5]);
});

console.log(n + '/' + (n + f));
process.exit(f ? 1 : 0);
