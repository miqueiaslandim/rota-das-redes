# Validação dos incidentes em CML, EVE-NG ou GNS3

Guia operacional para quem vai conferir, num simulador com imagens Cisco reais, se os três incidentes da Central se comportam como no IOS. Os passos detalhados (configurações, comandos e o que conferir em cada um) estão nos roteiros gerados em [`docs/roteiros/`](../roteiros/README.md). Este guia explica **como montar o laboratório em cada simulador, o que registrar e quando um incidente pode ser considerado validado**.

> Até aqui nenhuma afirmação foi confirmada em IOS real. Nada neste guia deve ser lido como resultado: ele descreve o procedimento.

## 1. Escolha da plataforma

| Simulador | Imagens recomendadas | Observações |
|---|---|---|
| Cisco Modeling Labs (CML) completo | IOSv (roteador) e IOSv L2 (switch), mais um nó Linux (Alpine ou Ubuntu) | É a combinação para a qual os roteiros foram escritos (IOS clássico 15.x). |
| CML-Free | IOL (roteador) e IOL-L2 (switch), mais Alpine | Gratuito, mas roda no máximo 5 nós ao mesmo tempo e o pacote de imagens do CML-Free traz IOL, IOL-L2 e ASAv, não IOSv. IOL e IOL-L2 rodam IOS XE 17.x e usam interfaces `Ethernet0/x`. Veja as seções 3 e 4. |
| EVE-NG ou GNS3 | vIOS e vIOS-L2 (as mesmas imagens do CML), ou IOL | As imagens Cisco não vêm com esses simuladores: use imagens que você tenha direito de usar. |

Fontes: a página do CML-Free informa o limite de 5 nós simultâneos e que o pacote de imagens do CML-Free inclui IOL, IOL-L2 e ASAv; a tabela de plataformas de referência do CML lista IOSv (IOS clássico 15.9) e IOSv L2; o CML 2.7 passou a incluir IOL e IOL-L2 com IOS XE 17. Os links estão no fim deste guia.

**Registre sempre a imagem exata** (`show version`, primeira linha), porque o comportamento e o formato das saídas mudam entre IOS clássico e IOS XE.

## 2. Montagem do laboratório (vale para os três simuladores)

1. Abra o roteiro do incidente (`docs/roteiros/inc-*.md`) e crie os nós da seção 1 com os nomes da coluna "Nó no laboratório".
2. Ligue as interfaces exatamente como na seção 2. Se a sua imagem usa outros nomes de interface, monte uma tabela de troca antes de começar e use-a em todas as configurações e comandos.
3. Aplique as configurações da seção 3 em cada equipamento (modo `configure terminal`, colar o bloco, `end`). Configure os hosts Linux com os comandos `ip` da mesma seção.
4. Espere o tempo da seção 4 ("Antes de começar"). O simulador da Central começa com horas de histórico; o laboratório começa do zero.
5. Antes do passo 1, rode `show version` em um roteador e em um switch e anote a versão.

### CML

- Nós: **IOSv**, **IOSv L2** e **Alpine** (ou Ubuntu). No CML, o login padrão do Alpine é `cisco` / `cisco`.
- Interfaces: o CML cria as portas na ordem da imagem; confira se `GigabitEthernet0/0` do nó é a porta ligada no desenho.
- Console: clique no nó e abra o console; para colar blocos longos, cole em partes pequenas.
- Configuração inicial: dá para colar a configuração do roteiro no campo de configuração do nó antes de iniciá-lo, mas aplique pelo console se preferir ver as mensagens.

### CML-Free (limite de 5 nós)

- Incidente 1 (5 nós) e incidente 3 (4 nós) cabem inteiros.
- Incidente 2 (8 nós) não cabe. Faça em **duas rodadas**:
  - Rodada A, 2º andar (passos 1, 3 a 6 e 8 a 13): SW-CORE, SW-ANDAR2, PC-FIN-2A, PC-ADM-2A e SRV-FATURA.
  - Rodada B, 1º andar e ruído (passos 2 e 7): SW-CORE, SW-ANDAR1, PC-FIN-1A e SRV-FATURA.
  - No modelo de resultado, marque os passos da rodada que não incluía o equipamento como "não testado nesta rodada".
