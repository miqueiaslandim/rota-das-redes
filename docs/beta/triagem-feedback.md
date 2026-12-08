# Triagem dos feedbacks da beta

Objetivo: transformar respostas soltas em decisões. Cada relato vira **um ou mais itens** numa planilha
única de triagem (modelo: a planilha "Rota das Redes: triagem da beta", com as abas abaixo).

## De onde chegam

| Canal | Onde ler | O que copiar para a triagem |
|---|---|---|
| Formulário oficial | Planilha de respostas do Google Forms | Copie as linhas (colunas A a I) para a aba **Respostas**; as perguntas 6 e 8 (e um "Outro" na 7) que trouxerem erro, dificuldade ou sugestão viram itens no **Registro** |
| GitHub | Issues com título `[Beta]` | Resumo + link da issue |
| Café com Redes / LinkedIn | Mensagens e comentários | Só o resumo, **sem nome nem @** da pessoa |
| Central de Operações | Relatos do botão "Reportar problema" (chegam por um dos canais acima) | Chamado, comando, o que aconteceu |

## Classificação

**Tipo**

| Tipo | Quando usar |
|---|---|
| Erro técnico | Algo não funciona como deveria (tela, botão, simulador, progresso) |
| Conteúdo incorreto | Informação técnica errada ou desatualizada (comando, saída, explicação, link) |
| Dificuldade de uso | A pessoa não achou ou não entendeu como usar algo da interface |
| Dificuldade de aprendizagem | Entendeu a interface, mas não o conteúdo (incidente, conceito, evidência) |
| Sugestão | Ideia nova ou mudança desejada |
| Valor percebido | O que a pessoa gostou ou a faria voltar (ajuda a decidir o que **não** mexer) |

**Gravidade** (para Erro técnico e Conteúdo incorreto; nos demais tipos, use "–")

| Gravidade | Critério | Resposta |
|---|---|---|
| S1 crítico | Perda ou corrupção de progresso, tela em branco, aba inutilizável, problema de privacidade, conteúdo que ensina algo perigoso em rede de produção | Reproduzir no mesmo dia; corrigir em até 48 h ou voltar atrás (`disponibilizar-beta.md`) |
| S2 alto | Função falha, mas há contorno; resultado inconsistente num incidente da Central; erro de conteúdo comum | Entra na próxima atualização da beta |
| S3 baixo | Visual, texto, detalhe | Lista para depois da beta |

**Área:** Trilha · Treinar · Labs · Central · PCAP · Comandos/Recursos · Método · Sobre/Progresso · Geral.

**Status:** Novo → Em análise → Aceito → Corrigido na branch → Publicado na beta. Saídas: Duplicado (some 1 na
**Frequência** do item original) · Não será feito (com motivo) · Depois da beta.

## Regras desta fase

- A beta não recebe funcionalidades novas. Sugestões aceitas vão para **Depois da beta** e para o `ROADMAP.md`.
- Na beta entram só correções (S1, S2) e esclarecimentos de texto que resolvam dificuldades repetidas.
- Um item só é "Corrigido" com teste automático ou reprodução registrada; "Publicado na beta" só depois da conferência pós-envio.
- Frequência importa mais que intensidade: três pessoas travando no mesmo ponto valem mais que uma reclamação forte.

## Rotina

- **Primeiros 3 dias:** 15 minutos por dia. Depois, duas vezes por semana.
- Para cada relato novo: dividir em itens, classificar, procurar duplicado, reproduzir S1/S2, abrir issue para S1/S2 aceitos.
- **Semanal:** olhar a aba **Resumo**, escolher no máximo 5 correções para a próxima atualização e responder no grupo o que mudou.

## Respostas e compreensão (impacto educacional)

A aba **Respostas** tem as colunas na mesma ordem da planilha do Google Forms (carimbo de data/hora e P1 a P8).
Copie as linhas de lá e cole em `Respostas!A2`. A única coluna a preencher à mão é a **J, nível da P4**
(2, 1, 0 ou "não respondeu", critério em `formulario-beta.md`). A aba **Resumo** calcula sozinha: perfis (P1),
funcionalidades usadas (P2), contribuição percebida (P3), nível da P4 cruzado com a P3, facilidade (P5) e prioridades (P7).

- **Nível 2 na P4** é a melhor evidência disponível de que a pessoa investigou e entendeu; P3 e P5 são percepção.
- Compare P3 com P4: contribuição alta com nível 0 indica sensação de aprendizado sem compreensão.
- Estes dados são de quem quis responder (amostra voluntária). Não generalize para todos os usuários.
  Medição mais forte (pré e pós-teste) continua em `avaliacao-educacional.md`.

## Etiquetas no GitHub (opcional)

Para separar as issues da beta, crie as etiquetas uma vez (no terminal, com o `gh` autenticado):

```bash
gh label create beta --color 6E7781 --description "Relato da beta 0.5.0-rc.1"
gh label create S1 --color B60205 --description "Crítico: perda de dados, tela em branco, privacidade"
gh label create S2 --color D93F0B --description "Alto: falha com contorno"
gh label create S3 --color FBCA04 --description "Baixo: visual, texto"
gh label create conteudo --color 1D76DB --description "Conteúdo técnico incorreto ou desatualizado"
gh label create usabilidade --color 5319E7 --description "Dificuldade de uso"
```

Quem relata sem permissão no repositório não consegue pôr etiquetas: você classifica na triagem.

## Privacidade

- A planilha de triagem não guarda nomes, e-mails nem @. O formulário não os coleta.
- Se alguém colar dado real de empresa (IP, configuração, cliente), apague o trecho da triagem e da planilha de respostas.
- Ao fim da beta, guarde só os números agregados e os itens; apague as respostas brutas quando não forem mais necessárias.
