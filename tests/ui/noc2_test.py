"""Central de Operações — consolidação na interface: retomada após recarregar, modo avaliação às cegas, terminal e topologia
ampliáveis, relato de erro sem telemetria, apagar progresso, acessibilidade (axe) nos novos estados e no celular."""
import sys, os, time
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


def run_axe(pg, label, ctx=None):
    global bad
    if not pg.evaluate("typeof axe !== 'undefined'"): pg.add_script_tag(content=axe)
    r = pg.evaluate("c => axe.run(c ? c : {exclude:[['#toasts']]},{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})", ctx)
    for v in r['violations']:
        bad += 1; print('FAIL axe', label, v['id'], v['impact'], len(v['nodes']), v['nodes'][0]['html'][:160].replace('\n', ' '))
    if not r['violations']: print('PASS axe', label)


def cmd(pg, c):
    pg.fill('#noc-cmd', c); pg.press('#noc-cmd', 'Enter')


def last_block(pg):
    return pg.locator('.term-out .tblock').last


def prompt(pg):
    return pg.locator('.term-prompt').inner_text()


def go_noc(pg):
    # goto para o mesmo endereço com o mesmo hash não recarrega a página: nesse caso, recarrega
    if pg.url.endswith('#noc'): pg.reload()
    else: pg.goto(URL + '#noc')
    pg.wait_for_selector('.noc-queue')


