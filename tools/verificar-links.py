#!/usr/bin/env python3
"""Verifica os links externos do site (index.html e js/*.js) antes de uma divulgação.

Uso:  python3 tools/verificar-links.py [--extra URL ...] [--saida relatorio.md]

Classificação de cada endereço:
  OK          respondeu 2xx (depois de seguir redirecionamentos);
  REDIRECIONA respondeu 2xx, mas em outro endereço (conferir se o destino ainda é o conteúdo citado);
  BLOQUEADO   403/429/999 ou desafio antirrobô: o site existe, mas recusa verificação automática (conferir à mão);
  INSTÁVEL    5xx ou tempo esgotado: tentar de novo mais tarde;
  QUEBRADO    404/410, domínio inexistente ou vídeo/lista do YouTube indisponível.
Sai com código 1 se houver algum QUEBRADO. Precisa de acesso à internet (no CI do GitHub funciona).
Limite: um 200 prova que a página existe, não que o conteúdo ainda é o mesmo que foi recomendado.
"""
import re, sys, ssl, json, time, socket, pathlib, argparse, urllib.request, urllib.error, urllib.parse
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parents[1]
IGNORAR = {
    "http://www.w3.org/2000/svg",            # namespace de SVG, não é link
    "https://fonts.googleapis.com",          # preconnect
    "https://fonts.gstatic.com",             # preconnect
    "http://www.cisco.com/techsupport",      # texto da saída simulada de "show version", não é link
}
# endereços de laboratório (RFC 1918, documentação) aparecem em comandos de exemplo, não são links
PRIVADO = re.compile(r"^https?://(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.|127\.|localhost)")
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"


def coletar():
    urls = {}
    arqs = [ROOT / "index.html"] + sorted((ROOT / "js").glob("*.js"))
    for a in arqs:
        for m in re.finditer(r"https?://[^\s\"'`<>)\\]+", a.read_text(encoding="utf-8")):
            u = m.group(0).rstrip(".,;")
            if u in IGNORAR or "{" in u or PRIVADO.match(u):
                continue
            urls.setdefault(u, set()).add(a.relative_to(ROOT).as_posix())
    return urls


def pedir(url, metodo="GET"):
    req = urllib.request.Request(url, method=metodo, headers={
        "User-Agent": UA, "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8"})
    with urllib.request.urlopen(req, timeout=25, context=ssl.create_default_context()) as r:
        corpo = r.read(300000) if metodo == "GET" else b""
        return r.status, r.geturl(), corpo


