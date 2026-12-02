/* Rota das Redes — aparência (tema e animações). Carregado no <head>, antes da página aparecer, para não piscar.
   Preferências ficam só neste navegador:
     rota-das-redes:tema       sistema | claro | escuro | contraste   (padrão: sistema)
     rota-das-redes:movimento  sistema | reduzir                      (padrão: sistema)
   "sistema" segue o aparelho (prefers-color-scheme / prefers-reduced-motion). Valores desconhecidos são ignorados. */
(function (root) {
  'use strict';
  var KT = 'rota-das-redes:tema', KM = 'rota-das-redes:movimento';
  var TEMAS = { sistema: '', claro: 'light', escuro: 'dark', contraste: 'contrast' }, MOV = { sistema: 1, reduzir: 1 };
  function ler(k, ok, pad) { try { var v = root.localStorage.getItem(k); return v && ok.hasOwnProperty(v) ? v : pad; } catch (e) { return pad; } }
  function gravar(k, v) { try { root.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function aplicar() {
    var d = root.document && root.document.documentElement; if (!d) return;
    var t = TEMAS[ler(KT, TEMAS, 'sistema')];
    if (t) d.setAttribute('data-theme', t); else d.removeAttribute('data-theme');
    if (ler(KM, MOV, 'sistema') === 'reduzir') d.setAttribute('data-motion', 'reduce'); else d.removeAttribute('data-motion');
  }
  function movimentoReduzido() {
    if (ler(KM, MOV, 'sistema') === 'reduzir') return true;
    try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  root.RRTema = {
    TEMAS: ['sistema', 'claro', 'escuro', 'contraste'],
    tema: function () { return ler(KT, TEMAS, 'sistema'); },
    movimento: function () { return ler(KM, MOV, 'sistema'); },
    definirTema: function (v) { if (!TEMAS.hasOwnProperty(v)) return false; var ok = gravar(KT, v); aplicar(); return ok; },
    definirMovimento: function (v) { if (!MOV.hasOwnProperty(v)) return false; var ok = gravar(KM, v); aplicar(); return ok; },
    movimentoReduzido: movimentoReduzido,
    aplicar: aplicar
  };
  aplicar();
})(typeof window !== 'undefined' ? window : this);
