import { Link } from 'react-router-dom';
import type { RouteSummary } from '@/lib/public-timetables';

export default function ConnectionLinks({ routes, describeType = false }: {
  routes: RouteSummary[];
  describeType?: boolean;
}) {
  return <ul className="connections">
    {routes.map(route => <li key={route.path} className="flex flex-wrap items-center gap-x-2">
      <Link to={route.path} className="inline-block min-h-11 py-3 text-sm font-medium">
        {route.from} to {route.to}{describeType && (route.hasPublishedDepartures ? ' bus timetable' : ' bus connection')}
      </Link>
      {!route.hasPublishedDepartures && <span className="pb-2 text-sm text-amber-900">No departure listed</span>}
    </li>)}
  </ul>;
}
