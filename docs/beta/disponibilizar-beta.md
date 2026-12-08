# Disponibilizar a beta 0.5.0-rc.2 (sem tocar no site oficial)

Nada aqui foi publicado. A `main` e o site oficial (`https://miqueiaslandim.github.io/rota-das-redes/`)
continuam como estão. A beta vai para **outro endereço**, gratuito, aberto sem login.

## Recomendação: Cloudflare Pages, envio direto (arrastar e soltar)

| Critério | Por que atende |
|---|---|
| Gratuito, sem login para quem visita | Site estático no plano gratuito; o endereço `*.pages.dev` é público. |
| Não mexe no site oficial | Não usa o repositório nem a `main`: você envia um `.zip` pronto. |
| Progresso separado | Domínio diferente do `github.io`, então o navegador guarda o progresso da beta à parte. Ninguém perde nem mistura dados do site oficial. |
| Fora das buscas | O pacote leva `_headers` com `X-Robots-Tag: noindex` e a meta `robots noindex`. A beta não concorre com o site oficial no Google. |
| Volta atrás em segundos | Cada envio vira uma implantação; dá para voltar a uma anterior pelo painel. |

Por que não um segundo repositório no GitHub Pages: ele ficaria em `miqueiaslandim.github.io/...`, o **mesmo
domínio** do site oficial, e o progresso dos dois se misturaria no navegador. Só use se não houver alternativa.

## Passo a passo (cerca de 10 minutos, uma vez)

1. **Gere o pacote** (ou use o `.zip` entregue):
   ```bash
   git checkout claude/evolution
   tools/empacotar-beta.sh        # já leva o formulário oficial de js/app.js
   ```
   Saída: `dist/rota-das-redes-beta-0.5.0-rc.2.zip` (o `index.html` fica na raiz do zip) e a lista de hashes.
2. **Crie uma conta gratuita** em `dash.cloudflare.com` (e-mail e senha; confirme o e-mail). Não precisa de domínio nem de cartão.
3. No painel: **Workers & Pages > Create application > Get started > Drag and drop your files**.
   (Os nomes dos botões podem mudar; procure "Pages" e "upload"/"drag and drop".)
4. **Nome do projeto:** `rota-das-redes-beta`. O endereço será `https://rota-das-redes-beta.pages.dev`
   se o nome estiver livre; **o endereço definitivo é o que o painel mostrar** ao final.
5. **Arraste o `.zip`** para a área de envio e confirme (**Deploy site** / **Save and Deploy**).
6. **Não ative** Web Analytics nem outra medição no projeto (a beta não tem telemetria). **Não conecte** o Git:
   projetos de envio direto não podem migrar para Git depois, e não é necessário.

## Conferência depois de publicar (10 minutos, antes de divulgar)

Numa **janela anônima** no computador e depois no celular:

- [ ] O endereço abre sem pedir login; a página inicial aparece com o selo **beta** ao lado do nome.
- [ ] Clicar no selo leva a **Sobre > Versão beta 0.5.0-rc.2**; a linha "Versão do site" termina em "(beta)".
- [ ] **Dar minha opinião** abre o formulário oficial (sem pedir login); **Relatar um erro no GitHub** abre a página de nova issue com o texto preenchido. Não envie resposta de teste ao formulário real.
- [ ] Método: as abas **Bundinha na Cadeira** e **Fixação Ativa com IA**; na segunda, preencher o gerador, **Gerar prompt** e **Copiar prompt**.
- [ ] **Copiar dados técnicos** mostra "Copiado".
- [ ] Central: abrir um chamado, digitar `show ip interface brief`, voltar à fila. Recarregar a página e continuar o atendimento.
- [ ] PCAP: **Ver com uma captura de exemplo**.
- [ ] Treinar: responder uma questão do quiz; Sobre: **Baixar meu progresso** gera o arquivo.
- [ ] No terminal: `curl -sI https://SEU-ENDERECO.pages.dev/ | grep -i x-robots-tag` mostra `noindex`.
- [ ] O site oficial continua igual (abra-o e confira que **não** tem o selo beta).

## Atualizar a beta (correções durante o teste)

1. Corrija na branch `claude/evolution`, rode os testes, gere um pacote novo com `tools/empacotar-beta.sh`.
2. No projeto: **Create a new deployment > Production**, arraste o novo `.zip`.
3. Refaça a conferência acima (5 minutos). O progresso de quem já usa a beta continua lá: o endereço é o mesmo.

## Voltar atrás

No projeto: **Deployments**, no menu "..." da implantação boa, **Rollback to this deployment** e confirme.
A troca é imediata. O progresso dos participantes não é afetado (fica no navegador de cada um).

Se precisar reenviar a versão anterior do zero, o pacote da rc.1 é reproduzível a partir do commit `a18c1a8`
(`git checkout a18c1a8 && tools/empacotar-beta.sh`) e sai com o mesmo SHA-256:
`464509b67e1af4037581d2cdfeb884694676329698fe452729d7785668b0f9c9`.

## Encerrar a beta

Quando a versão for promovida ao site oficial (merge na `main`, com sua aprovação): mude `VERSAO` para a
versão final (ex.: `0.5.0`); o selo e a seção beta somem sozinhos. Avise na comunidade que quem quiser levar
o progresso deve usar **Sobre > Baixar meu progresso** na beta e **Restaurar de arquivo** no site oficial.
Depois de umas semanas, apague o projeto na Cloudflare ou troque o conteúdo por um aviso com o link oficial.

## Alternativas, se a Cloudflare não servir

- **Netlify** (plano gratuito, também aceita arrastar a pasta e lê o mesmo arquivo `_headers`).
- **GitHub Pages em outro repositório**: funciona, mas compartilha o progresso com o site oficial (mesmo domínio).

## Mensagem sugerida para o Café com Redes

> Pessoal, abri a beta do **Rota das Redes**: uma trilha gratuita de estudos de redes, do zero ao nível especialista,
> com treino de subnetting, labs, analisador de PCAP e uma Central de Operações com incidentes numa rede simulada.
> Link: https://SEU-ENDERECO.pages.dev (não precisa de cadastro; o progresso fica no seu navegador).
> Se puder, use uns 20 minutos (sugestão: atenda um chamado na aba Central) e responda o formulário de 3 minutos
> que está em Sobre > Versão beta. Erros e sugestões também podem vir aqui no grupo. É beta: vai ter coisa para arrumar.
