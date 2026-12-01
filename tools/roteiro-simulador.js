#!/usr/bin/env node
/* Rota das Redes — roteiros reproduzíveis para validar os incidentes da Central de Operações em simuladores reais
   (Cisco Modeling Labs, EVE-NG, GNS3) com imagens IOSv 15.x e IOSvL2.

   Para cada incidente, gera um roteiro em Markdown com: topologia e mapeamento de interfaces, configurações prontas para
   colar, comandos dos hosts Linux, passos numerados (sintoma → correção → verificação), o que conferir em cada passo e a
   saída que o simulador da Central produz no mesmo passo. Gera também um modelo para registrar o resultado.

   Cada "o que conferir" tem uma verificação automática contra o simulador da Central: se o simulador mudar e deixar de
   cumprir o que o roteiro promete, a geração falha.

   Uso:  node tools/roteiro-simulador.js          escreve docs/roteiros/*.md
         node tools/roteiro-simulador.js --check  só confere (sai com código 1 se algo estiver desatualizado ou falhar) */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const I = require(path.join(ROOT, 'js', 'sim-incidents.js'));
const SS = require(path.join(ROOT, 'js', 'sim-session.js'));
const OUT = path.join(ROOT, 'docs', 'roteiros');

const IMG = { router: 'IOSv 15.x', l3switch: 'IOSvL2 (15.x)', switch: 'IOSvL2 (15.x)', host: 'Linux (Alpine, Ubuntu ou similar)' };
const NOMES = { router: ['roteador', 'roteadores'], l3switch: ['switch multicamada', 'switches multicamada'], switch: ['switch de acesso', 'switches de acesso'], host: ['host', 'hosts'] };

/* Roteiros. Passos: { dev, cmd } executa um comando; { dev, cfg: [...] } entra em configure terminal, aplica e sai;
   { esperar: s } deixa o tempo passar; { dev, debug: s } liga o debug pelo tempo indicado e o desliga.
   "conferir" é o critério para o laboratório real; "ok" é a mesma verificação aplicada à saída do simulador. */
