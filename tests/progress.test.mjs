import test from 'node:test';
import assert from 'node:assert/strict';
import Progress from '../js/progress.js';

function memoryStorage(initial = null) {
  return {
    raw: initial, writes: 0,
    getItem(key) { assert.equal(key, Progress.KEY); return this.raw; },
    setItem(key, raw) { assert.equal(key, Progress.KEY); this.raw = raw; this.writes++; }
  };
}

test('preenche campos de um progresso v1 parcial e mantém dados conhecidos e extensões seguras', () => {
  const snapshot = {
    labs: { 'lab-vlan': true }, tickets: { t101: true }, qh: { q101: 0, q102: 1 }, trlv: { 1: 6 }, pcapN: 2,
    trainer: { answered: 4, correct: 3 }, quiz: { best: { 2: 80 } },
    placement: { pct: { 1: 60, 2: 40, 3: 10 } }, gm: { xp: 190, lastDay: '2026-11-30', sound: true },
    extension: { note: 'histórico de outra revisão', days: [1, 2] }
  };
  const storage = memoryStorage(JSON.stringify(snapshot));
  const store = Progress.openStore(() => storage);
  assert.equal(store.status, 'ready');
  assert.equal(storage.writes, 0);
  assert.deepEqual(store.state.trainer, { answered: 4, correct: 3, streak: 0, best: 0 });
  assert.deepEqual(store.state.gm.badges, {});
  assert.deepEqual(store.state.labs, snapshot.labs);
  assert.deepEqual(store.state.extension, snapshot.extension);
  store.state.gm.xp += 10;
  assert.equal(store.save(store.state), true);
  const persisted = JSON.parse(storage.raw);
  assert.equal(persisted.gm.xp, 200);
  assert.deepEqual(persisted.placement, snapshot.placement);
  assert.equal(persisted.state, undefined);
  assert.deepEqual(persisted.extension, snapshot.extension);
});

test('protege JSON corrompido e campos que quebravam a interface contra salvamento automático', () => {
  for (const raw of [
    '{incompleto', '', '[]', 'null', '{"trainer":null}', '{"gm":{"badges":null}}',
    '{"quiz":{"best":null}}', '{"placement":{"pct":null}}'
  ]) {
    const storage = memoryStorage(raw);
    const store = Progress.openStore(() => storage);
    assert.equal(store.status, 'corrupt', raw);
    assert.equal(store.raw, raw);
    assert.deepEqual(store.state, Progress.blankState());
    store.state.pcapN++;
    assert.equal(store.save(store.state), false);
    assert.equal(store.status, 'corrupt');
    assert.equal(storage.raw, raw);
    assert.equal(storage.writes, 0);
    assert.equal(Progress.readBackup(Progress.exportBackup(store.state)).pcapN, 1);
  }
});

test('exporta e restaura um backup versionado ou um snapshot v1 explicitamente', () => {
  const current = Progress.blankState();
  current.gm.xp = 25;
  current.tickets.t101 = true;
  const serialized = Progress.exportBackup(current);
  assert.equal(JSON.parse(serialized).version, 1);
  assert.deepEqual(Progress.readBackup(serialized), current);
  assert.deepEqual(Progress.readBackup(JSON.stringify(current)), current);
  const storage = memoryStorage('{incompleto');
  const store = Progress.openStore(() => storage);
  assert.equal(store.replace(Progress.readBackup(serialized)), true);
  assert.equal(store.status, 'ready');
  assert.deepEqual(store.state, current);
  assert.deepEqual(JSON.parse(storage.raw), current);
  assert.equal(storage.writes, 1);
  assert.equal(store.replace(Progress.blankState()), true);
  assert.deepEqual(JSON.parse(storage.raw), Progress.blankState());
});

test('valida formato, versão, limites e campos conhecidos antes de restaurar', () => {
  assert.throws(() => Progress.readBackup('{"format":"rota-das-redes-progress","version":2,"state":{}}'), /versão/);
  assert.throws(() => Progress.readBackup('{"format":"outro","version":1,"state":{}}'), /incompatível/);
  assert.throws(() => Progress.readBackup('{"outro":1}'), /não contém/);
  assert.throws(() => Progress.readBackup(' '.repeat(Progress.MAX_BACKUP_LENGTH + 1)), /limite/);
  assert.throws(() => Progress.readBackup(JSON.stringify({ labs: {}, data: 'é'.repeat(Progress.MAX_BACKUP_LENGTH / 2) })), /limite/);
  assert.throws(() => Progress.readBackup(JSON.stringify({ qh: {}, future: Array(10000).fill(0) })), /limite/);
  for (const invalid of [
    { pcapN: -1 }, { qh: { q101: '1' } }, { trlv: { 1: 1.5 } }, { trainer: { answered: 1, correct: 2 } },
    { quiz: { best: { 3: 101 } } }, { placement: { pct: { 1: 0, 2: 0 } } }, { gm: { lastDay: '2026-02-30' } },
    { gm: { xp: '10' } }, { gm: { sound: 'false' } }, { labs: { l1: { complete: true } } }
  ]) assert.throws(() => Progress.readBackup(JSON.stringify(invalid)), /inválido/);
  const data = Object.create(null);
  Object.defineProperty(data, 'constructor', { value: 1, enumerable: true });
  assert.throws(() => Progress.exportBackup({ labs: data }), /chave/);
});

