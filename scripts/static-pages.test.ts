import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { boardingPoints, destinationsFrom, matchRoutes, buildSearchUrl, routeMatchLabel, placeSuggestions } from '../src/lib/route-matching';
import * as suggestions from '../src/lib/search-places';
import { cityHubs, depotPlaceIds, routePages, routeManifest, validateRouteManifest } from '../src/lib/route-pages';
import { canonicalPlaceName, locationKey, places, snapshotId } from '../src/lib/timetable';
import { listedDepartureDescription } from '../src/lib/timetable-description';
import { operatorLabel } from '../src/lib/route-label';
import { routeInventory } from './route-inventory';
import { routeConflicts } from '../src/lib/timetable-evidence';
import { searchSources } from '../src/lib/search-engine';
import { inlineAdAfter } from '../src/lib/inline-ad';
import { stands, standsFor, sources } from '../src/lib/stands';
import { validateStands, standJourneys } from './stand-review';
import { passengerTitles } from '../src/lib/passenger-paths';

const report = JSON.parse(readFileSync('dist/generated-pages.json', 'utf8'));
const escape = (text: string) => text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' })[char]!);

test('reviewed contact inventory, native links, provenance and unchanged original sitemap paths', () => {
  const digest = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
  const paths: string[] = report.pages.filter(p => p.indexable).map(p => p.path);
  const additions = routePages.filter(r => r.corridor);
  const added = new Set(additions.map(r => r.path));
  assert.equal(digest([...added].sort()), '9638cbf217aae39aa9e29077c9896093bdff6523e5d1ffe67ae989f905466d5e');
  assert.equal(additions.reduce((n, r) => n + r.services.length, 0), 423);
  assert.equal(paths.length, 596 + 64 + 62);
  for (const path of [...added, ...passengerTitles.keys()]) assert.ok(paths.includes(path), path);
  assert.equal(digest(paths.filter(path => !path.startsWith('/bus-stands') && !added.has(path) && !passengerTitles.has(path)).sort()),
    'c48d56579b057b1c0d82f396e06e02cd154aa89b3992239bfed355b0aa785bd8');
  assert.deepEqual(paths.filter(path => path.startsWith('/bus-stands')).sort(),
    ['/bus-stands', ...stands.map(s => s.path)].sort());
  assert.equal(digest({ stands, sources }), 'a4d18560ddd4253660c61b50b61c1bed4e4c5226a7ed4be4108f405f8afb7623');
  const read = (path: string) => readFileSync('dist' + path + '.html', 'utf8');
  const directory = read('/bus-stands');
  const trips = standJourneys();
  const numbers = (html: string) => Array.from(html.matchAll(/href="(tel:[^"]+)"/g), m => m[1]);
  for (const s of stands) {
    assert.ok(directory.includes('href="' + s.path + '"'));
    const html = read(s.path);
    assert.deepEqual(numbers(html), s.lines.flatMap(line => [line.href, line.href]));
    assert.doesNotMatch(html + directory, /data-ad-placement=/);
    for (const line of s.lines) {
      for (const text of [line.display, line.desk, line.checked, sources[line.source][1]]) assert.ok(html.includes(text), text);
    }
    for (const link of trips[s.placeId].links) assert.ok(html.includes('href="' + escape(link.path) + '"'));
  }
  for (const { fromId, toId, path } of routePages) {
    const expected = [...standsFor(fromId), ...standsFor(toId)];
    const html = read(path);
    assert.deepEqual(numbers(html), expected.flatMap(s => s.lines.map(l => l.href)), path);
    for (const stand of expected) assert.ok(html.includes('href="' + stand.path + '"'));
  }
  for (const hub of cityHubs) {
    for (const s of standsFor(hub.id)) assert.ok(read(hub.path).includes('href="' + s.path + '"'));
  }
  assert.deepEqual(standsFor('pawan'), []);
  assert.deepEqual(standsFor('ballabgarh'), []);
  assert.deepEqual(standsFor('faridabad-nit'), []);
  assert.deepEqual(standsFor('hisar')[0].lines.map(l => l.href), ['tel:+911662233285']);
  assert.deepEqual(standsFor('bhiwani')[0].lines.map(l => l.href), ['tel:+911664242230']);
});

