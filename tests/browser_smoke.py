from playwright.sync_api import sync_playwright
from pathlib import Path
import os
import json
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1366,390,320):
        pg=b.new_page(viewport={'width':width,'height':900})
        errors=[]
        pg.on("pageerror",lambda e: errors.append(str(e)))
        pg.on("console",lambda msg: print('console',msg.text[:180]) if msg.type=='error' else None)
        pg.set_default_timeout(3500)
        pg.goto((Path(__file__).resolve().parents[1]/'LeakLab-Check.html').as_uri())
        assert not errors,errors
        def check():
            pg.click('#check')
            pg.wait_for_selector('#findings')
            assert not errors,errors
            assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
        pg.select_option('#guess','lower')
        check()
        assert 'prediction matched' in pg.inner_text('#guessResult')
        assert 'too late' in pg.inner_text('#coaching')
        assert '15.0 percentage points' in pg.inner_text('#facts')
        pg.click('#explainBtn')
        assert '13.0%' in pg.inner_text('#rowNarrative')
        assert 'onboarding_email' in pg.inner_text('#bars')
        if os.environ.get('LAB_INSPECT'):
            pg.locator('#mentor').screenshot(path=f'why{width}.png')
        pg.click('#post')
        assert '73.5%' in pg.inner_text('#rowNarrative')
        assert 'onboarding_email' not in pg.inner_text('#bars')
        pg.click('#adviceBtn')
        if os.environ.get('LAB_INSPECT'):
            pg.locator('#mentor').screenshot(path=f'mentor{width}.png')
        assert '95.8%' in pg.inner_text('#reality')
        pg.click('#reality summary')
        assert pg.locator('#reality tbody tr').count()==24
        pg.locator('.explainJump').nth(2).click()
        assert pg.is_visible('#whyPanel')
        pg.click('#adviceBtn')
        pg.select_option('#reviewField','2')
        pg.locator('#decision button').first.click()
        pg.wait_for_selector('#findings')
        assert 'mock_interview' in pg.inner_text('#reality')
        assert pg.is_hidden('#guessResult')
        pg.click('#sample')
        check()
        assert 'Grouping prevented overlap' in pg.inner_text('#specific')
        assert '45' in pg.inner_text('#cross')
        pg.click('#pairs summary')
        assert 'Random' in pg.inner_text('#pairs')
        with pg.expect_download() as dl:
            pg.click('#export')
        rep=json.loads(dl.value.path().read_text())
        assert rep['split']['selected']['shared_groups']['test_rows']==0
        assert rep['comparison']['removed']==['certificate']
        assert 'mentor' in rep and 'predictions' not in rep
        assert 'L001' not in json.dumps(rep)
        assert 'values' not in rep['influence']['after'][0]
        pg.select_option('[aria-label="Role of learner_id"]','id')
        assert not pg.is_visible('#findings')
        check()
        pg.click('#repair')
        pg.wait_for_selector('#findings')
        assert pg.is_checked('#protect')
        assert not pg.is_visible('#repair')
        pg.click('#demoBtn')
        assert pg.frame_locator('iframe').locator('#acc').inner_text()=='97.5%'
        pg.click('#demo .close')
        pg.click('#open')
        def upload(csv):
            pg.set_input_files('#file',dict(name='test.csv',mimeType='text/csv',buffer=csv.encode()))
        upload('a,b\n1,2,3')
        pg.wait_for_selector('#uploadError')
        upload('student_id,grade,y,copy,name\n'+''.join(f'{i+1},{i%3},{i%2},{i%2},"<b>Lee, Kay</b>"\n' for i in range(25)))
        pg.wait_for_selector('#picker',state='hidden')
        pg.click('#rowsTab')
        assert pg.locator('#preview b').count()==0
        pg.click('#colsTab')
        pg.click('#check')
        assert 'Choose' in pg.inner_text('#issues')
        pg.select_option('#target',label='y')
        pg.fill('#moment','Before grading')
        check()
        assert 'Every value matches' in pg.inner_text('#flags')
        pg.click('#flags button')
        pg.wait_for_selector('#findings')
        assert 'copy' in pg.inner_text('#reality')
        pg.click('#placements')
        assert pg.inner_text('#nrows')=='600'
        pg.click('#open')
        upload('final,score\nA,1\nB,2\nC,3\nA,4')
        pg.wait_for_selector('#picker',state='hidden')
        pg.select_option('#target',label='final')
        pg.fill('#moment','before')
        check()
        assert pg.is_hidden('#explainBtn')
        assert 'paused' in pg.inner_text('#specific')
        assert not errors,errors
        pg.close()
        print('Passed',width,flush=True)
