"""Exercise passenger facts, journey editing and source access on an isolated production build."""
import argparse
import json
import runpy
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROW = '[data-service-id]'
DELHI = '/search?from=delhi&to=ludhiana'
MANIFEST = json.loads(Path('dist/generated-pages.json').read_text(encoding='utf8'))
IDS = {j['path']: j['serviceIds'] for j in MANIFEST['journeys']}


def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url
    assert page.locator(ROW).evaluate_all('rows => rows.every(r => r.scrollWidth <= r.clientWidth + 1)')


def check_list(page, path, minimum):
    rows = page.locator(ROW)
    expect(rows).to_have_count(len(IDS[path]))
    assert rows.evaluate_all('rs => rs.map(r => r.dataset.serviceId)') == IDS[path]
    complete = rows.evaluate_all("""rows => rows.filter(row => {
      const summary = row.querySelector('summary');
      const rect = row.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight && summary.offsetHeight >= 44 &&
        ['time', '.stand', '.direction', '.service', '.trip-action'].every(selector => {
          const el = summary.querySelector(selector);
          return el?.innerText.trim() && el.getBoundingClientRect().bottom <= innerHeight;
        });
    }).length""")
    assert complete >= minimum, (page.url, complete)
    no_overflow(page)
    return complete


def verify_editor(page):
    edit = page.get_by_role('button', name='Edit journey')
    origin, dest = page.locator('#from-city'), page.locator('#to-city')
    edit.press('Enter')
    expect(origin).to_be_focused()
    expect(origin).to_have_value('Delhi')
    expect(dest).to_have_value('Ludhiana')
    origin.fill('isbt')
    expect(page.get_by_role('option', name='ISBT Anand Vihar, Delhi', exact=True)).to_be_visible()
    origin.press('Escape')
    expect(origin).to_have_attribute('aria-expanded', 'false')
    origin.press('Escape')
    expect(edit).to_be_focused()
    edit.click()
    swap = page.get_by_role('button', name='Swap boarding point and destination')
    swap.click()
    expect(origin).to_have_value('Ludhiana')
    expect(dest).to_have_value('Delhi')
    swap.click()
    start = page.evaluate('history.length')
    page.get_by_role('button', name='Find Buses').click()
    expect(edit).to_be_visible()
    expect(origin).to_have_count(0)
    assert page.evaluate('history.length') == start + 1
    expect(page.locator('main')).to_be_focused()
    edit.click()
    dest.fill('Chandigarh')
    page.get_by_role('option', name='Chandigarh', exact=True).click()
    page.get_by_role('button', name='Find Buses').click()
    page.wait_for_url('**/search?from=delhi&to=chandigarh')
    expect(edit).to_be_visible()
    page.go_back()
    page.wait_for_url('**' + DELHI)
    expect(edit).to_have_attribute('aria-expanded', 'false')
    page.go_forward()
    page.wait_for_url('**/search?from=delhi&to=chandigarh')
    edit.click()
    expect(dest).to_have_value('Chandigarh')
    page.get_by_role('button', name='Cancel edit').click()
    expect(edit).to_be_focused()


def verify_combined(browser):
    """Use the canonical origin entirely in memory so GA4 can run alongside mock ads."""
    analytics = runpy.run_path('scripts/verify-analytics-browser.py')
    ads = runpy.run_path('scripts/verify-ads-browser.py')
    origin = analytics['ORIGIN']
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', offline=True)
    ctx.add_init_script("window.mockAdOutcome = 'filled'")
    tags, unexpected = [], []

    def intercept(route):
        url = urlsplit(route.request.url)
        if url.hostname == 'www.googletagmanager.com' and url.path == '/gtag/js':
            tags.append(url.query)
            return route.fulfill(content_type='application/javascript', body='/* stub */')
        if url.hostname == ads['ADS_HOST'] and url.path.endswith('/adsbygoogle.js'):
            return route.fulfill(content_type='application/javascript', body=ads['ADS_MOCK'],
                                 headers={'Access-Control-Allow-Origin': '*'})
        if route.request.url.startswith(origin + '/'):
            if url.path == '/api/ad-region':
                return route.fulfill(json={'region': 'india'})
            asset = (analytics['DIST'] / url.path.lstrip('/')).resolve()
            if not asset.suffix:
                asset = asset.with_suffix('.html')
            if asset.is_relative_to(analytics['DIST']) and asset.is_file():
                return route.fulfill(path=asset, content_type={'.js': 'application/javascript',
                                     '.css': 'text/css', '.html': 'text/html; charset=utf-8'}.get(asset.suffix))
        unexpected.append(url.hostname)
        return route.abort()

    ctx.route('**/*', intercept)
    analytics['verify_interception'](ctx)
    p = ctx.new_page()
    p.goto(origin + '/routes/jind-to-chandigarh')
    inline = p.locator('[data-ad-placement$=":routeInline"]')
    inline.scroll_into_view_if_needed()
    expect(inline.locator('[data-mock-creative]')).to_be_visible()
    assert not tags and not analytics['queue'](p)
    p.get_by_role('button', name='Allow analytics').click()
    analytics['wait_for_event'](p, 'page_view')
    p.get_by_role('link', name='Search Jind to Chandigarh', exact=True).click()
    analytics['wait_for_event'](p, 'search_results')
    assert [name for name, _ in analytics['events'](p)] == ['page_view', 'page_view', 'search_results']
    assert len(tags) == 1 and 'G-TEST000000' in tags[0]
    assert p.evaluate('mockAdSlots') == ['0000000002', '0000000003']
    assert not unexpected, unexpected
    ctx.close()
    print('PASS combined GA4 and manual ad mocks')


