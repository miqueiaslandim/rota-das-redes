"""Central de Operações na interface: fila, terminal, topologia, caderno, correção, validação, avaliação, persistência e acessibilidade (axe)."""
import sys, os, re, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
from playwright.sync_api import sync_playwright

axe = open(str(_rr.ROOT / 'node_modules' / 'axe-core' / 'axe.min.js')).read()
URL = _rr.URL
n = 0; bad = 0


def ok(name, cond, extra=''):
    global n, bad
    n += 1
    if cond: print('PASS', name)
    else:
        bad += 1; print('FAIL', name, extra)


def run_axe(pg, label):
    global bad
    if not pg.evaluate("typeof axe !== 'undefined'"): pg.add_script_tag(content=axe)
    r = pg.evaluate("axe.run({exclude:[['#toasts']]},{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})")  # toasts somem com animação de opacidade
    for v in r['violations']:
        bad += 1; print('FAIL axe', label, v['id'], v['impact'], len(v['nodes']), v['nodes'][0]['html'][:160].replace('\n', ' '))
    if not r['violations']: print('PASS axe', label)


def cmd(pg, c):
    pg.fill('#noc-cmd', c); pg.press('#noc-cmd', 'Enter')


def last_block(pg):
    return pg.locator('.term-out .tblock').last


def prompt(pg):
    return pg.locator('.term-prompt').inner_text()


