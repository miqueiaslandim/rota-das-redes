// Armazenamento do progresso: migração, corrupção, falhas de gravação, abas concorrentes, importação.
global.window = {};
const Store = require(__dirname + '/../../js/store.js');
const Game = require(__dirname + '/../../js/gamify.js');
let n = 0, bad = 0;
const ok = (name, c, x) => { n++; if (!c) { bad++; console.log('FAIL', name, x === undefined ? '' : JSON.stringify(x)); } else console.log('PASS', name); };
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
const NOW = () => new Date('2026-12-01T12:00:00Z');
let t = 0; const now = () => new Date(Date.UTC(2026, 11, 1, 12, 0, t++));

// armazenamento falso com injeção de falhas
class FakeLS {
  constructor() { this.m = new Map(); this.failSet = null; this.failGet = null; this.quota = Infinity; }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { if (this.failGet) throw this.failGet(k); return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) {
    if (this.failSet) { const e = this.failSet(k, v); if (e) throw e; }
    const used = [...this.m].reduce((a, [kk, vv]) => a + (kk === k ? 0 : kk.length + vv.length), 0) + k.length + v.length;
    if (used > this.quota) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
    this.m.set(k, String(v));
  }
  removeItem(k) { this.m.delete(k); }
  keysWith(p) { return [...this.m.keys()].filter(k => k.startsWith(p)); }
}
const quotaErr = () => { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; return e; };
const secErr = () => { const e = new Error('The operation is insecure.'); e.name = 'SecurityError'; return e; };
const mk = (ls, o) => Store.create(Object.assign({ storage: ls, blank, now, rand: (() => { let i = 0; return () => 'ep' + (++i) + Math.random().toString(36).slice(2, 6); })() }, o || {}));
const progress = () => { const S = blank(); S.labs.lab1 = true; S.tickets.t1 = true; S.qh.q101 = 1; S.qh.q102 = 0; S.trlv[1] = 5; S.pcapN = 2; S.trainer = { answered: 10, correct: 7, streak: 2, best: 4 }; S.quiz.best.n1 = 80; S.gm.xp = 340; S.gm.once['lab:lab1'] = 1; S.gm.badges.first = '2026-11-20'; S.gm.lastDay = '2026-11-30'; S.gm.dayStreak = 3; return S; };
const V1 = Store.KEY_V1, V2 = Store.KEY_V2;

// 1. instalação limpa
{ const ls = new FakeLS(), st = mk(ls); const r = st.load(); ok('limpo: abre em branco e gravável', r.status.mode === 'rw' && r.status.persisted && r.state.gm.xp === 0);
  const S = r.state; S.labs.lab1 = true; const s = st.save(S);
  const env = JSON.parse(ls.getItem(V2));
  ok('limpo: grava envelope v2 com esquema, rev e epoch', env.schema === Store.SCHEMA && Store.SCHEMA === 4 && env.rev === 1 && env.app === 'rota-das-redes' && typeof env.epoch === 'string' && env.data.labs.lab1 === true && s.persisted);
  ok('limpo: espelho v1 idêntico aos dados', ls.getItem(V1) === JSON.stringify(S) && env.v1sig === Store.hash(ls.getItem(V1))); }

// 2. migração v1 -> v2 sem perder nada, e v1 continua legível pelo site antigo (rollback)
{ const ls = new FakeLS(), P = progress(); ls.setItem(V1, JSON.stringify(P));
  const st = mk(ls), r = st.load();
  ok('migração: estado v1 preservado', JSON.stringify(r.state) === JSON.stringify(P));
  ok('migração: nada de backup quando o v1 é válido', ls.keysWith(Store.BACKUP_PREFIX).length === 0);
  r.state.gm.xp += 60; r.state.labs.lab2 = true; st.save(r.state);
  const antigo = JSON.parse(ls.getItem(V1)); // o que o site ANTIGO (v1) leria depois de um rollback
  ok('rollback: progresso ganho depois da migração aparece no v1', antigo.gm.xp === 400 && antigo.labs.lab2 === true && antigo.labs.lab1 === true);
  // rollback de verdade: o site antigo ganha mais um lab e grava só no v1
  antigo.labs.lab3 = true; ls.setItem(V1, JSON.stringify(antigo));
  const st2 = mk(ls), r2 = st2.load();
  ok('re-upgrade: mescla o que o site antigo gravou no v1 (lab3) sem perder o v2', r2.state.labs.lab3 === true && r2.state.labs.lab2 === true && r2.state.gm.xp === 400); }

