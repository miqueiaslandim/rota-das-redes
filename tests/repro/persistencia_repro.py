"""Reproducao dos bugs de persistencia da auditoria. Usa so seletores que existem na versao antiga e na nova,
entao pode ser apontado (RR_URL) para qualquer versao do site. Saida: uma linha por caso."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ui'))
import _rr
from playwright.sync_api import sync_playwright
import json,re
U=_rr.URL
cases={'gm-xp-string':{'gm':{'xp':'abc'}},'gm-xp-negativo':{'gm':{'xp':-500}},'gm-xp-enorme':{'gm':{'xp':1e308}},'qh-string':{'qh':'x'},'labs-array':{'labs':[1,2]},'tickets-null':{'tickets':None},'pcapN-string':{'pcapN':'9'},'qh-null':{'qh':None},'quiz-null':{'quiz':None},'trainer-null':{'trainer':None}}
with sync_playwright() as p:
    b=_rr.launch(p)
    for name,val in cases.items():
        ctx=b.new_context(); pg=ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)[:80]))
        pg.add_init_script(f"localStorage.setItem('rota-das-redes:v1',{json.dumps(json.dumps(val))})")
        pg.goto(U); pg.wait_for_timeout(400)
        t=pg.inner_text('body'); bad=re.findall(r'NaN|undefined|Infinity|\[object',t)
        # tenta agir: abrir quiz e responder
        acted='-'
        try:
            pg.evaluate("location.hash='#treinar'"); pg.wait_for_timeout(250)
            pg.locator('button:has-text("Quiz")').first.click(timeout=1500); pg.wait_for_timeout(250)
            pg.locator('button:has-text("Começar"), button:has-text("Iniciar")').first.click(timeout=1500); pg.wait_for_timeout(250)
            pg.locator('.opt, .option, button.choice').first.click(timeout=1500); pg.wait_for_timeout(300)
            acted='respondeu'
        except Exception as e: acted='nao-conseguiu('+str(e)[:40]+')'
        t2=pg.inner_text('body'); bad2=re.findall(r'NaN|undefined|Infinity|\[object',t2)
        print(f"{name:16} texto_ruim_ao_carregar={bad} acao={acted} texto_ruim_depois={bad2} erros={sorted(set(errs))[:2]}")
        ctx.close()
    # json inválido + ação: perde dado?
    ctx=b.new_context(); pg=ctx.new_page(); pg.add_init_script("localStorage.getItem('x1')||localStorage.setItem('rota-das-redes:v1','{\"labs\":{\"lab1\":true},\"gm\":{\"xp\":900},CORRUPTO'); localStorage.setItem('x1','1')")
    pg.goto(U); pg.wait_for_timeout(300)
    before=pg.evaluate("localStorage.getItem('rota-das-redes:v1')")
    pg.evaluate("location.hash='#treinar'"); pg.wait_for_timeout(200)
    try:
        pg.locator('button:has-text("Quiz")').first.click(timeout=1500); pg.locator('button:has-text("Começar"), button:has-text("Iniciar")').first.click(timeout=1500); pg.locator('.opt, .option, button.choice').first.click(timeout=1500)
    except Exception as e: print('acao falhou',str(e)[:60])
    pg.wait_for_timeout(300)
    after=pg.evaluate("localStorage.getItem('rota-das-redes:v1')")
    bk=pg.evaluate("Object.keys(localStorage).filter(k=>k.indexOf('rota-das-redes:backup:')===0).map(k=>localStorage.getItem(k))")
    print('JSON corrompido antes:',before[:60]); print('depois da ação:',(after or '')[:80], '| original preservado no mesmo lugar:', 'CORRUPTO' in (after or ''), '| copia de seguranca com o original:', any('CORRUPTO' in (x or '') for x in bk))
    aviso=re.findall(r'navegador bloqueou|ilegíveis',pg.inner_text('body') if pg.evaluate("location.hash='#trilha'") is None else '')
    pg.wait_for_timeout(200); aviso=re.findall(r'navegador bloqueou|ilegíveis',pg.inner_text('body')); print('aviso exibido:',aviso)
    b.close()
