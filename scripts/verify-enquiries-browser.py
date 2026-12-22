"""Local production fixtures only. Every tel: activation is cancelled in capture."""
import argparse
import json
import runpy
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

ads = runpy.run_path('scripts/verify-ads-browser.py')
pair = '/routes/hisar-to-bhiwani'
hisar, bhiwani = 'tel:+911662233285', 'tel:+911664242230'
search = '/search?from=hisar&to=bhiwani'
reverse = '/search?from=bhiwani&to=hisar'
row = '[data-service-id]'
init = """
window.calls=[];
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="tel:"]');
 if(a){e.preventDefault();e.stopImmediatePropagation();window.calls.push(a.getAttribute('href'))}
},true);
Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
 if(window.blocked)throw Error('denied');
 window.copied=value;
}}});
new MutationObserver((_,o)=>{
 const h=document.querySelector('h1');
 if(h){window.firstHeading=h;o.disconnect()}
}).observe(document,{childList:true,subtree:true});
"""


def visit(page, path):
    assert page.goto(base + path).status == 200
    page.wait_for_function("()=>Object.keys(document.querySelector('footer') || {}).some(k=>k.startsWith('__reactProps'))")
    if not path.startswith('/search'):
        assert page.evaluate("window.firstHeading===document.querySelector('h1')"), path


def phones(root):
    return root.locator('.dial').evaluate_all("els=>els.map(a=>a.getAttribute('href'))")


def open_sheet(page, expected=None):
    page.locator('.ask').press('Enter')
    dialog = page.get_by_role('dialog', name='Bus stand enquiries')
    expect(dialog).to_be_visible()
    assert dialog.locator('[data-ad-placement]').count() == 0
    assert dialog.evaluate("d=>d.contains(document.activeElement)")
    if expected is not None:
        assert phones(dialog) == expected, (page.url, phones(dialog))
    return dialog


def fit(page):
    assert page.evaluate("""()=>document.documentElement.scrollWidth<=innerWidth &&
        [...document.querySelectorAll('dialog,.phone-line,.stand-card')].every(el=>el.scrollWidth<=el.clientWidth+1)"""), page.url


def activate(page, root):
    links = root.locator('a[href^="tel:"]')
    for link in links.all():
        assert link.get_attribute('aria-label')
        assert link.bounding_box()['height'] >= 44
        link.click()
        assert page.evaluate('calls.pop()') == link.get_attribute('href')


def check_pages(browser, output, errors):
    manifest = json.loads(Path('dist/generated-pages.json').read_bytes())
    pages = [item['path'] for item in manifest['pages'] if item['path'].startswith('/bus-stands')]
    assert len(pages) == 36
    ctx, _ = ads['intercept_context'](browser, base, 320, 640)
    ctx.add_init_script(init)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(8000)
    for path in pages:
        visit(page, path)
        fit(page)
        assert page.locator('[data-ad-placement]').count() == 0
        if path == '/bus-stands':
            continue
        assert page.locator('.dial').first.bounding_box()['y'] + 48 < 640
        activate(page, page.locator('main'))
        page.reload()
        page.wait_for_function("()=>Object.keys(document.querySelector('footer') || {}).some(k=>k.startsWith('__reactProps'))")
        assert page.evaluate("firstHeading===document.querySelector('h1')")
        for block in page.locator('.phone-line').all():
            block.locator('button').click()
            assert page.evaluate('copied') == block.locator('.phone-number').inner_text()
    visit(page, '/bus-stands')
    field = page.get_by_role('searchbox')
    for query, count in [(' GURgaon ', 1), ('ISBT', 5), ('Kashmiri', 1), ('Pawan', 0)]:
        field.fill(query)
        expect(page.locator('.stand-list a')).to_have_count(count)
    expect(page.get_by_role('status')).to_contain_text('No matching')
    page.get_by_role('button', name='Clear').click()
    page.locator('.stand-list a[href="/bus-stands/hisar"]').click()
    expect(page.locator('h1')).to_have_text('Hisar Bus Stand Enquiry Number')
    page.locator('.stand-times .official-link').click()
    expect(page.locator('#from-city')).to_have_value('Hisar')
    for path in ['/bus-stands/pawan', '/bus-stands/gurgaon']:
        assert page.goto(base + path).status == 404
        expect(page.locator('meta[name=robots]')).to_have_attribute('content', 'noindex')
    for suffix in ['/', '.html']:
        assert page.request.get(base + '/bus-stands/hisar' + suffix, max_redirects=0).status == 308
    ctx.close()
    ctx = browser.new_context(java_script_enabled=False, viewport=dict(width=320, height=640))
    ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base + '/') else r.abort())
    page = ctx.new_page()
    for path in pages:
        assert page.goto(base + path).status == 200
        fit(page)
        if path != '/bus-stands':
            expect(page.locator('.dial').first).to_be_visible()
        else:
            expect(page.locator('.stand-list a')).to_have_count(35)
    page.goto(base + pair)
    page.locator('.ask').click()
    assert page.url.endswith('#enquiries')
    assert page.locator('#enquiries a[href^="tel:"]').evaluate_all('a=>a.map(i=>i.getAttribute("href"))') == [hisar, bhiwani]
    page.screenshot(path=output/'native-help.png')
    ctx.close()
    print('PASS all stand GETs, hydration, reload, no JS, phone interception, copy, filter and 404', flush=True)


