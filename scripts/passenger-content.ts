import { routePages } from '../src/lib/route-pages';
import { hindiRoutes } from '../src/lib/passenger-paths';
import { busRoutes, buildSearchUrl } from '../src/lib/timetable';
import { documentSources } from '../src/lib/timetable-evidence';
import { depotChecks } from './check-depots';

export function hindiData() {
  const documents = Object.values(depotChecks()).flat();
  if (new Set(hindiRoutes).size !== 50) throw Error('Review Hindi route selection');
  return hindiRoutes.map(path => {
    const page = routePages.find(p => p.path === path && !p.corridor);
    if (!page?.services.length || page.routeNotice) throw Error('Review Hindi coverage or warning for ' + path);
    const { services, fromId, toId } = page;
    const rows = services.map(s => ({
      time: s.departureTime, board: s.fromId, end: s.toId, via: Boolean(s.matchedVia),
      operator: s.operator, kind: s.typeOfService, days: s.serviceDays.join(', '),
    }));
    return { path, fromId, toId, rows, android: services.some(s => s.android),
      documents: page.sources.map(s => {
        const check = documents.find(d => d.file === s.file);
        if (!check?.date) throw Error('Check Hindi document date for ' + path);
        return { area: check.area, date: check.date, url: check.url };
      }) };
  });
}

const khatu = new Set(['khatu-shyam', 'khatu-shyam-ji', 'khatu-shyamji', 'khatushyam',
  'khatushyam-ji', 'khatushyam-ji-temp', 'khatushyamji', 'khatusyam', 'sh-khatu-shyam-ji']);
const haridwar = new Set(['haridwar', 'haridawar', 'haridwar-night', 'haridwar-up-down']);
const airport = new Set(['igi-domestic', 'igi-airport', 'igi-airport-t3']);

// The guides highlight explicit evidence. Full directional pages always use all matcher results.
export function corridorData() {
  const sources = documentSources(busRoutes);
  return busRoutes.flatMap(s => {
    const endpoints = [s.fromId, s.toId];
    const igi = [...endpoints, ...s.viaIds].some(id => airport.has(id));
    if (!s.pdfPage && !igi) return [];
    const topic = s.roadTags.some(tag => /^(NH )?152D$/.test(tag)) ? '152d'
      : endpoints.some(id => khatu.has(id)) ? 'khatu-shyam'
      : endpoints.some(id => id === 'salasar' || id === 'sh-salasar-ji') ? 'salasar'
      : endpoints.some(id => haridwar.has(id)) || s.viaIds.includes('haridwar') ? 'haridwar'
      : igi ? 'delhi-igi' : null;
    if (!topic) return [];
    const viaId = topic === 'haridwar' ? 'haridwar' : s.viaIds.find(id => airport.has(id));
    const target = viaId && s.viaIds.includes(viaId) ? viaId : s.toId;
    const page = routePages.find(p => (p.toId === target || (target === 'ambala-city' && p.toId === 'ambala'))
      && p.services.some(row => row.id === s.id));
    const reverse = page && routePages.find(p => p.fromId === page.toId && p.toId === page.fromId && p.services.length);
    const source = sources.find(d => d.file === s.sourceTimetable);
    return [{ topic, from: s.from, to: s.to, time: s.departureTime,
      days: s.serviceDays.join(', ') || 'Days unknown', via: target === s.toId ? '' : target,
      path: page?.path ?? buildSearchUrl(s.fromId, target), reverse: reverse?.path,
      source: source?.officialUrl, file: s.sourceTimetable, page: s.pdfPage,
      board: s.fromId, destination: s.toId }];
  }).sort((a, b) => a.from.localeCompare(b.from) || a.time.localeCompare(b.time));
}
