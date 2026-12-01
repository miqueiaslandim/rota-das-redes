# Configurações no GitHub que dependem de você

Passo a passo para as configurações que só o dono do repositório pode fazer. Os nomes de menu seguem a documentação do GitHub consultada em 01/12/2026; o GitHub muda a interface de tempos em tempos, então, se um nome não bater, procure pelo item equivalente. Os links das fontes estão no fim.

Ordem sugerida: **1 → 2 → 3 → 4**. Os itens 1 e 2 podem ser feitos agora, sem efeito no site publicado. O item 3 muda a forma de publicar e deve ser feito junto com o primeiro merge da beta aberta.

## 1. Relato privado de vulnerabilidades

Permite que alguém avise sobre uma falha de segurança sem abrir uma issue pública (o `SECURITY.md` do projeto já aponta para isso).

1. No repositório, clique em **Settings**.
2. Na barra lateral, na seção de segurança (**Security**, em algumas versões **Security and quality**), clique em **Advanced Security**.
3. Ao lado de **Private vulnerability reporting**, clique em **Enable**.
4. Para receber os avisos: deixe o repositório como **Watch** (todas as atividades ou ao menos alertas de segurança) e confira as notificações em https://github.com/settings/notifications.

Depois de ativado, aparece o botão **Report a vulnerability** na página de avisos de segurança do repositório.

## 2. GitHub Actions (testes)

O workflow `Testes` já existe e roda em todo push para `main` e `claude/**` e em pull requests.

1. **Settings → Actions → General.**
2. Em **Actions permissions**, deixe permitido rodar actions (as usadas são da própria GitHub: `actions/checkout`, `actions/setup-node`, `actions/setup-python`, `actions/upload-artifact`, `actions/upload-pages-artifact`, `actions/deploy-pages`). Se quiser restringir, permita só as actions criadas pela GitHub.
3. Em **Workflow permissions**, mantenha a permissão de **leitura** do conteúdo do repositório como padrão. Os workflows do projeto já declaram as permissões de que precisam.
4. Em **Fork pull request workflows**, mantenha a exigência de aprovação para colaboradores de primeira viagem (é o padrão), para que um pull request de fora não rode workflows sem você ver.
5. Aviso conhecido: o GitHub avisa que `actions/checkout@v4`, `setup-node@v4` e `setup-python@v5` usam Node.js 20, que está sendo substituído; hoje eles rodam forçados em Node 24. Quando saírem versões novas dessas actions, atualize (pendência registrada no ROADMAP).

## 3. Proteção da `main` (ruleset)

Rulesets estão disponíveis para repositórios públicos no plano gratuito.

1. **Settings → Rules → Rulesets → New ruleset → New branch ruleset.**
2. **Ruleset name:** `main protegida`. **Enforcement status:** **Active**.
3. **Target branches:** **Add target → Include default branch** (a `main`).
4. **Bypass list:** deixe vazia, ou adicione só você como administrador, para emergências (cada uso fica registrado).
5. Marque as regras:
   - **Restrict deletions** (ninguém apaga a `main`).
   - **Block force pushes** (ninguém reescreve o histórico).
   - **Require a pull request before merging** (com 0 aprovações obrigatórias, se você for o único mantenedor; o objetivo é passar sempre pelo PR e pelo CI).
   - **Require status checks to pass**, adicionando os quatro checks pelo nome exato: `Node (dados, logica, PCAP)`, `Interface (chromium)`, `Interface (firefox)` e `Interface (webkit)`. Os nomes só aparecem na busca depois de terem rodado ao menos uma vez (já rodaram).
6. **Create.**

Para conferir: tente um push direto na `main` (deve ser recusado) ou abra um pull request e veja os checks obrigatórios.

## 4. GitHub Pages publicado por Actions (só com testes verdes)

Hoje o site é publicado direto da branch `main`. O workflow `.github/workflows/deploy.yml` já está pronto para publicar **somente** depois que os testes da `main` passarem, e copia só `index.html`, `css/` e `js/` (documentação e testes não vão para o ar). Ele fica inativo até os dois ajustes abaixo.

Faça os dois **juntos**, no momento do primeiro merge da beta aberta:

1. **Settings → Pages** (seção *Code and automation*) → **Build and deployment** → **Source: GitHub Actions**. Se o GitHub sugerir modelos de workflow, ignore: o workflow já existe.
2. **Settings → Secrets and variables → Actions → aba Variables → New repository variable:** nome `PAGES_VIA_ACTIONS`, valor `true`.
3. Para publicar sem esperar um novo push: **Actions → Testes →** abra a execução mais recente da `main` → **Re-run all jobs**. Quando terminar com sucesso, o workflow **Publicar** deve rodar e publicar; confira em **Actions → Publicar**. Se ele não disparar, o próximo merge na `main` dispara (o gatilho é a conclusão do workflow Testes na `main`).
4. Em **Settings → Environments → github-pages**, confira se só a `main` pode publicar (regra de branches de implantação).

**Voltar ao modo antigo:** Settings → Pages → Source: **Deploy from a branch** → `main` / `(root)`; e apague a variável `PAGES_VIA_ACTIONS`.

## 5. Modelos de issue e rótulos

- Os modelos em `.github/ISSUE_TEMPLATE/` (erro técnico, sugestão e feedback da beta) **só aparecem para as pessoas quando estiverem na `main`**. Antes disso, use links de issue em branco ou o formulário externo.
- Crie os rótulos de triagem em **Issues → Labels → New label**: `erro-tecnico`, `conteudo`, `uso`, `sugestao`, `beta`, `central`.

## 6. Limpeza

- Apague a branch temporária `claude/diag-ui2-repeticoes` (**Code → Branches**, lixeira ao lado dela). Ela só serviu para repetir testes no CI; o ambiente de desenvolvimento não tem permissão para apagar branches.

## Fontes

- Configuring private vulnerability reporting for a repository: https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository
- Managing GitHub Actions settings for a repository: https://docs.github.com/en/enterprise-cloud@latest/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
- Creating rulesets for a repository: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository
- Available rules for rulesets: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
- Configuring a publishing source for your GitHub Pages site: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
