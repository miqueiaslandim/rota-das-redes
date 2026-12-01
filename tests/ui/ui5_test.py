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
        ok(f'{t} aba Método ativa', pg.locator('button.tab[aria-current=page]').inner_text()=='Método')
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
        pg.goto(U); pg.wait_for_selector('.hero h1')
        ok(f'{t} título sóbrio', pg.inner_text('.hero h1')=='Estude redes no seu ritmo.')
        ok(f'{t} sem erros', not errs, errs)
        pg.close()
    b.close()
print(f'{n-bad}/{n}'); raise SystemExit(bad)
