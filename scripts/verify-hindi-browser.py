"""Check native Hindi anchors and disclosures against local dist. Never dispatch a call."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


ROOT = Path('dist').resolve()
BASE = 'https://local.invalid'
ROUTE = '/hi/routes/hisar-to-karnal'
SIZES = [(360, 800), (320, 640), (390, 844), (1280, 900)]


def local(route):
    url = urlsplit(route.request.url)
    if url.hostname != 'local.invalid':
        return route.abort()
    asset = ROOT / (url.path.strip('/') or 'index.html')
    if not asset.suffix:
        asset = asset.with_suffix('.html')
    if not asset.resolve().is_relative_to(ROOT) or not asset.is_file():
        return route.fulfill(status=404)
    mime = {'.html': 'text/html;charset=utf-8', '.js': 'application/javascript;charset=utf-8',
            '.css': 'text/css', '.ico': 'image/x-icon'}
    route.fulfill(path=asset, content_type=mime.get(asset.suffix))


def fit(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), page.url
    # A wrapped 24-hour time can fit the viewport while becoming unreadable.
    assert page.locator('.hindi-trip > strong').evaluate_all("""times => times.length > 0 && times.every(t => {
      const range = document.createRange();
      range.selectNodeContents(t);
      return range.getClientRects().length === 1;
    })"""), page.url


def times_visible(page):
    expect(page).to_have_url(BASE + ROUTE + '#times')
    first = page.locator('.hindi-trip').first
    expect(first).to_be_visible()
    expect(first.locator('strong')).to_have_text('10:35')
    page.wait_for_function("""() => {
      const target = document.querySelector('#times').getBoundingClientRect();
      const row = document.querySelector('.hindi-trip').getBoundingClientRect();
      const top = Math.max(0, ...[...document.querySelectorAll('header,nav')]
        .filter(n => ['sticky','fixed'].includes(getComputedStyle(n).position))
        .map(n => n.getBoundingClientRect().bottom));
      return target.top >= top - 1 && row.top >= target.bottom - 1 && row.bottom <= innerHeight;
    }""")
    fit(page)


def check(browser, engine, width, height, js, output):
    ctx = browser.new_context(viewport=dict(width=width, height=height), has_touch=True,
                              java_script_enabled=js, service_workers='block')
    ctx.route('**/*', local)
    ctx.add_init_script("""window.calls=[];
      document.addEventListener('click',e=>{
        const a=e.target.closest('a[href^="tel:"]');
        if(a){e.preventDefault();e.stopImmediatePropagation();calls.push(a.getAttribute('href'))}
      },true);
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}}});""")
    page = ctx.new_page()
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))

    def visit(path):
        assert page.goto(BASE + path).status == 200
        if js:
            page.wait_for_function("()=>Object.keys(document.querySelector('h1')||{}).some(k=>k.startsWith('__reactProps'))")
        fit(page)

    def shot(name):
        if width == 360 or name == 'times':
            key = f'{engine}-{width}-{"js" if js else "native"}-{name}'
            page.screenshot(path=output / (key + '.png'))

    visit(ROUTE)
    shot('warning')
    expect(page.locator('.notice')).to_contain_text('2 प्रविष्टियों में बस के चलने के दिन दर्ज नहीं हैं')
    expect(page.locator('.hindi-trip')).to_have_count(8)
    expect(page.locator('main')).not_to_contain_text('एक दिन छोड़कर')
    expect(page.locator('#desks').locator('..')).to_contain_text('करनाल पुराना बस अड्डा')
    link = page.get_by_role('link', name='सभी समय देखें', exact=True)
    for mode in ['tap', 'tap', 'Enter']:
        page.evaluate('window.scrollTo(0,0)')
        page.wait_for_function('scrollY === 0')
        if mode == 'tap':
            link.tap()
        else:
            link.press('Enter')
        times_visible(page)
    shot('times')
    visit('/hi/routes/faridabad-to-jind')
    shot('singular')
    expect(page.locator('.notice')).to_contain_text('एक प्रविष्टि में')
    visit(ROUTE + '#times')
    times_visible(page)
    page.reload()
    times_visible(page)
    visit('/hi/routes/delhi-to-nuh')
    page.locator('a[href="#desks"]').tap()
    expect(page.locator('#desks')).to_be_in_viewport()
    desks = page.locator('#desks').locator('..')
    expect(desks.locator('.desk')).to_have_count(3)
    expect(desks.locator('a[href^="tel:"]')).to_have_count(6)
    expect(desks).to_contain_text('नूंह बस अड्डे का पुष्ट फ़ोन नंबर उपलब्ध नहीं है।')
    expect(desks.locator('a[href="/bus-stands"]')).to_have_count(1)
    shot('enquiries')
    desks.locator('h3').last.evaluate("el=>el.scrollIntoView({block:'center'})")
    shot('destination')
    for action in desks.locator('a[href^="tel:"]').all():
        assert action.get_attribute('aria-label')
        assert action.bounding_box()['height'] >= 44
        if js:
            action.tap()
            assert page.evaluate('calls.pop()') == action.get_attribute('href')
    visit('/hi/routes/chandigarh-to-narnaul')
    trip = page.locator('.hindi-trip').filter(has_text='16:15').filter(has_text='एसी')
    expect(trip).to_have_count(1)
    trip.evaluate("e=>e.scrollIntoView({block:'start'})")
    disclosure = trip.locator('summary')
    raw = trip.locator('bdi')
    expect(raw).not_to_be_visible()
    assert trip.inner_text().count('एसी') == 1
    disclosure.press('Enter')
    expect(raw).to_be_visible()
    expect(raw).to_have_text('AC')
    fit(page)
    shot('operator')
    disclosure.press('Space')
    expect(raw).not_to_be_visible()
    disclosure.tap()
    expect(raw).to_be_visible()
    for slug in ['panipat-to-rohtak', 'panipat-to-charkhi-dadri']:
        visit('/hi/routes/' + slug)
        expect(page.locator('.hindi-trip').filter(has_text='एक दिन छोड़कर')).to_have_count(1)
        expect(page.locator('.notice').filter(has_text='एक दिन छोड़कर')).to_contain_text('13:00')
        if slug.endswith('rohtak'):
            shot('alternate')
    assert not errors, errors
    ctx.close()
    return dict(engine=engine, version=browser.version, width=width, height=height, js=js, passed=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    results = []
    with sync_playwright() as pw:
        for kind, channel in [(pw.chromium, 'msedge'), (pw.webkit, None), (pw.firefox, None)]:
            browser = kind.launch(channel=channel)
            for width, height in SIZES:
                for js in [True, False]:
                    result = check(browser, channel or kind.name, width, height, js, args.output)
                    results.append(result)
                    print(result, flush=True)
                    (args.output / 'checks.json').write_text(json.dumps(results, indent=2))
            browser.close()
