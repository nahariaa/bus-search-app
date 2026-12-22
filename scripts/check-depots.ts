import checks from '../src/lib/document-checks.json';
import versions from '../data/timetable/review/documents.json';
import { cityHubs, routePages } from '../src/lib/route-pages';

// Independent observations keyed by publication. Retain the original archive review.
export function depotChecks() {
  const documents = checks.map(({ area, file, date, liveHash, equalTextPages }) => {
    const entry = Object.entries(versions).find(([, v]) => v.file === file);
    if (!entry || !cityHubs.some(h => h.id === area)) throw new Error('Unmapped depot ' + file);
    const [archiveHash, v] = entry;
    const current = liveHash === v.officialSha256 && date >= v.documentCheckedOn;
    return { area, file, title: v.indexTitle, url: v.officialUrl, previous: v.documentCheckedOn,
      date: current ? date : null, published: v.publicationDate, effective: v.effectiveDate,
      status: !current ? 'Pending review' : archiveHash === liveHash ? 'Archive matches'
        : equalTextPages ? 'File changed, same extracted text on ' + equalTextPages + ' pages' : 'File changed, comparison pending' };
  });
  if (new Set(documents.map(d => d.file)).size !== Object.keys(versions).length) throw Error('Check depot coverage');
  return Object.fromEntries(cityHubs.map(({ id }) => {
    const supporting = new Set(routePages.filter(r => r.fromId === id).flatMap(r => r.sources.map(s => s.file)));
    if (!documents.some(d => d.area === id)) throw Error('Missing depot ' + id);
    return [id, [...documents.filter(d => d.area === id), ...documents.filter(d => d.area !== id && supporting.has(d.file))]];
  }));
}
