import assert from 'node:assert/strict';
import { test } from 'node:test';
import Pcap from '../js/pcap.js';

function checksum(bytes) {
  let sum = 0;
  for (let i = 0; i < bytes.length; i += 2) {
    sum += (bytes[i] << 8) | (bytes[i + 1] || 0);
  }
  while (sum > 0xffff) sum = (sum & 0xffff) + (sum >>> 16);
  return (~sum) & 0xffff;
}

// IPv4 bruto em PCAP clássico, com tempos e sequências escolhidos para cada caso.
function capture(segments) {
  const header = Buffer.alloc(24);
  header.writeUInt32LE(0xa1b2c3d4, 0);
  header.writeUInt16LE(2, 4);
  header.writeUInt16LE(4, 6);
  header.writeUInt32LE(65535, 16);
  header.writeUInt32LE(101, 20);

  return Buffer.concat([header, ...segments.map((segment, index) => {
    const { seq, len = 100, id = index + 1, time = index * 10000, reverse = false,
      ack = 0, flags = 0x18, win = 65535 } = segment;
    const packet = Buffer.alloc(40 + len);
    packet[0] = 0x45;
    packet.writeUInt16BE(packet.length, 2);
    packet.writeUInt16BE(id, 4);
    packet[8] = 64;
    packet[9] = 6;
    packet.set([192, 0, 2, reverse ? 2 : 1, 192, 0, 2, reverse ? 1 : 2], 12);
    packet.writeUInt16BE(reverse ? 443 : 50123, 20);
    packet.writeUInt16BE(reverse ? 50123 : 443, 22);
    packet.writeUInt32BE(seq >>> 0, 24);
    packet.writeUInt32BE(ack >>> 0, 28);
    packet[32] = 0x50;
    packet[33] = flags;
    packet.writeUInt16BE(win, 34);
    packet.writeUInt16BE(checksum(packet.subarray(0, 20)), 10);
    const pseudo = Buffer.alloc(12);
    packet.copy(pseudo, 0, 12, 20);
    pseudo[9] = 6;
    pseudo.writeUInt16BE(packet.length - 20, 10);
    packet.writeUInt16BE(checksum(Buffer.concat([pseudo, packet.subarray(20)])), 36);

    const record = Buffer.alloc(16);
    record.writeUInt32LE(1 + Math.floor(time / 1000000), 0);
    record.writeUInt32LE(time % 1000000, 4);
    record.writeUInt32LE(packet.length, 8);
    record.writeUInt32LE(packet.length, 12);
    return Buffer.concat([record, packet]);
  })]);
}

const analyze = (...segments) => Pcap.analyze(capture(segments));
const findings = result => result.findings.map(finding => finding.id);
const seqs = (...values) => values.map(seq => ({ seq }));
const ack = (value, win = 65535) => ({ seq: 7000, len: 0, reverse: true, flags: 0x10, ack: value, win });

const reordering = seqs(1000, 1200, 1100, 1400, 1300, 1600, 1500, 1800, 1700, 2000, 1900);

test('sequência TCP contígua fica sem achado de retransmissão, reordenação ou lacuna', () => {
  const result = analyze(...seqs(1000, 1100, 1200));
  assert.equal(result.tcp.segments, 3);
  assert.equal(result.tcp.retrans, 0);
  assert.equal(result.tcp.reordered, 0);
  assert.equal(result.tcp.identicalFrames, 0);
  assert.equal(result.lostSeg, 0);
});

test('lacunas preenchidas fora da ordem inicial não viram retransmissão ou perda', () => {
  const result = analyze(...reordering);
  assert.equal(result.tcp.retrans, 0);
  assert.equal(result.lostSeg, 0);
  assert.equal(result.tcp.reordered, 5);
  assert.ok(findings(result).includes('reordered'));
  assert.ok(Pcap.diagnose(result).diagnoses.every(item => item.id !== 'perda'));
});