with sync_playwright() as p:
    b = _rr.launch(p)
    ctx = b.new_context(viewport={'width': 1280, 'height': 900})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#noc'); pg.wait_for_selector('.noc-queue')
    ok('fila mostra 3 chamados', pg.locator('.noc-q').count() == 3)
    ok('limites da simulação visíveis na fila', pg.locator('.noc-limits').count() == 1)
    run_axe(pg, 'fila')

    # ---------- incidente 1 (OSPF) ----------
    pg.click('.noc-q >> nth=0 >> button')
    pg.wait_for_selector('#noc-cmd')
    ok('terminal abre no equipamento afetado', prompt(pg).startswith('usuario@pc-caixa01'), prompt(pg))
    ok('alerta crítico do sintoma', pg.locator('.noc-al.bad').count() >= 1)
    ok('título não revela a causa', 'mtu' not in pg.locator('.noc-title').inner_text().lower())
    cmd(pg, 'ping 10.10.1.10')
    ok('ping do caixa falha com Destination Net Unreachable', 'Destination Net Unreachable' in last_block(pg).inner_text())
    pg.click('.tn[data-dev="R3"]')
    ok('clicar na topologia troca o terminal', prompt(pg) == 'R3-FILIAL>', prompt(pg))
    pg.focus('.tn[data-dev="R2"]'); pg.keyboard.press('Enter')
    ok('topologia acessível pelo teclado (Enter)', prompt(pg) == 'R2-WAN>', prompt(pg))
    pg.click('.noc-devs button:has-text("R3-FILIAL")')
    cmd(pg, 'en')
    ok('enable muda o prompt', prompt(pg) == 'R3-FILIAL#', prompt(pg))
    pg.fill('#noc-cmd', 'conf'); pg.press('#noc-cmd', 'Tab')
    ok('Tab completa o comando', pg.input_value('#noc-cmd') == 'configure ', pg.input_value('#noc-cmd'))
    pg.fill('#noc-cmd', 'show ip ospf '); pg.press('#noc-cmd', '?')
    ok('? mostra ajuda contextual sem apagar a linha', 'neighbor' in last_block(pg).inner_text() and pg.input_value('#noc-cmd') == 'show ip ospf ')
    cmd(pg, 'show ip xyz')
    ok('comando inválido marcado com o ^ do IOS', "Invalid input detected" in last_block(pg).inner_text() and 'err' in (last_block(pg).get_attribute('class') or ''))
    pg.press('#noc-cmd', 'ArrowUp')
    ok('↑ recupera o histórico', pg.input_value('#noc-cmd') == 'show ip xyz', pg.input_value('#noc-cmd'))
    cmd(pg, 'show ip ospf neighbor')
    ok('vizinho preso em EXSTART', 'EXSTART' in last_block(pg).inner_text())
    last_block(pg).locator('.pin').click()
    cmd(pg, 'show ip interface gi0/0')
    last_block(pg).locator('.pin').click()
    ok('evidências contadas no caderno', 'Evidências (2)' in pg.locator('.noc-tabs').inner_text())
    run_axe(pg, 'atendimento-evidencias')
    pg.click('#noc-tab-logs'); pg.fill('.noc-panel input[type=search]', 'retransmissions')
    ok('logs filtráveis', pg.locator('.noc-logs li').count() >= 3)
    pg.locator('.noc-logs .pin').first.click()
    ok('linha de log vira evidência', 'Evidências (3)' in pg.locator('.noc-tabs').inner_text())
    run_axe(pg, 'atendimento-logs')
    pg.click('#noc-tab-hip')
    pg.select_option('#hs-h-mtu', 'confirmada')
    pg.locator('.noc-hyp.st-confirmada details summary').click()
    pg.locator('.noc-hyp.st-confirmada input[type=checkbox]').nth(1).check()
    pg.select_option('#hs-h-timers', 'descartada')
    ok('hipóteses marcadas', pg.locator('.noc-hyp.st-confirmada').count() == 1 and pg.locator('.noc-hyp.st-descartada').count() == 1)
    run_axe(pg, 'atendimento-hipoteses')
    # correção, desfazer e refazer
    cmd(pg, 'conf t'); cmd(pg, 'int gi0/0'); cmd(pg, 'no ip mtu')
    pg.press('#noc-cmd', 'Control+z')
    ok('Ctrl+Z sai do modo de configuração', prompt(pg) == 'R3-FILIAL#', prompt(pg))
    ok('mudança aparece no caderno', 'Mudanças (1)' in pg.locator('.noc-tabs').inner_text())
    pg.click('button:has-text("Desfazer última alteração")')
    ok('desfazer remove a mudança', 'Mudanças (0)' in pg.locator('.noc-tabs').inner_text())
    cmd(pg, 'conf t'); cmd(pg, 'int gi0/0'); cmd(pg, 'no ip mtu'); cmd(pg, 'end')
    pg.click('button:has-text("Aguardar 10 s")'); pg.click('button:has-text("Aguardar 10 s")')
    cmd(pg, 'show ip ospf neighbor')
    ok('após a correção a vizinhança chega a FULL', 'FULL' in last_block(pg).inner_text(), last_block(pg).inner_text())
    pg.wait_for_timeout(1300)
    ok('alertas se atualizam sozinhos (todos OK)', pg.locator('.noc-al.bad').count() == 0)
    pg.click('button:has-text("Vizinhanças OSPF/BGP")')
    ok('topologia mostra as vizinhanças FULL', pg.locator('.noc-svg .tadj.ok').count() == 2 and pg.locator('.noc-svg .tadj.bad').count() == 0)
    pg.click('.noc-devs button:has-text("pc-caixa01")'); cmd(pg, 'ping 10.10.1.10')
    ok('caixa alcança o ERP', '0% packet loss' in last_block(pg).inner_text())
    pg.click('.noc-devs button:has-text("R3-FILIAL")'); cmd(pg, 'write memory')
    pg.click('#noc-tab-fech')
    pg.check('#dg-d-mtu')
    # 0.6: um comentário técnico único com quatro rótulos e o resultado declarado
    ok('comentário começa com o modelo de quatro rótulos', all(k in pg.input_value('#noc-comentario') for k in ['Problema:', 'Causa raiz:', 'Ações:', 'Resultado:']))
    pg.fill('#noc-comentario', 'Problema: caixas da filial Recife sem acesso ao ERP desde a mudança CHG-1907\nCausa raiz: ip mtu 1400 em R3 Gi0/0 diferente de R2 (1500): OSPF preso em EXSTART/EXCHANGE\nAções: no ip mtu na Gi0/0 de R3 e write memory\nResultado: vizinho FULL nos dois lados e ping do caixa ao ERP sem perda')
    pg.check('#st-resolvido')
    pg.click('button:has-text("Validar resolução")')
    ok('validação confirma o serviço', 'Serviço restaurado' in pg.locator('.noc-val').inner_text())
    run_axe(pg, 'atendimento-fechamento')
    xp0 = pg.locator('#xp').inner_text()
    pg.click('button:has-text("Encerrar atendimento")')
    ok('encerrar pede confirmação', pg.locator('.noc-total').count() == 0 and pg.locator('button:has-text("Confirmar: encerrar")').count() == 1)
    pg.click('button:has-text("Confirmar: encerrar")')
    pg.wait_for_selector('.noc-total')
    total = int(pg.locator('.noc-total strong').inner_text())
    ok('avaliação alta para atendimento completo', total >= 80, str(total))
    ok('resolveu e compreendeu', 'Resolveu e compreendeu' in pg.locator('.noc-score').inner_text())
    ok('resolução comentada e referências', pg.locator('.noc-res li').count() >= 4 and pg.locator('a[href*="cisco.com"]').count() >= 1)
    ok('XP complementar concedido', pg.locator('#xp').inner_text() != xp0, xp0)
    ok('XP da Central: +55 na primeira resolução completa', '+55' in pg.locator('.noc-score').inner_text(), pg.locator('.noc-score').inner_text()[-300:])
    ok('relatório mostra resultado declarado x real e as partes do comentário', 'Você declarou: Resolvido' in pg.inner_text('#app') and 'Coerente' in pg.inner_text('#app') and pg.locator('#rp-st').count() == 1)
    ok('rubrica 2 no relatório', all(k in pg.inner_text('.noc-table') for k in ['Causa raiz', 'Evidências', 'Correção', 'Validação', 'Documentação']))
    run_axe(pg, 'avaliacao')
    pg.reload(); pg.goto(URL + '#noc'); pg.wait_for_selector('.noc-queue')
    ok('resultado salvo no navegador', 'Resolvido e compreendido' in pg.locator('.noc-q').first.inner_text())

    # ---------- incidente 2: erro clássico e reinício ----------
    pg.click('.noc-q >> nth=1 >> button'); pg.wait_for_selector('#noc-cmd')
    pg.click('.noc-devs button:has-text("SW-CORE")'); cmd(pg, 'en'); cmd(pg, 'conf t'); cmd(pg, 'int gi0/2'); cmd(pg, 'switchport trunk allowed vlan 20'); cmd(pg, 'end')
    pg.click('.noc-devs button:has-text("pc-adm-2a")'); cmd(pg, 'ping 10.20.10.1')
    ok('substituir a lista de VLANs derruba outro setor', 'Destination Host Unreachable' in last_block(pg).inner_text())
    pg.click('button:has-text("Reiniciar cenário")'); pg.click('button:has-text("Confirmar: reiniciar")')
    pg.wait_for_selector('#noc-cmd')
    ok('reiniciar limpa terminal e mudanças', pg.locator('.term-out .tblock').count() == 0 and 'Mudanças (0)' in pg.locator('.noc-tabs').inner_text())
    if errs: ok('sem erros de página (desktop)', False, errs)
    ctx.close()

    # ---------- celular e tema escuro ----------
    for theme, vp in [('dark', (390, 844)), ('light', (390, 844)), ('dark', (1280, 900))]:
        c2 = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, color_scheme=theme); pg = c2.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL + '#noc'); pg.wait_for_selector('.noc-queue')
        pg.click('.noc-q >> nth=2 >> button'); pg.wait_for_selector('#noc-cmd')
        cmd(pg, 'traceroute 203.0.113.10')
        ok('traceroute mostra !N no gateway (%s %d)' % (theme, vp[0]), '!N' in last_block(pg).inner_text())
        if vp[0] < 900:
            # 0.6: no celular, topologia e terminal alternam; trocar não perde o que estava no terminal
            ok('celular: terminal visível e topologia escondida no início (%s)' % theme, pg.locator('#noc-pane-term').is_visible() and not pg.locator('#noc-pane-topo').is_visible())
            pg.click('.noc-panes button:has-text("Topologia")')
            ok('celular: alternar para a topologia (%s)' % theme, pg.locator('#noc-pane-topo').is_visible() and not pg.locator('#noc-pane-term').is_visible())
        else:
            ok('computador: topologia e terminal lado a lado (%s)' % theme, pg.evaluate("(() => { const a = document.querySelector('#noc-pane-topo').getBoundingClientRect(), b = document.querySelector('#noc-pane-term').getBoundingClientRect(); return a.right <= b.left + 1 && Math.abs(a.top - b.top) < 4; })()"))
        pg.click('button:has-text("Endereços e VLANs")')
        run_axe(pg, 'atendimento-%s-%d' % (theme, vp[0]))
        if vp[0] < 900:
            pg.click('.noc-panes button:has-text("Terminal")')
            ok('celular: voltar ao terminal preserva a saída (%s)' % theme, '!N' in last_block(pg).inner_text())
        sw = pg.evaluate('document.documentElement.scrollWidth')
        ok('sem rolagem horizontal da página (%s %d)' % (theme, vp[0]), sw <= vp[0] + 1, str(sw))
        if errs: ok('sem erros de página', False, errs)
        c2.close()
    b.close()
print('%d/%d verificações da Central' % (n - bad, n))
sys.exit(1 if bad else 0)
