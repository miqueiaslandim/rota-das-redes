# Verificação antes da divulgação (beta 0.5.0-rc.1)

Data: 01/12/2026. Commit verificado: `98187c1` (branch `claude/evolution`). A `main` continua em `d26cf7a`.

## Links externos

Todos os endereços de `index.html` e `js/*.js` (106 únicos, mais o site oficial e a página de nova issue)
foram conferidos no GitHub Actions com `tools/verificar-links.py --navegador`. Relatório completo:
[`docs/evidencias/links-beta-rc1.md`](../evidencias/links-beta-rc1.md).

| Resultado | Qtd. | Observação |
|---|---|---|
| OK | 70 | inclui os que recusam robôs mas abriram num Chromium (páginas da Cisco, Learning Network) |
| Redireciona | 32 | conferidos: mesmo conteúdo em endereço novo (RFCs para a página "info", Juniper para o portal da HPE, NetAcad reorganizado, podcasts) |
| Bloqueado | 4 | ver abaixo |
| Quebrado | **0** | eram 1 quebrado e 1 desatualizado; corrigidos em `98187c1` |

Corrigidos:
- **DlteC**: o blog (`/blog`) responde 404 em todos os caminhos; a página inicial da escola só aponta para o canal no YouTube. O item passou a apontar para o canal oficial (`youtube.com/@DLTECdobrasil`).
- **Skills for All**: foi incorporado ao NetAcad em 2024 e o endereço só redirecionava para a página inicial do NetAcad. Trocado pelo catálogo de cursos de redes do NetAcad.

Bloqueados (o site recusa verificação automática; não há indício de que estejam quebrados):
- `community.cisco.com/...native-vlan-mismatch/tac-p/3130901` (referência do incidente de VLAN nativa): desafio antirrobô também no Chromium. **Conferir à mão.**
- `linkedin.com/in/miqueias-landim-...`: o LinkedIn recusa robôs (código 999). **Conferir à mão** (é o seu perfil).
- `jeremysitlab.com/encor-files`: abriu no Chromium numa das rodadas (leva a uma página de cadastro por e-mail, como o site já avisa); na outra, desafio antirrobô.
- Matriz do CCIE (`.xlsx` da Cisco): o download funcionou (arquivo de 43.648 bytes, formato válido).

Limite: um 200 prova que a página existe, não que o conteúdo continua igual ao que foi recomendado.

## Funcionalidades essenciais

| O quê | Como foi verificado | Resultado |
|---|---|---|
| Lógica (quiz, subnetting, XP, PCAP, armazenamento, Central, roteiros) | `npm run test:node` | 15/15 arquivos |
| Interface: navegação, quiz, labs, PCAP, acessibilidade (axe), privacidade, persistência, Central, selo e seção beta | `tests/run-ui.py` no repositório, Chromium local | 11/11 arquivos |
| O **pacote** que vai para o ar (`dist/…zip`, com `noindex`) | o zip descompactado e servido; a mesma suíte de interface | 11/11 arquivos |
| Pacote com formulário configurado | `beta_test.py` com um endereço de exemplo: botão "Dar minha opinião" aparece e aponta para ele | 84/84 verificações |
| Três navegadores | GitHub Actions no commit `98187c1` (run 46687069820) | Chromium, Firefox, WebKit e Node verdes |
| Reprodutibilidade do pacote | gerado duas vezes do mesmo commit | mesmo SHA-256 |
| Versão final esconde a beta | cópia com `VERSAO = '0.5.0'` | sem selo e sem seção beta |

## O que não foi verificado (fica para você ou para a beta)

- O endereço público no Cloudflare (não existe ainda): fazer a conferência de `disponibilizar-beta.md` depois de publicar, incluindo o cabeçalho `X-Robots-Tag`.
- O formulário (não existe ainda): abrir o link numa janela anônima e enviar uma resposta de teste.
- Celulares e leitores de tela reais; colar no terminal da Central no Firefox de verdade.
- Os dois links bloqueados acima.
- Uso por pessoas reais: é o objetivo da beta.
