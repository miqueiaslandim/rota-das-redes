# Como contribuir

Obrigado por ajudar. O projeto é gratuito, aberto e feito para a comunidade brasileira de redes.

## Antes de começar

- Abra uma issue descrevendo o problema ou a ideia. Para conteúdo (pergunta de quiz, link, laboratório), cite a fonte oficial.
- Mudanças pequenas e testáveis são revisadas mais rápido do que mudanças grandes.

## Regras do projeto

1. **Sem build e sem dependências em runtime.** HTML, CSS e JavaScript puro.
2. **Nada de rede.** O site não envia dados a ninguém (veja `SECURITY.md`).
3. **Dados sintéticos.** Nunca use captura, configuração ou topologia real de empresa.
4. **Evidência antes de conclusão.** No analisador de PCAP, separe o que foi observado do que é hipótese e não culpe um equipamento sem prova.
5. **Conteúdo técnico com fonte.** RFC, documentação oficial do fabricante ou comportamento reproduzível em laboratório.
6. **Acessibilidade e português do Brasil.**

## Fluxo

```bash
git checkout -b minha-mudanca
npm ci && npm run test:node
python3 tests/run-ui.py        # veja TESTING.md para preparar o servidor
```

Abra o pull request com: o que mudou, como foi testado e limitações. Se corrigir um bug, adicione um teste que falhava antes. O CI precisa ficar verde.

Veja `ARCHITECTURE.md` para a organização do código e `ROADMAP.md` para o que está planejado.
