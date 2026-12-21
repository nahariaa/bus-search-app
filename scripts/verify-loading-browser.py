"""Deferred search/route data: transfer isolation, typing, retry, hydration and navigation."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ENGINE = '**/search-engine-*.js'
PLACES = '**/search-places-*.js'
DELHI = '**/delhi-to-ludhiana-*.js'
PAIR = '/search?from=delhi&to=ludhiana'
ROWS = '[data-service-id]'


def verify(base, output, access_url=None):
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True)
        bootstrap = browser.new_context()
        if access_url:
            bootstrap.new_page().goto(access_url, wait_until='networkidle')
        storage = bootstrap.storage_state()
        bootstrap.close()
        context = browser.new_context(viewport={'width': 390, 'height': 844}, storage_state=storage)
        page = context.new_page()
        requests, errors = [], []
        page.on('request', lambda request: requests.append(request.url))
        page.on('pageerror', lambda error: errors.append(str(error)))
        for path in ['/', '/routes', '/about', '/privacy', '/routes/delhi-to-ludhiana']:
            requests.clear()
            page.goto(base + path, wait_until='networkidle')
            assert not any(any(chunk in url for chunk in ('search-engine-', 'search-places-', 'place-lookup-'))
                           for url in requests), (path, requests)
            assert not any('delhi-to-ludhiana-' in url for url in requests), (path, requests)
        # Delay the actual chunk, while leaving the inputs usable.
        page.goto(base, wait_until='networkidle')
        held = []
        requests.clear()
        page.route(ENGINE, lambda route: route.abort())
        page.route(PLACES, lambda route: held.append(route))
        origin = page.get_by_role('combobox', name='Boarding From')
        origin.fill('isbt')
        page.get_by_role('status').filter(has_text='Loading place suggestions').wait_for()
        origin.press('ArrowDown')
        assert origin.get_attribute('aria-activedescendant') is None
        page.wait_for_function('document.querySelector("#from-city").value === "isbt"')
        origin.fill('delhi')
        destination = page.get_by_role('combobox', name='Where are you going?')
        destination.fill('ludhiyana')
        assert origin.input_value() == 'delhi' and destination.input_value() == 'ludhiyana'
        page.wait_for_timeout(100)
        assert len(held) == 1, 'parallel focus must share one request'
        submit = page.get_by_role('button', name='Find Buses')
        submit.click()
        page.get_by_role('button', name='Swap boarding point and destination').click()
        assert origin.input_value() == 'ludhiyana'
        origin.fill('del')
        destination.fill('lud')
        held.pop().continue_()
        origin.focus()
        page.get_by_role('option', name='Delhi', exact=True).wait_for()
        assert page.url == base + '/'
        origin.fill('')
        for _ in range(20):
            origin.press('ArrowDown')
        page.wait_for_function("""() => {
          const option = document.querySelector('[role=option][aria-selected=true]');
          if (!option || option.parentNode.scrollTop === 0) return false;
          const list = option.parentNode.getBoundingClientRect(), rect = option.getBoundingClientRect();
          return rect.top >= list.top && rect.bottom <= list.bottom;
        }""")
        origin.fill('Gurgaon')
        assert origin.get_attribute('aria-activedescendant') is None
        page.get_by_role('option', name='Gurugram', exact=True).wait_for()
        origin.fill('del')
        page.get_by_role('option', name='Delhi', exact=True).click()
        destination.fill('ludhiyana')
        page.get_by_role('option', name='Ludhiana', exact=True).wait_for()
        destination.press('ArrowDown')
        destination.press('Enter')
        assert destination.input_value() == 'Ludhiana'
        assert not any('-to-' in url or 'search-engine-' in url for url in requests)
        history = page.evaluate('history.length')
        page.locator('form').evaluate('f => { f.requestSubmit(); f.requestSubmit(); }')
        page.wait_for_url('**/search?from=delhi&to=ludhiana')
        card = page.locator('[data-service-id="delhi_isbt_delhi_depot_bus_schedule:59"]')
        card.wait_for()
        assert '00:40' in card.inner_text() and 'Towards Katra' in card.inner_text()
        expect(page.locator(ROWS)).to_have_count(117)
        assert page.evaluate('history.length') == history + 1
        assert not any('search-engine-' in url for url in requests)
        assert sum('delhi-to-ludhiana-' in url for url in requests) == 1
        assert sum('search-places-' in url for url in requests) == 1
        page.get_by_role('link', name='Published Delhi to Ludhiana timetable and sources').click()
        expect(page.locator(ROWS)).to_have_count(117)
        page.go_back()
        expect(page.locator(ROWS)).to_have_count(117)
        assert sum('delhi-to-ludhiana-' in url for url in requests) == 1
        page.unroute(ENGINE)
        page.unroute(PLACES)
        # Public-to-public client navigation loads only that journey, then reuses it.
        page.goto(base + '/routes', wait_until='networkidle')
        requests.clear()
        page.get_by_role('link', name='Delhi to Ludhiana', exact=True).click()
        card.wait_for()
        assert sum('delhi-to-ludhiana-' in url for url in requests) == 1
        assert not any('search-engine-' in url for url in requests)
        assert not errors, errors
        context.close()
        # A failed journey transition retains the right page metadata and recovers its own rows.
        context = browser.new_context(storage_state=storage)
        page = context.new_page()
        page.route('**/jind-to-chandigarh-*.js', lambda route: route.abort())
        page.goto(base + '/routes', wait_until='networkidle')
        page.locator('summary').filter(has_text='Jind').click()
        page.get_by_role('link', name='Jind to Chandigarh', exact=True).click()
        page.get_by_role('alert').filter(has_text='Could not load this timetable').wait_for()
        assert page.locator('[data-service-id]').count() == 0
        assert page.locator('link[rel="canonical"]').get_attribute('href').endswith('/routes/jind-to-chandigarh')
        page.unroute('**/jind-to-chandigarh-*.js')
        page.get_by_role('button', name='Try again').click()
        page.locator('[data-service-id="jind_bus_schedule:209"]').wait_for()
        context.close()
        # Fresh document/module cache: a failed chunk shows an accessible recovery path.
        context = browser.new_context(storage_state=storage)
        page = context.new_page()
        page.route(PLACES, lambda route: route.abort())
        page.goto(base, wait_until='networkidle')
        page.get_by_role('combobox', name='Boarding From').fill('delhi')
        page.get_by_role('alert').filter(has_text='Could not load place suggestions').wait_for()
        assert page.get_by_role('link', name='browse published routes').is_visible()
        page.unroute(PLACES)
        page.get_by_role('button', name='Try again').click()
        page.get_by_role('combobox', name='Boarding From').focus()
        page.get_by_role('option', name='Delhi', exact=True).wait_for()
        assert page.get_by_role('combobox', name='Boarding From').input_value() == 'delhi'
        context.close()
        # Direct legacy spelling needs the engine, with no false empty-result state.
        context = browser.new_context(storage_state=storage)
        page = context.new_page()
        held = []
        page.route(ENGINE, lambda route: held.append(route))
        page.goto(base + '/search?from=DELHI&to=LUDHIYANA', wait_until='domcontentloaded')
        page.get_by_role('status').filter(has_text='Loading search timetables').wait_for()
        assert page.get_by_text('No matching timetable found', exact=True).count() == 0
        page.wait_for_timeout(100)
        held.pop().continue_()
        page.locator('[data-service-id="delhi_isbt_delhi_depot_bus_schedule:59"]').wait_for()
        assert page.locator('meta[name="robots"]').get_attribute('content') == 'noindex'
        expect(page.locator(ROWS)).to_have_count(117)
        page.unroute(ENGINE)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('request', lambda request: requests.append(request.url))

        # A missing public page is not proof that a service doesn't exist.
        for query, count in [('delhi&to=katra', 37), ('nuh&to=sonipat', 0), ('isbt&to=jaipur', 0)]:
            requests.clear()
            page.goto(base + '/search?from=' + query, wait_until='networkidle')
            assert sum('search-engine-' in url for url in requests) == 1
            expect(page.locator(ROWS)).to_have_count(count)
            if not count:
                expect(page.get_by_text('No matching timetable found', exact=True)).to_be_visible()

        # Failed public payload falls through to the engine. Both failures are recoverable.
        page.route(DELHI, lambda route: route.abort())
        requests.clear()
        page.goto(base + PAIR)
        expect(page.locator(ROWS)).to_have_count(117)
        assert sum('search-engine-' in url for url in requests) == 1
        page.route(ENGINE, lambda route: route.abort())
        page.reload()
        page.get_by_role('alert').filter(has_text='Could not load search timetables').wait_for()
        assert page.get_by_text('No matching timetable found', exact=True).count() == 0
        page.unroute(DELHI)
        page.get_by_role('button', name='Try again').click()
        expect(page.locator(ROWS)).to_have_count(117)
        page.unroute(ENGINE)

        # Supersede the first journey while it's still in flight, then deliver it last.
        requests.clear()
        page.route(DELHI, lambda route: held.append(route))
        page.goto(base + PAIR)
        page.get_by_role('status').filter(has_text='Loading search timetables').wait_for()
        edit = page.get_by_role('button', name='Edit journey')
        edit.click()
        page.locator('#from-city').fill('Jind')
        page.locator('#to-city').fill('Chandigarh')
        page.get_by_role('button', name='Find Buses').click()
        expect(page.locator(ROWS)).to_have_count(54)
        held.pop().continue_()
        page.wait_for_load_state('networkidle')
        assert 'Jind to Chandigarh' in page.locator('h1').inner_text()
        expect(page.locator(ROWS)).to_have_count(54)
        page.go_back()
        expect(page.locator(ROWS)).to_have_count(117)
        page.go_forward()
        expect(page.locator(ROWS)).to_have_count(54)
        assert sum('delhi-to-ludhiana-' in url for url in requests) == 1
        assert not any('search-engine-' in url for url in requests)
        page.unroute(DELHI)

        # Cancel the editor during an unresolved submit. Don't navigate on completion.
        page.route(PLACES, lambda route: held.append(route))
        page.goto(base + PAIR)
        edit.click()
        page.locator('#to-city').fill('Katra')
        page.get_by_role('button', name='Find Buses').click()
        page.get_by_role('button', name='Cancel edit').click()
        held.pop().continue_()
        page.wait_for_load_state('networkidle')
        assert page.url == base + PAIR
        expect(edit).to_be_focused()
        assert not errors, errors
        context.close()
        browser.close()
    result = {'baseUrl': base, 'passed': True, 'checks': [
        'public load isolation', 'typing and swap during slow load', 'deduplicated suggestions with engine blocked',
        'keyboard highlight visibility and reset', 'alias autocomplete', '00:40 Katra result', 'double submit',
        'public and search cache reuse', 'failed journey and retry', 'failed suggestions retry preserves input',
        'direct legacy loading and noindex', 'search-only and empty journeys', 'journey to engine fallback and retry',
        'stale response, history and cancellation']}
    Path(output).parent.mkdir(parents=True, exist_ok=True)
    Path(output).write_text(json.dumps(result, indent=2), encoding='utf-8')
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base-url', default='http://127.0.0.1:8080')
    parser.add_argument('--output', default='.tools/loading-browser.json')
    args = parser.parse_args()
    verify(args.base_url.rstrip('/'), args.output)
