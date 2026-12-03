# Infraestrutura: arquitetura, ambientes e checklists de endurecimento

Documento de planejamento. **Nada aqui foi executado** nos painéis: Cloudflare, Registro.br, DNS, GitHub e contas
são configurados só pelo mantenedor. Onde houver "validar", a validação precisa de evidência (comando e saída),
nunca de suposição.

## Arquitetura

```mermaid
flowchart LR
  subgraph Navegador da pessoa
    P[Página estática<br/>HTML, CSS, JS, fontes]
    L[(localStorage<br/>progresso e preferências)]
    P <--> L
  end
  subgraph Cloudflare Pages
    B[Projeto beta<br/>rota-das-redes-beta.pages.dev<br/>noindex]
    O[Projeto produção<br/>domínio oficial, quando validado]
  end
  R[(Repositório GitHub<br/>código e testes)] -->|pacote gerado por tools/empacotar.js<br/>enviado à mão pelo mantenedor| B
  R -->|idem, pacote de produção| O
  B --> P
  O --> P
  P -.->|só se a pessoa clicar| F[Google Forms<br/>opinião da beta]
  P -.->|só se a pessoa clicar| G[GitHub Issues<br/>relato de erro]
```

Não há backend, banco de dados, Workers, D1 nem R2 nesta versão.

## Ambientes

| Ambiente | Endereço | Indexação | Configuração | Estado em 02/12/2026 |
|---|---|---|---|---|
| Desenvolvimento | `http://127.0.0.1:<porta>` (repositório) | não se aplica | `js/config.js` do repositório | em uso |
| Beta | `https://rota-das-redes-beta.pages.dev` | `noindex` (meta e cabeçalho) | `node tools/empacotar.js beta --url https://rota-das-redes-beta.pages.dev` | publicada com 0.5.0-rc.2 (idêntica ao pacote, 27/27 arquivos) |
| Produção | domínio oficial | indexável, com canonical e sitemap quando houver `--url` | `node tools/empacotar.js producao --url https://<domínio>` | **não publicada; domínio não validado** |
| GitHub Pages original | `main` (`d26cf7a`) | — | — | preservado, intocado |

## Checklist: domínio e DNS (Registro.br e Cloudflare)

- [ ] No Registro.br, trocar os servidores DNS para os dois nomes indicados pelo Cloudflare para a zona.
- [ ] Conferir a delegação direto no `.br`: `dig +norec NS rotadasredes.com.br @a.dns.br` deve listar os nomes do Cloudflare. (Em 02/12/2026 ainda listava `a.auto.dns.br` e `b.auto.dns.br`.)
- [ ] Zona ativa no Cloudflare (status "Active").
- [ ] Ligar o domínio personalizado ao projeto do Cloudflare Pages pela tela do Pages (cria os registros certos).
- [ ] `dig A rotadasredes.com.br`, `dig AAAA ...`, `dig CNAME www...` respondem.
- [ ] Registro CAA (opcional) restringindo emissores de certificado aos usados pelo Cloudflare.
- [ ] Nada de registros "curinga" (`*`) sem necessidade.

## Checklist: HTTPS

- [ ] `curl -sSI https://rotadasredes.com.br/` responde 200 com certificado válido (emissor, validade, nomes).
- [ ] O mesmo para `https://www.rotadasredes.com.br/` (redirecionando para o nome canônico) e para qualquer subdomínio em uso.
- [ ] "Always Use HTTPS" ligado; `http://` redireciona para `https://`.
- [ ] SSL/TLS em modo compatível com Pages (o Pages já serve HTTPS).
- [ ] **HSTS só depois** de todos os itens acima, começando com `max-age` curto (ex.: 300), sem `includeSubDomains` e sem `preload`. Subir aos poucos. `includeSubDomains`/`preload` só com todos os subdomínios atuais e futuros garantidamente em HTTPS — o preload é difícil de desfazer.

## Checklist: DNSSEC

- [ ] Ativar DNSSEC no Cloudflare (gera o DS).
- [ ] Cadastrar o DS no Registro.br.
- [ ] Conferir: `dig +norec DS rotadasredes.com.br @a.dns.br` retorna o DS; `dig +dnssec rotadasredes.com.br` mostra RRSIG; um validador externo (ex.: DNSViz) sem erros.
- [ ] Antes de trocar de provedor DNS no futuro: remover o DS primeiro, esperar o TTL, depois trocar.

## Checklist: Cloudflare (conta e zona)

- [ ] 2FA na conta (chave de segurança ou app; evitar SMS); e-mail da conta com 2FA também.
- [ ] Membros com o menor papel necessário; sem tokens de API antigos ou com escopo amplo.
- [ ] WAF/regras gerenciadas: avaliar o que o plano gratuito oferece; o site é estático e sem formulários próprios, então o ganho principal é contra abuso de banda. **Não declarar WAF ativo sem evidência no painel.**
- [ ] Bot Fight Mode: avaliar impacto em leitores de tela e em quem usa VPN antes de ligar.
- [ ] Projeto Pages: implantações de pré-visualização desativadas ou protegidas se não forem usadas; conferir que o pacote publicado tem `_headers` e `security.txt`.
- [ ] Depois de publicar: `curl -sSI` e conferir CSP, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag` (só na beta).

## Checklist: GitHub

- [ ] Ativar *Private vulnerability reporting* (hoje desativado).
- [ ] Proteger a `main`: pull request obrigatório, aprovação do mantenedor, checks "Testes" obrigatórios, sem push forçado, sem apagar.
- [ ] Ativar Dependabot alerts e secret scanning (com push protection) se disponíveis para o repositório.
- [ ] Workflows com `permissions: contents: read` por padrão (já é o caso em `test.yml`); `deploy.yml` só roda a partir da `main` e continua inativo até o mantenedor ativá-lo.
- [ ] Apagar a branch temporária `claude/diag-ui2-repeticoes`.
- [ ] Revisar quem tem acesso de escrita; 2FA obrigatório na conta.

## Checklist: contas pessoais ligadas ao projeto

- [ ] Registro.br, Cloudflare, GitHub, Google (formulário) e e-mail principal com 2FA e senhas únicas (gerenciador de senhas).
- [ ] Códigos de recuperação guardados fora do computador do dia a dia.
- [ ] Revisar sessões abertas e aplicativos autorizados (OAuth) uma vez por trimestre.
- [ ] Nunca colar tokens, senhas ou chaves em issues, chats ou prompts.

## Rotina depois de publicar uma versão

1. `curl -sSI` na raiz e em `/.well-known/security.txt`; conferir cabeçalhos.
2. Comparar os arquivos publicados com o manifesto `dist/<pacote>.sha256` (o workflow temporário de diagnóstico fez isso para a rc.2).
3. Abrir a página nos três navegadores e conferir o console (sem violações de CSP).
