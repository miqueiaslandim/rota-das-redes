# Pré-teste e pós-teste (formas A e B)

Para o participante. São 5 questões; cada uma tem uma escolha e um "por quê" curto. Não há consulta. Tempo sugerido: 6 minutos.

Metade dos participantes faz a forma A antes e a B depois; a outra metade, o contrário. As duas formas medem as mesmas cinco habilidades com casos diferentes.

Código do participante: ______  Forma: ☐ A ☐ B  Momento: ☐ antes ☐ depois

---

## Forma A

**A1.** No roteador R7:

```text
R7#show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.0.8          1   EXSTART/DR      00:00:35    172.16.78.2     GigabitEthernet0/2
```

O estado não muda depois de vários minutos. Qual é a verificação mais útil agora?

- (a) Comparar o IP MTU das duas pontas do enlace (`show ip interface GigabitEthernet0/2` em R7 e no vizinho)
- (b) Trocar o router-id de R7
- (c) Conferir se as duas pontas estão na mesma área OSPF
- (d) Reiniciar o processo OSPF nos dois roteadores

Por quê? ______________________________________________

**A2.** Os notebooks da VLAN 30 ligados ao switch de acesso SW-B não recebem endereço do DHCP (o servidor fica atrás do núcleo). Os computadores da VLAN 10 no mesmo switch funcionam. No núcleo:

```text
NUCLEO#show interfaces trunk
Port        Mode             Encapsulation  Status        Native vlan
Gi1/0/5     on               802.1q         trunking      1

Port        Vlans allowed on trunk
Gi1/0/5     10,20
```

Qual é a causa mais provável?

- (a) A VLAN 30 não está na lista de VLANs permitidas do tronco Gi1/0/5 do núcleo
- (b) A native VLAN do tronco está diferente nas duas pontas
- (c) Falta `ip helper-address` na interface Vlan30 do núcleo
- (d) As portas dos notebooks estão em modo tronco

Escreva o comando que corrige isso **sem afetar** as VLANs 10 e 20: ______________________

**A3.** No roteador R-X, que aprende rotas por iBGP:

```text
     Network          Next Hop            Metric LocPrf Weight Path
 *>i 10.50.0.0/16     10.0.0.1                 0    100      0 i
 * i 203.0.113.0/24   192.0.2.9                0    100      0 64999 i
```

Por que 203.0.113.0/24 não tem o sinal `>`?

- (a) R-X provavelmente não tem rota para o next hop 192.0.2.9; é preciso conferir com `show ip route 192.0.2.9`
- (b) A sessão iBGP com quem anunciou a rota está desligada
- (c) A local-preference 100 é baixa demais
- (d) O AS_PATH 64999 é longo demais

Por quê? ______________________________________________

**A4.** Um chamado diz: "a filial não acessa o ERP". Você tem duas hipóteses: (i) o roteador da filial perdeu a rota para o datacenter; (ii) o servidor do ERP está fora do ar. Qual evidência separa as duas mais rápido?

- (a) Um ping ao servidor do ERP a partir de um equipamento da matriz, no mesmo datacenter
- (b) Reiniciar o servidor do ERP e ver se a filial volta
- (c) Conferir a CPU do roteador da filial
- (d) Esperar outro chamado para ver se mais filiais reclamam

Por quê? ______________________________________________

**A5.** Você corrigiu a causa de um incidente. Cite **duas** verificações que mostram que o serviço voltou e que nada mais foi afetado:

1. ______________________________________________
2. ______________________________________________

---

## Forma B

**B1.** No roteador R3, a vizinhança com R4 fica assim por vários minutos:

```text
R3#show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.0.4          1   EXCHANGE/BDR    00:00:31    10.34.0.2       GigabitEthernet0/1
```

Hello e dead estão iguais nas duas pontas (10 e 40). Qual causa combina com esse quadro?

- (a) IP MTU diferente nas duas pontas do enlace
- (b) Hello e dead diferentes nas duas pontas
- (c) Autenticação OSPF diferente nas duas pontas
- (d) A interface Gi0/1 de R3 está como passive-interface

Por quê? ______________________________________________

**B2.** Os telefones IP da VLAN 50 no 4º andar não registram; os computadores (VLAN 10) do mesmo andar funcionam.

```text
SW-ANDAR4#show interfaces trunk
Port        Vlans allowed on trunk
Gi0/1       1-4094

NUCLEO#show interfaces trunk
Port        Vlans allowed on trunk
Gi1/0/4     10,40
```

Em qual equipamento está o problema?

- (a) No núcleo: a VLAN 50 não está liberada no tronco Gi1/0/4
- (b) No SW-ANDAR4: o tronco libera VLANs demais
- (c) Nos telefones: estão com VLAN errada
- (d) Em nenhum: é problema no servidor de telefonia

Escreva o comando que corrige isso **sem afetar** as VLANs 10 e 40: ______________________

**B3.** O roteador R-Y recebe 198.51.100.0/24 por iBGP com o next hop marcado como `(inaccessible)`; o next hop é o endereço do provedor, ligado ao roteador de borda. Qual mudança resolve da forma mais recomendada?

- (a) Configurar `neighbor <endereço de R-Y> next-hop-self` no roteador de borda
- (b) Criar uma rota padrão estática em R-Y
- (c) Aumentar a local-preference da rota em R-Y
- (d) Executar `clear ip bgp *` em R-Y

Por quê? ______________________________________________

**B4.** Um chamado diz: "o 2º andar não abre o sistema de faturamento". Hipóteses: (i) a VLAN do Financeiro não passa até o núcleo; (ii) o servidor de faturamento está fora do ar. Qual evidência separa as duas mais rápido?

- (a) Um ping do computador do 2º andar ao próprio gateway (a SVI da VLAN no núcleo)
- (b) Reiniciar o switch do 2º andar
- (c) Trocar o cabo do computador
- (d) Desligar e ligar a porta do servidor

Por quê? ______________________________________________

**B5.** Você liberou uma VLAN em um tronco. Cite **duas** verificações que mostram que o problema acabou e que as outras VLANs continuam funcionando:

1. ______________________________________________
2. ______________________________________________
