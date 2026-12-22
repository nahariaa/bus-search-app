import GuideLinks from '@/components/GuideLinks';
import { ArrowRight, Search } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import Breadcrumbs from '@/components/Breadcrumbs';
import SEO from '@/components/SEO';
import { PhoneLines, SourceLinks } from '@/components/Enquiries';
import { CONTACT_EMAIL_LINK } from '@/lib/site';
import { stands, type Stand } from '@/lib/stands';
import itineraries from '../../.tools/generated/stand-journeys.json';
import NotFound from './NotFound';

const directory = { name: 'Bus stands', path: '/bus-stands' };

export default function StandPage() {
  const { pathname } = useLocation();
  const stand = stands.find(item => item.path === pathname);
  return stand ? <Contact key={stand.id} stand={stand} /> : <NotFound />;
}

function Contact({ stand }: { stand: Stand }) {
  const { name, path, placeId, scope } = stand;
  const title = name + ' Enquiry Number';
  const times = itineraries[placeId as keyof typeof itineraries];
  return <article className="page-width stand-page">
    <SEO title={title + ' | HaryanaBus'} path={path}
      description={`Call ${name} for passenger enquiries. Find the phone number, official source and published bus times from ${times.from}.`} />
    <Breadcrumbs trail={[directory, { path, name }]} />
    <h1>{title}</h1>
    <div className="stand-grid">
      <section className="stand-card" aria-label="Passenger enquiries">
        <PhoneLines stand={stand} />
        <SourceLinks contacts={[stand]} />
        <a className="report-line" href={CONTACT_EMAIL_LINK + '?subject=' + encodeURIComponent('Wrong number for ' + name)}>Report a wrong number</a>
      </section>
      <section className="stand-times">
        <h2>Departures from {times.from}</h2>
        <p>{placeId === 'faridabad' ? 'The directory lists Faridabad without specifying NIT or Ballabgarh. Check the boarding point on each service.'
          : scope === 'city' ? 'These timetables cover the city. Check the boarding point on each service.'
            : 'These journeys start at the named boarding point. Check your service day before travel.'}</p>
        <ul>{times.links.map(link => <li key={link.path}>
          <Link to={link.path}>{times.from} to {link.name}<ArrowRight aria-hidden /></Link>
        </li>)}</ul>
        <Link className="official-link" to={'/search?from=' + placeId}><Search aria-hidden />Search from {times.from}</Link>
      </section>
    </div>
    <GuideLinks id={stand.area ?? placeId} />
  </article>;
}