def verify_width(browser, base, width, height):
    ctx = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=width < 600,
                              has_touch=width < 600, service_workers='block')

    def intercept(route):
        if route.request.url == base + '/api/ad-region':
            return route.fulfill(json={'region': None})
        if route.request.url.startswith(base + '/'):
            return route.continue_()
        return route.abort()

    ctx.route('**/*', intercept)
    p = ctx.new_page()
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.set_default_timeout(12000)
    p.goto(base)
    p.locator('#from-city').fill('Delhi')
    p.get_by_role('option', name='Delhi', exact=True).click()
    p.locator('#to-city').fill('Ludhiyana')
    p.get_by_role('option', name='Ludhiana', exact=True).click()
    p.get_by_role('button', name='Find Buses').click()
    p.wait_for_url('**' + DELHI)
    counts = []
    for slug, search, minimum in [('delhi-to-ludhiana', DELHI, 3 if width == 360 else 4),
                                  ('sarai-kale-khan-delhi-to-jaipur', '/search?from=isbt-sarai-kale-khan-delhi&to=jaipur', 3),
                                  ('jind-to-chandigarh', '/search?from=jind&to=chandigarh', 3 if width == 360 else 4)]:
        direct = '/routes/' + slug
        citations = []
        for path in (search, direct):
            if path != DELHI:
                p.goto(base + path, wait_until='networkidle')
            counts.append(check_list(p, direct, minimum))
            rows = p.locator(ROW)
            if path == DELHI:
                verify_editor(p)
                p.go_back()
                p.wait_for_url('**' + DELHI)
                expect(rows).to_have_count(117)
            if slug.startswith('delhi'):
                card = rows.nth(2)
                text = card.inner_text()
                assert all(s in text for s in ('00:40', 'ISBT Kashmiri Gate, Delhi', 'Towards Katra · via Ludhiana', 'All Day'))
                assert text.count('Ludhiana') == 1
            elif slug.startswith('sarai'):
                card = rows.first
                assert 'Towards Kota · via Jaipur' in card.inner_text()
                assert 'To Jaipur' in rows.nth(1).inner_text()
                assert card.inner_text().count('Days unknown') == 1
                assert 'not published' not in card.inner_text().lower()
            else:
                assert [rows.nth(i).locator('summary time').inner_text() for i in (4, 5)] == ['06:20', '06:20']
                warnings = rows.filter(has=p.locator('.routing'))
                assert [r.get_attribute('data-service-id') for r in warnings.all()] == [
                    'jind_bus_schedule:209', 'jind_bus_schedule:212', 'jind_bus_schedule:214']
                assert [r.locator('summary time').inner_text() for r in warnings.all()] == ['06:40', '07:20', '07:50']
                assert all('Kaithal' in r.inner_text() for r in warnings.all())
                second = rows.nth(5)
                second.locator('summary').first.press('Enter')
                assert 'Trip 343' in second.inner_text()
                assert '07:40' in second.get_by_role('list', name='Stops in travel order').inner_text()
                second.locator('summary').first.press('Space')
                card = rows.nth(4)
            trigger = card.locator('summary').first
            trigger.tap() if width < 600 else trigger.press('Enter')
            pdf = card.get_by_role('link', name='Official PDF, page', exact=False)
            expect(pdf).to_be_visible()
            citations.append(pdf.get_attribute('href'))
            if slug.startswith('jind'):
                assert 'Trip 2255' in card.inner_text()
                expect(card.locator('a[href*="play.google.com"]')).to_be_visible()
            source = card.locator('summary').nth(1)
            source.press('Enter')
            assert 'Source references' in card.inner_text()
            no_overflow(p)
            p.evaluate('document.documentElement.style.fontSize = "200%"')
            no_overflow(p)
            p.evaluate('document.documentElement.style.fontSize = ""')
            if width < 600:
                client = ctx.new_cdp_session(p)
                client.send('Emulation.setPageScaleFactor', {'pageScaleFactor': 2})
                assert p.evaluate('visualViewport.scale') == 2
                no_overflow(p)
                client.send('Emulation.setPageScaleFactor', {'pageScaleFactor': 1})
                client.detach()
            source.press('Space')
            expect(source).to_be_focused()
            trigger.press('Space')
            expect(trigger).to_be_focused()
        assert citations[0] == citations[1] and '#page=' in citations[0]
    for path in ['/search', '/search?from=Delhi', '/search?from=Singhu%20Border&to=Samalkha']:
        p.goto(base + path)
        expect(p.locator('#from-city')).to_be_visible()
        expect(p.locator(ROW)).to_have_count(0)
    long_path = '/routes/chandigarh-to-panipat'
    p.goto(base + long_path, wait_until='networkidle')
    p.wait_for_function("""() => {
      const rows = document.querySelectorAll('[data-service-id]');
      return rows.length === 637 && Object.keys(rows[636]).some(key => key.startsWith('__reactProps'));
    }""")
    check_list(p, long_path, 2)
    middle = p.locator(ROW).nth(318)
    middle.evaluate('row => row.scrollIntoView()')
    y = p.evaluate('scrollY')
    middle.locator('summary').first.press('Enter')
    middle.locator('summary').first.press('Space')
    assert abs(p.evaluate('scrollY') - y) <= 1
    assert not errors, errors
    print(width, 'complete rows (search/static) Delhi, Sarai, Jind', counts, 'middle y', y, flush=True)
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base-url', default='http://127.0.0.1:8080')
    parser.add_argument('--enabled', action='store_true')
    args = parser.parse_args()
    if urlsplit(args.base_url).hostname != '127.0.0.1':
        parser.error('Use a loopback server')
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', headless=True)
        for size in [(360, 800), (390, 844), (1280, 900)]:
            verify_width(chrome, args.base_url.rstrip('/'), *size)
        if args.enabled:
            verify_combined(chrome)
        chrome.close()
