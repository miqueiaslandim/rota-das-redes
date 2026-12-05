# Propostas visuais isoladas (Etapa C) — NÃO integradas

Base: 0.6.0-rc.4 (`claude/v0.6-rc3`). Os protótipos rodaram só em cópias descartáveis, fora do repositório. Este diretório guarda apenas os patches e o código de referência, para você aprovar ou recusar. Nada aqui é carregado pelo site.

Integrar exige sua aprovação específica.

## UX-01 · Topologia legível no celular

| Item | Conteúdo |
|---|---|
| Problema | Em telas estreitas o SVG (viewBox 640 × 430) encolhe até caber, e os rótulos ficam ilegíveis |
| Evidência (medida, Chromium, 3 incidentes iguais) | Nomes / interfaces: 320 px 5,5/4,7 · 375 px 6,7/5,7 · 390 px 7,0/6,0 · 768 px 15,3/13,1 · 1440 px 11,9/10,2 |
| Mudança proposta | Abaixo de 768 px, o SVG mantém 640 px de largura (escala 1) dentro do próprio quadro, que rola na horizontal. O quadro recebe foco por teclado e nome acessível. Zoom, Ajustar, Expandir e arraste continuam como estão |
| Componente | `css/style.css` (media query) e `js/view-noc.js` (atributos do contêiner). Patch: [propostas/ux01-topologia-mobile.patch](propostas/ux01-topologia-mobile.patch) |
| Resultado no protótipo | 320, 375 e 390 px: nomes 14 px e interfaces 12 px, sem rolagem lateral da página. 768 e 1440 px: sem mudança |
| Validação no protótipo | `noc2_test` (seleção por toque, histórico do terminal), `noc_test` e `acessibilidade_test` passaram (Chromium local) |
| Benefício | A Central fica utilizável no celular sem zoom de página |
| Custo e risco | No celular é preciso rolar o quadro para ver a topologia inteira; "Expandir" continua disponível. Risco de regressão baixo: só CSS e atributos, sem mexer no motor, estados ou identificadores |
| Alternativa | `min-width: 549px` (nomes 12 px, interfaces ~10 px): rola menos, mas as interfaces ficam abaixo da meta |
| Critério de aceite | Em 320, 375 e 390 px, rótulos ≥ 12 px efetivos; sem rolagem horizontal da página; quadro alcançável e rolável por teclado; seleção, terminal e histórico preservados nos 3 incidentes; axe sem violações; WebKit e Firefox no CI |
| Desktop 1440 px | Os nomes ficam em 11,9 px. Fica fora desta proposta (layout em duas colunas); pode ser tratado depois, se você quiser |

A meta de 12 px é de produto. Ela não comprova conformidade WCAG por si só.

## Ícones (QG-10), na direção visual aprovada

O ponto de partida foi o protótipo da auditoria, sem recomeçar do zero: [propostas/icones-prototipo.js.txt](propostas/icones-prototipo.js.txt). Os SVGs são originais; nenhum asset do EVE-NG ou da Cisco foi copiado, e nenhum equipamento novo foi criado.

Ajuste feito nesta etapa: o contorno passou a seguir o tema ([propostas/icones-prototipo-tema.patch](propostas/icones-prototipo-tema.patch)). Contraste medido das cores fixas do protótipo contra o fundo da topologia:

| Cor | Claro | Escuro | Alto contraste |
|---|---|---|---|
| Corpo `#1E5AA0` | 5,85 | **2,18** | **2,65** |
| Face `#3C7FCC` | 3,47 | 3,68 | 4,47 |
| Contorno `#143E70` (original) | 9,06 | **1,41** | **1,71** |
| Contorno pela cor do tema (ajuste) | 9,06 | ≥ 3 (cor do texto) | ≥ 3 (branco) |

Os valores em negrito ficam abaixo de 3:1 (WCAG 1.4.11). Com o ajuste, a silhueta passa a ser delimitada pelo contorno na cor do texto do tema.

Comparações geradas (mesma topologia, escala e estado, com o primeiro equipamento selecionado): 3 incidentes × 3 temas × {1440, 390} px. São 18 imagens, entregues fora do repositório.

Observações:

- O ícone mostra só o tipo do equipamento e nunca o estado da falha, então não revela a causa raiz. A seleção continua com o anel. Enlaces mostram estado por cor **e** traço (contínuo ou tracejado).
- Em 390 px os dois conjuntos de ícones continuam pequenos. A legibilidade depende do UX-01.
- **Integração exige mais trabalho:** com o protótipo, 3 de 7 testes de `icones.test.js` falham, pelos seguintes motivos:
  - faltam ícones do catálogo que nenhum cenário usa hoje, como AP;
  - o protótipo usa cores fixas em vez das classes de tema `ic-b` e `ic-d` que o teste exige;
  - o catálogo publicado em `docs/icones` ficaria desatualizado.

  Integrar significa redesenhar com as classes do tema, ou mudar essa regra do teste com sua decisão, e regenerar o catálogo.

## UX-02, UX-03 e UX-05

| Item | Avaliação | Proposta |
|---|---|---|
| UX-02 · XP de participação × acerto | Na 0.6.0-rc.3 a etiqueta só mostra "+N XP" depois da gravação. Num erro continua "+2 XP" dentro do bloco de erro | Trocar o texto, só nas respostas erradas, para "+2 XP por participar". Regras e valores não mudam. Critério de aceite: texto distinto e testado em `ui2_test`, ledger igual |
| UX-03 · contorno da alternativa | **Revisão do achado da auditoria:** o "halo" é a animação `rr-glow` (0,7 s, só sem "reduzir movimento"), não um contorno permanente. A captura pegou o meio da animação | Nenhuma mudança necessária. Se você quiser, reduzir o raio de 14 px para 6 px. O foco por teclado não é afetado |
| UX-05 · navegação no celular | A barra rola na horizontal, a borda esmaecida indica que há mais abas, a aba atual é trazida para a vista e o foco por teclado também. Alvos com 39,6 px de altura (WCAG 2.5.8 pede ≥ 24). Em 320 e 390 px não há rolagem lateral da página | **Manter como está.** Não encontrei dificuldade real |