def youtube_indisponivel(url):
    """Vídeos e listas removidos ainda respondem 200 na página; o oEmbed responde 4xx."""
    if "youtube.com/watch" not in url and "youtube.com/playlist" not in url:
        return None
    try:
        pedir("https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(url, safe=""))
        return False
    except urllib.error.HTTPError as e:
        return e.code in (400, 401, 403, 404)
    except Exception:
        return None


def mesmo_destino(a, b):
    pa, pb = urllib.parse.urlparse(a), urllib.parse.urlparse(b)
    ha, hb = pa.netloc.lower().removeprefix("www."), pb.netloc.lower().removeprefix("www.")
    return ha == hb and pa.path.rstrip("/") == pb.path.rstrip("/")


def verificar(url):
    ultimo = None
    for tentativa in range(2):
        try:
            st, final, corpo = pedir(url)
            txt = corpo[:200000].decode("utf-8", "ignore").lower()
            if "cf-chl" in txt or "just a moment..." in txt or "um momento…" in txt or "captcha" in txt[:5000]:
                return url, "BLOQUEADO", "desafio antirrobô (HTTP %d)" % st, final
            yt = youtube_indisponivel(url)
            if yt:
                return url, "QUEBRADO", "YouTube: vídeo/lista indisponível (oEmbed)", final
            if not mesmo_destino(url, final):
                return url, "REDIRECIONA", "HTTP %d" % st, final
            return url, "OK", "HTTP %d" % st, final
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                return url, "QUEBRADO", "HTTP %d" % e.code, e.geturl()
            if e.code in (401, 403, 429, 999, 405, 406):
                return url, "BLOQUEADO", "HTTP %d" % e.code, e.geturl()
            ultimo = ("INSTÁVEL", "HTTP %d" % e.code)
        except urllib.error.URLError as e:
            r = str(getattr(e, "reason", e))
            if isinstance(getattr(e, "reason", None), socket.gaierror) or "Name or service not known" in r:
                return url, "QUEBRADO", "domínio não resolve", ""
            ultimo = ("INSTÁVEL", r[:80])
        except Exception as e:  # tempo esgotado, conexão recusada...
            ultimo = ("INSTÁVEL", (type(e).__name__ + " " + str(e))[:80])
        time.sleep(3)
    return url, ultimo[0], ultimo[1], ""


def no_navegador(res):
    """Segunda opinião para BLOQUEADO/QUEBRADO/INSTÁVEL: abre num Chromium de verdade (Playwright)."""
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("(--navegador pedido, mas o Playwright não está instalado)")
        return res
    novos = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(locale="pt-BR", user_agent=UA)
        for u, sit, det, fim in res:
            if sit not in ("BLOQUEADO", "QUEBRADO", "INSTÁVEL"):
                novos.append((u, sit, det, fim)); continue
            pg = ctx.new_page()
            try:
                r = pg.goto(u, wait_until="domcontentloaded", timeout=30000)
                pg.wait_for_timeout(1500)
                st = r.status if r else 0
                tit = (pg.title() or "").strip().replace("|", "/")[:70]
                desafio = any(k in tit.lower() for k in ("just a moment", "um momento", "access denied", "attention required", "captcha", "security check"))
                if 200 <= st < 400 and not desafio:
                    novos.append((u, "OK", "navegador: HTTP %d · %s (antes: %s)" % (st, tit, det), pg.url if pg.url != u else ""))
                elif st in (404, 410) and not desafio:
                    novos.append((u, "QUEBRADO", "navegador: HTTP %d · %s" % (st, tit), pg.url))
                else:
                    novos.append((u, sit, det + " · navegador: HTTP %d · %s" % (st, tit), fim))
            except Exception as e:
                novos.append((u, sit, det + " · navegador: " + type(e).__name__, fim))
            finally:
                pg.close()
        b.close()
    return novos


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--extra", nargs="*", default=[], help="endereços adicionais (ex.: formulário da beta)")
    ap.add_argument("--saida", default="", help="grava o relatório em Markdown")
    ap.add_argument("--navegador", action="store_true", help="confere BLOQUEADO/QUEBRADO/INSTÁVEL num Chromium (Playwright)")
    a = ap.parse_args()
    urls = coletar()
    for u in a.extra:
        urls.setdefault(u, set()).add("(extra)")
    with ThreadPoolExecutor(max_workers=8) as ex:
        res = list(ex.map(verificar, sorted(urls)))
    if a.navegador:
        res = no_navegador(res)
    ordem = {"QUEBRADO": 0, "INSTÁVEL": 1, "BLOQUEADO": 2, "REDIRECIONA": 3, "OK": 4}
    res.sort(key=lambda r: (ordem[r[1]], r[0]))
    cont = {}
    for r in res:
        cont[r[1]] = cont.get(r[1], 0) + 1
    linhas = ["# Verificação de links", "", "Data (UTC): " + time.strftime("%Y-%m-%d %H:%M"), "",
              "Total: %d · " % len(res) + " · ".join("%s: %d" % (k, cont.get(k, 0)) for k in ordem), "",
              "| Situação | Endereço | Detalhe | Destino final | Onde aparece |", "|---|---|---|---|---|"]
    for u, sit, det, fim in res:
        linhas.append("| %s | %s | %s | %s | %s |" % (sit, u, det, "" if not fim or fim == u else fim, ", ".join(sorted(urls[u]))))
    rel = "\n".join(linhas) + "\n"
    print(rel)
    if a.saida:
        pathlib.Path(a.saida).write_text(rel, encoding="utf-8")
    sys.exit(1 if cont.get("QUEBRADO") else 0)


if __name__ == "__main__":
    main()