test('uma aba limpa recebe a alteração e salva seu próprio incremento a partir do estado atualizado', () => {
  const storage = memoryStorage();
  const first = Progress.openStore(() => storage);
  const second = Progress.openStore(() => storage);
  first.state.pcapN++;
  assert.equal(first.save(first.state), true);
  const synchronized = second.refresh(second.state);
  assert.equal(synchronized.pcapN, 1);
  synchronized.pcapN++;
  assert.equal(second.save(synchronized), true);
  assert.equal(first.refresh(first.state).pcapN, 2);
  assert.equal(JSON.parse(storage.raw).pcapN, 2);
});

test('preserva o rascunho de uma aba desatualizada e exige recarregar antes de sobrescrever', () => {
  const storage = memoryStorage();
  const first = Progress.openStore(() => storage);
  const second = Progress.openStore(() => storage);
  const draft = second.state;
  first.state.labs.l1 = true;
  assert.equal(first.save(first.state), true);
  draft.qh.q101 = 1;
  assert.equal(second.save(draft), false);
  assert.equal(second.status, 'conflict');
  assert.equal(second.refresh(draft), draft);
  assert.equal(second.replace(draft), false);
  assert.deepEqual(Progress.readBackup(Progress.exportBackup(draft)).qh, { q101: 1 });
  assert.deepEqual(JSON.parse(storage.raw).labs, { l1: true });
  assert.equal(storage.writes, 1);
  const latest = second.reload();
  assert.deepEqual(latest.labs, { l1: true });
  assert.equal(second.status, 'ready');
  assert.notEqual(latest, draft);
});

test('mantém o progresso em memória se a cópia salva ficar corrompida em outra aba', () => {
  const storage = memoryStorage('{"pcapN":2}');
  const store = Progress.openStore(() => storage);
  const draft = store.state;
  storage.raw = '{incompleto';
  assert.equal(store.refresh(draft), draft);
  assert.equal(store.status, 'corrupt');
  assert.equal(store.raw, '{incompleto');
  assert.equal(draft.pcapN, 2);
  draft.pcapN++;
  assert.equal(store.reload(), draft);
  assert.equal(store.save(draft), false);
  storage.raw = '{"pcapN":4}';
  assert.equal(store.refresh(draft), draft);
  assert.equal(store.status, 'conflict');
  assert.equal(draft.pcapN, 3);
  assert.equal(store.reload().pcapN, 4);
});

test('mantém a cópia anterior se armazenamento ou gravação estiverem indisponíveis', () => {
  const original = JSON.stringify(Progress.blankState());
  const storage = memoryStorage(original);
  storage.setItem = () => { throw new Error('cota'); };
  const store = Progress.openStore(() => storage);
  const draft = store.state;
  draft.gm.xp = 1;
  assert.equal(store.save(draft), false);
  assert.equal(store.status, 'unavailable');
  assert.equal(store.state, draft);
  assert.equal(store.replace({ pcapN: 2 }), false);
  assert.equal(storage.raw, original);
  const inaccessible = Progress.openStore(() => { throw new Error('indisponível'); });
  assert.equal(inaccessible.status, 'unavailable');
  assert.deepEqual(inaccessible.state, Progress.blankState());
  assert.equal(Progress.readBackup(Progress.exportBackup(inaccessible.state)).pcapN, 0);
});

test('detecta alteração durante a gravação e conserva uma cópia exportável do rascunho', () => {
  const storage = memoryStorage();
  const other = JSON.stringify({ pcapN: 9 });
  storage.setItem = () => { storage.raw = other; };
  const store = Progress.openStore(() => storage);
  store.state.pcapN = 1;
  assert.equal(store.save(store.state), false);
  assert.equal(store.status, 'conflict');
  assert.equal(storage.raw, other);
  assert.equal(Progress.readBackup(Progress.exportBackup(store.state)).pcapN, 1);
});
