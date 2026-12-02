# Catálogo de ícones de rede

![Catálogo de ícones](icones/catalogo.svg)

Arquivo: `js/icones.js` (módulo UMD, usado pelos diagramas dos laboratórios em `js/topo.js` e pela topologia da
Central de Operações em `js/view-noc.js`).

| Chave | Nome | Uso |
|---|---|---|
| `router` | Roteador | encaminha pacotes entre redes |
| `switch` | Switch | comutação na camada 2 |
| `l3switch` | Switch multicamada | camada 2 e roteamento entre VLANs |
| `firewall` | Firewall | filtragem entre zonas (reservado para cenários futuros) |
| `server` | Servidor | hosts cujo nome começa com `SRV` |
| `pc` | Estação de trabalho | demais hosts |
| `ap` | Ponto de acesso sem fio | reservado para cenários futuros |
| `cloud` | Rede externa | internet, operadora |

## Regras

- **Desenho próprio do projeto**, sob a mesma licença MIT do código. Não usa ícones de fabricante, logotipos,
  fontes de ícones nem imagens externas.
- Cada ícone cabe numa caixa de 48 × 48 centrada em (0, 0) e usa só `circle`, `rect` e `path` com as classes
  `ic-b` (corpo), `ic-d` (detalhe) e `ic-p` (ponto). As cores vêm do tema (claro, escuro).
- **O ícone mostra só o tipo do equipamento.** Ele nunca muda com o estado da falha (nada de cor de alarme no
  equipamento com defeito), para não entregar a causa raiz. Estado observável (enlace ativo, inativo,
  desligado) aparece nas linhas, como num sistema de monitoramento.
- O equipamento selecionado ganha um halo na cor de foco; o rótulo de acessibilidade diz nome, tipo e função.

## Atualizar o catálogo publicado

```
node -e "require('fs').writeFileSync('docs/icones/catalogo.svg', require('./js/icones.js').catalogoSVG()+'\n')"
```

O teste `tests/node/icones.test.js` falha se o arquivo publicado estiver diferente do que o módulo gera.

## Antes e depois

Capturas em `docs/evidencias/capturas/`:

- `central-antes-noc-1440.png`, `central-antes-topo-1440.png`, `central-antes-topo2-1440.png`: versão 0.5.0-rc.2
  (topologia abaixo do chamado, longe do terminal; letras "R", "SW" e "▭" no lugar de ícones).
- `central-depois-bench-1440.png`, `central-depois-topo-1440.png`, `central-depois-topo2-1440.png`: 0.6, topologia
  ao lado do terminal (e fixa durante a rolagem no computador), com os ícones do catálogo.
- `central-depois-mob-topo.png`, `central-depois-mob-term.png`: celular, alternando Topologia e Terminal sem perder
  o que estava no terminal.
