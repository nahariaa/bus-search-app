import assert from 'node:assert/strict';
import { stands, sources, type Stand } from '../src/lib/stands';
import { placesById, placeName, resolvePlace } from '../src/lib/timetable';
import { matchRoutes, buildSearchUrl } from '../src/lib/route-matching';
import { cityHubs, routePages } from '../src/lib/route-pages';

export function validateStands(records: Stand[]) {
  const seen = new Set<string>();
  const names = new Map<string, string>();
  const unique = (key: string) => {
    assert(!seen.has(key), 'Duplicate stand identifier or shared line: ' + key);
    seen.add(key);
  };
  for (const s of records) {
    assert(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.id) && s.path === '/bus-stands/' + s.id);
    assert(s.placeId === s.id && placesById.has(s.placeId) && s.name.trim() && s.lines.length, s.id);
    unique(s.path);
    unique(s.placeId);
    if (s.area) {
      assert(!records.some(r => r.placeId === s.area));
      assert(placesById.get(s.area)?.members.includes(s.placeId) ||
        (s.area === 'karnal' && s.id === 'karnal-old-bus-stand' && placesById.has(s.area)), s.id);
    }
    for (const label of [s.name, ...s.aliases]) {
      const key = label.trim().toLowerCase();
      const resolved = resolvePlace(key);
      assert(key && (!names.has(key) || names.get(key) === s.id) && (!resolved || resolved.id === s.placeId), label);
      names.set(key, s.id);
    }
    for (const { href, raw, display, source, desk, checked } of s.lines) {
      assert(sources[source]?.[1].startsWith('https://') && desk.trim() && /^20\d\d-\d\d-\d\d$/.test(checked)
        && new Date(checked).toISOString().slice(0, 10) === checked);
      assert(raw === display || (source === 'dtidc' && s.id === 'isbt-kashmiri-gate-delhi' && display === '011-' + raw));
      assert(/^(?:0(?:11-\d{8}|1\d{2}-\d{7}|1\d{3}-\d{6})|[6-9]\d{9})$/.test(display));
      assert(/^tel:\+91[1-9]\d{9}$/.test(href) && href === 'tel:+91' + display.replace(/^0/, '').replace('-', ''));
      unique(href);
    }
  }
}

// Rank only reviewed connections, including intermediate destinations. The
// origin is always the requested boarding ID, never a service's via stop.
export function standJourneys() {
  validateStands(stands);
  return Object.fromEntries(stands.map(({ placeId: from, area }) => {
    const links = cityHubs.filter(city => city.id !== from && city.id !== area).map(({ id: to, name }) => {
      const page = routePages.find(p => p.fromId === from && p.toId === to);
      const count = (page?.services ?? matchRoutes(from, to)).length;
      return { name, path: page?.path ?? buildSearchUrl(from, to), count };
    }).filter(link => link.count).sort((a, b) => b.count - a.count).slice(0, 4);
    assert(links.length, 'Review timetable coverage for ' + from);
    return [from, { from: placeName(from), links: links.map(({ name, path }) => ({ name, path })) }];
  }));
}
