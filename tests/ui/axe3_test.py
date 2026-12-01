import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _rr
from playwright.sync_api import sync_playwright
axe=open(str(_rr.ROOT/'node_modules'/'axe-core'/'axe.min.js')).read()
URL = _rr.URL
bad=0
def run(pg,label):
    global bad
    r=pg.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','best-practice']})")
    for v in r['violations']:
        bad+=1; print('VIOL',label,v['id'],v['impact'],len(v['nodes']),v['nodes'][0]['html'][:140].replace('\n',' '))
with sync_playwright() as p:
    b=_rr.launch(p)
    for theme in ['light','dark']:
        for vp in [(1280,900),(390,844)]:
            pg=b.new_page(color_scheme=theme,viewport={'width':vp[0],'height':vp[1]})
            errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
            pg.goto(URL); pg.wait_for_selector('.hero h1'); pg.add_script_tag(content=axe)
            tag=f'{theme}-{vp[0]}'
            run(pg,tag+' trilha')
            for sid in ['f1','f3','c2','e6','x1','x8']:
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
            pg.goto(URL+'#recursos'); pg.wait_for_selector('.rcard'); pg.click('.seg-btn:has-text("CCIE")'); run(pg,tag+' recursos-ccie')
            for t in ['comandos','pcap','sobre','metodo']:
                pg.goto(URL+'#'+t); pg.wait_for_timeout(200); run(pg,tag+' '+t)
            if errs: print('ERRS',tag,errs); bad+=1
            pg.close()
print('violações:',bad)
