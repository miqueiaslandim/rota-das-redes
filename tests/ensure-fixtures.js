#!/usr/bin/env node
// Garante que as capturas grandes (nao versionadas) existam, gerando-as com scapy se faltarem.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const dir = path.join(__dirname, 'fixtures', 'pcap-scenarios');
const faltando = ['saudavel.pcap', 'saudavel.pcapng'].filter(f => !fs.existsSync(path.join(dir, f)));
if (faltando.length) {
  console.log('Gerando capturas ausentes (' + faltando.join(', ') + ') com scapy...');
  const r = spawnSync('python3', [path.join(__dirname, 'gen', 'gen_pcaps2.py')], { stdio: 'inherit' });
  if (r.status !== 0) { console.error('Falha ao gerar capturas. Instale scapy: pip install scapy'); process.exit(1); }
}
