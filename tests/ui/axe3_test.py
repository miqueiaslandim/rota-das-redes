import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
from playwright.sync_api import sync_playwright
axe=open(str(_rr.ROOT/'node_modules'/'axe-core'/'axe.min.js')).read()
URL = _rr.URL
bad=0
def run(pg,label):
    global bad
    r=pg.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})")
    for v in r['violations']:
        bad+=1; print('VIOL',label,v['id'],v['impact'],len(v['nodes']),v['nodes'][0]['html'][:140].replace('\n',' '))
with sync_playwright() as p:
    b=_rr.launch(p)
    # 0.6: três temas — claro, escuro e alto contraste (escolhido em Aparência e lembrado no navegador)
    for theme in ['light','dark','contrast']:
        for vp in [(1280,900),(390,844)]:
            pg=b.new_page(color_scheme='dark' if theme=='contrast' else theme,viewport={'width':vp[0],'height':vp[1]})
            # A preferência real elimina a transição de opacidade do toast durante
            # a medição de contraste, sem deixar nós de fora da análise.
            pg.add_init_script("try{localStorage.setItem('rota-das-redes:movimento','reduzir')}catch(e){}")
            if theme=='contrast': pg.add_init_script("try{localStorage.setItem('rota-das-redes:tema','contraste')}catch(e){}")
            errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
            pg.goto(URL); pg.wait_for_selector('.hero h1'); pg.add_script_tag(content=axe)
            tag=f'{theme}-{vp[0]}'
            run(pg,tag+' inicio')
            pg.goto(URL+'#trilha'); pg.wait_for_selector('.tracks'); run(pg,tag+' trilhas')
            # 0.6: uma página por trilha; as estações abrem dentro dela
            for slug,sids in [('fundamentos',['f1','f3']),('ccna',['c2']),('ccnp',['e6']),('ccie',['x1','x8'])]:
                pg.goto(URL+'#trilha/'+slug); pg.wait_for_selector('.track-head h1'); run(pg,tag+' trilha '+slug)
                for sid in sids:
                    pg.click('#sh-'+sid); run(pg,tag+' estacao '+sid)
            pg.click('#sh-x8')
            # treinar CCIE
            pg.goto(URL+'#treinar'); pg.wait_for_selector('.seg.lvl'); pg.click('.seg.lvl button:has-text("CCIE")'); run(pg,tag+' treinar-ccie')
            pg.click('.seg-btn:has-text("Tickets")'); pg.click('.acc-h >> nth=0'); run(pg,tag+' ticket')
            pg.click('.seg-btn:has-text("Quiz")'); pg.click('button:has-text("Começar")'); pg.wait_for_selector('.opt'); pg.click('.opt >> nth=0'); pg.wait_for_timeout(900); run(pg,tag+' quiz-resposta')
            # labs
            pg.goto(URL+'#labs'); pg.wait_for_selector('.acc-h'); pg.click('#lh-lab4'); pg.wait_for_selector('#lc-lab4 .opt'); run(pg,tag+' lab-check')
            pg.click('#lc-lab4 .opt >> nth=0'); pg.wait_for_timeout(700); run(pg,tag+' lab-check-resp')
            # recursos ccie
            pg.goto(URL+'#recursos'); pg.wait_for_selector('.rcard'); pg.click('.chipbtn:text-is("Associado")'); run(pg,tag+' recursos-cursos-filtro')
            pg.click('.seg-btn:has-text("CCIE")'); run(pg,tag+' recursos-ccie')
            for t in ['ferramentas','comandos','pcap','sobre','metodo','progresso','noc']:
                pg.goto(URL+'#'+t); pg.wait_for_timeout(200); run(pg,tag+' '+t)
            if errs: print('ERRS',tag,errs); bad+=1
            pg.close()
print('violações:',bad)
sys.exit(1 if bad else 0)
