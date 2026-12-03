'use strict';

const assert = require('node:assert/strict');
const Store = require('../../js/store.js');
const Game = require('../../js/gamify.js');
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, trainer: {}, quiz: {}, gm: Game.blankGm() });

class Storage {
  data = new Map();
  failure = null;
  get length() { return this.data.size; }
  key(i) { return [...this.data.keys()][i] ?? null; }
  getItem(key) { return this.data.get(key) ?? null; }
  removeItem(key) { this.data.delete(key); }
  setItem(key, value) {
    if (key === this.failure) throw new DOMException('storage full', 'QuotaExceededError');
    this.data.set(key, value);
  }
}

function open(storage) {
  const store = Store.create({ storage, blank });
  return { store, state: store.load().state };
}

const storage = new Storage();
storage.setItem(Store.KEY_V1, JSON.stringify({ labs: { lab1: true }, gm: { xp: 340 } }));
const a = open(storage);
assert.equal(a.store.save(a.state).persisted, true);
const b = open(storage);
const next = a.store.parseImport(Store.exportText({ ...blank(), labs: { lab2: true } }, () => new Date()));
assert.equal(a.store.applyImport(a.state, next, 'replace').ok, true);
b.state.labs.lab3 = true;
b.store.save(b.state);
assert.deepEqual(open(storage).state.labs, { lab2: true }, 'a aba antiga não mescla dados de outra geração');
const oldHash = storage.getItem(Store.KEY_V2);
storage.failure = Store.KEY_V2;
assert.equal(a.store.reset(a.state).ok, false);
assert.equal(a.store.applyImport(a.state, next, 'replace').ok, false);
assert.equal(storage.getItem(Store.KEY_V2), oldHash);
assert.deepEqual(a.state.labs, { lab2: true }, 'preserva também o estado em memória');
storage.failure = null;
assert.equal(a.store.reset(a.state).ok, true);
b.store.save(b.state);
assert.deepEqual(open(storage).state.labs, {});
assert.equal(a.store.applyImport(a.state, a.store.parseImport('{'), 'replace').ok, false);

const first = open(storage);
const second = open(storage);
Game.creditXp(first.state.gm, 40, 'lab:lab1', 'a');
Game.creditXp(second.state.gm, 25, 'ticket:t1', 'b');
first.store.save(first.state);
second.store.save(second.state);
assert.equal(open(storage).state.gm.xp, 65);
Game.creditXp(first.state.gm, 25, 'ticket:t1', 'a');
first.store.save(first.state);
assert.equal(open(storage).state.gm.xp, 65, 'a mesma recompensa em duas abas é única');
const roundTrip = open(storage);
const exported = roundTrip.store.parseImport(roundTrip.store.exportText(roundTrip.state));
assert.equal(roundTrip.store.applyImport(roundTrip.state, exported, 'merge').ok, true);
assert.equal(open(storage).state.gm.xp, 65, 'exportação e mescla são idempotentes');

const old = blank();
old.gm.xp = 340;
const upgraded = structuredClone(old);
upgraded.gm.once = { 'noc:inc-ospf-filial:atendido': 1, 'noc:inc-ospf-filial:resolvido': 1, 'noc:inc-ospf-filial:compreendeu': 1 };
old.gm.once = { ...upgraded.gm.once };
Game.creditXp(upgraded.gm, 5, 'noc:inc-ospf-filial:v2:t55', 'a');
assert.equal(upgraded.gm.xp, 345);
assert.equal(Store.mergeInto(old, upgraded).gm.xp, 345, 'o degrau existente recebe apenas a diferença');
console.log('16 verificações de persistência, restauração, limpeza, XP e compatibilidade');

const damaged = new Storage();
damaged.setItem(Store.KEY_V1, '{ "labs": ');
const recovery = open(damaged);
recovery.state.labs.lab1 = true;
const status = recovery.store.save(recovery.state);
assert.equal(status.persisted, true);
assert.equal(status.mirrorFailed, true);
assert.match(status.message, /ilegíveis/);
assert.match(status.message, /cópia para versões antigas não foi atualizada/);
assert.equal(damaged.getItem(Store.KEY_V1), '{ "labs": ');
console.log('5 verificações · aviso de recuperação e estado do espelho');
