import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import { cityHubs, routePages } from '../src/lib/route-pages';
import { busRoutes, places, snapshotId } from '../src/lib/timetable';
import { documentSources, routeConflicts } from '../src/lib/timetable-evidence';
import { boardingPoints, destinationsFrom } from '../src/lib/route-matching';
import { routeInventory } from './route-inventory';
import { standJourneys } from './stand-review';
import { depotChecks } from './check-depots';
import { hindiData, corridorData } from './passenger-content';

// Derived build output, never another source of timetable facts.
await mkdir('.tools/generated/routes', { recursive: true });
await writeFile('.tools/generated/stand-journeys.json', JSON.stringify(standJourneys()));
await writeFile('.tools/generated/depot-checks.json', JSON.stringify(depotChecks()));
await writeFile('.tools/generated/hindi.json', JSON.stringify(hindiData()));
await writeFile('.tools/generated/corridors.json', JSON.stringify(corridorData()));
// Keep matcher order, including verified intermediate destinations and city members.
const positions = new Map(places.map(({ name }, index) => [name, index]));
function position(name: string) {
  const index = positions.get(name);
  if (index === undefined) throw new Error(`Unknown suggested place: ${name}`);
  return index;
}
await writeFile('.tools/generated/search-places.json', JSON.stringify({
  snapshotId, places,
  journeys: boardingPoints().map(from => [position(from), ...destinationsFrom(from).map(position)]),
}));

// Share only the reviewed routing caveats by service ID. The PDF lookup is
// separate so it loads alongside the deferred search engine, never at startup.
const warnings = Object.fromEntries([...routeConflicts.values()].flatMap(conflict =>
  conflict.serviceIds.map(id => [id, conflict.publishedVia])));
await writeFile('.tools/generated/service-warnings.json', JSON.stringify(warnings));
await writeFile('.tools/generated/search-sources.json', JSON.stringify(documentSources(busRoutes)
  .map(({ file, officialIndex, officialUrl, versionStatus }) => ({ file, officialIndex, officialUrl, versionStatus }))));
for (const file of await readdir('.tools/generated/routes')) {
  if (file.endsWith('.json')) await unlink(`.tools/generated/routes/${file}`);
}
const placeNames = Object.fromEntries(routePages.flatMap(({ fromId, toId, from, to }) => [[fromId, from], [toId, to]]));
await writeFile('.tools/generated/public-routes.json', JSON.stringify({ snapshotId, cityHubs, placeNames,
  routes: routePages.map(({ slug, fromId, toId, hasHaryanaRoadways, depotConnection, services }) => [
    fromId, toId, hasHaryanaRoadways, Boolean(depotConnection), services.length > 0,
    ...(slug === `${fromId}-to-${toId}` ? [] : [slug]),
  ]) }));
for (const journey of routePages) {
  if (!journey.services.length) continue;
  await writeFile(`.tools/generated/routes/${journey.slug}.json`, JSON.stringify(journey));
}
await writeFile('.tools/generated/route-inventory.json', JSON.stringify(routeInventory(), null, 2) + '\n');
