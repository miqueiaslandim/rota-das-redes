# Versão candidata à beta — 0.5.0-rc.1

Branch `claude/evolution`. A versão publicada (`main`) continua em `d26cf7a` até a sua aprovação. A versão aparece no site em **Sobre** ("Versão do site") e nos relatos de erro da Central.

O objetivo desta etapa não é construir mais: é descobrir se o que foi construído ajuda a aprender redes e a investigar problemas.

## Documentos

| Para quê | Documento |
|---|---|
| Resultado dos testes desta versão (automáticos, exploratórios, CI) | [relatorio-testes-rc1.md](relatorio-testes-rc1.md) |
| O que bloqueia e o que não bloqueia a beta | [pendencias.md](pendencias.md) |
| Publicar com segurança, teste de fumaça e volta atrás | [publicacao-e-rollback.md](publicacao-e-rollback.md) |
| Configurações do GitHub que dependem de você | [github-configuracao.md](github-configuracao.md) |
| Validar os incidentes em CML, EVE-NG ou GNS3 | [validacao-simuladores.md](validacao-simuladores.md) e os roteiros em [`docs/roteiros/`](../roteiros/README.md) |
| Avaliação educacional com usuários (moderador) | [avaliacao-educacional.md](avaliacao-educacional.md) |
| Instrumentos: pré/pós-teste, transferência, ficha, gabarito | [`instrumentos/`](instrumentos/) |
| Roteiro para quem vai testar | [roteiro-participante.md](roteiro-participante.md) |
| **Colocar a beta no ar** (endereço separado, conferência, atualização, volta atrás) | [disponibilizar-beta.md](disponibilizar-beta.md) |
| Formulário oficial da beta (8 perguntas, ~3 min): estrutura conferida e como ler a P4 | [formulario-beta.md](formulario-beta.md) |
| Organizar e classificar o que chegar | [triagem-feedback.md](triagem-feedback.md) |
| Links e funcionalidades conferidos antes de divulgar | [verificacao-pre-divulgacao.md](verificacao-pre-divulgacao.md) |
| Formulário longo (sessões guiadas) | [formulario-feedback.md](formulario-feedback.md) e o modelo de issue "Feedback da beta" |

## O que mudou em relação à consolidação (`7957b4e`)

Correções de defeitos achados nos testes exploratórios, sem funcionalidades novas: barra de abas no celular, cronômetro do Método, campos de IPv6, colar várias linhas no terminal, ordem de títulos em Recursos; versão visível; menção à Central na página inicial. Detalhes no [CHANGELOG](../../CHANGELOG.md).

## Como rodar localmente

```bash
git checkout claude/evolution
python3 -m http.server 8000      # abra http://localhost:8000
npm run test:node                # testes de lógica
python3 tests/run-ui.py          # testes de interface (Playwright)
```
