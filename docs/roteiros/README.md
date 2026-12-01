# Roteiros de validação em simulador

Estes roteiros servem para conferir, num simulador com imagens Cisco reais, se os três incidentes da Central de Operações se comportam como no IOS. Eles não fazem parte do site: são material de validação para quem revisa o conteúdo técnico (professores, analistas, colaboradores).

| Incidente | Roteiro | Nós | Imagens |
|---|---|---|---|
| 1. Filial Recife sem acesso ao ERP (OSPF) | [inc-ospf-filial.md](inc-ospf-filial.md) | 5 | 3 × IOSv, 2 × Linux |
| 2. Financeiro do 2º andar sem faturamento (VLAN / tronco) | [inc-vlan-andar2.md](inc-vlan-andar2.md) | 8 | 3 × IOSvL2, 5 × Linux |
| 3. Usuários sem acesso ao parceiro (BGP) | [inc-bgp-parceiro.md](inc-bgp-parceiro.md) | 4 | 3 × IOSv, 1 × Linux |

Para registrar o resultado: [MODELO-RESULTADO.md](MODELO-RESULTADO.md).

## Como os roteiros são feitos

Os arquivos `inc-*.md` e `MODELO-RESULTADO.md` são gerados por `node tools/roteiro-simulador.js` a partir das mesmas configurações que o simulador da Central carrega (`js/sim-incidents.js`). Para cada passo, o gerador roda o comando no simulador da Central, guarda a saída no roteiro e confere automaticamente o critério "O que conferir". Se uma mudança no simulador quebrar uma promessa do roteiro, a geração falha, e o teste `tests/node/roteiros.test.js` também (ele roda em todo push, no CI).

Para atualizar depois de mudar o simulador ou um roteiro:

```sh
node tools/roteiro-simulador.js          # reescreve docs/roteiros/*.md
node tools/roteiro-simulador.js --check  # só confere; sai com erro se algo estiver desatualizado
```

Não edite os arquivos gerados à mão. Este README é escrito à mão.

## Requisitos

- **Simulador:** Cisco Modeling Labs (CML), EVE-NG ou GNS3. O roteiro não depende de recursos específicos de nenhum deles.
- **Roteadores:** IOSv 15.x (no CML, nó `iosv`).
- **Switches:** IOSvL2 15.x (no CML, nó `iosvl2`). IOSvL2 não tem portas FastEthernet: o roteiro 2 traz a tabela de troca de nomes.
- **Hosts:** qualquer Linux com `iproute2` e `ping`/`traceroute` (Alpine, Ubuntu, contêineres de rede). Os comandos usam `eth0`; ajuste se a imagem nomear a interface de outro jeito.
- **Licença:** o incidente 2 tem 8 nós. Se a sua edição limita o número de nós, omita os hosts marcados como opcionais e registre os passos que dependem deles como "não testado".

As imagens Cisco não são distribuídas por este projeto; use as do seu simulador, com licença válida.

## Dicas para o laboratório

- Em sessões de console, `logging synchronous` (em `line con 0`) evita que mensagens de log cortem o que você digita, e `no ip domain-lookup` evita a espera quando um comando é digitado errado. São conforto de laboratório e não fazem parte do cenário.
- Antes de comparar estados, espere o tempo indicado em "Antes de começar": o simulador da Central começa com horas ou dias de histórico, o laboratório começa do zero.
- Compare o comportamento (estados, rotas presentes ou ausentes, mensagens), não números: contadores, tempos, versões de tabela e endereços MAC sempre serão diferentes.

## O que já foi e o que ainda não foi validado

- Os pontos de verificação foram escritos a partir da documentação pública da Cisco e de RFCs (fontes em `docs/central-validacao-tecnica.md`) e são conferidos automaticamente contra o simulador da Central.
- **Ainda não houve uma rodada completa em IOS real.** Até ela acontecer, o comportamento da Central é "fundamentado em documentação", não "confirmado em laboratório". O checklist da versão beta (`docs/checklist-beta.md`) trata essa rodada como pendência.
- Quem rodar um roteiro pode enviar o modelo preenchido como relato no GitHub (modelo "Erro técnico na simulação", ou como sugestão quando tudo bater).
