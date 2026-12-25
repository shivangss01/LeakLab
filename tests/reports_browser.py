"""Exercise the offline PDF previews on desktop and phone. Requires Playwright and PyMuPDF."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory

import fitz
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = (root / "LeakLab-Check.html").as_uri()

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    out=Path(os.environ.get('REPORT_DIR',tmp))
    out.mkdir(parents=True,exist_ok=True)
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    for width in (1366,390,320):
        page=browser.new_page(viewport={"width":width,"height":880})
        page.set_default_timeout(4500)
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("request",lambda r: errors.append(r.url) if r.url.startswith(("https:","http:")) else None)
        page.goto(url)
        page.evaluate("window.print=()=>window.printed=true")
        def verify(name,include,exclude=()):
            assert page.is_visible('#reader')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,name)
            page.evaluate('window.printed=false')
            page.click('#savePaper')
            assert page.evaluate("window.printed")
            if width==1366:
                path=out/(name+'.pdf')
                page.pdf(path=str(path),prefer_css_page_size=True,print_background=True)
                with fitz.open(path) as doc:
                    result=' '.join(' '.join(p.get_text() for p in doc).split())
                    print(name,len(doc),len(result),flush=True)
                    assert len(doc)==1,(name,result[-260:])
                    for word in include: assert word in result,(word,result[-220:])
                    for word in exclude: assert word not in result,word
            page.click('#closePaper')
            assert page.is_hidden('#reader')
        def audit():
            page.click('#check')
            page.wait_for_selector('#findings')
        page.click('#bench')
        verify('LeakLab-benchmarks',['25 / 30','34 / 36','323 / 359','71 / 72','0 / 718','Two legitimate','497 of 497'])
        page.click('#iris')
        audit()
        assert '83.3%' in page.inner_text('#reality')
        assert 'petal_width_cm' in page.inner_text('#flags')
        page.click('#paperBtn')
        verify('Iris',['Iris flowers','83.3%','Strong signal','CC BY 4.0'],['virginica','setosa'])
        page.click('#tickets')
        audit()
        page.click('#groupsBtn')
        page.click('#paperBtn')
        verify('LeakLab-audit',['92.7%','73.3%','42.5 percentage points','resolved_by'],['T0001','Portal','Phone','Network','Chat','Connectivity'])
        assert page.is_visible('#sliceResults')
        page.click('#sample')
        audit()
        page.click('#paperBtn')
        verify('Students',['Whole groups','45','certificate'],['L001'])
        page.click('#placements')
        audit()
        page.click('#paperBtn')
        verify('Placement',['95.8%','80.8%','15.0 percentage points'])
        page.click('#open')
        page.set_input_files('#file',dict(name='private_name.csv',mimeType='text/csv',buffer=b'answer,sample_data\nsecret1,4\nsecret2,3\nsecret3,4\nsecret2,6'))
        page.wait_for_selector('#picker',state='hidden')
        page.select_option('#target',label='answer')
        page.fill('#moment','Before decision')
        audit()
        page.click('#paperBtn')
        verify('Paused',['Scoring paused','Before decision'],['private_name','secret1','secret2'])
        page.fill('#moment','Another time')
        assert not page.is_visible('#paperBtn')
        assert not errors,errors
        print('Offline reports OK',width,flush=True)
        page.close()
    browser.close()
