import { Clock3 } from 'lucide-react';
import { Fragment } from 'react';
import type { RoutePage } from '@/lib/route-pages';
import { inlineAdAfter } from '@/lib/inline-ad';
import Advertisement from './Advertisement';
import Departure from './Departure';

export default function PublishedDepartures({ journey, excludeReferences }: {
  journey: RoutePage; excludeReferences?: boolean;
}) {
  const sources = new Map(journey.sources.map(document => [document.file, document]));
  const inlineAfter = journey.corridor ? null : inlineAdAfter(journey.services);
  return <section aria-labelledby="departures-heading" className="schedule">
    <h2 id="departures-heading" className="list-title">
      <Clock3 aria-hidden="true" />Published departures <span>{journey.services.length}</span>
    </h2>
    <ul role="list" className="departures">
      {journey.services.map((route, index) => (
        <Fragment key={route.id}>
          <Departure route={route} source={sources.get(route.sourceTimetable)} excludeReferences={excludeReferences} />
          {index + 1 === inlineAfter &&
            <Advertisement path={journey.path} position="routeInline" />
          }
        </Fragment>
      ))}
    </ul>
  </section>;
}
