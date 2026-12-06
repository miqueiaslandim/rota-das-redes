/* Rota das Redes — revisão r2 do banco do desafio final RDR (critérios v1.2, sem mudança de regra).
   A r2 é a r1 (js/data-desafios.js, congelada) com 14 itens corrigidos pela errata PED-01, aprovados item a item pelo
   mantenedor em D-03 (06/12/2026). Os outros 61 itens, os identificadores, competências, referências, cortes e tamanhos
   das formas são os da r1. Convenção do banco: opts[0] é a alternativa correta; a interface embaralha a ordem.
   Referências de cada item: docs/v0.6/remediation/rc6/ERRATA-R2-MATRIZ.md. Catálogo congelado: tests/fixtures/catalogo-r2.
   Tentativas r1 continuam corrigidas pela r1 (D-02); a r2 vale só para tentativas iniciadas depois dela.
   UMD: no navegador vira window.RDR_REVISAO_R2; no Node, module.exports (testes). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RDR_REVISAO_R2 = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CORRECOES = {
    dnf15: {
      q: 'Os dois switches são Cisco com PVST+ ativo e trocam BPDUs pelo trunk. Leia as saídas dos dois lados do mesmo enlace. O que acontece?',
      opts: ['O PVST+ detecta a diferença de nativa pelos BPDUs e bloqueia a porta nas VLANs afetadas',
        'O tráfego sem tag da VLAN 1 de um lado passa a ser entregue na VLAN 99 do outro lado',
        'As pontas renegociam via DTP e as duas passam a usar a VLAN 1 como nativa',
        'O CDP detecta a diferença e desativa o trunk até as nativas coincidirem'],
      why: 'Com PVST+ ativo, os BPDUs revelam a diferença de VLAN nativa: a porta entra em estado PVID-inconsistent e o STP bloqueia o tráfego das VLANs afetadas naquela porta. O CDP, quando habilitado, pode alertar o mismatch, mas não é ele que bloqueia. Sem essa proteção, o tráfego sem tag de um lado seria associado à VLAN nativa do outro, misturando as VLANs.'
    },
    dnf18: {
      q: 'R1 tem "ip route 10.9.0.0 255.255.0.0 10.0.0.2". A rede 10.0.0.0/30, por onde 10.0.0.2 era alcançado, sumiu da tabela, e R1 não tem nenhuma outra rota que alcance 10.0.0.2. O que acontece com a rota estática?',
      why: 'Sem nenhuma rota que resolva o next hop, a estática sai da tabela até ele voltar a ser alcançável. Se outra rota alcançasse 10.0.0.2, a resolução recursiva poderia mantê-la instalada.'
    },
    dnp03: {
      opts: ['O prefixo vem do Router Advertisement; o próprio host gera o identificador de interface'],
      why: 'No SLAAC, o prefixo vem da opção de prefixo do RA (flag A ligada) e o host o combina com um identificador de interface que ele mesmo gera. Para endereços estáveis, a RFC 8064 recomenda o identificador estável e opaco da RFC 7217 e desaconselha, por padrão, embutir o endereço de camada 2 (como no EUI-64), sem proibi-lo. O host também pode criar endereços temporários, com identificadores aleatórios que mudam com o tempo (RFC 8981).'
    },
    dnp18: {
      q: 'No HSRP, R1 (prioridade 110) é active e R2 (100) é standby; nenhum tem preempt. R1 reinicia; enquanto ele está fora, R2 assume como active. Quando R1 volta, quem fica active?'
    },
    dnp24: {
      q: 'A política pede que a rede 10.5.0.0/16 não alcance o servidor 10.9.0.20, mas continue alcançando os demais hosts, inclusive os da rede do servidor (10.9.0.0/24). Em todas as opções, a ACL termina permitindo o restante do tráfego. Qual solução atende ao requisito?',
      opts: ['Uma ACL estendida que nega 10.5.0.0/16 para o host 10.9.0.20, de preferência perto da origem',
        'Uma ACL padrão que nega 10.5.0.0/16, aplicada perto do destino, na saída para a rede do servidor',
        'Uma ACL padrão que nega 10.5.0.0/16, aplicada na entrada mais perto da origem',
        'Uma ACL estendida que nega 10.5.0.0/16 para toda a rede 10.9.0.0/24, perto da origem'],
      why: 'A ACL padrão só compara a origem: na saída para a rede do servidor, ela também bloquearia 10.5.0.0/16 para os outros hosts de 10.9.0.0/24; perto da origem, bloquearia todos os destinos. A ACL estendida compara origem e destino e nega só o tráfego de 10.5.0.0/16 para 10.9.0.20; por isso pode ficar perto da origem, poupando a rede de tráfego que seria descartado depois.'
    },
    dan03: {
      opts: ['Gera LSA tipo 7; o ABR tradutor converte as elegíveis em tipo 5, onde tipo 5 é aceito'],
      why: 'A NSSA não aceita LSA tipo 5, então o ASBR interno gera tipo 7. Em geral, um ABR da NSSA é eleito tradutor e converte em tipo 5 as LSAs tipo 7 elegíveis (bit P ligado e endereço de encaminhamento diferente de zero); com faixas de sumarização configuradas, ele anuncia o agregado em vez de cada rota. As tipo 5 resultantes vão só para as áreas que aceitam tipo 5: não entram em áreas stub nem NSSA.'
    },
    dan07: {
      q: 'R1 (AS 65001) tem "neighbor 203.0.113.2 remote-as 65002". O vizinho, porém, está configurado no AS 65003, e a conexão TCP 179 entre eles é possível. O que acontece?',
      opts: ['O TCP conecta, mas R1 rejeita o OPEN do vizinho com NOTIFICATION Bad Peer AS',
        'A sessão se estabelece normalmente, porque o remote-as é apenas descritivo',
        'A conexão TCP nem chega a abrir, porque o AS é conferido no handshake TCP',
        'A sessão se estabelece, mas as rotas do vizinho passam a ser tratadas como iBGP'],
      why: 'O remote-as diz qual AS R1 espera do vizinho (e, comparado ao AS local, se a sessão é iBGP ou eBGP). O BGP abre primeiro a conexão TCP 179; o AS só é conferido depois, no OPEN. Como o vizinho anuncia 65003, R1 envia NOTIFICATION com o erro Bad Peer AS e a sessão não chega a Established.'
    },
    dan08: {
      opts: ['R1 tenta a conexão TCP com o vizinho e ainda não consegue (alcance, porta 179 ou IP)'],
      why: 'Estabelecida mostraria o número de prefixos recebidos. Active indica que o BGP ainda tenta obter a conexão TCP com o vizinho. Um AS remoto errado é rejeitado depois que o TCP conecta, na troca de OPEN (Bad Peer AS).'
    },
    dan11: {
      q: 'Num roteador Cisco IOS, há dois caminhos válidos para o mesmo prefixo, ambos com next hop alcançável: um com weight 100 e local preference 100, outro com weight 0 e local preference 300. Qual vence?'
    },
    dan15: {
      q: 'R1 aprende 10.20.0.0/24 por OSPF e tem uma estática de reserva para o mesmo prefixo com AD 200, cujo next hop continua alcançável. O vizinho OSPF cai, a rota OSPF para o prefixo é retirada e não há outra rota elegível de AD menor para ele. O que acontece?'
    },
    dan17: {
      q: 'R1 tem duas rotas OSPF intra-área para 10.30.0.0/24, com o mesmo custo total, via 10.0.1.2 e via 10.0.2.2, e aceita mais de um caminho por destino. O que acontece?'
    },
    dan18: {
      q: 'Qual caminho é feasible successor? Os números são (distância calculada/distância informada), e a feasible distance (FD) de R1 para este destino é 3072.',
      opts: ['Via 10.0.13.3: a distância informada (2560) é menor que a FD (3072)']
    },
    dan22: {
      q: 'Um túnel GRE básico (sem checksum, chave ou número de sequência) sobre IPv4 transporta pacotes IPv4; o cabeçalho IPv4 externo não tem opções. Quantos bytes o encapsulamento acrescenta a cada pacote?',
      opts: ['24 bytes: 20 do novo cabeçalho IP e 4 do GRE', null, null, '28 bytes: 20 do novo cabeçalho IP e 8 do GRE'],
      why: 'Novo cabeçalho IPv4 sem opções (20 bytes) mais o cabeçalho GRE básico (4 bytes). Com checksum, o GRE teria 8 bytes.'
    },
    dan29: {
      q: 'Um roteador PIM-SM tem estado (S,G) para a fonte 10.1.1.10, na árvore de caminho mais curto (SPT). O RPF usa a tabela unicast, cuja rota para 10.1.1.10 aponta para G0/1, mas o tráfego dessa fonte chega pela G0/2. O que acontece com esse tráfego?',
      why: 'No estado (S,G), o RPF aceita o tráfego só pela interface de retorno à fonte, segundo a informação de roteamento que ele usa (aqui, a tabela unicast). Chegando pela G0/2, o tráfego falha no RPF check e é descartado.'
    }
  };
  /* r2 = r1 com as correções: cópia profunda da r1; em cada item corrigido, q, code e why são substituídos quando
     presentes, e opts posição a posição (null = a alternativa da r1 fica). Id, comp, dif e ref nunca mudam. */
  function derivar(r1) {
    var r2 = JSON.parse(JSON.stringify(r1));
    Object.keys(r2).forEach(function (rec) {
      r2[rec].banco.forEach(function (q) {
        var c = CORRECOES[q.id]; if (!c) return;
        if (c.q !== undefined) q.q = c.q;
        if (c.code !== undefined) q.code = c.code;
        if (c.why !== undefined) q.why = c.why;
        if (c.opts) c.opts.forEach(function (o, i) { if (o !== null) q.opts[i] = o; });
      });
    });
    return r2;
  }
  return { revisao: 'r2', vigencia: '2026-12-06', itens: Object.keys(CORRECOES).sort(), correcoes: CORRECOES, derivar: derivar };
});