test('lacuna aberta informa ausência de bytes com confiança de perda limitada', () => {
  const result = analyze(...seqs(1000, 1200));
  assert.equal(result.tcp.retrans, 0);
  assert.equal(result.tcp.reordered, 0);
  assert.equal(result.lostSeg, 1);
  assert.match(result.findings.find(item => item.id === 'lost').detail, /captura/);
  assert.ok(Pcap.diagnose(result).diagnoses.every(item => item.id !== 'perda'));
});

test('preencher parcialmente uma lacuna preserva só os intervalos ainda ausentes', () => {
  const result = analyze({ seq: 1000 }, { seq: 1500 }, { seq: 1200 }, { seq: 1250, len: 200 });
  assert.equal(result.tcp.retrans, 1);
  assert.equal(result.tcp.reordered, 2);
  assert.equal(result.lostSeg, 2);
});

test('sobreposição após um intervalo pode sugerir retransmissão sem confirmar RTO ou perda', () => {
  const result = analyze({ seq: 1000, time: 0 }, { seq: 1000, time: 250000 });
  assert.equal(result.tcp.retrans, 1);
  assert.equal(result.tcp.identicalFrames, 0);
  assert.equal(result.lostSeg, 0);
  assert.match(result.findings.find(item => item.id === 'rto').title, /intervalo/i);
  assert.ok(Pcap.diagnose(result).diagnoses.every(item => item.confidence !== 'alta'));
});

test('quadros idênticos são evidência independente e não alimentam a hipótese de perda', () => {
  const result = analyze({ seq: 1000, id: 7 }, { seq: 1000, id: 7, time: 300000 });
  assert.equal(result.tcp.identicalFrames, 1);
  assert.equal(result.tcp.retrans, 0);
  assert.ok(findings(result).includes('identical-frames'));
  assert.ok(!findings(result).includes('rto'));
});

test('ACKs repetidos mais preenchimento de lacuna não contam como retransmissão rápida', () => {
  const result = analyze({ seq: 1000 }, ack(1100), { seq: 1200 }, ack(1100), ack(1100), ack(1100), { seq: 1100 });
  assert.equal(result.tcp.dupAckEvents, 1);
  assert.equal(result.tcp.fastRetrans, 0);
  assert.equal(result.tcp.reordered, 1);
  assert.equal(result.lostSeg, 0);
});

test('ACKs repetidos seguidos por faixa já observada geram indício de retransmissão rápida', () => {
  const result = analyze({ seq: 1000 }, ack(1000), { seq: 1100 }, ack(1000), ack(1000), ack(1000), { seq: 1000 });
  assert.equal(result.tcp.fastRetrans, 1);
  assert.equal(result.tcp.retrans, 1);
  assert.ok(findings(result).includes('fastretr'));
});

test('contagem de sequência de 32 bits cruza zero com cobertura contínua', () => {
  const result = analyze(...seqs(0xffffff9c, 100, 0, 200));
  assert.equal(result.tcp.retrans, 0);
  assert.equal(result.tcp.reordered, 1);
  assert.equal(result.lostSeg, 0);
});

test('pacote anterior ao início observado permanece fora da cobertura', () => {
  const result = analyze(...seqs(1200, 1300, 1100));
  assert.equal(result.tcp.retrans, 0);
  assert.equal(result.tcp.reordered, 0);
  assert.equal(result.tcp.sequenceUncertain, 1);
});

test('janela limitada descarta lacunas antigas sem rotulá-las como perda', () => {
  const entries = Array.from({ length: 41 }, (_, i) => 1000 + 200 * i);
  const result = analyze(...seqs(...entries, 1100));
  assert.equal(result.tcp.retrans, 0);
  assert.equal(result.tcp.sequenceUncertain, 1);
  assert.ok(result.tcp.sequenceOmittedGaps > 0);
  assert.equal(result.lostSeg + result.tcp.sequenceOmittedGaps, 40);
});

test('sonda de um byte com janela zero não vira sobreposição de dados', () => {
  const result = analyze({ seq: 1000 }, ack(1100, 0), { seq: 1099, len: 1 });
  assert.equal(result.tcp.retrans, 0);
  assert.equal(result.tcp.reordered, 0);
  assert.equal(result.lostSeg, 0);
});
