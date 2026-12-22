import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { standsFor } from '../src/lib/stands';
import { hindiRoutes } from '../src/lib/passenger-paths';
import { hindiData, corridorData } from './passenger-content';
import { matchRoutes } from '../src/lib/route-matching';
import { SITE_URL } from '../src/lib/site';
import { routePages } from '../src/lib/route-pages';
const html = (path: string) => readFileSync('dist' + path + '.html', 'utf8');

test('Hindi pairs, ordered services and provenance', () => {
  const pages = hindiData();
  assert.equal(pages.length, 50);
  assert.deepEqual(JSON.parse(readFileSync('.tools/generated/hindi.json', 'utf8')), pages);
  for (const page of pages) {
    const { path, rows } = page;
    const expected = matchRoutes(page.fromId, page.toId);
    assert.deepEqual(rows, expected.map(s => ({
      time: s.departureTime, days: s.serviceDays.join(', '), board: s.fromId, end: s.toId,
      operator: s.operator, kind: s.typeOfService, via: !!s.matchedVia,
    })));
    const hi = html('/hi' + path);
    assert.ok(hi.includes('lang="hi"') && !hi.includes('undefined'));
    assert.deepEqual(Array.from(hi.matchAll(/class="hindi-trip"><strong>([\d:]+)/g), m => m[1]), rows.map(r => r.time));
    for (const doc of page.documents) assert.ok(hi.includes(doc.url) && hi.includes(doc.date));
    for (const source of [hi, html(path)]) {
      for (const prefix of ['', '/hi']) assert.ok(source.includes('href="' + SITE_URL + prefix + path + '"'));
      assert.equal(source.match(/rel="alternate"/g)?.length, 2);
    }
  }
  for (const p of routePages) assert.equal(html(p.path).includes('rel="alternate"'), hindiRoutes.includes(p.path));
});

test('Hindi day warnings, singular copy, via matches and operator disclosures follow each source row', () => {
  const alternateRoutes = [];
  let total = 0, missing = 0, alternate = 0, via = 0;
  for (const { rows, path } of hindiData()) {
    const source = html('/hi' + path).replaceAll('<!-- -->', '');
    const absent = rows.filter(r => !r.days).length;
    const stops = rows.filter(r => r.via).length;
    const departures = rows.filter(r => r.days === 'Alternative Days');
    const count = (n: number) => n === 1 ? 'एक प्रविष्टि में' : n + ' प्रविष्टियों में';
    total += rows.length;
    missing += absent;
    alternate += departures.length;
    via += stops;
    if (departures.length) alternateRoutes.push(path);
    assert.ok(source.includes('href="#times"') && /<h2 id="times"[^>]*>[^<]+<\/h2><ol>/.test(source));
    assert.equal(source.includes('बस के चलने के दिन दर्ज नहीं हैं'), absent > 0);
    if (absent) assert.ok(source.includes(count(absent) + ' बस के चलने के दिन दर्ज नहीं हैं।'));
    assert.equal(source.includes('एक दिन छोड़कर'), departures.length > 0);
    for (const r of departures) assert.ok(source.includes(r.time + ' बजे की सेवा की तारीख़'));
    assert.equal(source.includes('बीच का पड़ाव'), stops > 0);
    if (stops) assert.ok(source.includes(count(stops)));
    assert.doesNotMatch(source, /(?:^|[^\d])1 (?:प्रविष्टियों|प्रस्थान दर्ज हैं)|सभी 1 समय|एसी · एसी/);
    if (rows.length === 1) assert.ok(source.includes('एक प्रस्थान दर्ज है। समय ' + rows[0].time));
    const trips = [...source.matchAll(/<li class="hindi-trip">(.*?)<\/li>/gs)];
    assert.equal(trips.length, rows.length);
    trips.forEach(([, trip], i) => {
      const r = rows[i];
      assert.equal(trip.includes(' होते हुए'), r.via);
      assert.equal(trip.includes('दिन दर्ज नहीं हैं'), !r.days);
      assert.equal(trip.includes('एक दिन छोड़कर'), r.days === 'Alternative Days');
      assert.equal(trip.includes('प्रतिदिन'), /^(all days?|daily|everyday)$/i.test(r.days));
      if (r.operator && !['HR', 'CTU', 'RSRTC', 'PRTC', 'HRTC'].includes(r.operator)) {
        assert.ok(trip.includes('स्रोत में संचालक के लिए दर्ज मान'));
        assert.ok(trip.includes('<bdi lang="en">' + r.operator + '</bdi>'));
      }
    });
  }
  assert.deepEqual({ total, missing, alternate, via }, { total: 1555, missing: 951, alternate: 2, via: 541 });
  assert.deepEqual(alternateRoutes.sort(), ['/routes/panipat-to-charkhi-dadri', '/routes/panipat-to-rohtak']);
});

test('Hindi enquiry groups preserve numbers and show a fallback only at the uncovered end', async () => {
  // Load the actual page component through Vite for its aliases and import.meta.glob.
  const server = await createServer({ mode: 'test', server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true } });
  try {
    const { HindiEnquiries } = await server.ssrLoadModule('/src/pages/Hindi.tsx');
    for (const [fromId, toId, from, to] of [
      ['hisar', 'karnal', 'हिसार', 'करनाल'], ['delhi', 'nuh', 'दिल्ली', 'नूंह'],
      ['nuh', 'hisar', 'नूंह', 'हिसार'], ['jhajjar', 'nuh', 'झज्जर', 'नूंह'],
    ]) {
      const rendered = renderToStaticMarkup(createElement(HindiEnquiries, { fromId, toId }));
      const groups = rendered.split('<h3>').slice(1);
      assert.equal(groups.length, 2);
      for (const [i, id] of [fromId, toId].entries()) {
        const name = i ? to : from;
        const group = groups[i];
        assert.ok(group.startsWith((i ? 'गंतव्य' : 'प्रस्थान') + ' · ' + name + '</h3>'));
        const lines = standsFor(id).flatMap(s => s.lines);
        assert.deepEqual([...group.matchAll(/href="(tel:[^"]+)"/g)].map(m => m[1]), lines.map(l => l.href));
        assert.equal(group.includes(name + ' बस अड्डे का पुष्ट फ़ोन नंबर उपलब्ध नहीं है।'), !lines.length);
        assert.equal(group.includes('href="/bus-stands"'), !lines.length);
      }
      if (fromId === 'delhi') assert.equal(rendered.match(/href="tel:/g)?.length, 6);
      if (toId === 'karnal') assert.ok(rendered.includes('करनाल पुराना बस अड्डा'));
    }
  } finally {
    await server.close();
  }
});

test('corridor coverage keeps airport roles separate and excludes disputed routes', () => {
  const rows = corridorData();
  const topic = (name: string) => rows.filter(r => r.topic === name);
  assert.deepEqual(['152d','khatu-shyam','salasar','delhi-igi','haridwar'].map(t => topic(t).length), [29,22,14,16,169]);
  assert.ok(!topic('152d').some(t => t.board === 'jind'));
  assert.equal(topic('delhi-igi').filter(t => t.via === 'igi-airport').length, 6);
  assert.equal(topic('delhi-igi').filter(t => t.destination === 'igi-domestic').length, 1);
  assert.equal(topic('delhi-igi').filter(t => t.board === 'igi-airport-t3').length, 1);
  assert.ok(!rows.some(r => r.destination === 'jewar' || r.destination.includes('mor')));
  assert.ok(topic('khatu-shyam').some(r => r.days === 'Monday, Thursday, Saturday'));
});
