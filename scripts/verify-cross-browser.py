"""Run with python scripts/verify-cross-browser.py [dist]. No network or server needed."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

BASE = 'http://127.0.0.1:45735'
EDITOR = '/search?from=delhi&to=ludhiana'
SARAI = '/routes/sarai-kale-khan-delhi-to-jaipur'


def visit(page, path='/'):
    page.goto(BASE + path)
    page.wait_for_function("""() => Object.keys(document.querySelector('footer') || {})
        .some(k => k.startsWith('__reactProps'))""")


def first_option(field, selected=False):
    field.page.wait_for_function("""([id,selected]) => {
        const input = document.getElementById(id);
        const list = document.getElementById(input.getAttribute('aria-controls'));
        if (!list?.firstElementChild || list.scrollTop || list.children.length > 30) return false;
        const first = list.firstElementChild, a = first.getBoundingClientRect(), b = list.getBoundingClientRect();
        const active = document.getElementById(input.getAttribute('aria-activedescendant'));
        const chosen = [...list.querySelectorAll('[aria-selected=true]')];
        return a.top >= Math.max(0,b.top) && a.bottom <= Math.min(innerHeight,b.bottom) &&
          (selected ? active === first && chosen.length === 1 && chosen[0] === first : !active && !chosen.length);
    }""", arg=[field.get_attribute('id'), selected])
    return field.page.get_by_role('option').first.inner_text()


def suggestions(page):
    visit(page)
    start, end = page.locator('#from-city'), page.locator('#to-city')
    menu = page.get_by_role('listbox')
    start.tap()
    expect(page.get_by_role('option')).to_have_count(30)
    y = page.evaluate('scrollY')
    for _ in range(25):
        start.press('ArrowDown')
    expect(page.get_by_role('option').nth(24)).to_have_attribute('aria-selected', 'true')
    assert menu.evaluate('el => el.scrollTop > 0')
    start.press_sequentially('Nagar')
    assert first_option(start) == 'Nagar'
    assert page.evaluate('scrollY') == y
    start.press('ArrowDown')
    start.dispatch_event('keydown', {'key': 'Enter', 'isComposing': True})
    assert first_option(start, True) == 'Nagar'
    start.press('Enter')
    expect(menu).to_have_count(0)
    start.fill('Delhi')
    page.get_by_role('option', name='Delhi', exact=True).tap()
    end.tap()
    initial = first_option(end)
    end.press('ArrowDown')
    assert first_option(end, True) == initial
    # Resizing after a manual scroll must not snap back to the highlight.
    manual = menu.evaluate('el => { el.scrollTop = el.scrollHeight; return el.scrollTop }')
    page.evaluate("window.dispatchEvent(new Event('resize'))")
    assert manual > 0 and menu.evaluate('el => el.scrollTop') == manual
    # An explicit key at the first option should reveal it again.
    end.press('ArrowUp')
    assert first_option(end, True) == initial
    end.press('Escape')
    end.blur()
    end.tap()
    assert first_option(end) == initial
    menu.evaluate('el => el.scrollTop = el.scrollHeight')
    scrolled = menu.evaluate('el => el.scrollTop')
    page.evaluate("window.dispatchEvent(new Event('resize'))")
    assert scrolled > 0 and menu.evaluate('el => el.scrollTop') == scrolled
    end.press_sequentially('Garh')
    assert first_option(end) == 'Garh'
    end.fill('')
    assert first_option(end) == initial
    end.press('Escape')
    end.press('ArrowDown')
    assert first_option(end, True) == initial
    end.fill('Ludhiana')
    page.get_by_role('option', name='Ludhiana', exact=True).tap()
    page.locator('.swap').tap()
    expect(start).to_have_value('Ludhiana')
    expect(end).to_have_value('Delhi')
    end.fill('')
    first_option(end)
    end.press('Escape')
    start.fill('Delhi')
    page.get_by_role('option', name='Delhi', exact=True).tap()
    end.tap()
    assert first_option(end) == initial


def recovery(page, path):
    visit(page, path)
    start, end = page.locator('#from-city'), page.locator('#to-city')
    toggle = page.locator('.edit-toggle')
    for invalid, text in [(start, ''), (end, '  dELhi  ')]:
        if path != '/':
            toggle.click()
            expect(start).to_be_focused()
        if invalid == start:
            end.fill('')
            start.fill('')
        else:
            start.fill('Delhi')
            end.fill('')
        # Capture the actual eligible choices before submitting the invalid value.
        invalid.focus()
        first_option(invalid)
        eligible = page.get_by_role('option').all_text_contents()
        invalid.press('Escape')
        if text:
            invalid.fill(text)
            expect(page.get_by_role('listbox')).to_have_count(0)
        invalid.press('Enter')
        error = page.locator('form [role=alert]')
        expect(error).to_be_visible()
        expect(invalid).to_be_focused()
        expect(invalid).to_have_attribute('aria-expanded', 'false')
        invalid.press('ArrowDown')
        choice = first_option(invalid, True)
        assert page.get_by_role('option').all_text_contents() == eligible
        assert page.url == BASE + path and invalid.input_value() == text
        expect(invalid).to_have_attribute('aria-invalid', 'true')
        expect(invalid).to_have_attribute('aria-describedby', error.get_attribute('id'))
        invalid.press('Escape')
        expect(invalid).to_be_focused()
        expect(error).to_be_visible()
        expect(page.get_by_role('listbox')).to_have_count(0)
        invalid.press('ArrowDown')
        invalid.press('Enter')
        expect(invalid).to_have_value(choice)
        expect(error).to_have_count(0)
        assert page.url == BASE + path
        if path != '/':
            invalid.press('ArrowDown')
            expect(page.get_by_role('listbox')).to_be_visible()
            invalid.press('Escape')
            invalid.dispatch_event('keydown', {'key': 'Escape', 'isComposing': True})
            expect(invalid).to_be_focused()
            invalid.press('Escape')
            expect(toggle).to_be_focused()


def hints(page, path, enlarged=False):
    start, end = page.locator('#from-city'), page.locator('#to-city')
    for origin, destination, phrase in [
        ('Delhi', 'NoSuchTown', 'No listed stop'),
        ('', 'Ludhiana', 'boarding point first'),
        ('NoSuchTown' * 12, '', 'No boarding point'),
    ]:
        visit(page, path)
        if path != '/':
            page.locator('.edit-toggle').click()
            expect(start).to_be_focused()
        if enlarged:
            page.evaluate("document.documentElement.style.fontSize='200%'")
        if destination:
            start.fill(origin)
            end.fill(destination)
            field = end
        else:
            end.fill('')
            start.fill(origin)
            field = start
        field.press('ArrowDown')
        expect(page.get_by_role('option')).to_have_count(0)
        hint = page.locator('.hint')
        expect(hint).to_contain_text(phrase)
        expect(hint).to_have_attribute('role', 'status')
        expect(field).to_have_attribute('aria-describedby', hint.get_attribute('id'))
        assert hint.evaluate("""e => {
            const r=e.getBoundingClientRect();
            return document.documentElement.scrollWidth <= innerWidth && e.scrollHeight <= e.clientHeight+1 &&
              [...document.querySelectorAll('form input,form button')].every(el=>{
                const b=el.getBoundingClientRect();
                return r.bottom<=b.top || r.top>=b.bottom || r.right<=b.left || r.left>=b.right;
              });
        }""")
        button = page.locator('button[type=submit]')
        button.scroll_into_view_if_needed()
        page.evaluate("window.submits=0; document.addEventListener('submit',()=>submits++,true)")
        x, y = button.evaluate("""e => {
            const b=e.getBoundingClientRect(), x=b.x+b.width/2, y=b.y+b.height/2;
            if (!e.contains(document.elementFromPoint(x,y))) throw Error('Submit obscured');
            return [x,y];
        }""")
        page.touchscreen.tap(x, y)
        if origin and destination:
            page.wait_for_url('**/search?from=delhi&to=nosuchtown')
        else:
            expect(page.locator('form [role=alert]')).to_be_visible()
            expect(end if origin else start).to_be_focused()
        assert page.evaluate('submits') == 1


def navigation(page):
    visit(page)
    switch = page.locator('.nav-switch summary')
    links = page.locator('#other-pages')
    for action in ['tap', 'click', 'keyboard']:
        for name in ['about', 'privacy']:
            link = links.locator(f'a[href="/{name}"]')
            if action == 'keyboard':
                switch.press('Enter')
                page.keyboard.press('Tab')
                if name == 'privacy':
                    page.keyboard.press('Tab')
                expect(link).to_be_focused()
                page.keyboard.press('Enter')
            else:
                getattr(switch, action)()
                getattr(link, action)()
            page.wait_for_url(BASE + '/' + name)
            expect(links).to_be_hidden()
            page.go_back()
            page.wait_for_url(BASE + '/')
            expect(links).to_be_hidden()
    switch.press('Enter')
    page.keyboard.press('Tab')
    page.keyboard.press('Escape')
    expect(switch).to_be_focused()
    expect(links).to_be_hidden()
    switch.press('Enter')
    page.keyboard.press('Shift+Tab')
    expect(links).to_be_hidden()
    page.keyboard.press('Tab')
    expect(switch).to_be_focused()
    switch.press('Enter')
    for _ in range(3):
        page.keyboard.press('Tab')
    expect(links).to_be_hidden()
    switch.tap()
    page.locator('h1').tap()
    expect(links).to_be_hidden()


def rows(page, journey, minimum):
    for path in [SARAI, f"/search?from={journey['fromId']}&to={journey['toId']}"]:
        visit(page, path)
        items = page.locator('[data-service-id]')
        expect(items).to_have_count(len(journey['serviceIds']))
        assert items.evaluate_all('rs => rs.map(r => r.dataset.serviceId)') == journey['serviceIds']
        assert items.evaluate_all("""(rs,n) => document.documentElement.scrollWidth <= innerWidth &&
            rs.slice(0,n).every(row => {
              const b=row.getBoundingClientRect(), s=row.querySelector('summary');
              return b.top>=0 && b.bottom<=innerHeight && s.offsetHeight>=44 &&
                ['time','.stand','.direction','.service','.trip-action'].every(sel=>{
                  const e=s.querySelector(sel);
                  return e?.innerText.trim() && e.getBoundingClientRect().bottom<=innerHeight;
                });
            })""", minimum), (path, minimum)
        summary = items.first.locator('summary').first
        expect(summary).to_contain_text('From ISBT Sarai Kale Khan, Delhi')
        expect(summary).to_contain_text('Towards Kota · via Jaipur')
        expect(summary).to_contain_text('Days unknown')
        summary.tap()
        expect(items.first.locator('.citation a').first).to_be_visible()


def verify(dist):
    def local(route):
        if not route.request.url.startswith(BASE + '/'):
            return route.abort()
        name = urlsplit(route.request.url).path.lstrip('/') or 'index.html'
        asset = (dist / (name if Path(name).suffix else name + '.html')).resolve()
        if not asset.is_relative_to(dist) or not asset.is_file():
            return route.abort()
        mime = {'.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css'}
        route.fulfill(path=asset, content_type=mime.get(asset.suffix))

    manifest = json.loads((dist / 'generated-pages.json').read_bytes())
    journey = next(j for j in manifest['journeys'] if j['path'] == SARAI)
    with sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit, pw.firefox):
            browser = engine.launch(headless=True, **({'channel': 'chrome'} if engine == pw.chromium else {}))
            errors = []
            for w, h, minimum in [(390, 844, 4), (320, 365, 0), (360, 800, 3), (768, 1024, 9)]:
                ctx = browser.new_context(viewport=dict(width=w, height=h), has_touch=True,
                                          is_mobile=engine != pw.firefox, device_scale_factor=1,
                                          service_workers='block')
                ctx.route('**/*', local)
                page = ctx.new_page()
                page.set_default_timeout(8000)
                page.on('pageerror', lambda e: errors.append(str(e)))
                if w == 390:
                    suggestions(page)
                    navigation(page)
                    for path in ['/', EDITOR, '/search?from=Delhi&to=Ludhiana']:
                        recovery(page, path)
                    hints(page, EDITOR)
                if w <= 360:
                    hints(page, '/', enlarged=w == 320)
                if minimum:
                    rows(page, journey, minimum)
                assert not errors, errors
                ctx.close()
                print('PASS', engine.name, browser.version, w, h, flush=True)
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('dist', nargs='?', default='dist', type=Path)
    verify(parser.parse_args().dist.resolve())
