# Verificação antes da divulgação (beta 0.5.0-rc.2)

Data: 01/12/2026. Código verificado: commit `208aec0` (branch `claude/evolution`); os commits seguintes mudam só
documentação e ferramentas. A `main` continua em `d26cf7a`.

## Pacote

| Item | Resultado |
|---|---|
| Arquivo | `rota-das-redes-beta-0.5.0-rc.2.zip`, 28 arquivos, cerca de 280 KB |
| SHA-256 | `7ec86438fcec2eea396900d479b91c06e19ba38e545739527fbeb5ee559d0f07` |
| Reprodutível | gerado duas vezes: mesmos bytes (datas fixadas no último commit do site) |
| Conteúdo x código | `js/` e `css/` idênticos ao repositório; `index.html` difere só pela meta `robots noindex`; `_headers` existe só no pacote |
| Fica de fora | testes, documentação, ferramentas, `node_modules`, `.git` |
| Segredos e dados | nenhuma chave, token, chave privada ou e-mail. IPs públicos só como exemplos didáticos (IDs de roteador 2.2.2.2, DNS 8.8.8.8, distratores de quiz). Senha `Enable#2026` só no roteiro de laboratório |
| Formulário no pacote | o oficial (`docs.google.com/forms/...viewform`) |
| Versão anterior | `rota-das-redes-beta-0.5.0-rc.1.zip` refeito a partir do `a18c1a8`: mesmo SHA-256 da entrega anterior (`464509b6…f9c9`) |

## Testes

| O quê | Onde | Resultado |
|---|---|---|
| Lógica, incluindo o gerador nas 500 combinações (`fixacao.test.js`) | Node, local e CI | 16/16 arquivos |
| Interface completa, incluindo `metodo_test.py` e `beta_test.py` | Chromium local, no repositório | 12/12 arquivos |
| Interface completa sobre o **zip** descompactado e servido | Chromium local | 12/12 arquivos |
| Interface completa | GitHub Actions, Chromium, Firefox e WebKit (run 46706571943) | 12/12 em cada um |

Cobertos pelo `metodo_test.py`: Bundinha na Cadeira intacto (9 passos, temporizador, semana); conteúdo da Fixação
(ciclo, níveis, cuidados, referências, exemplo do autor idêntico ao enviado); campos vazios e só com espaços (erro por
campo, `aria-invalid`, foco); 100 combinações pela interface iguais ao gerador; avisos de cobertura e de IP; edição e
cópia; links das IAs sem parâmetros; **nenhuma requisição de rede e nenhuma chamada fetch/XHR/beacon** com o navegador
offline; nada do que foi digitado no armazenamento do navegador; axe sem violações (claro, escuro, vazio, com erro,
gerado); 320, 375 e 390 px sem rolagem lateral.

Pulados com aviso (não são falhas, mas não foram verificados): leitura da área de transferência no Firefox e no WebKit
(o botão responde, mas o conteúdo copiado só é lido no Chromium) e colar no terminal da Central no Firefox.

## Formulário

Lido sem login e **sem enviar resposta**: abre sem pedir conta Google, tem as 8 perguntas descritas em
`formulario-beta.md` (3 obrigatórias) e nenhum campo de e-mail. Não dá para conferir de fora a coleta de e-mail nas
configurações nem o "Ver resumo dos resultados": confira os dois no Google Forms.

## Links

117 endereços (`docs/evidencias/links-beta-rc2.md`): **nenhum quebrado**, 74 OK, 33 redirecionam para o mesmo conteúdo,
10 recusam robôs:
- 5 DOIs das referências: o DOI resolve e leva à página da editora (SAGE, Science, Taylor & Francis), que recusa robôs (o sexto DOI, da APA, abriu normalmente);
- Cisco Community (incidente de VLAN nativa), Jeremy's IT Lab (arquivos do ENCOR), Class Central e o LinkedIn do autor;
- a matriz do CCIE (`.xlsx`): o download funcionou na verificação anterior.

**Conferir à mão antes de divulgar:** o documento da Cisco Community e o seu LinkedIn.

## O que não foi verificado

- O endereço público no Cloudflare (ainda não existe): fazer a conferência de `disponibilizar-beta.md` depois de publicar.
- Os prompts gerados não foram testados numa conversa real com Gemini, ChatGPT ou Claude: o teste garante o texto, não o comportamento da IA.
- Celulares e leitores de tela reais; copiar no Safari e no Firefox de verdade.
- Uso por pessoas reais: é o objetivo da beta.

## Histórico

A verificação da rc.1 (commit `98187c1`, 106 links, 2 corrigidos) está em `docs/evidencias/links-beta-rc1.md`.