// 3. v1 ilegível (caso P1 da auditoria): guarda cópia, NÃO sobrescreve o original
{ const ls = new FakeLS(), ruim = '{"labs":{"lab1":true},"gm":{"xp":900},CORRUPTO'; ls.setItem(V1, ruim);
  const st = mk(ls), r = st.load();
  ok('v1 ilegível: abre gravável, aviso correto', r.status.mode === 'rw' && r.status.reason === 'corrupt-backed-up' && /ilegíveis/.test(r.status.message) && !/bloqueou/.test(r.status.message));
  const bks = ls.keysWith(Store.BACKUP_PREFIX);
  ok('v1 ilegível: cópia bruta idêntica ao original', bks.length === 1 && ls.getItem(bks[0]) === ruim);
  r.state.labs.lab9 = true; st.save(r.state);
  ok('v1 ilegível: o v1 original continua intacto depois de salvar', ls.getItem(V1) === ruim);
  ok('v1 ilegível: o progresso novo foi para o v2', JSON.parse(ls.getItem(V2)).data.labs.lab9 === true); }

// 4. falha ao criar a cópia -> NÃO grava nada
{ const ls = new FakeLS(), ruim = '{"labs":{"lab1":tru'; ls.setItem(V1, ruim); ls.failSet = (k) => k.startsWith(Store.BACKUP_PREFIX) ? quotaErr() : null;
  const st = mk(ls), r = st.load();
  ok('cópia falhou: modo somente leitura', r.status.mode === 'ro' && r.status.reason === 'corrupt-no-backup' && !r.status.persisted);
  const antes = JSON.stringify([...ls.m]); r.state.labs.x = true; st.save(r.state); const dep = st.reset(r.state);
  ok('cópia falhou: nenhuma gravação e nenhum apagamento', JSON.stringify([...ls.m]) === antes && dep.ok === false); }

// 5. v2 ilegível: recupera do espelho v1
{ const ls = new FakeLS(), P = progress(); ls.setItem(V1, JSON.stringify(P)); ls.setItem(V2, '{"app":"rota-das-redes","schema":2,"data":{CORRUPTO');
  const st = mk(ls), r = st.load();
  ok('v2 ilegível: recupera do v1 e guarda o v2 original', r.state.gm.xp === 340 && ls.keysWith(Store.BACKUP_PREFIX).length === 1 && r.status.reason === 'corrupt-backed-up'); }