- Com IOL e IOL-L2, troque `GigabitEthernet0/N` por `Ethernet0/N` (e, no switch de acesso, `FastEthernet0/1` e `0/2` por portas `Ethernet` livres). Anote a troca no resultado.

### EVE-NG

- Adicione os nós vIOS e vIOS-L2 (ou IOL) e um nó Linux. Ligue as interfaces pelo desenho; o EVE-NG mostra o nome da porta ao criar a ligação.
- Console por telnet ou pelo console HTML5. Inicie todos os nós e espere o boot completo antes de colar configurações.
- Para hosts, qualquer imagem Linux com `iproute2` serve; o nome da interface pode não ser `eth0` (confira com `ip link`).

### GNS3

- Importe os *appliances* de IOSv e IOSvL2 (ou IOL) com as suas imagens. Para hosts, um contêiner Linux leve com `iproute2` resolve; o VPCS não serve, porque os roteiros usam comandos Linux.
- Ligue as portas pelo desenho e abra o console de cada nó.

## 3. Diferenças esperadas que não contam como erro

- Contadores, tempos, números de versão de tabela, endereços MAC e *holdtime* do CDP.
- Linhas padrão da plataforma em `show running-config` (`duplex auto`, `speed auto`, `media-type`, `no ip http server`…).
- Nomes de interface diferentes (anote a tabela de troca).
- No IOS real aparecem mensagens que o simulador não gera, como as do spanning tree no tronco com native VLAN divergente (incidente 2). Anote, mas a conclusão do incidente não muda.
- Em IOS XE 17 (IOL), formatos de saída podem mudar em detalhes. Compare o comportamento, não o layout.

## 4. O que conta como divergência (registrar sempre)

- Um estado diferente do previsto: por exemplo, a vizinhança OSPF chegar a FULL com IP MTU diferente, a VLAN 20 passar pelo tronco sem estar na lista permitida, a rota BGP ser instalada com o next hop inacessível.
- A correção do roteiro não resolver, ou outra mudança (não prevista) resolver.
- Um comando do roteiro dar erro de sintaxe na imagem (por exemplo, `switchport trunk encapsulation dot1q` numa imagem que só aceita 802.1Q). Diga qual imagem.
- Uma mensagem de log central do incidente não aparecer (por exemplo, "Too many retransmissions"), ou aparecer em outro estado.

## 5. Como registrar e enviar

1. Copie [`docs/roteiros/MODELO-RESULTADO.md`](../roteiros/MODELO-RESULTADO.md) e preencha, passo a passo, **OK**, **Diferente** ou **Não testado**.
2. Para cada "Diferente", cole a saída real (sem dados de empresas reais) e diga qual imagem e versão.
3. Envie como issue no GitHub (modelo "Erro técnico na simulação") ou por outro canal combinado com o mantenedor.

## 6. Quando um incidente pode ser marcado como validado

Proposta de critério (decisão do mantenedor):

- Todos os passos das fases **Sintoma**, **Causa**, **Correção** e **Verificação** do roteiro marcados como OK em **pelo menos uma imagem de IOS clássico (IOSv/IOSv L2)**, com as saídas reais guardadas.
- Divergências de formato registradas e classificadas (aceita / corrigir no simulador).
- Se a rodada for só em IOS XE (IOL), registrar como "validado em IOS XE 17.x"; não generalizar para o IOS clássico.

Só depois disso a tabela de [`docs/central-validacao-tecnica.md`](../central-validacao-tecnica.md) pode trocar o nível de um item para "confirmado em laboratório", com a referência ao resultado.

## Fontes

- Cisco Modeling Labs — CML-Free (limite de nós e imagens incluídas): https://developer.cisco.com/docs/modeling-labs/2-8/cml-free/ e https://developer.cisco.com/docs/modeling-labs/2-9/cml-free/
- Cisco Modeling Labs — Reference Platforms and Images: https://developer.cisco.com/docs/modeling-labs/reference-platforms-and-images/
- Cisco Modeling Labs — CML 2.7 Release Notes (IOL e IOL-L2 com IOS XE): https://developer.cisco.com/docs/modeling-labs/2-7/cml-release-notes/
- Cisco Modeling Labs — FAQ (login padrão dos nós Linux): https://developer.cisco.com/docs/modeling-labs/faq/
- Cisco Modeling Labs — IOL-L2 (nomes de interface `Ethernet0/x`): https://developer.cisco.com/docs/modeling-labs/iol-l2/
