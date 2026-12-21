import { hasHaryanaRoadwaysOperator } from './route-label';
import type { RoutePage } from './route-pages';

// Only quote the range when the ordered rows support a single, direct journey.
export function listedDepartureDescription(journey: RoutePage): string | undefined {
  const { services, fromId, toId, from, to, routeNotice } = journey;
  if (routeNotice || services.length < 2) return;

  let last = '';
  for (const row of services) {
    const time = row.departureTime;
    if (row.fromId !== fromId || row.toId !== toId || row.matchedVia ||
        !row.operator || !hasHaryanaRoadwaysOperator(row.operator) ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) || time < last) return;
    last = time;
  }
  const first = services[0].departureTime;
  if (first === last) return;
  return `Haryana Roadways timetables list ${from} to ${to} departures as early as ${first} and as late as ${last}. Confirm service days with the bus stand.`;
}