// 6. campos nulos e tipos errados: nada quebra, o resto do progresso fica
{ const casos = {
    'trainer:null': { trainer: null }, 'quiz:null': { quiz: null }, 'qh:null': { qh: null }, 'qh:"x"': { qh: 'x' }, 'tickets:null': { tickets: null },
    'labs:[]': { labs: [] }, 'gm:"x"': { gm: 'x' }, 'gm.xp:"abc"': { gm: { xp: 'abc' } }, 'gm.xp:-5': { gm: { xp: -5 } }, 'gm.xp:1e99': { gm: { xp: 1e99 } },
    'pcapN:"7"': { pcapN: '7' }, 'placement:3': { placement: 3 }, 'trainer.correct:{}': { trainer: { correct: {} } } };
  Object.keys(casos).forEach(nome => {
    const ls = new FakeLS(), P = Object.assign(progress(), casos[nome]); ls.setItem(V1, JSON.stringify(P));
    let r, erro = null; try { r = mk(ls).load(); } catch (e) { erro = e; }
    const S = r && r.state;
    const valido = S && ['labs', 'tickets', 'qh', 'trlv'].every(k => S[k] && typeof S[k] === 'object' && !Array.isArray(S[k])) && S.trainer && typeof S.trainer.correct === 'number' && S.quiz && S.quiz.best && Number.isFinite(S.gm.xp) && S.gm.xp >= 0 && S.gm.xp <= 1e9;
    ok('campo inválido (' + nome + '): sem exceção e estado utilizável', !erro && valido, erro && erro.message);
  });
  const ls = new FakeLS(), P = Object.assign(progress(), { trainer: null, gm: { xp: 'abc', once: { 'lab:lab1': 1 } } }); ls.setItem(V1, JSON.stringify(P));
  const r = mk(ls).load();
  ok('campo inválido: os outros campos são mantidos', r.state.labs.lab1 === true && r.state.qh.q101 === 1 && r.state.gm.once['lab:lab1'] === 1 && r.state.trlv[1] === 5);
  ok('campo inválido: guarda cópia do original e avisa', ls.keysWith(Store.BACKUP_PREFIX).length === 1 && r.status.reason === 'sanitized'); }

// 7. proteção contra poluição de protótipo e chaves absurdas
{ const txt = '{"labs":{"__proto__":true,"constructor":true,"lab1":true},"qh":{"__proto__":1},"gm":{"once":{"__proto__":1,"ok":1}},"__proto__":{"polluted":1}}';
  const ls = new FakeLS(); ls.setItem(V1, txt); const r = mk(ls).load();
  ok('sem poluição de protótipo', ({}).polluted === undefined && r.state.labs.lab1 === true && !Object.prototype.hasOwnProperty.call(r.state.labs, '__proto__') && r.state.gm.once.ok === 1); }

// 8. versão futura do esquema: somente leitura
{ const ls = new FakeLS(); const env = JSON.stringify({ app: 'rota-das-redes', schema: Store.SCHEMA + 1, rev: 9, epoch: 'x', data: progress() }); ls.setItem(V2, env); // esquema futuro
  const st = mk(ls), r = st.load();
  ok('esquema futuro: somente leitura e aviso', r.status.mode === 'ro' && r.status.reason === 'future-schema' && /mais nova/.test(r.status.message));
  r.state.labs.novo = true; st.save(r.state);
  ok('esquema futuro: não grava, não apaga', ls.getItem(V2) === env && ls.getItem(V1) === null && st.reset(r.state).ok === false);
  ok('esquema futuro: mostra o progresso legível', r.state.gm.xp === 340); }