with sync_playwright() as p:
    b = _rr.launch(p)
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); pg = ctx.new_page(); errs = []; ext = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('request', lambda r: ext.append(r.url) if r.url.startswith('http') and not r.url.startswith(URL.rsplit('/', 1)[0]) and 'fonts.' not in r.url else None)
    go_noc(pg)

    # ---------- retomada ----------
    pg.click('.noc-q >> nth=0 >> button:has-text("Atender")'); pg.wait_for_selector('#noc-cmd')
    cmd(pg, 'ping 10.10.1.10')
    pg.click('.noc-devs button:has-text("R3-FILIAL")'); cmd(pg, 'show running-config')
    ok('treino: dica para quem esquece o enable', 'exige o modo privilegiado' in last_block(pg).inner_text())
    cmd(pg, 'enable'); cmd(pg, 'configure terminal'); cmd(pg, 'interface gi0/0')
    cmd(pg, 'do show ip ospf neighbor'); last_block(pg).locator('.pin').click()
    pg.click('#noc-tab-hip'); pg.select_option('#hs-h-mtu', 'analise')
    pg.locator('.noc-hyp.st-analise details summary').click(); pg.wait_for_timeout(2600)
    ok('caderno: o relógio não fecha "Evidências associadas" aberto pela pessoa', pg.locator('.noc-hyp.st-analise details[open]').count() == 1)
    pg.locator('.noc-hyp.st-analise input[type=checkbox]').first.check(); pg.wait_for_timeout(1200)
    ok('caderno: associar evidência mantém o detalhe aberto', pg.locator('.noc-hyp.st-analise details[open]').count() == 1)
    pg.click('#noc-tab-fech'); pg.fill('#noc-comentario', 'Causa raiz: suspeita de MTU diferente entre R2 e R3'); pg.check('#st-inconclusivo')
    pg.wait_for_timeout(700)
    ok('indicador de salvamento', 'Salvo neste navegador' in pg.inner_text('#noc-save'))
    pg.evaluate('window.scrollTo(0, document.body.scrollHeight)'); pg.reload(); go_noc(pg); pg.wait_for_timeout(300)
    ok('ao recarregar, a página começa do topo (onde está o Continuar)', pg.evaluate('window.scrollY') == 0, str(pg.evaluate('window.scrollY')))
    ok('fila mostra o atendimento em andamento', pg.locator('.noc-inprog').count() == 1 and pg.locator('button:has-text("Continuar")').count() == 1)
    run_axe(pg, 'fila com atendimento em andamento')
    pg.click('button:has-text("Continuar")'); pg.wait_for_selector('#noc-cmd')
    ok('retomada: mesmo equipamento e mesmo modo de configuração', prompt(pg) == 'R3-FILIAL(config-if)#', prompt(pg))
    ok('retomada: tela do terminal refeita a partir do registro', pg.locator('.term-out .tblock').count() >= 4 and 'EXSTART' in pg.locator('.term-out').inner_text())
    ok('retomada: evidência e hipótese preservadas', 'Evidências (1)' in pg.inner_text('.noc-tabs') and 'Hipóteses (1)' in pg.inner_text('.noc-tabs'))
    pg.click('#noc-tab-fech'); ok('retomada: comentário e resultado declarado preservados', pg.input_value('#noc-comentario') == 'Causa raiz: suspeita de MTU diferente entre R2 e R3' and pg.is_checked('#st-inconclusivo'))
    ok('retomada: sem aviso de divergência', pg.locator('.noc-warn').count() == 0)
    pg.press('#noc-cmd', 'ArrowUp'); ok('retomada: histórico de comandos (↑)', pg.input_value('#noc-cmd') == 'do show ip ospf neighbor', pg.input_value('#noc-cmd'))

    # ---------- terminal ampliável ----------
    font0 = pg.evaluate("getComputedStyle(document.querySelector('.term-out')).fontSize")
    pg.click('button[aria-label="Aumentar a letra do terminal"]'); pg.click('button[aria-label="Aumentar a letra do terminal"]')
    font1 = pg.evaluate("getComputedStyle(document.querySelector('.term-out')).fontSize")
    ok('terminal: aumentar a letra', float(font1[:-2]) > float(font0[:-2]), font0 + ' → ' + font1)
    pg.click('.noc-term button:has-text("Expandir")')
    bb = pg.locator('.noc-term').bounding_box()
    ok('terminal: expandir ocupa a janela', bb['width'] >= 1270 and bb['height'] >= 890, str(bb))
    ok('terminal expandido: foco no comando', pg.evaluate("document.activeElement.id") == 'noc-cmd')
    run_axe(pg, 'terminal expandido')
    pg.keyboard.press('Escape')
    ok('terminal: Esc restaura', pg.locator('.noc-term').bounding_box()['width'] < 900 and pg.locator('.noc-term.noc-max').count() == 0)
    h0 = pg.locator('.term-screen').bounding_box()['height']
    pg.evaluate("document.querySelector('.term-screen').style.height='300px'"); pg.wait_for_timeout(500)
    ok('terminal: altura ajustável (alça de redimensionar)', abs(pg.locator('.term-screen').bounding_box()['height'] - 300) < 3 and pg.evaluate("getComputedStyle(document.querySelector('.term-screen')).resize") == 'vertical')

    # ---------- topologia: zoom e expansão ----------
    vb0 = pg.get_attribute('.noc-svg', 'viewBox')
    pg.click('button[aria-label="Aumentar zoom da topologia"]'); vb1 = pg.get_attribute('.noc-svg', 'viewBox')
    ok('topologia: zoom altera a área visível', vb0 != vb1 and float(vb1.split()[2]) < float(vb0.split()[2]), vb0 + ' → ' + vb1)
    box = pg.locator('.noc-topo').bounding_box(); pg.mouse.move(box['x'] + 200, box['y'] + 150); pg.mouse.down(); pg.mouse.move(box['x'] + 120, box['y'] + 110, steps=5); pg.mouse.up()
    vb2 = pg.get_attribute('.noc-svg', 'viewBox'); ok('topologia: arrastar move a área com zoom', vb2 != vb1, vb1 + ' → ' + vb2)
    pg.click('button[aria-label="Ajustar a topologia à área"]'); ok('topologia: ajustar volta ao todo', pg.get_attribute('.noc-svg', 'viewBox') == vb0)
    pg.click('.noc-topo-card button:has-text("Expandir")'); bb = pg.locator('.noc-topo-card').bounding_box()
    ok('topologia: expandir ocupa a janela', bb['width'] >= 1270, str(bb))
    pg.locator('.tn[data-dev="R2"]').click(); ok('topologia expandida: clicar no equipamento ainda troca o terminal', prompt(pg).startswith('R2-WAN'), prompt(pg))
    run_axe(pg, 'topologia expandida')
    pg.keyboard.press('Escape'); ok('topologia: Esc restaura', pg.locator('.noc-topo-card.noc-max').count() == 0)

    # ---------- relato de erro sem telemetria ----------
    ext.clear()
    pg.click('button:has-text("Reportar problema")'); pg.wait_for_selector('dialog[open]')
    pg.fill('#fb-desc', 'Saída de teste para o relato.')
    ok('relato: contexto começa fora do rascunho', not pg.is_checked('#fb-ctx') and 'INC-4821' not in pg.input_value('#fb-prev'))
    pg.check('#fb-ctx')
    prev = pg.input_value('#fb-prev'); href = pg.get_attribute('dialog a', 'href')
    ok('relato: prévia com descrição e contexto do chamado', 'Saída de teste para o relato.' in prev and 'INC-4821' in prev and 'R2-WAN' in prev)
    import re as _re
    ok('relato: informa a versão do site', _re.search(r'Versão do site: \d+\.\d+\.\d+', prev) is not None, prev[-200:])
    ok('relato: anotações do aluno não vão para o texto', 'suspeita de MTU' not in prev)
    ok('relato: link do GitHub sem conteúdo do rascunho', href == 'https://github.com/miqueiaslandim/rota-das-redes/issues/new')
    pg.uncheck('#fb-ctx'); ok('relato: contexto pode ser retirado', 'INC-4821' not in pg.input_value('#fb-prev'))
    run_axe(pg, 'diálogo de relato', {'include': [['dialog']]})
    pg.click('dialog button:has-text("Fechar")')
    ok('relato: nada foi enviado pela página', ext == [], str(ext))
    pg.wait_for_selector('dialog', state='detached', timeout=3000)
    ok('relato: diálogo fecha e some', pg.locator('dialog').count() == 0)
    ok('relato: foco volta para a página', pg.evaluate("document.activeElement && document.activeElement !== document.body"))

    # ---------- modo avaliação às cegas ----------
    pg.click('button:has-text("← Fila de chamados")'); pg.click('.noc-modes button:has-text("Avaliação às cegas")')
    ids = pg.locator('.noc-q-id').all_inner_texts()
    ok('avaliação: fila sem área nem protocolo', all('OSPF' not in x and 'BGP' not in x and 'VLAN' not in x for x in ids), str(ids))
    ok('avaliação: avisa quando não será às cegas', 'não será às cegas' in pg.locator('.noc-q').first.inner_text())
    pg.click('.noc-q >> nth=2 >> button:has-text("Atender")'); pg.wait_for_selector('#noc-cmd')
    page_txt = pg.inner_text('.noc-head') + pg.inner_text('.noc-ticket')
    ok('avaliação: cabeçalho e chamado sem o protocolo', 'BGP' not in page_txt and 'modo avaliação (às cegas)' in page_txt, page_txt[:200])
    ok('avaliação: sem camada de vizinhanças e sem aba de dicas', pg.locator('button:has-text("Vizinhanças OSPF/BGP")').count() == 0 and pg.locator('#noc-tab-dicas').count() == 0)
    pg.click('#noc-tab-hip'); ok('avaliação: catálogo geral de hipóteses', pg.locator('.noc-hyp').count() == 18)
    pg.click('#noc-tab-fech'); ok('avaliação: sem validação assistida e com diagnóstico estruturado', pg.locator('button:has-text("Validar resolução")').count() == 0 and pg.locator('#dgv-dev').count() == 1)
    run_axe(pg, 'atendimento em modo avaliação')
    pg.select_option('#dgv-dev', 'R1'); pg.select_option('#dgv-cat', 'bgp'); pg.fill('#dgv-txt', 'R1 não faz next-hop-self para o vizinho iBGP')
    pg.click('button:has-text("Encerrar atendimento")'); pg.click('button:has-text("Confirmar: encerrar")'); pg.wait_for_selector('.noc-total')
    ok('avaliação: relatório indica o modo', 'Modo avaliação (às cegas)' in pg.inner_text('.page'))
    ok('avaliação: diagnóstico estruturado avaliado', 'Tecnologia correta; equipamento correto' in pg.inner_text('.noc-table'))
    run_axe(pg, 'relatório do modo avaliação')
    go_noc(pg)
    ok('avaliação: fila registra a avaliação', 'Avaliado 1x' in pg.locator('.noc-q').nth(2).inner_text())
    ok('modo escolhido é lembrado', pg.get_attribute('.noc-modes button:has-text("Avaliação às cegas")', 'aria-pressed') == 'true')

    # ---------- colar um bloco de configuração executa linha a linha ----------
    pg.click('.noc-modes button:has-text("Treino")'); pg.click('.noc-q >> nth=1 >> button:has-text("Atender")'); pg.wait_for_selector('#noc-cmd')
    pg.click('.noc-devs button:has-text("SW-CORE")'); n0 = pg.locator('.term-out .tblock').count()
    # alguns navegadores não deixam um evento de colar criado por script carregar dados: nesse caso o teste é pulado
    # e avisado (não conta como aprovado), e a colagem real precisa de conferência manual nesse navegador
    sint = pg.evaluate("() => { try { const dt = new DataTransfer(); dt.setData('text/plain', 'a\\nb'); const e = new ClipboardEvent('paste', { clipboardData: dt }); return !!(e.clipboardData && e.clipboardData.getData('text/plain') === 'a\\nb'); } catch (x) { return false; } }")
    if not sint:
        print('SKIP colar: este navegador não permite evento de colar sintético com dados; conferir a colagem real manualmente')
    pg.evaluate("""() => { const i = document.getElementById('noc-cmd'), dt = new DataTransfer();
      dt.setData('text/plain', 'enable\\nconfigure terminal\\ninterface gi0/2\\n switchport trunk allowed vlan add 20\\n!\\nend\\nshow interfaces trunk');
      i.focus(); i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }""")
    if sint:
        blocks = pg.locator('.term-out .tblock').all_inner_texts()[n0:]
        ok('colar: cada linha vira um comando (6 linhas executadas)', len(blocks) == 6, len(blocks))
        ok('colar: sem erro e "!" tratado como comentário', not any('% Invalid' in x for x in blocks), blocks)
        ok('colar: a última linha sem quebra fica digitada', pg.input_value('#noc-cmd') == 'show interfaces trunk' and prompt(pg) == 'SW-CORE#', (pg.input_value('#noc-cmd'), prompt(pg)))
        pg.press('#noc-cmd', 'Enter'); ok('colar: a correção colada vale', '10,20,30' in last_block(pg).inner_text())
    pg.click('button:has-text("← Fila de chamados")')

    # ---------- apagar progresso apaga atendimentos em andamento ----------
    ok('antes de apagar: atendimentos em andamento existem', pg.locator('.noc-inprog').count() == 2)
    pg.evaluate("location.hash='#progresso'"); pg.wait_for_selector("text=Apagar meu progresso neste navegador")
    pg.click("text=Apagar meu progresso neste navegador"); pg.click("text=Clique de novo para confirmar"); pg.wait_for_timeout(300)
    go_noc(pg); ok('apagar progresso também apaga atendimentos em andamento', pg.locator('.noc-inprog').count() == 0)
    if errs: ok('sem erros de página (desktop)', False, errs)
    ctx.close()

    # ---------- celular ----------
    for theme in ['light', 'dark']:
        c2 = b.new_context(viewport={'width': 390, 'height': 844}, color_scheme=theme); pg = c2.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        go_noc(pg); pg.click('.noc-q >> nth=1 >> button:has-text("Atender")'); pg.wait_for_selector('#noc-cmd')
        pg.click('.noc-term button:has-text("Expandir")'); bb = pg.locator('.noc-term').bounding_box()
        ok('celular (%s): terminal expandido ocupa a tela' % theme, bb['width'] >= 389 and bb['height'] >= 840, str(bb))
        cmd(pg, 'ping 10.20.20.1'); ok('celular (%s): comando funciona com o terminal expandido' % theme, 'Destination Host Unreachable' in last_block(pg).inner_text())
        pg.keyboard.press('Escape')
        sw = pg.evaluate('document.documentElement.scrollWidth'); ok('celular (%s): sem rolagem horizontal' % theme, sw <= 391, str(sw))
        # barra de abas: a aba atual fica visível e a borda indica abas escondidas
        vis = []
        for tab in ['sobre', 'pcap', 'noc', 'trilha']:
            pg.evaluate("location.hash='#%s'" % tab); pg.wait_for_timeout(250)
            vis.append(pg.evaluate("() => { const n = document.querySelector('#tabs'), c = n.querySelector('[aria-current]'), a = n.getBoundingClientRect(), b = c.getBoundingClientRect(); return b.left >= a.left - 1 && b.right <= a.right + 1 && (n.classList.contains('more-l') || n.classList.contains('more-r')); }"))
        ok('celular (%s): aba atual visível na barra e indicação de mais abas' % theme, all(vis), str(vis))
        run_axe(pg, 'celular %s' % theme)
        if errs: ok('sem erros de página (celular)', False, errs)
        c2.close()
    b.close()
print('%d/%d verificações da Central (consolidação)' % (n - bad, n))
sys.exit(1 if bad else 0)