test('invalid, ambiguous and unreviewed contacts stop generation', () => {
  const [a, b] = stands;
  const line = a.lines[0];
  for (const bad of [a, { ...b, placeId: 'missing' }, { ...b, path: a.path }, { ...b, area: 'delhi' },
    { ...b, lines: a.lines }, { ...b, aliases: [a.name] }]) assert.throws(() => validateStands([a, bad]));
  for (const change of [{ href: 'tel:+9101712556388' }, { href: 'javascript:alert(0)' }, { desk: '' },
    { checked: '' }, { source: undefined }, { display: '0172-12345' }]) {
    assert.throws(() => validateStands([{ ...a, lines: [{ ...line, ...change }] }]));
  }
});

test('suggestions are snapshot-only place references with complete, ordered matcher coverage', () => {
  const index = JSON.parse(readFileSync('.tools/generated/search-places.json', 'utf8'));
  assert.deepEqual(Object.keys(index).sort(), ['journeys', 'places', 'snapshotId']);
  assert.equal(index.snapshotId, snapshotId);
  assert.deepEqual(index.places, places);
  assert.ok(index.journeys.flat().every((i: number) => Number.isInteger(i) && places[i]));
  const origins = boardingPoints();
  assert.deepEqual(suggestions.boardingPoints(), origins);
  for (const from of origins) {
    assert.equal(placeSuggestions(from, origins)[0], from);
    assert.equal(suggestions.placeSuggestions(from, origins)[0], from);
    const expected = destinationsFrom(from);
    for (const to of expected) {
      assert.equal(placeSuggestions(to, expected)[0], to, from);
      assert.equal(suggestions.placeSuggestions(to, suggestions.destinationsFrom(from))[0], to, from);
    }
    assert.deepEqual(suggestions.destinationsFrom(from), expected, from);
    assert.deepEqual(suggestions.destinationsFrom(locationKey(from)), expected, from);
  }
  for (const place of places) {
    for (const input of [place.name, place.id, ...place.aliases]) {
      assert.equal(suggestions.canonicalPlaceName(input), canonicalPlaceName(input));
      assert.equal(suggestions.locationKey(input), locationKey(input));
      assert.equal(suggestions.buildSearchUrl(input, 'Ludhiyana'), buildSearchUrl(input, 'Ludhiyana'));
    }
  }
  for (const input of ['', 'isbt', 'del', 'Gurgaon', 'Ludhiyana', ' SKK Delhi ', 'Singhu Border']) {
    assert.deepEqual(suggestions.placeSuggestions(input, origins), placeSuggestions(input, origins));
    assert.deepEqual(suggestions.destinationsFrom(input), destinationsFrom(input));
  }
  assert.ok(!routePages.some(page => page.fromId === 'delhi' && page.toId === 'katra'));
  assert.ok(suggestions.destinationsFrom('Delhi').includes('Katra'));
  assert.equal(matchRoutes('Delhi', 'Katra').length, 37);
});

