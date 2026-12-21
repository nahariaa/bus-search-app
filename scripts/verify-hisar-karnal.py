"""Offline Phase 06 regression. Run from the project root after building dist."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import runpy
import threading
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

PILOT = '/routes/hisar-to-karnal'
REVERSE = '/routes/karnal-to-hisar'
SHARED = '/routes/hisar-to-panipat'
SEARCH = '/search?from=hisar&to=karnal'
OLD = 'Find Hisar to Karnal bus departures with boarding points, operators, service days, and timetable sources.'
NEW = ('Haryana Roadways timetables list Hisar to Karnal departures as early as 10:35 and as late as 17:30. '
       'Confirm service days with the bus stand.')
META = 'meta[name=description],meta[property="og:description"],meta[name="twitter:description"]'
ROW = '[data-service-id]'
ADS = runpy.run_path('scripts/verify-ads-browser.py')


class Quiet(runpy.run_path('scripts/serve-static.py')['Handler']):
    def log_message(self, *args):
        pass


def verify(browser, base, args, width, height, js):
    providers = []
    if js:
        ctx, providers = ADS['intercept_context'](browser, base, width, height)
    else:
        ctx = browser.new_context(viewport=dict(width=width, height=height), java_script_enabled=False,
                                  service_workers='block', has_touch=width < 600)
        ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base + '/') else r.abort())
    page = ctx.new_page()
    errors, requests, observations = [], [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(urlsplit(r.url).path))
    page.set_default_timeout(12000)
    expected = NEW if args.stage == 'B' else OLD
    excluded = args.stage != 'before'
    manifest = json.loads((args.dist / 'generated-pages.json').read_bytes())
    ids = {j['path']: j['serviceIds'] for j in manifest['journeys']}
    output = args.output
    key = f'{width}-{"js" if js else "native"}'

    def shot(name):
        if output:
            page.screenshot(path=output / f'{key}-{name}.png')

    def check(path, visit=False):
        if visit:
            assert page.goto(base + path).status == 200
        page.wait_for_url(base + path)
        if js:
            page.wait_for_function("""() => Object.keys(document.querySelector('footer') || {})
                                   .some(k => k.startsWith('__reactProps'))""")
        rows = page.locator(ROW)
        route = PILOT if path == SEARCH else path
        expect(rows).to_have_count(len(ids[route]))
        assert rows.evaluate_all('rs=>rs.map(e=>e.dataset.serviceId)') == ids[route]
        tags = page.locator(META)
        if path == PILOT:
            expect(tags.first).to_have_attribute('content', expected)
        else:
            expect(tags.first).not_to_have_attribute('content', NEW)
        descriptions = tags.evaluate_all('es=>es.map(e=>e.content)')
        assert len(descriptions) == 3 and len(set(descriptions)) == 1
        assert (descriptions[0] == NEW) == (path == PILOT and args.stage == 'B')
        markers = page.locator('[data-nosnippet]')
        values = markers.all_text_contents()
        if path == PILOT and excluded:
            assert values[:8] == ids[PILOT] and values[8] == manifest['snapshotId'] and len(values) == 11
            assert markers.evaluate_all("""es=>es.every(e=>e.tagName==='SPAN' && e.closest('details.technical dd')
                                       && !e.children.length && e.getAttribute('data-nosnippet')==='')""")
        else:
            assert not values
        if path in (PILOT, SEARCH):
            expect(rows.locator('.unknown')).to_have_text(['Days unknown · Confirm before travel'] * 2)
            assert rows.locator('.unknown').evaluate_all('es=>es.map(e=>e.closest("summary").querySelector("time").innerText)') == ['10:40', '15:30']
        if path == SEARCH:
            expect(page.locator('[data-ad-placement],ins.adsbygoogle')).to_have_count(0)
            expect(page.locator('meta[name=robots]')).to_have_attribute('content', 'noindex')
        else:
            expect(page.locator('link[rel=canonical]')).to_have_attribute('href', 'https://www.haryanabus.in' + path)
        observations.append(dict(path=path, descriptions=descriptions, excluded=values))

    check(PILOT, True)
    assert not any(s in req for req in requests for s in ('search-engine-', 'search-places-', 'hisar-to-karnal-'))
    initial = requests[:]
    if args.enabled and js:
        slot = page.locator('[data-ad-placement]')
        expect(slot).to_have_count(1)
        # The production slot loads only when it approaches the viewport.
        slot.scroll_into_view_if_needed()
        expect(slot.locator('ins.adsbygoogle')).to_have_count(1)
        expect(slot.locator('[data-mock-creative]')).to_be_visible()
        assert page.evaluate('mockAdSlots') == ['0000000002']
    page.evaluate('scrollTo(0,0)')
    metrics = page.locator(ROW).evaluate_all("""rows=>({
      count:rows.filter(r=>{const b=r.getBoundingClientRect(),s=r.querySelector('summary');
        return b.top>=0 && b.bottom<=innerHeight && s.offsetHeight>=44 &&
          ['time','.stand','.direction','.service','.trip-action'].every(q=>s.querySelector(q).innerText.trim() &&
          s.querySelector(q).getBoundingClientRect().bottom<=innerHeight)}).length,
      overflow:document.documentElement.scrollWidth-innerWidth,
      bounds:rows.map(r=>{const b=r.getBoundingClientRect();return [b.x,b.y,b.width,b.height]})})""")
    assert metrics['overflow'] == 0 and metrics['count'] >= (3 if width == 360 else 4), metrics
    shot('page')
    if output:
        (output / f'{key}.html').write_text(page.content(), encoding='utf8')
    first = page.locator(ROW).first
    first.locator('summary').first.click()
    citation = first.locator('.citation')
    expect(citation).to_contain_text('Hisar · PDF page 1')
    assert citation.locator('a').get_attribute('href').endswith('#page=1')
    first.locator('.technical summary').click()
    expect(first.get_by_text('hisar_bus_schedule:15', exact=True)).to_be_visible()
    first.evaluate('e=>e.scrollIntoView()')
    shot('citation')
    page.locator('.source-notes > summary').click()
    page.locator('.source-notes .technical summary').click()
    codes = page.locator('.source-notes code')
    expect(codes).to_have_count(3)
    assert all(c.is_visible() for c in codes.all())
    if excluded:
        assert observations[0]['excluded'][8:] == codes.all_text_contents()
    page.locator('.source-notes .technical').evaluate('e=>e.scrollIntoView()')
    shot('archive')
    if js:
        page.locator(f'a[href="{REVERSE}"]').first.click()
        check(REVERSE)
        page.go_back()
        check(PILOT)
        page.locator(f'a[href="{SEARCH}"]').first.click()
        check(SEARCH)
        page.go_back()
        check(PILOT)
        check(REVERSE, True)
        page.locator(f'a[href="{PILOT}"]').first.click()
        check(PILOT)
        page.go_back()
        check(REVERSE)
    else:
        check(REVERSE, True)
    check(SHARED, True)
    expect(page.locator('.source-notes')).to_contain_text('hisar.pdf')
    assert not any('search-engine-' in req or 'search-places-' in req for req in requests)
    assert not errors, errors
    if not args.enabled:
        assert not providers, providers
    if output:
        (output / f'{key}.json').write_text(json.dumps(dict(browser=browser.version, observations=observations,
            initial=initial, requests=requests, providers=providers, metrics=metrics, errors=errors), indent=2))
    print('PASS', args.stage, key, metrics['count'], 'complete', len(observations), 'page checks', flush=True)
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dist', type=Path, default=Path('dist'))
    parser.add_argument('--stage', choices=['before', 'A', 'B'], default='B')
    parser.add_argument('--output', type=Path)
    parser.add_argument('--enabled', action='store_true')
    args = parser.parse_args()
    if args.output:
        args.output.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(args.dist))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw:
            chrome = pw.chromium.launch(channel='chrome', headless=True)
            for w, h in [(360, 800), (390, 844), (1280, 900)]:
                for enabled_js in (True, False):
                    verify(chrome, f'http://127.0.0.1:{server.server_port}', args, w, h, enabled_js)
            chrome.close()
        server.shutdown()