const R = {
  'inc-ospf-filial': {
    mapa: {},
    preparo: 'Ligue tudo e espere pelo menos 3 minutos antes do passo 1: a primeira mensagem "Too many retransmissions" só aparece cerca de 2 minutos depois que a vizinhança tenta subir.',
    passos: [
      { fase: 'Sintoma', dev: 'PC', cmd: 'ping -c 3 10.10.1.10', conferir: '100% de perda. O gateway da filial (10.30.1.1) pode responder "Destination Net Unreachable", porque R3 não tem rota para o datacenter.', ok: o => /100% packet loss/.test(o) && /Net Unreachable/.test(o) },
      { fase: 'Sintoma', dev: 'R3', cmd: 'show ip ospf neighbor', conferir: 'Vizinho 10.255.0.2 preso em EXSTART ou EXCHANGE (nunca FULL). O estado pode alternar entre consultas.', ok: o => /10\.255\.0\.2\s.*(EXSTART|EXCHANGE)/.test(o) && !/FULL/.test(o) },
      { fase: 'Sintoma', dev: 'R2', cmd: 'show ip ospf neighbor', conferir: 'Vizinho 10.255.0.1 (R1) em FULL; vizinho 10.255.0.3 (R3) em EXSTART ou EXCHANGE.', ok: o => /10\.255\.0\.1\s.*FULL/.test(o) && /10\.255\.0\.3\s.*(EXSTART|EXCHANGE)/.test(o) },
      { fase: 'Sintoma', dev: 'R3', cmd: 'show ip route ospf', conferir: 'Nenhuma rota com código "O": sem adjacência FULL, R3 não aprende a rede do datacenter.', ok: o => !/^O\s/m.test(o) },
      { fase: 'Causa', dev: 'R3', cmd: 'show ip interface GigabitEthernet0/0', conferir: '"MTU is 1400 bytes" (IP MTU configurado na mudança da noite anterior).', ok: o => /MTU is 1400 bytes/.test(o) },
      { fase: 'Causa', dev: 'R2', cmd: 'show ip interface GigabitEthernet0/1', conferir: '"MTU is 1500 bytes" na outra ponta: os valores divergem.', ok: o => /MTU is 1500 bytes/.test(o) },
      { fase: 'Causa', dev: 'R3', cmd: 'show interfaces GigabitEthernet0/0', conferir: '"MTU 1500 bytes": o MTU da interface não mudou; só o IP MTU (é ele que vai no DBD do OSPF).', ok: o => /MTU 1500 bytes/.test(o) },
      { fase: 'Causa', dev: 'R3', cmd: 'show logging | include OSPF', conferir: 'Mensagens "Neighbor Down: Too many retransmissions" e, cerca de 60 s depois de cada uma, "Ignore timer expired". O lado que registra pode variar com a versão; confira também em R2.', ok: o => /Too many retransmissions/.test(o) && /Ignore timer expired/.test(o) },
      { fase: 'Causa', dev: 'R3', debug: 15, cmd: 'debug ip ospf adj', conferir: 'Linhas "Nbr 10.255.0.2 has larger interface MTU". Desligue com "undebug all" logo depois (no laboratório real, use "terminal monitor" se estiver em sessão remota).', ok: o => /has larger interface MTU/.test(o) },
      { fase: 'Correção', dev: 'R3', cfg: ['interface GigabitEthernet0/0', 'no ip mtu 1400'], conferir: 'Comandos aceitos sem erro.', ok: o => !/%/.test(o) },
      { fase: 'Correção', esperar: 60, conferir: 'Aguarde cerca de 1 minuto para a troca de DBD recomeçar e a vizinhança subir.' },
      { fase: 'Verificação', dev: 'R3', cmd: 'show ip ospf neighbor', conferir: 'Vizinho 10.255.0.2 em FULL.', ok: o => /10\.255\.0\.2\s.*FULL/.test(o) },
      { fase: 'Verificação', dev: 'R3', cmd: 'show ip route ospf', conferir: 'Rota "O 10.10.1.0/24" via 10.10.23.1 (e as demais redes da matriz).', ok: o => /^O\s+10\.10\.1\.0\/24/m.test(o) },
      { fase: 'Verificação', dev: 'PC', cmd: 'ping -c 3 10.10.1.10', conferir: '0% de perda: o caixa alcança o ERP.', ok: o => /\b0% packet loss/.test(o) }
    ],
    diferencas: [
      'Contadores, tempos ("Dead Time", "up for") e endereços MAC serão diferentes.',
      'IOSv mostra linhas padrão da plataforma (por exemplo "duplex auto", "speed auto", "media-type rj45") que o simulador omite.',
      'Em alguns intervalos a tabela de vizinhos do IOS real pode mostrar o vizinho em DOWN ou INIT logo após "Too many retransmissions"; o simulador mantém EXSTART/EXCHANGE nesse intervalo.'
    ]
  },
  'inc-vlan-andar2': {
    mapa: { A1: { 'FastEthernet0/1': 'GigabitEthernet1/1', 'FastEthernet0/2': 'GigabitEthernet1/2' }, A2: { 'FastEthernet0/1': 'GigabitEthernet1/1', 'FastEthernet0/2': 'GigabitEthernet1/2' } },
    preparo: 'Ligue tudo e espere cerca de 1 minuto (STP e CDP). Gere tráfego nos hosts dos dois andares antes dos passos de tabela MAC.',
    passos: [
      { fase: 'Sintoma', dev: 'FIN2', cmd: 'ping -c 3 10.20.20.1', conferir: '100% de perda e "Destination Host Unreachable" vindo do próprio host: nem o ARP do gateway é respondido (falha antes do roteamento).', ok: o => /100% packet loss/.test(o) && /Host Unreachable/.test(o) },
      { fase: 'Sintoma', dev: 'FIN1', cmd: 'ping -c 3 10.20.30.10', conferir: '0% de perda: o Financeiro do 1º andar funciona (mesma VLAN, outro tronco).', ok: o => /\b0% packet loss/.test(o) },
      { fase: 'Sintoma', dev: 'ADM2', cmd: 'ping -c 3 10.20.30.10', conferir: '0% de perda: o Administrativo do 2º andar funciona (mesmo tronco, outra VLAN).', ok: o => /\b0% packet loss/.test(o) },
      { fase: 'Causa', dev: 'CORE', cmd: 'show interfaces trunk', conferir: 'Gi0/2 (tronco do 2º andar) com "Vlans allowed on trunk" = 10,30: a VLAN 20 não passa. Gi0/1 com 10,20,30.', ok: o => /Gi0\/2\s+10,30\s*$/m.test(o) && /Gi0\/1\s+10,20,30\s*$/m.test(o) },
      { fase: 'Causa', dev: 'A2', cmd: 'show interfaces trunk', conferir: 'No acesso, o tronco permite todas as VLANs (1-4094): o bloqueio está só do lado do núcleo.', ok: o => /Gi0\/1\s+1-4094/.test(o) },
      { fase: 'Causa', dev: 'CORE', cmd: 'show mac address-table vlan 20', conferir: 'Nenhuma entrada da VLAN 20 na porta Gi0/2 (o núcleo nunca recebe quadros do PC-FIN-2A). Pode haver entradas em Gi0/1 (1º andar).', ok: o => !/^\s*20\s+\S+\s+\S+\s+Gi0\/2/m.test(o) },
      { fase: 'Ruído', dev: 'CORE', cmd: 'show logging | include NATIVE', conferir: '%CDP-4-NATIVE_VLAN_MISMATCH no tronco do 1º andar (nativa 1 × 99). É real, mas não é a causa. Num switch real também podem aparecer %SPANTREE-2-BLOCK_PVID_* bloqueando só as VLANs nativas desse tronco.', ok: o => /NATIVE_VLAN_MISMATCH/.test(o) },
      { fase: 'Correção', dev: 'CORE', cfg: ['interface GigabitEthernet0/2', 'switchport trunk allowed vlan add 20'], conferir: 'Comandos aceitos. Use "add": "switchport trunk allowed vlan 20" sem "add" substituiria a lista e derrubaria as VLANs 10 e 30.', ok: o => !/%/.test(o) },
      { fase: 'Correção', esperar: 5, conferir: 'Alguns segundos bastam.' },
      { fase: 'Verificação', dev: 'CORE', cmd: 'show interfaces trunk', conferir: 'Gi0/2 com 10,20,30 permitidas e encaminhando.', ok: o => /Gi0\/2\s+10,20,30\s*$/m.test(o) },
      { fase: 'Verificação', dev: 'FIN2', cmd: 'ping -c 3 10.20.20.1', conferir: '0% de perda (a primeira resposta pode demorar por causa do ARP).', ok: o => /\b0% packet loss/.test(o) },
      { fase: 'Verificação', dev: 'FIN2', cmd: 'ping -c 3 10.20.30.10', conferir: '0% de perda: o Financeiro do 2º andar alcança o faturamento.', ok: o => /\b0% packet loss/.test(o) },
      { fase: 'Verificação', dev: 'ADM2', cmd: 'ping -c 3 10.20.30.10', conferir: 'Continua com 0% de perda (a correção não afetou o Administrativo).', ok: o => /\b0% packet loss/.test(o) }
    ],
    diferencas: [
      'IOSvL2 não tem portas FastEthernet: as portas de acesso dos andares viram GigabitEthernet1/1 e 1/2 (tabela de mapeamento acima). Os comandos dos passos usam os nomes do simulador; troque conforme a tabela.',
      'O simulador não tem STP: no laboratório real, a native VLAN divergente no tronco do 1º andar também gera %SPANTREE-2-RECV_PVID_ERR / BLOCK_PVID_* e bloqueia, nesse tronco, apenas as VLANs nativas envolvidas (1 e 99). As VLANs 10, 20 e 30 não são afetadas.',
      'Endereços MAC, tempos e "Holdtme" do CDP serão diferentes. Sem domínio VTP configurado, as VLANs não se propagam entre os switches (como no cenário).'
    ]
  },
  'inc-bgp-parceiro': {
    mapa: {},
    preparo: 'Ligue tudo e espere 1 a 2 minutos: o OSPF entre R1 e R2 precisa estar FULL antes de a sessão iBGP subir.',
    passos: [
      { fase: 'Sintoma', dev: 'PC', cmd: 'ping -c 3 203.0.113.10', conferir: '100% de perda; o gateway (192.0.2.1, R2) pode responder "Destination Net Unreachable".', ok: o => /100% packet loss/.test(o) },
      { fase: 'Sintoma', dev: 'R1', cmd: 'ping 203.0.113.10', conferir: 'Sucesso (!!!!!): a borda alcança o parceiro, então o provedor e a sessão eBGP estão bem.', ok: o => /Success rate is 100 percent/.test(o) },
      { fase: 'Causa', dev: 'R1', cmd: 'show ip bgp summary', conferir: 'Os dois vizinhos (198.51.100.1 e 10.30.12.2) com um número na coluna State/PfxRcd (sessão Established).', ok: o => /198\.51\.100\.1\s.*\s\d+\s*$/m.test(o) && /10\.30\.12\.2\s.*\s\d+\s*$/m.test(o) },
      { fase: 'Causa', dev: 'R1', cmd: 'show ip bgp', conferir: '"*> 203.0.113.0" com next hop 198.51.100.1: em R1 a rota é válida e a melhor.', ok: o => /\*>\s+203\.0\.113\.0\S*\s+198\.51\.100\.1/.test(o) },
      { fase: 'Causa', dev: 'R2', cmd: 'show ip bgp', conferir: '"* i" (sem ">") para 203.0.113.0/24 com next hop 198.51.100.1: R2 recebeu a rota, mas ela não é a melhor.', ok: o => /\*\s+i\s*203\.0\.113\.0\S*\s+198\.51\.100\.1/.test(o) && !/\*>\s*i\s*203\.0\.113\.0/.test(o) },
      { fase: 'Causa', dev: 'R2', cmd: 'show ip bgp 203.0.113.0', conferir: '"198.51.100.1 (inaccessible)" e "no best path".', ok: o => /198\.51\.100\.1 \(inaccessible\)/.test(o) && /no best path/i.test(o) },
      { fase: 'Causa', dev: 'R2', cmd: 'show ip route 198.51.100.1', conferir: '"% Network not in table": o enlace do provedor não está no IGP, então R2 não resolve o next hop.', ok: o => /% Network not in table/.test(o) },
      { fase: 'Causa', dev: 'R1', cmd: 'show running-config | section bgp', conferir: 'Nenhum "neighbor 10.30.12.2 next-hop-self".', ok: o => /neighbor 10\.30\.12\.2 remote-as 65010/.test(o) && !/next-hop-self/.test(o) },
      { fase: 'Correção', dev: 'R1', cfg: ['router bgp 65010', 'neighbor 10.30.12.2 next-hop-self'], conferir: 'Comandos aceitos sem erro.', ok: o => !/%/.test(o) },
      { fase: 'Correção', dev: 'R1', cmd: 'clear ip bgp 10.30.12.2 soft out', conferir: 'Reenvia as atualizações ao vizinho iBGP sem derrubar a sessão (no IOS real, aplica a mudança na hora).', ok: o => !/%/.test(o) },
      { fase: 'Correção', esperar: 30, conferir: 'Aguarde até 30 s.' },
      { fase: 'Verificação', dev: 'R2', cmd: 'show ip bgp', conferir: '"*>i 203.0.113.0" com next hop 10.30.12.1 (R1).', ok: o => /\*>\s*i\s*203\.0\.113\.0\S*\s+10\.30\.12\.1/.test(o) },
      { fase: 'Verificação', dev: 'R2', cmd: 'show ip route 203.0.113.10', conferir: 'Rota conhecida via BGP ("Known via \\"bgp 65010\\"") com next hop 10.30.12.1.', ok: o => /Known via "bgp 65010"/.test(o) },
      { fase: 'Verificação', dev: 'PC', cmd: 'ping -c 3 203.0.113.10', conferir: '0% de perda: os usuários alcançam o portal do parceiro.', ok: o => /\b0% packet loss/.test(o) }
    ],
    diferencas: [
      'Versões de tabela BGP, tempos "Up/Down" e contadores de mensagens serão diferentes.',
      'No IOS real, a mudança de next-hop-self pode só valer no próximo envio de atualizações; por isso o roteiro usa "clear ip bgp 10.30.12.2 soft out". No simulador o comando é aceito e a convergência é encurtada.',
      'ISP-TRANSITO precisa ser configurado no laboratório (no simulador ele é só leitura, "fora da sua gestão").'
    ]
  }
};