def edges(page, output):
    for slug, expected in [
        ('hisar&to=Pawan', ['hisar']), ('Pawan&to=hisar', ['hisar']),
        ('pawan&to=unknown', []), ('%20HISsar%20&to=bHiWaNi', ['hisar','bhiwani']),
        ('gurgaon&to=hisar', ['gurugram','hisar']), ('hansi&to=hisar', ['hansi','hisar']),
        ('ambala&to=hisar', ['ambala-cantt','ambala-city','hisar']),
        ('ambala-city&to=ambala-cantt', ['ambala-city','ambala-cantt']),
        ('chandigarh&to=hisar', ['isbt-sector-17-chandigarh','isbt-sector-43-chandigarh','hisar']),
        ('CHD.43&to=Pawan', ['isbt-sector-43-chandigarh']),
        ('CHD.17&to=Pawan', ['isbt-sector-17-chandigarh']),
        ('Kashmiri%20Gate&to=Pawan', ['isbt-kashmiri-gate-delhi']),
        ('Anand%20Vihar&to=Pawan', ['isbt-anand-vihar-delhi']),
        ('SKK&to=jaipur', ['isbt-sarai-kale-khan-delhi']),
        ('ballabgarh&to=faridabad-nit', []), ('delhi&to=ludhiana', [
            'isbt-anand-vihar-delhi','isbt-kashmiri-gate-delhi','isbt-sarai-kale-khan-delhi'])]:
        visit(page, '/search?from=' + slug)
        if slug == 'hansi&to=hisar':
            page.locator(row).first.wait_for()
            assert not page.locator('a[href="/routes/hansi-to-hisar"]').count()
        if slug == 'hisar&to=Pawan':
            expect(page.locator('h1')).to_contain_text('Pawan')
            expect(page.locator('#results-heading')).to_contain_text('No matching')
        if slug == 'delhi&to=ludhiana':
            expect(page.locator(row).nth(2)).to_contain_text('00:40')
            expect(page.locator(row).nth(2)).to_contain_text('Towards Katra · via Ludhiana')
        dialog = open_sheet(page)
        assert dialog.locator('.stand-name a').evaluate_all("a=>a.map(i=>i.pathname.split('/').pop())") == expected, slug
        assert dialog.locator('.desk-help a').count() == 2
        fit(page)
        page.screenshot(path=output/('edge-'+slug+'.png'))
        if slug.startswith('gurgaon'):
            dialog.locator('summary').click()
            activate(page, dialog)
            page.screenshot(path=output/'secondary.png')
    visit(page, '/routes/nuh-to-sonipat')
    expect(page.locator('#departure-coverage')).to_be_visible()
    open_sheet(page, ['tel:+911302201101'])
    visit(page, '/')
    for field, value in [('from', 'Hisar'), ('to', 'Bhiwani')]:
        page.locator('#'+field+'-city').fill(value)
        page.get_by_role('option', name=value, exact=True).click()
    page.get_by_role('button', name='Find Buses').click()
    page.wait_for_url(base + search)
    open_sheet(page, [hisar,bhiwani])
    page.keyboard.press('Escape')
    page.locator('.edit-toggle').click()
    page.get_by_role('button', name='Swap boarding point and destination').click()
    page.get_by_role('button', name='Find Buses').click()
    page.wait_for_url(base + reverse)
    open_sheet(page, [bhiwani,hisar])
    page.go_back()
    open_sheet(page, [hisar,bhiwani])
    page.go_forward()
    open_sheet(page, [bhiwani,hisar])
    page.locator('dialog a[href="/bus-stands/hisar"]').click()
    expect(page.locator('h1')).to_have_text('Hisar Bus Stand Enquiry Number')
    assert not page.locator('dialog').count()


