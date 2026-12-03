#!/usr/bin/env python3
"""Serve um pacote de dist/ localmente aplicando o arquivo _headers, como o Cloudflare Pages faria.
Uso: python3 tools/servir-pacote.py dist/rota-das-redes-beta-0.6.0-rc.2 [porta]
Só para testes locais. Entende o formato simples do _headers: linhas de caminho (ex.: /*) seguidas de
cabeçalhos indentados. Também responde 308 em /index.html -> / como o Cloudflare Pages."""
import sys, os, functools, http.server, fnmatch

raiz = os.path.abspath(sys.argv[1]); porta = int(sys.argv[2]) if len(sys.argv) > 2 else 8790
regras = []
hp = os.path.join(raiz, "_headers")
if os.path.exists(hp):
    atual = None
    for linha in open(hp, encoding="utf-8"):
        if not linha.strip() or linha.lstrip().startswith("#"): continue
        if not linha[0].isspace(): atual = (linha.strip(), []); regras.append(atual)
        elif atual and ":" in linha: k, v = linha.strip().split(":", 1); atual[1].append((k.strip(), v.strip()))

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path.split("?")[0] == "/index.html":
            self.send_response(308); self.send_header("Location", "/"); self.end_headers(); return
        if self.path.split("?")[0].lstrip("/") in ("_headers",):
            self.send_error(404); return
        return super().do_GET()
    def end_headers(self):
        p = self.path.split("?")[0]
        for padrao, cab in regras:
            if fnmatch.fnmatch(p, padrao.replace("/*", "/*")):
                for k, v in cab: self.send_header(k, v)
        super().end_headers()

http.server.ThreadingHTTPServer(("127.0.0.1", porta), functools.partial(H, directory=raiz)).serve_forever()