/* ---------- utilidades ---------- */
function esc(re) { return re.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); }
function mapear(texto, mapa) {
  let t = texto;
  Object.keys(mapa || {}).forEach(de => { t = t.replace(new RegExp('\\b' + esc(de) + '\\b', 'g'), mapa[de]); });
  return t;
}
const cut = s => s.replace(/\s+$/g, '');
function bloco(texto, lang) { return '```' + (lang || 'text') + '\n' + cut(texto) + '\n```'; }
function porDev(def, id) { return def.devices.filter(d => d.id === id)[0]; }
function longIf(n) { return n.replace(/^Gi(?=\d)/, 'GigabitEthernet').replace(/^Fa(?=\d)/, 'FastEthernet'); }
function cmdNoLab(passo, mapaDev) { return mapear(passo.cmd || '', mapaDev); }
function prefixo(m) { let n = 0; while (m >>> 0 !== 0 && (m & 0x80000000)) { n++; m = (m << 1) >>> 0; } return n; }
function ip2n(s) { return s.split('.').reduce((a, b) => (a * 256 + (+b)) >>> 0, 0); }

/* ---------- execução dos passos no simulador da Central ---------- */
function executar(def, rot) {
  const s = SS.create(def.id);
  const pronto = {};
  const resultados = [];
  rot.passos.forEach((p, k) => {
    let out = '', linhas = [];
    if (p.esperar) { s.wait(p.esperar); resultados.push({ p, out: '', k }); return; }
    const dev = s.lab.devices[p.dev], host = dev.kind === 'host';
    if (!host && !pronto[p.dev]) { s.run(p.dev, 'enable'); pronto[p.dev] = 1; }
    if (p.cfg) {
      linhas = ['configure terminal'].concat(p.cfg, ['end']);
      out = linhas.map(l => s.run(p.dev, l).out).filter(Boolean).join('\n');
    } else if (p.debug) {
      s.cli(p.dev); s.drain(p.dev);
      const r = s.run(p.dev, p.cmd); out = r.out ? r.out + '\n' : '';
      for (let i = 0; i < p.debug; i++) { s.tick(1); out += s.drain(p.dev).map(l => l + '\n').join(''); }
      const u = s.run(p.dev, 'undebug all'); out += u.out || '';
    } else {
      out = s.run(p.dev, p.cmd).out || '';
    }
    const ok = p.ok ? !!p.ok(out) : true;
    resultados.push({ p, out, k, ok, linhas });
  });
  return resultados;
}

