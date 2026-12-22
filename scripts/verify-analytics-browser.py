"""Test a production build in isolated Chrome with every HTTP request intercepted."""
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
import json

from playwright.sync_api import sync_playwright

DIST = Path('dist').resolve()
ORIGIN = 'https://www.haryanabus.in'
PREVIEW = 'https://preview.invalid'
PREFERENCE = 'haryanabus-analytics-v1'


def queue(page):
    return page.evaluate('() => (window.hbAnalytics || []).map(item => Array.from(item))')


def events(page):
    return [item[1:] for item in queue(page) if item[0] == 'event']


def wait_for_event(page, name):
    page.wait_for_function("name => window.hbAnalytics?.some(item => item[0] === 'event' && item[1] === name)", arg=name)


def verify_interception(context):
    probe = context.new_page()
    assert probe.evaluate('!navigator.onLine')
    url = ORIGIN + '/__offline_check'
    context.route(url, lambda route: route.fulfill(body='intercepted locally', content_type='text/plain'))
    try:
        assert probe.goto(url).text() == 'intercepted locally'
    finally:
        probe.close()
        context.unroute(url)


def verify(browser):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', offline=True)
    tags, errors, unexpected = [], [], []
    fail_search = False
    failed_assets = []

    def intercept(route):
        url = urlsplit(route.request.url)
        if url.hostname == 'www.googletagmanager.com' and url.path == '/gtag/js':
            tags.append(url)
            route.fulfill(content_type='text/javascript', body='/* isolated test, no Google code */')
            return
        if f'{url.scheme}://{url.netloc}' not in (ORIGIN, PREVIEW):
            unexpected.append(url.hostname)
            route.abort()
            return
        if url.path == '/api/ad-region':
            route.fulfill(json={'region': None})
            return
        if fail_search and url.path.startswith(('/assets/search-engine-', '/assets/delhi-to-ludhiana-')):
            failed_assets.append(url.path)
            route.abort()
            return
        path = url.path.lstrip('/') or 'index.html'
        if not Path(path).suffix:
            path += '.html'
        asset = (DIST / path).resolve()
        if url.path in ('/private-marker', '/bus-stands/private-marker', '/hi/routes/private-marker', '/guides/private-marker'):
            asset = DIST / '404.html'
        if not asset.is_relative_to(DIST) or not asset.is_file():
            unexpected.append(url.path)
            return route.abort()
        mime = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8'}
        route.fulfill(path=asset, content_type=mime.get(asset.suffix))

    context.route('**/*', intercept)
    verify_interception(context)
    page = context.new_page()
    page.set_default_timeout(9000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(ORIGIN + '/?q=private-marker')
    allow = page.get_by_role('button', name='Allow analytics')
    allow.wait_for()
    assert not tags and not queue(page)
    page.get_by_role('button', name='No thanks').click()
    page.reload(wait_until='networkidle')
    assert not allow.count() and not tags and not queue(page)
    page.locator('footer a[href="/privacy"]').click()
    allow.click()
    wait_for_event(page, 'page_view')
    page.wait_for_load_state('networkidle')
    assert len(tags) == 1 and 'l=hbAnalytics' in tags[0].query
    commands = queue(page)
    assert commands[0][0:2] == ['consent', 'default'] and commands[0][2]['ad_storage'] == 'denied'
    config, = [item for item in commands if item[0] == 'config']
    assert config[2]['send_page_view'] is False and config[2]['allow_google_signals'] is False
    assert parse_qs(tags[0].query)['id'] == [config[1]]
    page.locator('footer a[href="/"]').click()
    page.locator('#from-city').fill('delhi')
    page.get_by_role('option', name='Delhi', exact=True).click()
    page.locator('#to-city').fill('ludhiyana')
    page.get_by_role('option', name='Ludhiana', exact=True).click()
    page.locator('form').evaluate('f => { f.requestSubmit(); f.requestSubmit(); }')
    page.locator('[data-service-id]').first.wait_for()
    wait_for_event(page, 'search_results')
    assert [name for name, _ in events(page)] == [
        'page_view', 'page_view', 'search_start', 'search_submit', 'page_view', 'search_results']
    assert events(page)[-1][1]['search_entry'] == 'form'
    page.wait_for_function("document.querySelectorAll('[data-service-id]').length === 117")
    results = page.locator('[data-service-id]').count()
    expected = '1-5' if results <= 5 else '6-24' if results < 25 else '25+'
    assert events(page)[-1][1]['result_group'] == expected
    assert all(params['send_to'] == config[1] for _, params in events(page))
    assert events(page)[-1][1]['page_location'] == ORIGIN + '/search'
    sent = json.dumps(queue(page), default=str).lower()
    assert not any(word in sent for word in ('ludh', 'delhi', 'private-marker', '?from='))
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert len(tags) == 1
    page.go_back()
    page.locator('#from-city').wait_for()
    page.go_forward()
    page.locator('[data-service-id]').first.wait_for()
    page.wait_for_function("() => window.hbAnalytics.filter(item => item[1] === 'search_results').length === 2")
    assert [item[0] for item in events(page)[-3:]] == ['page_view', 'page_view', 'search_results']
    assert events(page)[-1][1]['search_entry'] == 'url_or_history'

    page.goto(ORIGIN + '/search?from=Singhu%20Border&to=Samalkha&email=private-marker',
              referer='https://www.google.co.in/search?q=private-marker')
    wait_for_event(page, 'search_no_results')
    assert [name for name, _ in events(page)] == ['page_view', 'search_no_results']
    fields = events(page)[-1][1]
    assert fields['result_group'] == 'zero' and fields['search_entry'] == 'url_or_history'
    assert fields['page_referrer'] == 'https://www.google.co.in/'
    sent = json.dumps(queue(page), default=str).lower()
    assert not any(word in sent for word in ('singhu', 'samalkha', 'private-marker'))
    page.goto(ORIGIN + '/routes/delhi-to-ludhiana?name=private-marker')
    wait_for_event(page, 'page_view')
    assert events(page)[0][1]['page_location'] == ORIGIN + '/routes/delhi-to-ludhiana'
    page.goto(ORIGIN + '/private-marker?email=private-marker', referer='https://private-marker.invalid/')
    wait_for_event(page, 'page_view')
    assert events(page)[0][1]['page_location'] == ORIGIN + '/404'
    assert 'private-marker' not in json.dumps(queue(page), default=str)
    for path in ['/bus-stands', '/bus-stands/hisar', '/bus-stands/private-marker', '/routes/hisar-to-bhiwani',
                 '/depots', '/hi', '/hi/routes/hisar-to-karnal', '/hi/routes/private-marker', '/guides/haridwar',
                 '/guides/booking', '/guides/private-marker', '/fare-calculator', '/routes/panipat-to-haridwar']:
        page.goto(ORIGIN + path + '?q=private-marker')
        wait_for_event(page, 'page_view')
        assert events(page)[0][1]['page_location'] == ORIGIN + ('/404' if 'private-marker' in path else path)
        if path == '/fare-calculator':
            page.locator('#distance').fill('1987')
            assert '1987' not in json.dumps(queue(page), default=str)
        if path.startswith('/routes/') or path.endswith('/hisar'):
            if path.startswith('/routes/'):
                page.locator('.ask').click()
            page.evaluate("""document.addEventListener('click', e => {
                if (e.target.closest('a[href^="tel:"]')) e.preventDefault();
            }, true)""")
            page.locator('.dial').first.click()
            page.locator('.dial-actions button').first.click()
            assert len(events(page)) == 1
        assert all(token not in json.dumps(queue(page), default=str) for token in
                   ('private-marker', '233285', '242230', 'tel:'))
    fail_search = True
    page.goto(ORIGIN + '/search?from=delhi&to=ludhiana')
    wait_for_event(page, 'search_load_error')
    assert [name for name, _ in events(page)] == ['page_view', 'search_load_error']
    assert len(failed_assets) == 2, failed_assets
    fail_search = False
    page.get_by_role('button', name='Try again').click()
    wait_for_event(page, 'search_results')
    assert [name for name, _ in events(page)] == ['page_view', 'search_load_error', 'search_results']
    assert events(page)[-1][1]['search_entry'] == 'url_or_history'

    # A delayed result may not report under a newer page (including a POP).
    held = []
    page.route('**/jind-to-chandigarh-*.js', lambda route: held.append(route))
    page.goto(ORIGIN + '/search?from=jind&to=chandigarh')
    wait_for_event(page, 'page_view')
    page.get_by_role('button', name='Edit journey').click()
    page.locator('#from-city').fill('Delhi')
    page.locator('#to-city').fill('Ludhiyana')
    page.get_by_role('option', name='Ludhiana', exact=True).click()
    page.get_by_role('button', name='Find Buses').click()
    wait_for_event(page, 'search_results')
    assert len(held) == 1
    held.pop().fallback()  # Resume the context's local fixture handler.
    page.wait_for_load_state('networkidle')
    assert [name for name, _ in events(page)] == [
        'page_view', 'search_start', 'search_submit', 'page_view', 'search_results']
    page.go_back()
    page.wait_for_function("() => window.hbAnalytics.filter(item => item[1] === 'search_results').length === 2")
    assert events(page)[-1][1]['search_entry'] == 'url_or_history'
    assert all('?' not in event[1]['page_location'] for event in events(page))

    # Loading before consent cannot enqueue a start or submit for later replay.
    pending = []
    private = context.new_page()
    private.route('**/search-places-*.js', lambda route: pending.append(route))
    private.goto(ORIGIN + '/')
    private.evaluate("localStorage.removeItem('haryanabus-analytics-v1')")
    private.reload()
    private.locator('#from-city').fill('Delhi')
    private.locator('#to-city').fill('Ludhiana')
    private.get_by_role('button', name='Find Buses').click()
    assert not queue(private)
    private.get_by_role('button', name='Allow analytics').click()
    wait_for_event(private, 'page_view')
    assert len(pending) == 1
    pending.pop().fallback()
    wait_for_event(private, 'search_results')
    assert [name for name, _ in events(private)] == ['page_view', 'page_view', 'search_results']
    private.close()

    other = context.new_page()
    other.goto(ORIGIN + '/privacy', wait_until='networkidle')
    page.goto(ORIGIN + '/privacy', wait_until='networkidle')
    count = len(tags)
    page.get_by_role('button', name='Turn off analytics').click()
    for tab in (page, other):
        tab.wait_for_function('() => Object.keys(window).some(k => k.startsWith("ga-disable-") && window[k] === true)')
        before = events(tab)
        tab.locator('footer a[href="/"]').click()
        tab.locator('#from-city').fill('private-marker')
        assert events(tab) == before
    other.close()
    page.locator('footer a[href="/privacy"]').click()
    before = len(events(page))
    allow.click()
    page.wait_for_function("n => window.hbAnalytics.filter(item => item[0] === 'event').length > n", arg=before)
    assert len(tags) == count and len(events(page)) == before + 1
    page.get_by_role('button', name='Turn off analytics').click()
    page.reload(wait_until='networkidle')
    assert not queue(page) and len(tags) == count
    page.add_init_script(f"localStorage.setItem('{PREFERENCE}', 'yes')")
    page.goto(PREVIEW + '/', wait_until='networkidle')
    assert not queue(page) and not allow.count() and len(tags) == count
    page.add_init_script("Object.defineProperty(navigator, 'globalPrivacyControl', {value:true})")
    page.goto(ORIGIN + '/', wait_until='networkidle')
    assert not queue(page) and not allow.count() and len(tags) == count
    blocked = context.new_page()
    blocked.add_init_script(f"localStorage.removeItem('{PREFERENCE}'); "
                            "Storage.prototype.setItem = () => { throw Error('blocked') }")
    blocked.goto(ORIGIN + '/privacy')
    blocked.get_by_role('button', name='Allow analytics').click()
    blocked.get_by_text('Analytics is unavailable or blocked in this browser.').wait_for()
    assert not queue(blocked) and len(tags) == count
    assert not errors, errors
    assert not unexpected, unexpected
    context.close()


if __name__ == '__main__':
    with sync_playwright() as playwright:
        chrome = playwright.chromium.launch(channel='chrome', headless=True)
        verify(chrome)
        chrome.close()
    print('PASS consent, revocation, navigation, search outcomes, redaction, preview, storage and GPC')
