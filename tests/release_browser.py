"""Release checks against the exact public site, exercised through native controls."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
site = root / 'public' / 'index.html'
assert site.read_bytes() == (root / 'LeakLab-Check.html').read_bytes()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1440, 1024, 768, 390, 320):
        pg = browser.new_page(viewport={'width':width,'height':768})
        pg.set_default_timeout(5000)
        errors = []
        pg.on('pageerror',lambda e: errors.append(str(e)))
        pg.on('request',lambda r:errors.append(r.url) if r.url.startswith(('https:','http:')) else None)
        pg.goto(site.as_uri())
        def fits():
            assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth'), width
        fits()
        assert pg.locator('#check').bounding_box()['y'] < 690
        pg.click('#guideBtn')
        assert pg.is_visible('#guide')
        pg.keyboard.press('Escape')
        for id,example,n in [('iris','iris',3),('tickets','support',3),('sample','repeat-students',2),('placements','placements',2)]:
            pg.click('#'+id)
            fits()
            assert pg.locator('#segments circle').count()==n
            with pg.expect_download() as file:
                pg.click('#sampleDownload')
            download = file.value
            assert download.suggested_filename == example+'.csv'
            assert download.path().read_text()==(root/'examples'/download.suggested_filename).read_text()
        pg.click('#runAgain')
        pg.wait_for_selector('#findings')
        assert '95.8%' in pg.inner_text('#reality')
        pg.click('#editSetup')
        assert pg.evaluate("document.activeElement.id==='target'")
        pg.click('#demoBtn')
        frame=pg.frame_locator('iframe')
        frame.locator('#reveal').click()
        assert frame.locator('#acc').inner_text()=='77.5%'
        frame.locator('#reset').click()
        assert frame.locator('#acc').inner_text()=='97.5%'
        frame.locator('#method').click()
        frame.locator('#close').click()
        with pg.expect_download() as csv:
            frame.locator('#download').click()
        assert len(csv.value.path().read_text().splitlines())==121
        pg.click('#demo .close')
        pg.click('#open')
        pg.locator('#drop').evaluate("""zone=>{
          const dt=new DataTransfer();
          dt.items.add(new File(['score,label\\n'+Array.from({length:50},(_,i)=>i+','+i%2).join('\\n')],'local.csv',{type:'text/csv'}));
          zone.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
        }""")
        pg.wait_for_selector('#picker',state='hidden')
        assert pg.is_hidden('#sampleDownload')
        assert pg.inner_text('#filename')=='local.csv'
        pg.select_option('#target',label='label')
        pg.select_option('[aria-label="Role of score"]','input')
        pg.fill('#moment','Before the event')
        pg.click('#check')
        pg.wait_for_selector('#findings')
        pg.click('#groupsBtn')
        assert 'No eligible' in pg.inner_text('#sliceResults')
        pg.click('#explainBtn')
        assert pg.is_visible('#rowNarrative')
        fits()
        assert not errors,errors
        pg.close()
        print('Public site passed',width,flush=True)
    browser.close()