/* ---------- Markdown ---------- */
function gerarIncidente(def, rot) {
  const res = executar(def, rot);
  const falhas = res.filter(r => r.ok === false).map(r => def.id + ' passo ' + (r.k + 1) + ' (' + r.p.dev + ' ' + (r.p.cmd || (r.p.cfg || []).join(' / ')) + ')');
  const mapaDev = id => (rot.mapa || {})[id] || {};
  const L = [];
  L.push('# Roteiro de validação em simulador — ' + def.titulo);
  L.push('');
  L.push('> Arquivo gerado por `node tools/roteiro-simulador.js` a partir do cenário `' + def.id + '` (`js/sim-incidents.js`). Não edite à mão: altere o gerador e gere de novo.');
  L.push('');
  L.push('**Objetivo:** reproduzir o incidente ' + def.num + ' da Central de Operações num simulador com imagens Cisco reais e conferir, passo a passo, se o comportamento do simulador da Central corresponde ao do IOS. Empresa e endereços são fictícios (blocos de documentação e faixas privadas).');
  L.push('');
  L.push('**Resumo técnico (spoiler):** ' + def.diagnosticos.filter(d => d.certo)[0].txt);
  L.push('');
  L.push('## 1. Equipamentos e imagens');
  L.push('');
  L.push('| Nó no laboratório | Nome no cenário | Função | Imagem sugerida |');
  L.push('|---|---|---|---|');
  def.devices.forEach(d => L.push('| ' + d.id + ' | ' + d.label + ' | ' + d.role + ' | ' + IMG[d.kind] + ' |'));
  L.push('');
  L.push('Total: ' + def.devices.length + ' nós (' + Object.keys(NOMES).map(k => { const n = def.devices.filter(d => d.kind === k).length; return n ? n + ' ' + NOMES[k][n > 1 ? 1 : 0] : null; }).filter(Boolean).join(', ') + ').');
  if (def.devices.length > 5) L.push('Se a sua licença limita o número de nós (por exemplo, a edição gratuita do CML), os hosts marcados como opcionais na seção 3 podem ser omitidos; os passos que dependem deles ficam como "não testado".');
  L.push('');
  L.push('## 2. Ligações');
  L.push('');
  L.push('| Ponta A | Ponta B |');
  L.push('|---|---|');
  def.links.forEach(l => {
    const f = x => { const [d, n] = x.split(':'); const dv = porDev(def, d); const nome = dv.kind === 'host' ? 'eth0' : mapear(longIf(n), mapaDev(d)); return d + ' ' + nome; };
    L.push('| ' + f(l[0]) + ' | ' + f(l[1]) + ' |');
  });
  const mapas = Object.keys(rot.mapa || {});
  if (mapas.length) {
    L.push('');
    L.push('**Mapeamento de interfaces** (a imagem não tem os nomes usados no cenário):');
    L.push('');
    L.push('| Nó | No simulador da Central | No laboratório |');
    L.push('|---|---|---|');
    mapas.forEach(d => Object.keys(rot.mapa[d]).forEach(n => L.push('| ' + d + ' | ' + n + ' | ' + rot.mapa[d][n] + ' |')));
  }
  L.push('');
  L.push('Nos hosts, a interface aparece como `Ethernet0` no simulador da Central e normalmente como `eth0` no Linux (confira com `ip link`).');
  L.push('');
  L.push('## 3. Configurações iniciais (já com o defeito)');
  L.push('');
  L.push('Cole em modo de configuração (`configure terminal`) de cada equipamento. As configurações são as mesmas que o simulador da Central carrega.');
  L.push('');
  Object.keys(def.configs).forEach(id => {
    const d = porDev(def, id);
    L.push('### ' + d.label + ' (' + id + ', ' + IMG[d.kind] + ')');
    L.push('');
    L.push(bloco(mapear(def.configs[id], mapaDev(id)) + '\nend', 'text'));
    L.push('');
  });
  L.push('### Hosts Linux');
  L.push('');
  const usados = {};
  rot.passos.forEach(p => { if (p.dev) usados[p.dev] = 1; });
  Object.keys(def.hosts).forEach(id => {
    const h = def.hosts[id], d = porDev(def, id);
    L.push('**' + d.label + '** (' + id + (usados[id] ? '' : ', opcional: não é usado nos passos') + ')');
    L.push('');
    L.push(bloco(['hostname ' + h.name, 'ip link set eth0 up', 'ip addr add ' + h.ip + '/' + prefixo(ip2n(h.mask)) + ' dev eth0', 'ip route add default via ' + h.gw].join('\n'), 'sh'));
    L.push('');
  });
  L.push('## 4. Antes de começar');
  L.push('');
  L.push(rot.preparo);
  L.push('');
  L.push('Nos equipamentos Cisco, entre em modo privilegiado (`enable`) antes dos comandos `show`.');
  L.push('');
  L.push('## 5. Passos');
  L.push('');
  L.push('Em cada passo: rode o comando no laboratório, compare com "O que conferir" e registre o resultado no modelo (`docs/roteiros/MODELO-RESULTADO.md`). A saída do simulador da Central vem logo abaixo, para comparação; tempos, contadores e endereços MAC não precisam bater.');
  L.push('');
  let fase = '';
  res.forEach(r => {
    const p = r.p, n = r.k + 1;
    if (p.fase !== fase) { fase = p.fase; L.push('### ' + fase); L.push(''); }
    if (p.esperar) { L.push('**Passo ' + n + '.** Aguardar ' + p.esperar + ' s. ' + p.conferir); L.push(''); return; }
    const d = porDev(def, p.dev);
    if (p.cfg) {
      L.push('**Passo ' + n + '.** Em ' + d.label + ', configurar:');
      L.push('');
      L.push(bloco(['configure terminal'].concat(p.cfg.map(x => mapear(x, mapaDev(p.dev)))).concat(['end']).join('\n')));
    } else {
      L.push('**Passo ' + n + '.** Em ' + d.label + ': `' + cmdNoLab(p, mapaDev(p.dev)) + '`' + (p.debug ? ' (por ' + p.debug + ' s; depois `undebug all`)' : ''));
    }
    L.push('');
    L.push('O que conferir: ' + p.conferir);
    L.push('');
    if (r.out && r.out.trim()) {
      L.push('<details><summary>Saída do simulador da Central</summary>');
      L.push('');
      L.push(bloco(r.out));
      L.push('');
      L.push('</details>');
      L.push('');
    }
  });
  L.push('## 6. Diferenças esperadas (não contam como erro)');
  L.push('');
  rot.diferencas.forEach(x => L.push('- ' + x));
  L.push('- Mensagens de log terão data e hora do laboratório. No simulador da Central, o cenário começa com horas de histórico já acumulado.');
  L.push('');
  L.push('## 7. Quando algo não bater');
  L.push('');
  L.push('Anote no modelo de resultado a versão da imagem, o passo, a saída real (sem dados de empresas reais) e abra um relato em https://github.com/miqueiaslandim/rota-das-redes/issues/new (modelo "Erro técnico na simulação").');
  L.push('');
  return { md: L.join('\n'), falhas, passos: res };
}

