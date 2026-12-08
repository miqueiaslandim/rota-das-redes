const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../../js/pcap');

const fixtures = path.join(__dirname, '../fixtures/pcap-basic');
const classic = fs.readFileSync(path.join(fixtures, 'clean.pcap'));
const cap = classic.readUInt32LE(32);
const frame = classic.subarray(40, 40 + cap);

function words(values, little = true) {
  const bytes = Buffer.alloc(values.length * 4);
  values.forEach((value, i) => bytes[little ? 'writeUInt32LE' : 'writeUInt32BE'](value, i * 4));
  return bytes;
}

function block(type, body, little = true) {
  const padding = Buffer.alloc((4 - body.length % 4) % 4);
  const length = 12 + body.length + padding.length;
  return Buffer.concat([words([type, length], little), body, padding, words([length], little)]);
}

function section(blocks, little = true, minor = 0) {
  const version = little ? (minor << 16) | 1 : (1 << 16) | minor;
  const length = blocks.reduce((total, item) => total + item.length, 0);
  const size = little ? [length, 0] : [0, length];
  return Buffer.concat([block(0x0a0d0d0a, words([0x1a2b3c4d, version, ...size], little), little), ...blocks]);
}

function idb(snaplen, little = true) {
  return block(1, words([little ? 1 : 1 << 16, snaplen], little), little);
}

function epb(interfaceId, little = true) {
  return block(6, Buffer.concat([words([interfaceId, 0, 1000, frame.length, frame.length], little), frame]), little);
}

const cases = [];
function test(name, run) { cases.push([name, run]); }

test('pcap clássico lê o registro inteiro até snaplen e reporta comprimento original separado', () => {
  const packet = Buffer.from(classic.subarray(0, 40 + cap - 2));
  packet.writeUInt32LE(cap - 2, 16);
  packet.writeUInt32LE(cap - 2, 32);
  const R = P.analyze(packet);
  assert.equal(R.packets, 1);
  assert.equal(R.bytes, cap);
  assert.equal(R.partialFile, false);
});

test('pcap clássico sinaliza fração de tempo incompatível com a resolução do arquivo', () => {
  const packet = Buffer.from(classic.subarray(0, 40 + cap));
  packet.writeUInt32LE(1000000, 28);
  assert.match(P.analyze(packet).error || '', /timestamp/i);
});

test('pcap clássico diferencia comprimento incoerente de arquivo truncado', () => {
  const packet = Buffer.from(classic.subarray(0, 40 + cap));
  packet.writeUInt32LE(cap - 1, 16);
  assert.match(P.analyze(packet).error || '', /snaplen/i);
  packet.writeUInt32LE(cap, 16);
  packet.writeUInt32LE(cap - 1, 36);
  assert.match(P.analyze(packet).error || '', /comprimento original/i);
});

test('pcapng acata SnapLen do IDB; padding do SPB não entra no pacote', () => {
  const snaplen = 15;
  const packet = block(3, Buffer.concat([words([frame.length]), frame.subarray(0, snaplen)]));
  const reader = P.open(section([idb(snaplen), packet]));
  const record = reader.next();
  assert.equal(record.c, snaplen);
  assert.equal(record.l, frame.length);
  assert.equal(reader.next(), null);
});

test('pcapng aceita duas seções com ordens de bytes diferentes e a versão 1.2 legada', () => {
  const capture = Buffer.concat([section([idb(0), epb(0)]), section([idb(65535, false), epb(0, false)], false, 2)]);
  const R = P.analyze(capture);
  assert.equal(R.packets, 2);
  assert.equal(R.decodedPackets, 2);
  assert.equal(R.partialFile, false);
});

test('pcapng usa resolução e deslocamento declarados para a interface', () => {
  const options = words([9 | (1 << 16), 6, 14 | (8 << 16), 3, 0, 0]);
  const iface = block(1, Buffer.concat([words([1, 0]), options]));
  const R = P.analyze(section([iface, epb(0)]));
  assert.equal(R.start, 3.001);
});

test('pcapng detecta opção de interface sem o comprimento obrigatório', () => {
  const iface = block(1, words([1, 0, 9 | (2 << 16), 6, 0]));
  assert.match(P.analyze(section([iface, epb(0)])).error || '', /opções da interface/i);
});

test('pcapng reporta interface não declarada sem atribuir o registro à interface anterior', () => {
  const R = P.analyze(section([idb(0), epb(0), epb(1)]));
  assert.equal(R.packets, 1);
  assert.equal(R.partialFile, true);
  assert.equal(R.truncatedFile, false);
  assert.match(R.fileIssue || '', /interface/i);
});

test('pcapng exige correspondência entre o tamanho inicial e final do bloco', () => {
  const packet = epb(0);
  packet.writeUInt32LE(packet.length + 4, packet.length - 4);
  assert.match(P.analyze(section([idb(0), packet])).error || '', /comprimento/i);
});

test('orçamento por chamada suspende leitura de metadados sem declarar fim falso', () => {
  const capture = section([...Array.from({ length: 8 }, () => idb(0)), epb(0)]);
  const reader = P.open(capture);
  assert.equal(reader.next(2), undefined);
  let record;
  do {
    record = reader.next(2);
  } while (record === undefined);
  assert.equal(record.c, frame.length);
  assert.equal(reader.next(2), null);
});

test('os dois formatos preservam o prefixo de uma captura incompleta', () => {
  for (const name of ['truncated.pcap', 'truncated.pcapng']) {
    const R = P.analyze(fs.readFileSync(path.join(fixtures, name)));
    assert.equal(R.packets, 95, name);
    assert.equal(R.partialFile, true, name);
    assert.equal(R.truncatedFile, true, name);
    assert.match(R.fileIssue || '', /incompleto|cortad/i, name);
  }
});

let failures = 0;
for (const [name, run] of cases) {
  try {
    run();
    console.log('PASS', name);
  } catch (error) {
    failures++;
    console.error('FAIL', name, error.message);
  }
}
console.log(`${cases.length - failures}/${cases.length} verificações do contêiner PCAP`);
process.exitCode = failures ? 1 : 0;