def matrix(engine, browser, output, errors):
    for w,h in [(320,640),(360,800),(390,844),(768,1024),(1280,900),(640,320)]:
        ctx,_ = ads['intercept_context'](browser,base,w,h)
        ctx.add_init_script(init)
        page=ctx.new_page()
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.set_default_timeout(9000)
        def shot(name):
            page.screenshot(path=output/f'{engine}-{w}-{name}.png')
        for path in [pair,search,'/routes/bhiwani-to-hisar',reverse]:
            visit(page,path)
            page.locator(row).first.wait_for()
            if path == search:
                assert page.locator('.journey-actions').evaluate('e=>e.offsetHeight<=45'), (engine, w)
            if path == pair:
                shot('closed')
                page.locator(row).first.locator('summary').first.click()
                page.locator('.ask').focus()
            y=page.evaluate('scrollY')
            dialog=open_sheet(page,[hisar,bhiwani] if path in (pair,search) else [bhiwani,hisar])
            fit(page)
            if path in (pair, search):
                shot('route' if path==pair else 'search')
                if h>320:
                    assert dialog.locator('.dial').last.evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight')
                activate(page,dialog)
                if path == pair:
                    dialog.locator('button').first.focus()
                    page.keyboard.press('Shift+Tab')
                    assert dialog.evaluate('d=>d.contains(document.activeElement)')
                    page.keyboard.press('Tab')
                    expect(dialog.locator('button').first).to_be_focused()
                    dialog.locator('.dial').first.press('Enter')
                    assert page.evaluate('calls.pop()') == hisar
            page.keyboard.press('Escape')
            expect(page.locator('.ask')).to_be_focused()
            expect(dialog).to_have_count(0)
            if path==pair:
                assert abs(y-page.evaluate('scrollY'))<=1
                assert page.locator(row).first.locator('details[open]').count()
        dialog=open_sheet(page)
        page.mouse.click(2,2)
        expect(dialog).to_have_count(0)
        visit(page,'/bus-stands')
        shot('directory')
        visit(page,'/bus-stands/hisar')
        fit(page)
        shot('stand')
        page.evaluate("document.documentElement.style.fontSize='200%'")
        fit(page)
        page.evaluate("document.documentElement.style.fontSize=''")
        page.evaluate('window.blocked=true')
        page.locator('.dial-actions button').click()
        expect(page.locator('input[readonly]')).to_have_value('01662-233285')
        shot('manual')
        visit(page,'/routes/chandigarh-to-delhi')
        page.evaluate("document.documentElement.style.fontSize='200%'")
        dialog=open_sheet(page)
        fit(page)
        shot('zoom')
        for _ in range(8):
            page.keyboard.press('Tab')
            assert dialog.evaluate('d=>d.contains(document.activeElement)')
        dialog.get_by_role('button',name='Close enquiries').click()
        expect(page.locator('.ask')).to_be_focused()
        if w==390 and engine=='chromium':
            edges(page,output)
        assert not errors, errors
        print('PASS',engine,browser.version,w,h,flush=True)
        ctx.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--base-url',default='http://127.0.0.1:8080')
    parser.add_argument('--output',required=True,type=Path)
    args=parser.parse_args()
    base=args.base_url.rstrip('/')
    assert urlsplit(base).hostname=='127.0.0.1'
    args.output.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        for engine in (pw.chromium,pw.webkit,pw.firefox):
            browser=engine.launch(**({'channel':'chrome'} if engine==pw.chromium else {}))
            errors=[]
            if engine==pw.chromium:
                check_pages(browser,args.output,errors)
            matrix(engine.name,browser,args.output,errors)
            browser.close()
