// Gera, com o próprio motor (sim-session.js e store.recordNocAttempt), dados SINTÉTICOS para os testes do desafio final
// RDR-NT (M3: NT-01, NT-02, NT-03 e AD-C). Saída JSON em stdout; chamado pelos testes de interface. Determinístico.
//   estado: pré-requisitos do RDR-NT cumpridos (tentativa completa em todos os incidentes, uma às cegas >= 70, 8 tickets),
//           (os 8 tickets são marcados pelo teste, a partir de window.TICKETS),
//           XP 500 e NENHUM crédito "uma vez" da Central (gm.once vazio): o crédito regular de +55 está pendente;
//   final:  registro de atendimento em modo avaliação do inc-bgp-parceiro que resolve, compreende e valida (nota alta);
//   comum:  registro de atendimento em modo avaliação do mesmo incidente, só com uma investigação (rascunho comum).
const path = require('path');
global.window = global;
const RAIZ = path.join(__dirname, '..', '..');
const SS = require(path.join(RAIZ, 'js', 'sim-session.js')), I = require(path.join(RAIZ, 'js', 'sim-incidents.js'));
const Store = require(path.join(RAIZ, 'js', 'store.js'));

const cfgMode = (s, dev, ...lines) => ['enable', 'configure terminal', ...lines, 'end'].map(l => s.run(dev, l));
function finalResolvido() {
  const s = SS.create('inc-bgp-parceiro', { mode: 'avaliacao', blind: false }), P = [];
  P.push(s.run('PC', 'ping 203.0.113.10').n); s.run('R2', 'enable'); P.push(s.run('R2', 'show ip bgp summary').n); P.push(s.run('R2', 'show ip bgp 203.0.113.0').n); P.push(s.run('R2', 'show ip route 198.51.100.1').n);
  s.run('R1', 'enable'); P.push(s.run('R1', 'show ip bgp').n); P.forEach(x => s.pin(x));
  const pid = r => s.pins.find(p => p.rules.indexOf(r) >= 0).id;
  s.setHyp('g-bgp-nh', 'confirmada', [pid('e-nh'), pid('e-rib')]); s.setHyp('g-bgp-sessao', 'descartada', [pid('e-sess')]); s.setHyp('g-bgp-anuncio', 'descartada', [pid('e-borda')]);
  s.setDiagEval({ dev: 'R1', cat: 'bgp', txt: 'R1 repassa a rota iBGP sem next-hop-self; R2 não alcança o next-hop 198.51.100.1' });
  cfgMode(s, 'R1', 'router bgp 65010', 'neighbor 10.30.12.2 next-hop-self'); s.wait(10); s.run('R2', 'show ip bgp'); s.run('PC', 'ping 203.0.113.10'); s.run('R1', 'write memory');
  s.setComment('Problema: PC sem acesso ao portal do parceiro desde a mudança no roteador de borda\n' +
    'Causa raiz: R1 repassava a rota iBGP sem next-hop-self e R2 não alcançava o next-hop 198.51.100.1\n' +
    'Ações: neighbor 10.30.12.2 next-hop-self em R1 e gravação com write memory\n' +
    'Resultado: R2 com a rota 203.0.113.0/24 válida e ping do PC ao portal sem perda');
  s.setStatus('resolvido');
  return s;
}
const fs = finalResolvido(), r = fs.close();
const comum = SS.create('inc-bgp-parceiro', { mode: 'avaliacao', blind: false }); comum.run('PC', 'ping 203.0.113.10');

/* pré-requisitos do RDR-NT pelo formato real das tentativas (store.recordNocAttempt) */
const noc = {}; let t0 = 1700000000000;
I.list.forEach(d => {
  noc[d.id] = Store.recordNocAttempt(noc[d.id], 'pre-' + d.id, { score: 90, rubric: 3, mode: 'treino', blind: false, restored: true, rootCorrected: true,
    understood: true, validated: true, closedAt: (t0 += 60000), outcome: 'resolvido' });
});
noc['inc-ospf-filial'] = Store.recordNocAttempt(noc['inc-ospf-filial'], 'pre-cegas', { score: 82, rubric: 3, mode: 'avaliacao', blind: true, restored: true,
  rootCorrected: true, understood: true, validated: true, closedAt: (t0 += 60000), outcome: 'resolvido' });
const estado = { labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null,
  gm: { xp: 500, badges: {}, once: {} } };
process.stdout.write(JSON.stringify({ estado, final: fs.toRecord(), comum: comum.toRecord(),
  relatorio: { total: r.total, resolvido: r.resolvido, compreendeu: r.compreendeu, validado: SS.validated(r), xpNaBaseline: SS.xpFor(r, {}) } }));
