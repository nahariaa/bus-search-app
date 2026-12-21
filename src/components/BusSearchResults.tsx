import { Clock3 } from 'lucide-react';
import { memo, startTransition, useEffect, useState } from 'react';
import type { BusRoute } from '@/lib/bus-routes';
import type { Citation } from '@/lib/document-source';
import { BUS_STAND_ENQUIRIES_URL } from '@/lib/site';
import Departure from './Departure';

const SearchDeparture = memo(Departure);

interface BusSearchResultsProps {
  routes: BusRoute[];
  fromCity: string;
  toCity: string;
  sources: ReadonlyMap<string, Citation>;
}

export default function BusSearchResults({ routes, fromCity, toCity, sources }: BusSearchResultsProps) {
  const hasMatches = routes.length > 0;
  // Paint the first screen with complete disclosures, then append the rest at
  // interruptible priority. Search navigation remounts this list for each query.
  const [count, setCount] = useState(8);
  useEffect(() => {
    if (count < routes.length) startTransition(() => setCount(count + 32));
  }, [count, routes.length]);
  return <section className={hasMatches ? "schedule" : "recovery"} aria-labelledby="results-heading">
    <h2 id="results-heading" className="list-title">
      {hasMatches ? <><Clock3 aria-hidden="true" />Published departures <span>{routes.length}</span></> : 'No matching timetable found'}
    </h2>
    {!hasMatches && <p className="text-sm text-slate-700">
      This timetable collection has no matching departure from {fromCity} to {toCity}.
      Try a different boarding point or destination, or ask the departure bus stand about service.
      {' '}<a href={BUS_STAND_ENQUIRIES_URL} className="text-blue-700 underline underline-offset-4">Haryana Roadways bus stand enquiries</a>
    </p>}
    {hasMatches && <ul role="list" className="departures">
      {routes.slice(0, count).map(route => <SearchDeparture key={route.id} route={route} source={sources.get(route.sourceTimetable)} />)}
    </ul>}
  </section>;
}
