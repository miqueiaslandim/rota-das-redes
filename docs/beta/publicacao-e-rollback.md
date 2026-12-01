# Publicação da beta: estratégia, checklist e volta atrás

Nada aqui foi executado. A `main` continua em `d26cf7a` e só muda com a sua aprovação.

## 1. Estratégia em duas fases

> **Atualização (beta aberta na comunidade):** o endereço separado agora é um projeto gratuito no Cloudflare Pages, enviado como pacote pronto, sem tocar na `main`. Passo a passo, conferência e volta atrás em [disponibilizar-beta.md](disponibilizar-beta.md). O texto abaixo continua valendo para a promoção da beta ao site oficial (fase B).

### Fase A — beta fechada (recomendada agora)

- **Onde:** na prévia interativa (o artefato que já espelha a versão candidata), compartilhada **só com os participantes**. Produção (`main`, GitHub Pages) fica intocada.
- **Por que é segura:** a prévia roda em outro endereço, então o progresso dos participantes fica separado do progresso de quem usa o site publicado. Nenhum usuário atual é afetado, e não há migração de dados em produção.
- **Quanto tempo:** 2 a 3 semanas, ou até completar as sessões do protocolo de avaliação (`avaliacao-educacional.md`).
- **Antes de enviar o link:** abra-o numa janela anônima, sem estar logado no Claude, e confira se a página abre e funciona. Se pedir login ou não abrir, use a alternativa abaixo.
- **Alternativa sem custo:** um repositório separado (por exemplo `rota-das-redes-beta`) com GitHub Pages publicando a versão candidata. Atenção: sites de projeto do mesmo usuário no GitHub Pages compartilham o domínio `miqueiaslandim.github.io`, então o progresso no navegador seria o mesmo da produção. O armazenamento foi feito para isso (migração com cópia de segurança e espelho v1), mas a prévia em outro domínio continua sendo a opção mais isolada.
- **Se o participante quiser levar o progresso:** Sobre → Baixar meu progresso na beta e, depois, Restaurar no site publicado. A importação mescla sem duplicar XP.

### Fase B — beta aberta (depois da fase A)

Condições para começar:

1. Pendências bloqueantes da fase B resolvidas (`pendencias.md`).
2. Resultado da fase A lido e as correções necessárias feitas (sem funcionalidades novas).
3. Configurações do GitHub prontas (`github-configuracao.md`): proteção da `main`, GitHub Actions e, de preferência, Pages por Actions.

Passos:

1. Abrir um pull request de `claude/evolution` para `main`. O CI roda nos três navegadores.
2. Revisar o diff (o que muda em `index.html`, `css/`, `js/`; o resto é documentação e testes).
3. Fazer o merge. Com Pages por Actions, a publicação só acontece se os testes da `main` passarem.
4. Em até 30 minutos, fazer o **teste de fumaça** (seção 3) no endereço público.
5. Anunciar como beta, com o link de relato e o formulário.

## 2. Como o progresso dos usuários é preservado

- **Formato:** o site publicado hoje grava `rota-das-redes:v1`. A versão nova lê esse dado, migra para `rota-das-redes:v2` **guardando uma cópia de segurança** e continua escrevendo o v1 como espelho. Se for preciso voltar à versão antiga, ela encontra o progresso no v1.
- **Verificado:** a versão publicada (`d26cf7a`) abriu, sem erros e com o mesmo XP, um navegador com dados gravados pela versão nova (incluindo a Central), e a volta para a versão nova manteve o atendimento em andamento e o resultado do chamado (registro em `docs/evidencias/central-consolidacao.txt`). A migração e a volta atrás do armazenamento têm testes automáticos desde a Fase 1 (`persist_test.py`, `store.test.js`).
- **Não verificado:** XP ganho na versão antiga **depois** de usar a nova e antes de voltar a ela. O espelho v1 foi feito para esse caso, mas ele não foi repetido nesta rodada.
- **Regras para qualquer versão futura:** não renomear nem apagar chaves de armazenamento existentes; campos novos sempre opcionais; nunca gravar por cima de dado ilegível sem cópia.
- **Recomendação no anúncio:** "Antes de usar a beta, se quiser, baixe seu progresso em Sobre → Meu progresso." Não é obrigatório, é tranquilidade.

## 3. Checklist de publicação (fase B)

Antes do merge:

- [ ] CI verde no último commit da branch (Node + Chromium + Firefox + WebKit).
- [ ] `node tools/roteiro-simulador.js --check` sem erros (já roda no CI pelo `roteiros.test.js`).
- [ ] Versão no site (`js/app.js`, `VERSAO`) e no `package.json` iguais à tag planejada; CHANGELOG com a data.
- [ ] Revisão do diff de `index.html`, `css/` e `js/`.
- [ ] Proteção da `main` ativa e GitHub Pages configurado (ver `github-configuracao.md`).
- [ ] Prévia conferida no celular e no computador.

Teste de fumaça no endereço público (5 a 10 minutos, janela anônima e depois navegador com progresso antigo):

- [ ] Página abre sem erro; Sobre mostra a versão nova.
- [ ] Num navegador que já tinha progresso: XP e estações iguais aos de antes.
- [ ] Trilha, Treinar (quiz e calculadora), Labs, Central (abrir um chamado, um comando, voltar à fila), PCAP (captura de exemplo), Método, Sobre.
- [ ] Central: recarregar a página no meio de um atendimento e continuar.
- [ ] Celular: menu de abas rola e a aba atual aparece.

Depois:

- [ ] Acompanhar issues por uma semana (resposta em até 3 dias úteis).
- [ ] Criar a tag da versão (ex.: `v0.5.0-beta.1`) no commit publicado.

## 4. Volta atrás (rollback)

**Quando voltar:** perda ou corrupção de progresso, tela em branco ou erro que impede o uso de uma aba, problema de privacidade, conteúdo técnico errado que induza a erro grave.

**Como voltar (do mais simples ao mais rápido):**

1. **Reverter o merge (recomendado).** No GitHub, abra o pull request do merge e use **Revert**; isso cria um novo pull request que desfaz as mudanças. Faça o merge dele. Com Pages por Actions, o site volta à versão anterior depois que os testes passarem (cerca de 5 a 10 minutos). Fica tudo registrado no histórico.
2. **Publicação pela branch (se o Pages ainda publica direto da `main`):** o mesmo revert; o site volta assim que o GitHub Pages republicar.

**Dados dos usuários na volta:** a versão anterior lê o espelho v1, então quem usou a beta mantém o progresso. O que for exclusivo da versão nova (atendimentos em andamento da Central, campo `noc`) fica guardado e reaparece se a versão nova voltar.

**Depois de voltar:** abrir issue com o ocorrido, reproduzir com teste automático, corrigir na branch, repetir o checklist.

## 5. Branch temporária a remover

Durante a investigação da falha intermitente, foi criada a branch `claude/diag-ui2-repeticoes` (repetições dos testes no CI). O ambiente de desenvolvimento não tem permissão para apagar branches no GitHub. Ela pode ser apagada por você: **Code → Branches → ícone de lixeira ao lado de `claude/diag-ui2-repeticoes`**. Ela não afeta a `main` nem a `claude/evolution`.