// 9. cota excedida e armazenamento bloqueado
{ const ls = new FakeLS(), st = mk(ls), r = st.load(); r.state.labs.a = true; st.save(r.state);
  ls.failSet = () => quotaErr(); r.state.gm.xp = 500; const s = st.save(r.state);
  ok('cota: avisa, mantém o estado em memória', !s.persisted && s.reason === 'quota' && /cheio/.test(s.message) && r.state.gm.xp === 500);
  ok('cota: o que já estava salvo não foi destruído', JSON.parse(ls.getItem(V2)).data.labs.a === true && JSON.parse(ls.getItem(V2)).data.gm.xp === 0);
  ls.failSet = null; const s2 = st.save(r.state);
  ok('cota liberada: o próximo salvamento recupera', s2.persisted && JSON.parse(ls.getItem(V2)).data.gm.xp === 500); }
{ const ls = new FakeLS(), st = mk(ls), r = st.load(); r.state.labs.a = true; st.save(r.state);
  for (let i = 0; i < 3; i++) ls.setItem(Store.BACKUP_PREFIX + 'x' + i, 'y'.repeat(300));
  const usado = [...ls.m].reduce((acc, [k, v]) => acc + k.length + v.length, 0); ls.quota = usado + 40;
  for (let i = 0; i < 12; i++) r.state.labs['lab-extra-' + i] = true;
  /* D-16 (adendo F, aprovado em 06/12/2026): sob quota, NENHUMA cópia é apagada para forçar a gravação. Antes (até o checkpoint
     M2): "cota: libera cópias antigas (mas não a primária) antes de desistir" — exigia gravar apagando cópias. */
  const copiasAntes = JSON.stringify(ls.keysWith(Store.BACKUP_PREFIX).map(k => [k, ls.getItem(k)])), v2Antes = ls.getItem(V2);
  const s = st.save(r.state), env = JSON.parse(ls.getItem(V2));
  ok('cota: não apaga cópias para gravar; falha, mantém o envelope anterior e as 3 cópias intactas', !s.persisted && s.reason === 'quota' && /cheio/.test(s.message) &&
    ls.getItem(V2) === v2Antes && env.data.labs['lab-extra-11'] === undefined &&
    JSON.stringify(ls.keysWith(Store.BACKUP_PREFIX).map(k => [k, ls.getItem(k)])) === copiasAntes, { s, b: ls.keysWith(Store.BACKUP_PREFIX).length });
  ls.quota = Infinity; const s2 = st.save(r.state);
  ok('cota liberada depois: grava o estado pendente e as cópias continuam', s2.persisted && JSON.parse(ls.getItem(V2)).data.labs['lab-extra-11'] === true &&
    ls.keysWith(Store.BACKUP_PREFIX).length === 3, { s2, b: ls.keysWith(Store.BACKUP_PREFIX).length }); }
{ const ls = new FakeLS(); ls.failGet = () => secErr(); const st = mk(ls); let r, e = null; try { r = st.load(); r.state.labs.a = true; st.save(r.state); } catch (x) { e = x; }
  ok('bloqueado: não lança, funciona em memória e explica', !e && r.status.mode === 'memory' && !r.status.persisted && /bloqueou/.test(r.status.message) && r.state.labs.a === true); }
{ const ls = new FakeLS(); ls.failSet = () => secErr(); const st = mk(ls), r = st.load(); r.state.labs.a = true; const s = st.save(r.state);
  ok('gravação bloqueada: avisa e tenta de novo depois', !s.persisted && s.reason === 'blocked'); ls.failSet = null; ok('gravação desbloqueada: recupera', st.save(r.state).persisted); }

// 10. duas abas
{ const ls = new FakeLS(), A = mk(ls), B = mk(ls), a = A.load().state, b = B.load().state;
  a.labs.lab1 = true; a.gm.xp = 40; a.gm.once['lab:lab1'] = 1; A.save(a);
  b.tickets.t5 = true; b.gm.xp = 25; b.gm.once['ticket:t5'] = 1; const sb = B.save(b);
  const final = JSON.parse(ls.getItem(V2)).data;
  ok('duas abas: união de itens, nada perdido', final.labs.lab1 === true && final.tickets.t5 === true && b.labs.lab1 === true && sb.changedByOthers);
  ok('duas abas: XP não é somado (sem duplicação)', final.gm.xp === 40 && final.gm.once['lab:lab1'] === 1 && final.gm.once['ticket:t5'] === 1);
  const antes = JSON.stringify(final); B.save(b); B.save(b); ok('duas abas: salvar de novo é idempotente', JSON.stringify(JSON.parse(ls.getItem(V2)).data) === antes);
  // o mesmo evento nas duas abas não dobra
  const A2 = mk(ls), B2 = mk(ls), a2 = A2.load().state, b2 = B2.load().state; Game.onceKey(a2.gm, 'x:1'); a2.gm.xp += 30; A2.save(a2); Game.onceKey(b2.gm, 'x:1'); b2.gm.xp += 30; B2.save(b2);
  ok('mesmo evento nas duas abas: XP final = 70, não 100', JSON.parse(ls.getItem(V2)).data.gm.xp === 70, JSON.parse(ls.getItem(V2)).data.gm.xp); }