function gerarModelo(lista) {
  const L = [];
  L.push('# Modelo de resultado — validação dos incidentes em simulador');
  L.push('');
  L.push('> Arquivo gerado por `node tools/roteiro-simulador.js`. Copie para um arquivo seu (ou para um relato no GitHub) antes de preencher.');
  L.push('');
  L.push('- Quem validou:');
  L.push('- Data:');
  L.push('- Simulador e versão (CML / EVE-NG / GNS3):');
  L.push('- Imagem de roteador (ex.: IOSv 15.9(3)M…):');
  L.push('- Imagem de switch (ex.: IOSvL2 15.2…):');
  L.push('- Imagem dos hosts:');
  L.push('');
  L.push('Resultado de cada passo: **OK** (igual ao "O que conferir"), **Diferente** (descreva), **Não testado**.');
  L.push('');
  lista.forEach(({ def, rot }) => {
    L.push('## ' + def.num + '. ' + def.titulo + ' (`' + def.id + '`)');
    L.push('');
    L.push('| Passo | Equipamento | Comando | O que conferir | Resultado | Observação |');
    L.push('|---|---|---|---|---|---|');
    rot.passos.forEach((p, k) => {
      const d = p.dev ? porDev(def, p.dev).label : '—';
      const c = p.esperar ? 'aguardar ' + p.esperar + ' s' : p.cfg ? p.cfg.join(' / ') : p.cmd;
      L.push('| ' + (k + 1) + ' | ' + d + ' | `' + mapear(c, (rot.mapa || {})[p.dev] || {}).replace(/\|/g, '\\|') + '` | ' + p.conferir.replace(/\|/g, '\\|') + ' |  |  |');
    });
    L.push('');
    L.push('Conclusão para este incidente (o comportamento central — sintoma, causa e correção — é reproduzido no IOS real?):');
    L.push('');
  });
  return L.join('\n');
}

