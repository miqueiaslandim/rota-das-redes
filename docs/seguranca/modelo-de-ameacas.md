# Modelo de ameaças — Rota das Redes 0.6

Escopo: site estático (HTML, CSS, JS) servido pelo Cloudflare Pages ou GitHub Pages, com todo o processamento no
navegador; repositório GitHub; contas administrativas (GitHub, Cloudflare, Registro.br). O backend de certificação
é só planejamento (ver `docs/v0.6/estudos/`).

## Ativos

| Ativo | Por que importa |
|---|---|
| Código e conteúdo publicados | Integridade do que estudantes aprendem; reputação |
| Domínio `rotadasredes.com.br` e DNS | Quem controla o domínio controla o site |
| Contas GitHub, Cloudflare, Registro.br | Caminho para trocar o código ou o DNS |
| Progresso local do estudante | Valor pessoal; não é segredo, mas não deve vazar nem se perder |
| Nome digitado para documentos | Dado pessoal; não deve sair da memória |
| Arquivos PCAP abertos | Podem conter dados sensíveis do estudante ou da empresa |
| Comentários técnicos e prompts | Podem conter dados corporativos se o estudante errar |
| Conquistas RDR | Reputação: não podem parecer credenciais |

## Fronteiras de confiança

1. Internet → navegador: o site chega pela hospedagem. Ameaça: código alterado no caminho ou na origem.
2. Estudante → aplicação: entradas na CLI, comentários, campos do gerador, nome, arquivos (PCAP, backup JSON).
   Tudo é **não confiável**, inclusive porque o próprio estudante controla o navegador.
3. Aplicação → armazenamento local: o que é lido de volta pode ter sido editado à mão.
4. Aplicação → sites externos: só links abertos pelo estudante (cursos, formulário, IAs). Nenhum envio automático.
5. Mantenedor → GitHub/Cloudflare/Registro.br: contas com poder de publicação.

## Agentes

Estudante legítimo; estudante que quer badge sem cumprir critérios (com DevTools, backup editado, scripts);
terceiro que tenta induzir o estudante a abrir arquivo hostil (PCAP/backup) ou link malicioso; atacante de conta
administrativa (phishing, token vazado); atacante de cadeia de suprimentos (dependência de desenvolvimento, Action).

## STRIDE aplicado

| Ameaça | Onde | Risco | Controle | Residual |
|---|---|---|---|---|
| **S**poofing: página falsa usando a marca | Domínio, redes sociais | Médio | Domínio próprio, HTTPS, links oficiais em Sobre | Phishing externo não é controlável pelo site |
| **S**poofing: documento local apresentado como certificado | Conquistas | Alto (reputação) | Sem "Certified"; aviso fixo; PDF desligado; sem QR de verificação falsa | Qualquer imagem pode ser editada fora do site |
| **T**ampering: progresso, XP e conquistas editados | localStorage, backup | Alto (integridade acadêmica) | Elegibilidade recalculada das atividades; backup validado; nada é chamado de credencial | **Inerente**: o estudante controla o navegador |
| **T**ampering: código publicado alterado | GitHub, Pages | Alto | Proteção da main, revisão, MFA, Actions com permissão mínima | Depende da higiene das contas |
| **R**epudiation | — | Baixo | Não há transações entre partes | — |
| **I**nformation disclosure: nome, PCAP, comentários enviados a terceiros | Toda a aplicação | Alto se ocorresse | Nenhuma API de rede no código; testes offline instrumentados; CSP `connect-src 'none'` | Extensões do navegador e o sistema operacional |
| **I**nformation disclosure: fontes externas revelam IP | Google Fonts | Baixo | Fontes servidas localmente | Hospedagem vê dados técnicos de acesso |
| **D**oS: PCAP ou backup hostil trava a aba | Analisador, importação | Médio | Tetos de tamanho e estruturas; erro tratado sem perder progresso | Arquivos muito grandes ainda consomem CPU no navegador do próprio estudante |
| **D**oS: ReDoS em entradas | CLI, gerador, comentários | Baixo | Regex revisadas; entradas com limite de tamanho | — |
| **E**levation: XSS por dado não confiável | Todo DOM | Alto se ocorresse | Sem `innerHTML`; `h()`/`textContent`; CSP sem `unsafe-inline`/`unsafe-eval` em scripts | Novos usos de HTML dinâmico exigem revisão |
| **E**levation: conta administrativa comprometida | GitHub, Cloudflare, Registro.br | Alto | MFA/passkeys, códigos de recuperação, menor privilégio, alertas | Depende do mantenedor |

## Fora de escopo nesta versão

Autenticação, contas de estudante, servidor, banco de dados, pagamentos, verificação de identidade. Ameaças
desses componentes estão no estudo do backend futuro.