// evento storage
{ const ls = new FakeLS(), A = mk(ls), B = mk(ls), a = A.load().state, b = B.load().state; a.labs.lab7 = true; A.save(a);
  const ev = B.onStorage({ key: V2, newValue: ls.getItem(V2) }); const mudou = B.absorb(b, ev && ev.env);
  ok('evento storage: a outra aba absorve o progresso', mudou && b.labs.lab7 === true); }

// 11. apagar tudo: com cópia, não ressuscita, e a outra aba adota o apagamento
{ const ls = new FakeLS(), A = mk(ls), B = mk(ls), a = A.load().state, b = B.load().state; a.gm.xp = 200; a.labs.lab1 = true; A.save(a); b.labs.lab1 = true; B.save(b);
  const r = A.reset(a);
  ok('apagar: grava estado vazio e guarda cópia do que existia', r.ok && JSON.parse(ls.getItem(V2)).data.gm.xp === 0 && JSON.parse(ls.getItem(V1)).gm.xp === 0 && ls.keysWith(Store.BACKUP_PREFIX).some(k => JSON.parse(ls.getItem(k)).data.gm.xp === 200));
  b.labs.lab2 = true; const sb = B.save(b);
  ok('apagar: a aba antiga NÃO ressuscita o progresso', sb.changedByOthers && JSON.parse(ls.getItem(V2)).data.gm.xp === 0 && !JSON.parse(ls.getItem(V2)).data.labs.lab1 && !b.labs.lab1); }
{ const ls = new FakeLS(), A = mk(ls), a = A.load().state; a.gm.xp = 5; A.save(a); ls.failSet = (k) => k.startsWith(Store.BACKUP_PREFIX) ? quotaErr() : null;
  const r = A.reset(a); ok('apagar: sem cópia de segurança, não apaga', !r.ok && a.gm.xp === 5 && JSON.parse(ls.getItem(V2)).data.gm.xp === 5); }

// 12. "zerar placar" (campo autoritativo) não é desfeito pela mesclagem
{ const ls = new FakeLS(), A = mk(ls), B = mk(ls), a = A.load().state, b = B.load().state; a.trainer.correct = 9; A.save(a); b.trainer = { answered: 0, correct: 0, streak: 0, best: 0 }; B.save(b, { authoritative: ['trainer'] });
  ok('zerar placar vence a mesclagem', JSON.parse(ls.getItem(V2)).data.trainer.correct === 0); }

