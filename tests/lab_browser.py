"""Offline smoke tests for three-class, group and scenario controls."""
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright

url=(Path(__file__).resolve().parents[1]/'LeakLab-Check.html').as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1366,390,320):
        pg=browser.new_page(viewport={'width':width,'height':960})
        pg.set_default_timeout(4000)
        errors=[]
        pg.on('pageerror',lambda exc:errors.append(str(exc)))
        remote=[]
        pg.on('request',lambda r: remote.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
        pg.goto(url)
        def snap(step):
            assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth'),step
            if os.environ.get('LAB_INSPECT'):
                pg.locator('#mentor').screenshot(path=f'{step}{width}.png')
        pg.click('#tickets')
        pg.click('#check')
        pg.wait_for_selector('#findings')
        assert '73.3%' in pg.inner_text('#reality')
        assert '95.4%' in pg.inner_text('#facts')
        pg.click('#groupsBtn')
        assert '42.5 percentage points' in pg.inner_text('#sliceResults')
        assert 'Portal' in pg.inner_text('#sliceResults')
        snap('gap')
        pg.click('#classesBtn')
        assert pg.locator('#classResults table').count()==2
        assert pg.locator('#classResults .good').count()==3
        pg.select_option('#classStage','before')
        snap('classes')
        pg.click('#explainBtn')
        assert 'calibrated' in pg.inner_text('#rowNarrative')
        snap('multi')
        pg.click('#whatBtn')
        pg.select_option('#vary',label='resolved_by')
        pg.fill('#alternate','Not a real department')
        pg.click('#simulate')
        assert 'Unseen category' in pg.inner_text('#whatResult')
        pg.click('#post')
        assert 'resolved_by' not in pg.inner_text('#vary')
        pg.select_option('#vary',label='failed_logins')
        pg.fill('#alternate','bad')
        pg.click('#simulate')
        assert 'finite number' in pg.inner_text('#whatResult')
        pg.fill('#alternate','5')
        pg.click('#simulate')
        assert pg.locator('#whatResult tbody tr').count()==3
        snap('sim')
        pg.click('#revert')
        assert pg.inner_text('#whatResult')==''
        with pg.expect_download() as dl:pg.click('#export')
        report=json.loads(dl.value.path().read_text())
        assert len(report['class_metrics']['after']['metrics'])==3
        assert 'Not a real department' not in json.dumps(report)
        assert 'Portal' not in json.dumps(report)
        pg.click('#placements')
        pg.click('#check')
        pg.wait_for_selector('#findings')
        pg.click('#whatBtn')
        pg.select_option('#vary',label='onboarding_email')
        pg.fill('#alternate','1')
        pg.click('#simulate')
        assert 'changes from' in pg.inner_text('#whatResult')
        assert '95.8%' in pg.inner_text('#reality')
        # A local file also works without pairing or a built-in fixture.
        pg.click('#open')
        csv='score,queue\n'+'\n'.join(f'{i%3},q{i%3}' for i in range(120))
        pg.set_input_files('#file',{'name':'queues.csv','mimeType':'text/csv','buffer':csv.encode()})
        pg.wait_for_selector('#picker',state='hidden')
        pg.select_option('#target',label='queue')
        pg.fill('#moment','Before routing')
        pg.click('#check')
        pg.wait_for_selector('#findings')
        pg.click('#classesBtn')
        assert pg.is_hidden('#classStage')
        assert pg.locator('#classResults .good').count()==3
        pg.click('#whatBtn')
        assert pg.is_hidden('#stageBar')
        pg.fill('#alternate','2')
        pg.click('#simulate')
        assert pg.locator('#whatResult tbody tr').count()==3
        assert not remote,remote
        assert not errors,errors
        print('Passed',width,flush=True)
        pg.close()
    browser.close()
