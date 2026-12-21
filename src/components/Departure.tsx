import type { BusRoute } from '@/lib/timetable';
import type { Citation } from '@/lib/document-source';
import { operatorLabel, routeMatchLabel } from '@/lib/route-label';
import warnings from '../../.tools/generated/service-warnings.json';
import TimetableSource from './TimetableSource';
import './departure.css';

const routingChecks: Record<string, string> = warnings;

export default function Departure({ route, source, excludeReferences }: {
  route: BusRoute; source?: Citation; excludeReferences?: boolean;
}) {
  const via = routingChecks[route.id];
  const days = route.serviceDays.join(', ');
  const service = [route.operator && operatorLabel(route.operator), route.typeOfService].filter(Boolean).join(' · ');
  const hint = !route.matchedVia && route.via && route.via.length <= 24;

  return <li data-service-id={route.id} className="departure">
    <details>
      <summary>
        <time dateTime={route.departureTime}>{route.departureTime}</time>
        <span className="journey">
          <span className="stand">From {route.from}</span>
          <span className="direction"><strong>{routeMatchLabel(route)}</strong>{hint && ` · via ${route.via}`}</span>
        </span>
        <span className="service">
          {days ? <span>{days}</span> : <span className="unknown">Days unknown · Confirm before travel</span>}
          {service && <span>{service}</span>}
          {via && <span className="routing">Confirm the route via {via} with the bus stand.</span>}
        </span>
        <span className="trip-action">Trip details</span>
      </summary>
      <TimetableSource route={route} source={source} excludeReferences={excludeReferences} />
    </details>
  </li>;
}
