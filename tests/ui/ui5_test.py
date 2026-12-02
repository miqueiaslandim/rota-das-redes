import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
from playwright.sync_api import sync_playwright
U = _rr.URL; bad=0; n=0
def ok(name,c,x=''):
    global bad,n; n+=1
    if not c: bad+=1; print('FAIL',name,x)
    else: print('PASS',name)
with sync_playwright() as p:
    b=_rr.launch(p)
    for vp in [{'width':1280,'height':900},{'width':375,'height':800}]:
        pg=b.new_page(viewport=vp); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.goto(U+'#metodo'); pg.wait_for_selector('.metodo-passos')
        t=vp['width']
        ok(f'{t} aba Métodos ativa', pg.locator('button.tab[aria-current=page]').inner_text()=='Métodos')
        ok(f'{t} 9 passos', pg.locator('.metodo-passos li').count()==9)
        ok(f'{t} semana 7 dias', pg.locator('.metodo-semana .card').count()==7)
        ok(f'{t} sem overflow horizontal', pg.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'))
        ok(f'{t} timer 25:00', pg.inner_text('.metodo-tempo')=='25:00')
        pg.click('button:has-text("Iniciar")'); pg.wait_for_timeout(2300)
        v=pg.inner_text('.metodo-tempo'); ok(f'{t} timer corre', v in ('24:58','24:57'), v)
        ok(f'{t} botão vira Pausar', pg.locator('button:has-text("Pausar")').count()==1)
        pg.click('button:has-text("Pausar")'); pg.wait_for_timeout(1500); v2=pg.inner_text('.metodo-tempo'); pg.wait_for_timeout(1200)
        ok(f'{t} pausa congela', pg.inner_text('.metodo-tempo')==v2)
        pg.click('button:has-text("Reiniciar")'); ok(f'{t} reinicia', pg.inner_text('.metodo-tempo')=='25:00')
        # o bloco de foco continua contando enquanto a pessoa estuda em outra aba do site
        pg.click('button:has-text("Iniciar")'); pg.evaluate("location.hash='#trilha'"); pg.wait_for_timeout(2300); pg.evaluate("location.hash='#metodo'"); pg.wait_for_selector('.metodo-tempo')
        v3 = pg.inner_text('.metodo-tempo'); ok(f'{t} timer continua ao trocar de aba', v3 in ('24:58', '24:57', '24:56') and pg.locator('.metodo-timer button:has-text("Pausar")').count() == 1, v3)
        pg.click('button:has-text("Reiniciar")'); ok(f'{t} reinicia depois de trocar de aba', pg.inner_text('.metodo-tempo')=='25:00' and pg.locator('.metodo-timer button:text-is("Iniciar")').count() == 1)
        pg.goto(U); pg.wait_for_selector('.hero h1')
        ok(f'{t} título sóbrio', pg.inner_text('.hero h1')=='Estude redes no seu ritmo.')
        ok(f'{t} sem erros', not errs, errs)
        pg.close()
    b.close()
print(f'{n-bad}/{n}'); raise SystemExit(bad)