// 13. exportar e importar
{ const P = progress(), txt = Store.exportText(P, NOW), o = JSON.parse(txt);
  ok('exporta: envelope com app, esquema, data e verificação', o.app === 'rota-das-redes' && o.schema === Store.SCHEMA && o.exportedAt && o.check && o.data.gm.xp === 340);
  const ls = new FakeLS(), st = mk(ls), S = st.load().state, p = st.parseImport(txt);
  ok('importa: arquivo válido e resumo', p.ok && p.summary.xp === 340 && p.summary.labs === 1 && p.summary.acertadas === 1);
  const r = st.applyImport(S, p, 'replace');
  ok('importa (substituir): ida e volta idêntica', r.ok && JSON.stringify(S) === JSON.stringify(P) && JSON.parse(ls.getItem(V2)).data.gm.xp === 340);
  const antes = JSON.stringify(S); st.applyImport(S, p, 'merge'); st.applyImport(S, p, 'merge');
  ok('importa (combinar): repetir não duplica XP nem itens', JSON.stringify(S) === antes);
  const S2 = blank(); S2.labs.lab5 = true; S2.gm.xp = 900; st.applyImport(S2, p, 'merge');
  ok('importa (combinar): mantém o maior de cada item', S2.gm.xp === 900 && S2.labs.lab5 && S2.labs.lab1 && S2.qh.q101 === 1); }
{ const st = mk(new FakeLS()), good = JSON.parse(Store.exportText(progress(), NOW));
  const rej = (nome, txt, re) => { const p = st.parseImport(txt); ok('importa inválido: ' + nome, p.ok === false && re.test(p.error), p); };
  rej('não é JSON', 'isto não é json', /JSON/); rej('vazio', '', /JSON|vazio/); rej('outro app', JSON.stringify({ app: 'outro', schema: 2, data: {} }), /não é um progresso/);
  rej('array', '[]', /não é um progresso/); rej('sem esquema', JSON.stringify({ app: 'rota-das-redes', data: {} }), /Versão/);
  rej('esquema futuro', JSON.stringify(Object.assign({}, good, { schema: 9 })), /mais nova/); rej('sem data', JSON.stringify({ app: 'rota-das-redes', schema: 2 }), /não traz/);
  const adulterado = JSON.parse(JSON.stringify(good)); adulterado.data.gm.xp = 99999; rej('verificação não confere', JSON.stringify(adulterado), /alterado|corrompido/);
  rej('grande demais', 'x'.repeat(Store.MAX_IMPORT_BYTES + 1), /grande demais/);
  const sujo = JSON.parse(JSON.stringify(good)); delete sujo.check; sujo.data.trainer = null; sujo.data.gm.xp = 'abc'; const p = st.parseImport(JSON.stringify(sujo));
  ok('importa com campos ruins: aceita o que é válido e relata o resto', p.ok && p.changes.length >= 2 && p.data.labs.lab1 === true && p.data.gm.xp === 0);
  const S = blank(); S.gm.xp = 77; const ro = mk(new FakeLS()); const prot = ro.parseImport(Store.exportText(progress(), NOW));
  const ls2 = new FakeLS(); ls2.setItem(V2, JSON.stringify({ app: 'rota-das-redes', schema: Store.SCHEMA + 1, data: {} })); const st3 = mk(ls2); st3.load();
  ok('importa em modo somente leitura é recusado', st3.applyImport(S, prot, 'replace').ok === false && S.gm.xp === 77);
  const ls3 = new FakeLS(), st4 = mk(ls3), S4 = st4.load().state; S4.gm.xp = 12; st4.save(S4); ls3.failSet = (k) => k.startsWith(Store.BACKUP_PREFIX) ? quotaErr() : null;
  ok('importa sem conseguir guardar cópia do atual: recusa', st4.applyImport(S4, prot, 'replace').ok === false && S4.gm.xp === 12); }

// 14. conteúdo renomeado ou removido
{ const ls = new FakeLS(), P = progress(); P.labs['lab-antigo'] = true; P.qh.q_removida = 1; ls.setItem(V1, JSON.stringify(P));
  const r = mk(ls, { aliases: { 'lab-antigo': 'lab-novo' } }).load();
  ok('renomeado: id antigo vira o novo', r.state.labs['lab-novo'] === true && !r.state.labs['lab-antigo']);
  ok('removido: registro de id que não existe mais é mantido (inerte), não apagado', r.state.qh.q_removida === 1); }

// 15. rotação de cópias e idempotência da mesclagem
{ const ls = new FakeLS(); for (let i = 0; i < 6; i++) { ls.setItem(V1, '{ruim' + i); const st = mk(ls); st.load(); ls.removeItem(V2); }
  ok('rotação: no máximo ' + Store.MAX_BACKUPS + ' cópias', ls.keysWith(Store.BACKUP_PREFIX).length <= Store.MAX_BACKUPS, ls.keysWith(Store.BACKUP_PREFIX).length); }
{ const a = progress(), b = progress(); b.gm.xp = 10; b.labs.lab4 = true; const m1 = Store.mergeInto(JSON.parse(JSON.stringify(a)), b), m2 = Store.mergeInto(JSON.parse(JSON.stringify(b)), a);
  ok('mesclagem é comutativa', JSON.stringify(m1.labs) === JSON.stringify(m2.labs) && m1.gm.xp === m2.gm.xp);
  const m3 = Store.mergeInto(JSON.parse(JSON.stringify(m1)), b); ok('mesclagem é idempotente', JSON.stringify(m3) === JSON.stringify(m1)); }