function gerar() {
  const arquivos = {}, falhas = [];
  const lista = I.list.map(def => ({ def, rot: R[def.id] }));
  lista.forEach(({ def, rot }) => {
    if (!rot) { falhas.push(def.id + ': incidente sem roteiro de simulador'); return; }
    const g = gerarIncidente(def, rot);
    arquivos[def.id + '.md'] = g.md + '\n';
    falhas.push.apply(falhas, g.falhas);
  });
  arquivos['MODELO-RESULTADO.md'] = gerarModelo(lista.filter(x => x.rot)) + '\n';
  return { arquivos, falhas };
}

if (require.main === module) {
  const check = process.argv.indexOf('--check') >= 0;
  const { arquivos, falhas } = gerar();
  let ruim = 0;
  falhas.forEach(f => { ruim++; console.log('FALHA: o simulador não cumpre o que o roteiro promete — ' + f); });
  Object.keys(arquivos).forEach(nome => {
    const alvo = path.join(OUT, nome);
    const atual = fs.existsSync(alvo) ? fs.readFileSync(alvo, 'utf8') : null;
    if (check) { if (atual !== arquivos[nome]) { ruim++; console.log('DESATUALIZADO: docs/roteiros/' + nome + ' (rode node tools/roteiro-simulador.js)'); } else console.log('ok docs/roteiros/' + nome); }
    else { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(alvo, arquivos[nome]); console.log('escrito docs/roteiros/' + nome); }
  });
  process.exit(ruim ? 1 : 0);
}
module.exports = { gerar, ROTEIROS: R };
