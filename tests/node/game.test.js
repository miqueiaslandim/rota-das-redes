const assert = require('assert'); const G = require(__dirname + '/../../js/gamify.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e.message); } };
t('ranks nos limites', () => {
  [[0,1],[99,1],[100,2],[249,2],[250,3],[499,3],[500,4],[899,4],[900,5],[1499,5],[1500,6],[2499,6],[2500,7],[3999,7],[4000,8],[99999,8]].forEach(([xp,l]) => assert.strictEqual(G.rank(xp).level, l, xp));
  assert.strictEqual(G.rank(4000).pct, 100); assert.strictEqual(G.rank(4000).next, null); assert.strictEqual(G.rank(175).pct, 50); assert.strictEqual(G.rank(-5).level, 1); assert.strictEqual(G.rank(undefined).level, 1);
});
t('xpFor', () => {
  assert.strictEqual(G.xpFor('quiz-correct', { streak: 1 }), 10); assert.strictEqual(G.xpFor('quiz-correct', { streak: 3 }), 14);
  assert.strictEqual(G.xpFor('quiz-correct', { streak: 99 }), 20); assert.strictEqual(G.xpFor('quiz-correct', { streak: 1, redeem: true }), 20);
  assert.strictEqual(G.xpFor('quiz-wrong'), 2); assert.strictEqual(G.xpFor('trainer-correct', { streak: 1 }), 6); assert.strictEqual(G.xpFor('trainer-correct', { streak: 50 }), 15);
  assert.strictEqual(G.xpFor('trainer-wrong'), 1); assert.strictEqual(G.xpFor('ticket'), 25); assert.strictEqual(G.xpFor('lab'), 40); assert.strictEqual(G.xpFor('station'), 30); assert.strictEqual(G.xpFor('pcap'), 30);
  assert.strictEqual(G.xpFor('quiz-finish', { pct: 100, count: 10 }), 40); assert.strictEqual(G.xpFor('quiz-finish', { pct: 90, count: 10 }), 25);
  assert.strictEqual(G.xpFor('quiz-finish', { pct: 70, count: 10 }), 10); assert.strictEqual(G.xpFor('quiz-finish', { pct: 69, count: 10 }), 0); assert.strictEqual(G.xpFor('quiz-finish', { pct: 100, count: 4 }), 0);
  assert.strictEqual(G.xpFor('xyz'), 0);
});
t('estrelas', () => { assert.deepStrictEqual([100,90,89,70,69,50,49,0].map(G.stars), [3,3,2,2,1,1,0,0]); });
t('frases', () => {
  assert.ok(G.praise(1, () => 0).length > 3); assert.ok(G.praise(5, () => 0).includes('5')); assert.ok(G.praise(9, () => 0.99).includes('9'));
  for (let i = 0; i < 200; i++) { assert.ok(G.praise(1 + i % 12).length); assert.ok(G.consolation().length); assert.ok(!G.praise(3).includes('{n}')); }
});
t('onceKey', () => { const gm = G.blankGm(); assert.ok(G.onceKey(gm, 'a')); assert.ok(!G.onceKey(gm, 'a')); assert.ok(G.onceKey(gm, 'b')); });
t('sequência de dias', () => {
  const gm = G.blankGm();
  assert.ok(G.touchDay(gm, '2026-11-28')); assert.ok(!G.touchDay(gm, '2026-11-28'));
  G.touchDay(gm, '2026-11-29'); G.touchDay(gm, '2026-11-30'); assert.strictEqual(gm.dayStreak, 3); assert.strictEqual(gm.bestDayStreak, 3);
  G.touchDay(gm, '2026-12-02'); assert.strictEqual(gm.dayStreak, 1); assert.strictEqual(gm.bestDayStreak, 3); assert.strictEqual(gm.days, 4);
  const g2 = G.blankGm(); G.touchDay(g2, '2026-12-31'); G.touchDay(g2, '2027-01-01'); assert.strictEqual(g2.dayStreak, 2);
  const g3 = G.blankGm(); G.touchDay(g3, '2028-02-28'); G.touchDay(g3, '2028-02-29'); G.touchDay(g3, '2028-03-01'); assert.strictEqual(g3.dayStreak, 3);
  assert.strictEqual(G.dayKey(new Date(2026, 0, 5)), '2026-01-05');
});
t('medalhas', () => {
  const S = { trainer: { correct: 0, answered: 0, best: 0 }, tickets: {}, labs: {} }; G.ensure(S);
  assert.strictEqual(G.newBadges(S, { ticketsTotal: 10, stationsDone: 0, linesDone: 0 }).length, 0);
  S.gm.bestQuizStreak = 5; let b = G.newBadges(S, {}).map(x => x.id); assert.deepStrictEqual(b.sort(), ['first', 'streak5']);
  assert.strictEqual(G.newBadges(S, {}).length, 0, 'não repete');
  S.gm.perfect = 1; S.gm.redeemed = 1; S.gm.pcaps = 1; S.gm.bestDayStreak = 7; S.labs = { a: 1, b: 1, c: 1, d: 1, e: 1 };
  S.tickets = { a: 1, b: 1 }; b = G.newBadges(S, { ticketsTotal: 2, stationsDone: 1, linesDone: 1 }).map(x => x.id);
  ['perfect','redeem','pcap','days3','days7','lab1','labs5','ticket1','tickets','station1','line1'].forEach(id => assert.ok(b.includes(id), id));
  assert.strictEqual(new Set(G.BADGES.map(x => x.id)).size, G.BADGES.length);
});
t('ensure preserva e completa', () => { const S = { gm: { xp: 7 } }; G.ensure(S); assert.strictEqual(S.gm.xp, 7); assert.strictEqual(S.gm.sound, false); assert.deepStrictEqual(S.gm.badges, {}); });
console.log(`${n}/${n + f}`); process.exit(f ? 1 : 0);
