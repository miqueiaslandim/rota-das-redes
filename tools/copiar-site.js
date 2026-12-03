#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
const arquivos = ['index.html', '.nojekyll', 'LICENSE', 'SECURITY.md'];
const diretorios = ['css', 'js', 'fonts'];

function copiarSite(destino) {
  fs.mkdirSync(destino, { recursive: true });
  for (const nome of arquivos) fs.copyFileSync(path.join(raiz, nome), path.join(destino, nome));
  for (const nome of diretorios) fs.cpSync(path.join(raiz, nome), path.join(destino, nome), { recursive: true });
}

if (require.main === module) {
  const destino = process.argv[2];
  if (!destino || fs.existsSync(destino)) {
    console.error('Uso: node tools/copiar-site.js <novo diretório de destino>');
    process.exit(1);
  }
  copiarSite(destino);
}

module.exports = { copiarSite, arquivos, diretorios };
