'use strict';

const assert = require('node:assert/strict');
global.window = {};
const Progress = require('../../js/progress.js');
['data-trilha', 'data-quiz', 'data-labs', 'data-recursos', 'data-plano'].forEach(name => require('../../js/' + name + '.js'));
const { LINES, QUIZ } = window;
const stations = LINES.flatMap(line => line.stations);
const getStation = id => stations.find(st => st.id === id);

const legacy = { qh: { q104: 1, q112: 1 }, trlv: { 2: 8 }, gm: { once: { 'station:f4': true } } };
const f4 = Progress.station(legacy, getStation('f4'), QUIZ);
assert.equal(f4.pct, 61);
assert.equal(f4.done, false, 'a ampliação do quiz continua contando na meta atual');
assert.equal(f4.priorPct, 81);
assert.equal(f4.masteryRecorded, true);
assert.equal(legacy.qh.q124, undefined, 'a migração não cria acertos');
assert.equal(Progress.station({ qh: legacy.qh, trlv: legacy.trlv }, getStation('f4'), QUIZ).masteryRecorded, false,
  'um cálculo comparativo não prova que houve um registro de domínio');

const f3 = Progress.station({ qh: { q104: 1, q105: 1, q110: 1, q112: 1 }, trlv: { 1: 12 } }, getStation('f3'), QUIZ);
assert.equal(f3.pct, 88);
assert.equal(f3.priorPct, 100);

const touched = stations.filter(st => Progress.station({}, st, QUIZ).priorPct !== null).map(st => st.id);
assert.deepEqual(touched, ['f3', 'f4'], 'cobre todas as estações com mudança de meta entre as duas versões');

const complete = Progress.station({ ...legacy, qh: { ...legacy.qh, q124: 1 } }, getStation('f4'), QUIZ);
assert.equal(complete.pct, 81);
assert.equal(complete.done, true);
assert.equal(complete.masteryRecorded, true);
assert.equal(Progress.line(legacy, LINES[0], QUIZ).masteredEarlier, 1);
assert.equal(Progress.line({}, LINES[0], QUIZ).masteredEarlier, 0);

console.log('13/13 verificações · progresso atual, régua anterior e domínio registrado');