// 16. cópias listáveis para o aluno baixar
{ const ls = new FakeLS(); ls.setItem(V1, '{ruim'); const st = mk(ls); st.load(); const l = st.listBackups();
  ok('cópias: listadas com data e tamanho, e legíveis para download', l.length === 1 && l[0].bytes === 5 && st.readBackup(l[0].key) === '{ruim'); }

// Central de Operações (campo noc): validação, mesclagem por máximo, resumo e compatibilidade com dados antigos
{ const blankN = () => Object.assign(blank(), { noc: {} });
  const r = Store.sanitize({ noc: { 'inc-a': { sc: 87, r: true, u: 0, n: 2 }, 'inc-b': { sc: '400', r: 1, u: 1, n: -3 }, 'inc-c': 'lixo', '__proto__': { sc: 1 } } }, blankN);
  ok('noc: valores válidos mantidos, nota limitada a 100, item inválido descartado', r.data.noc['inc-a'].sc === 87 && r.data.noc['inc-a'].r === 1 && r.data.noc['inc-b'].sc === 100 && r.data.noc['inc-b'].n === 0 && !('inc-c' in r.data.noc) && r.changes.indexOf('noc.inc-c') >= 0, r);
  const old = Store.sanitize({ labs: { lab1: true } }, blankN); ok('noc: progresso antigo (sem o campo) abre com noc vazio', JSON.stringify(old.data.noc) === '{}' && old.changes.length === 0, old);
  const A = blankN(), B = blankN(); A.noc['inc-a'] = { sc: 60, r: 1, u: 0, n: 1 }; B.noc['inc-a'] = { sc: 45, r: 0, u: 1, n: 3 }; B.noc['inc-b'] = { sc: 90, r: 1, u: 1, n: 1 };
  Store.mergeInto(A, B); ok('noc: mesclagem pega o máximo de cada campo e não soma', JSON.stringify(A.noc['inc-a']) === JSON.stringify({ sc: 60, r: 1, u: 1, n: 3, a: 0, an: 0 }) && A.noc['inc-b'].sc === 90, A.noc);
  const A2 = JSON.parse(JSON.stringify(A)); Store.mergeInto(A2, B); ok('noc: mesclagem idempotente', JSON.stringify(A2.noc) === JSON.stringify(A.noc));
  ok('noc: resumo conta incidentes resolvidos', Store.summary(A).incidentes === 2);
  const ev = Store.sanitize({ noc: { 'inc-a': { sc: 50, r: 1, u: 0, n: 1, a: 180, an: 2 } } }, blankN).data.noc['inc-a'];
  ok('noc: nota do modo avaliação (a) limitada a 100 e contagem (an) preservada', ev.a === 100 && ev.an === 2, ev);
  const A3 = blankN(), B3 = blankN(); A3.noc.x = { sc: 10, r: 0, u: 0, n: 1, a: 72, an: 1 }; B3.noc.x = { sc: 30, r: 1, u: 0, n: 1 }; Store.mergeInto(A3, B3);
  ok('noc: mesclagem com registro antigo (sem a/an) mantém a nota de avaliação', A3.noc.x.a === 72 && A3.noc.x.an === 1 && A3.noc.x.sc === 30, A3.noc.x);
  const ls = new FakeLS(), st = Store.create({ storage: ls, blank: blankN, now, rand: () => 'x' + Math.random() }); const S = st.load().state; S.noc['inc-a'] = { sc: 70, r: 1, u: 1, n: 1 }; st.save(S);
  const S2 = Store.create({ storage: ls, blank: blankN, now }).load().state; ok('noc: grava e lê de volta', S2.noc['inc-a'].sc === 70 && S2.noc['inc-a'].u === 1, S2.noc); }

console.log('\n' + (n - bad) + '/' + n + ' verificações de armazenamento');
process.exit(bad ? 1 : 0);
