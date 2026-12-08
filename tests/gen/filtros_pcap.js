/* Inventário dos filtros que o analisador emite: achados, diagnósticos (todos os sintomas) e exportação em texto.
   Usado por pcap-ipv6.test.js para comparar a candidata com o inventário gravado na baseline. */
'use strict';
const fs = require('fs'), path = require('path');
const FIXTURES = path.join(__dirname, '..', 'fixtures');
const PASTAS = ['pcap-basic', 'pcap-scenarios'];
/* saudavel.* não são versionadas (tests/ensure-fixtures.js as gera com scapy); ficam fora para o inventário não depender do gerador. */
const FORA = ['saudavel.pcap', 'saudavel.pcapng'];

function inventario(Pcap, bytes) {
  const R = Pcap.analyze(bytes);
  if (R.error) return { erro: String(R.error) };
  const achados = (R.findings || []).filter(f => f.filter).map(f => [f.id, f.filter]);
  const diagnosticos = [];
  [''].concat(Pcap.SYMPTOMS.map(s => s[0])).forEach(sym => {
    const DG = Pcap.diagnose(R, { symptom: sym });
    (DG.diagnoses || []).forEach(d => { if (d.filter) diagnosticos.push([sym, d.id, d.filter]); });
  });
  const texto = Pcap.toText(R, 'captura.pcap', {}).split('\n').filter(l => /Filtro/.test(l));
  return { achados, diagnosticos, texto };
}

function arquivosDoRepositorio() {
  const out = [];
  PASTAS.forEach(p => fs.readdirSync(path.join(FIXTURES, p)).filter(f => FORA.indexOf(f) < 0).sort().forEach(f => out.push([p + '/' + f, path.join(FIXTURES, p, f)])));
  return out;
}

function inventarioCompleto(Pcap) {
  const out = {};
  arquivosDoRepositorio().forEach(([nome, arq]) => { out[nome] = inventario(Pcap, new Uint8Array(fs.readFileSync(arq))); });
  const C = require('./pcap_ipv6.js').capturas();
  Object.keys(C).forEach(k => { out['sintetica/' + k] = inventario(Pcap, C[k]); });
  return out;
}

module.exports = { inventario, inventarioCompleto };

if (require.main === module) {
  const Pcap = require(path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'js', 'pcap.js')));
  process.stdout.write(JSON.stringify(inventarioCompleto(Pcap), null, 1) + '\n');
}