test('every static journey has exactly the shared matcher records and displayed facts', () => {
  assert.equal(report.snapshotId, snapshotId);
  assert.equal(report.journeys.length, routeManifest.length);
  for (const journey of routePages) {
    const matched = matchRoutes(journey.fromId, journey.toId);
    assert.deepEqual(journey.services, matched);
    const output = report.journeys.find((item: { path: string }) => item.path === journey.path);
    assert.deepEqual(output.serviceIds, matched.map(service => service.id));
    const html = readFileSync(`dist${journey.path}.html`, 'utf8');
    assert.deepEqual([...html.matchAll(/data-service-id="([^"]+)"/g)].map(match => match[1]), matched.map(service => service.id));
    assert.ok(html.includes(escape(buildSearchUrl(journey.fromId, journey.toId))));
    assert.equal(report.pages.find(page => page.path === journey.path).indexable, matched.length > 0);
    if (!matched.length) assert.match(html, /No published through departure/);
    const cards = html.split('data-service-id="').slice(1);
    matched.forEach((service, index) => {
      // React may insert comment boundaries between text nodes.
      const card = cards[index].replace(/<!--.*?-->/g, '');
      const summary = card.split('</summary>')[0];
      const conflict = [...routeConflicts.values()].find(item => item.serviceIds.includes(service.id));
      assert.equal(summary.includes('Confirm the route via '), Boolean(conflict));
      if (conflict) assert.ok(summary.includes(escape(`Confirm the route via ${conflict.publishedVia}`)));
      for (const fact of [service.departureTime, service.from, routeMatchLabel(service), service.typeOfService,
        ...(service.operator ? [operatorLabel(service.operator)] : []), service.serviceDays.join(', ') || 'Days unknown · Confirm before travel', 'Trip details']) {
        assert.ok(summary.includes(escape(fact)), `${journey.path}: missing visible ${fact} on ${service.id}`);
      }
      assert.doesNotMatch(summary, /not published|source references|operating depot/i);
      for (const fact of [service.id, operatorLabel(service.operator), service.sourceTimetable, service.operatingDepot || 'Not published',
        'Timetable source', 'Source references', service.viaSource,
        ...(service.pdfPage ? [`PDF page ${service.pdfPage}`] : []), ...service.sourceRefs, ...(service.matchedVia ? [routeMatchLabel(service)] : [])]) {
        assert.ok(card.includes(escape(fact)), `${journey.path}: missing ${fact} on ${service.id}`);
      }
      if (service.via) assert.ok(card.includes(escape(service.via)));
      if (service.android) {
        assert.ok(card.includes('Haryana Roadways &amp; Metro Info'));
        assert.ok(card.includes(`Android timetable ${service.android.version}`));
        assert.ok(card.includes(`Published stop times · Trip ${service.android.tripNumber}`));
      }
      const source = journey.sources.find(document => document.file === service.sourceTimetable);
      assert.equal(Boolean(source), Boolean(service.pdfPage));
      if (source) {
        const { file, officialIndex, officialUrl, versionStatus } = source;
        assert.deepEqual(searchSources.get(file), { file, officialIndex, officialUrl, versionStatus });
      }
      if (source?.versionStatus === 'unchecked') {
        assert.ok(card.includes(`href="${source.officialIndex}"`));
        assert.ok(!card.includes(`${source.officialUrl}#page=`));
      }
      if (source?.versionStatus === 'byte-match') assert.ok(card.includes(`${source.officialUrl}#page=${service.pdfPage}`));
      if (source?.versionStatus === 'different-version') {
        assert.ok(card.includes('archived PDF page') && card.includes(`href="${source.officialUrl}"`));
        assert.ok(!card.includes(`${source.officialUrl}#page=`));
      }
    });
  }
});

test('only the Hisar to Karnal public page excludes machine references from snippets', () => {
  const pilot = routePages.find(page => page.slug === 'hisar-to-karnal')!;
  const expected = [
    ...pilot.services.flatMap(({ id, sourceRefs }) => [
      ...sourceRefs.includes(id) ? [] : [id],
      ...sourceRefs.length ? [sourceRefs.join(', ')] : [],
    ]),
    snapshotId, ...pilot.sources.map(source => source.sha256),
  ];
  for (const { path, file } of report.pages) {
    const html = readFileSync('dist/' + file, 'utf8');
    const values = path === pilot.path ? expected.map(escape) : [];
    assert.equal((html.match(/data-nosnippet/g) ?? []).length, values.length, path);
    assert.deepEqual([...html.matchAll(/<span data-nosnippet="">([^<]+)<\/span>/g)].map(m => m[1]), values, path);
  }
});

test('pilot description follows listed departures and falls back for uncertain timetables', () => {
  const pilot = routePages.find(page => page.slug === 'hisar-to-karnal')!;
  const [first, app] = pilot.services;
  const last = pilot.services[pilot.services.length - 1];
  const describe = (...services: typeof pilot.services) => listedDepartureDescription({ ...pilot, services });
  const description = describe(...pilot.services)!;
  assert.match(description, /Hisar to Karnal departures as early as 10:35 and as late as 17:30/);
  const html = readFileSync(`dist${pilot.path}.html`, 'utf8');
  for (const key of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
    assert.ok(html.includes(`${key} content="${escape(description)}"`), key);
  }
  const changed = describe({ ...first, departureTime: '06:07' }, app, { ...last, departureTime: '21:45' });
  assert.equal(changed, description.replace('10:35', '06:07').replace('17:30', '21:45'));
  assert.equal(describe(), undefined);
  assert.equal(describe(first), undefined);
  assert.equal(describe(first, first), undefined);
  assert.equal(describe(last, first), undefined);
  assert.equal(listedDepartureDescription({ ...pilot, routeNotice: 'Routing in dispute' }), undefined);
  for (const change of [{ departureTime: '' }, { departureTime: '24:01' }, { departureTime: '11:60' },
    { operator: 'PVT' }, { operator: '' }, { fromId: 'jind' }, { toId: 'delhi' }, { matchedVia: 'Karnal' }]) {
    assert.equal(describe(first, { ...app, ...change }, last), undefined);
  }
});

test('the inline slot never splits a tie or follows the final departure', () => {
  const services = ['05:00', '05:15', '05:30', '06:20', '06:20', '06:20', '06:20', '07:00']
    .map(departureTime => ({ departureTime }));
  for (const count of [0, 5, 6, 7]) assert.equal(inlineAdAfter(services.slice(0, count)), null);
  assert.equal(inlineAdAfter(services), 7);
  assert.equal(inlineAdAfter([...services.slice(0, 5), services[7]]), 5);
});

test('each HTML ad boundary matches the final record at the fifth departure time', () => {
  const enabled = readFileSync('dist/index.html', 'utf8').includes('data-ad-placement=');
  const counts = new Map<number, number>();
  const additional = new Map<number, number>();
  for (const { path, fromId, toId, corridor } of routePages) {
    const rows = matchRoutes(fromId, toId);
    const html = readFileSync(`dist${path}.html`, 'utf8');
    const expected = rows.findIndex((row, i) => i >= 5 && row.departureTime !== rows[4].departureTime);
    const boundary = inlineAdAfter(rows);
    assert.equal(boundary, expected < 0 ? null : expected, path);
    const parts = html.split(`data-ad-placement="${path}:routeInline"`);
    assert.equal(parts.length, enabled && !corridor && boundary ? 2 : 1, path);
    if (parts.length === 2) assert.equal(parts[0].split('data-service-id="').length - 1, expected, path);
    assert.equal(html.split(`data-ad-placement="${path}:routeBottom"`).length,
      enabled && !corridor && rows.length >= 25 ? 2 : 1, path);
    const group = corridor ? additional : counts;
    if (boundary) group.set(boundary, (group.get(boundary) ?? 0) + 1);
  }
  assert.deepEqual(counts, new Map([[5, 333], [6, 41], [7, 10]]));
  assert.deepEqual(additional, new Map([[5, 16], [6, 3]]));
});

test('selection fails clearly for unsupported journeys, invalid IDs and duplicate slugs or pairs', () => {
  const first = routeManifest[0];
  for (const selections of [
    [{ ...first, fromId: 'yamunanagar', toId: 'shahabad' }],
    [{ ...first, fromId: 'nuh', toId: 'sonipat', depotConnection: undefined }],
    [{ ...first, toId: 'ludhiana', depotConnection: true }],
    [{ ...first, fromId: 'not-a-place' }],
    [{ ...first, fromId: 'singhu-border' }],
    [{ ...first, fromId: 'ISBTDelhi' }],
    [{ ...first, toId: first.fromId }],
    [{ ...first, toId: 'isbt-kashmiri-gate-delhi' }],
    [{ ...first, reason: '' }],
    [{ ...first, slug: '../escape' }],
    [first, first],
    [first, { ...first, slug: 'duplicate-pair' }],
  ]) assert.throws(() => validateRouteManifest(selections), /Invalid static journey|no supported departures/);
});

test('inventory distinguishes indexable timetables, connection-only pages and withheld candidates', () => {
  const inventory = routeInventory();
  assert.deepEqual(JSON.parse(readFileSync('.tools/generated/route-inventory.json', 'utf8')), inventory);
  const selected = inventory.candidates.filter(candidate => candidate.publication !== 'withheld');
  assert.equal(selected.filter(candidate => candidate.publication === 'existing').length, 18);
  assert.ok(inventory.candidates.some(row => row.recordCount > 0 && row.publication === 'withheld'));
  assert.ok(inventory.candidates.some(row => row.recordCount === 0 && row.reviewStatus === 'withheld'));
  assert.ok(selected.some(row => row.recordCount === 0 && row.reviewStatus === 'connection-only'));
  for (const row of selected) {
    assert.equal(row.recordCount, matchRoutes(row.fromId, row.toId).length);
    assert.equal(row.distinctDocumentCount, row.documents.length);
    assert.equal(row.indexable, row.recordCount > 0);
  }
});

test('every distinct depot pair has one page linked from the directory, origin hub and reverse', () => {
  const connections = routePages.filter(route => route.depotConnection);
  const paths = new Map(connections.map(route => [`${route.fromId}:${route.toId}`, route.path]));
  const directory = readFileSync('dist/routes.html', 'utf8');
  assert.equal(connections.length, depotPlaceIds.length * (depotPlaceIds.length - 1));
  assert.equal(paths.size, connections.length);
  for (const hub of cityHubs) {
    const hubHtml = readFileSync(`dist${hub.path}.html`, 'utf8');
    for (const to of depotPlaceIds.filter(id => id !== hub.id)) {
      const path = paths.get(`${hub.id}:${to}`);
      assert.ok(path, `Missing connection for ${hub.id} to ${to}`);
      assert.ok(directory.includes(`href="${path}"`));
      assert.ok(hubHtml.includes(`href="${path}"`));
      const html = readFileSync(`dist${path}.html`, 'utf8');
      assert.ok(html.includes(`href="${paths.get(`${to}:${hub.id}`)}"`));
    }
  }
});

test('Jind conflict retains source routing and Chandigarh reverse keeps actual terminals', () => {
  const conflict = routeConflicts.get('jind:chandigarh')!;
  assert.equal(conflict.status, 'unresolved');
  const outbound = routePages.find(row => row.slug === 'jind-to-chandigarh')!;
  const inbound = routePages.find(row => row.slug === 'chandigarh-to-jind')!;
  assert.deepEqual(outbound.services.filter(row => conflict.serviceIds.includes(row.id)).map(row => row.via),
    ['Kaithal', 'Kaithal', 'Kaithal']);
  assert.ok(outbound.services.some(row => operatorLabel(row.operator) === 'CTU'));
  assert.deepEqual([...new Set(inbound.services.map(row => row.fromId))].sort(),
    ['chandigarh', 'isbt-sector-17-chandigarh', 'isbt-sector-43-chandigarh']);
  assert.ok(inbound.services.some(row => row.from !== row.operatingDepot));
});

test('public PDF references identify the actual archive and distinguish the different Sirsa download', () => {
  const sources = new Map(routePages.flatMap(page => page.sources.map(source => [source.file, source] as const)));
  for (const [file, source] of sources) {
    const archive = readFileSync(`data/timetable/source-pdfs/${file}`);
    assert.equal(createHash('sha256').update(archive).digest('hex'), source.sha256);
    assert.equal(new URL(source.officialIndex).hostname, 'hartrans.gov.in');
    assert.equal(new URL(source.officialUrl).hostname, 'cdnbbsr.s3waas.gov.in');
  }
  assert.equal(sources.get('Jind.pdf')?.versionStatus, 'byte-match');
  assert.equal(sources.get('Sirsa Depot.pdf')?.versionStatus, 'different-version');
});

test('Delhi to Ludhiana static regression retains 00:40 at Kashmiri Gate towards Katra', () => {
  const route = routePages.find(journey => journey.slug === 'delhi-to-ludhiana')!;
  const katra = route.services.find(service => service.id === 'delhi_isbt_delhi_depot_bus_schedule:59')!;
  assert.equal(katra.departureTime, '00:40');
  assert.equal(katra.fromId, 'isbt-kashmiri-gate-delhi');
  assert.equal(katra.toId, 'katra');
  assert.equal(katra.matchedVia, 'Ludhiana');
});

test('the 04:30 Mathura bus appears on both dedicated pages with its ordered Android stops', () => {
  for (const destination of ['faridabad', 'mathura']) {
    const slug = `bhiwani-to-${destination}`;
    const journey = routePages.find(page => page.slug === slug)!;
    assert.ok(report.pages.find(page => page.path === journey.path).indexable);
    const html = readFileSync(`dist${journey.path}.html`, 'utf8');
    const card = html.split('data-service-id="bhiwani_bus_schedule:329"')[1].split('data-service-id="')[0];
    assert.match(card, /04:30/);
    assert.match(card, /Stops in travel order/);
    assert.match(card, /Ballabgarh<\/span><time[^>]+>08:30<\/time>/);
    assert.match(card, /Hodal<\/span><span aria-label="Time unavailable">/);
    if (destination === 'faridabad') assert.match(card, /Towards Mathura · via Ballabgarh/);
  }
});

test('hydration payloads are exactly the build matcher output and startup excludes search data', () => {
  for (const journey of routePages) {
    const html = readFileSync(`dist${journey.path}.html`, 'utf8');
    const match = html.match(/<script id="page-journey" type="application\/json">(.*?)<\/script>/s);
    if (!journey.services.length) {
      assert.equal(match, null);
      continue;
    }
    const payload = match![1];
    assert.deepEqual(JSON.parse(payload), journey);
    assert.deepEqual(JSON.parse(readFileSync(`.tools/generated/routes/${journey.slug}.json`, 'utf8')), journey);
  }
  const main = readdirSync('dist/assets').find(name => /^index-.*\.js$/.test(name))!;
  const code = readFileSync(`dist/assets/${main}`, 'utf8');
  assert.ok(!code.includes('ambala_bus_schedule:1'), 'full snapshot leaked into startup');
  assert.ok(!code.includes('Invalid static journey selection'), 'build validation leaked into startup');
  assert.ok(!code.includes('editorial-review-pending'), 'candidate inventory leaked into startup');
  assert.ok(!code.includes('pdfLayoutRepairs'), 'audit leaked into startup');
  for (const marker of ['fare-structur', 'खाटू श्याम', 'pnr', 'pass-renewal', 'stand-journeys']) {
    assert.ok(!code.includes(marker), 'unexpected startup content ' + marker);
  }
  for (const file of ['index.html', 'about.html', 'privacy.html', 'routes.html', 'cities/jind.html', 'cities/chandigarh.html']) {
    assert.ok(!readFileSync(`dist/${file}`, 'utf8').includes('page-journey'));
  }
});
