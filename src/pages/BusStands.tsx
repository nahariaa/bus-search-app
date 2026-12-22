import { useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import Breadcrumbs from '@/components/Breadcrumbs';
import SEO from '@/components/SEO';
import { BUS_STAND_ENQUIRIES_URL } from '@/lib/site';
import { stands } from '@/lib/stands';

const directory = { name: 'Bus stands', path: '/bus-stands' };

export function StandDirectory() {
  const [filter, setFilter] = useState('');
  const words = filter.toLowerCase().trim().split(/\s+/);
  const matches = stands.filter(stand => {
    const names = [stand.name, ...stand.aliases].join(' ').toLowerCase();
    return words.every(word => names.includes(word));
  });
  return <article className="page-width stand-page">
    <SEO title="Bus Stand Enquiry Numbers | HaryanaBus" path={directory.path}
      description="Find bus stand phone numbers in Haryana, Delhi and Chandigarh. Choose a city or terminal for passenger enquiries and published departure times." />
    <Breadcrumbs trail={[directory]} />
    <h1>Bus stand enquiry numbers</h1>
    <p>Choose a stand to call its enquiry desk or check departures.</p>
    <div className="stand-filter"><Search aria-hidden />
      <input aria-label="Filter by city or stand" type="search" placeholder="City or stand" value={filter}
        onChange={e => setFilter(e.target.value)} />
      {filter && <button onClick={() => setFilter('')}>Clear</button>}
    </div>
    <p role="status">{matches.length ? matches.length + (matches.length === 1 ? ' stand' : ' stands')
      : 'No matching stand. Try another spelling or check the official directory.'}</p>
    <ul className="stand-list">{matches.map(stand => <li key={stand.id}>
      <Link to={stand.path}>{stand.name}<ChevronRight aria-hidden /></Link>
    </li>)}</ul>
    <a className="official-link" href="/depots">Browse by depot and source PDF</a>
    <a className="official-link" href={BUS_STAND_ENQUIRIES_URL}>Official Haryana Roadways directory</a>
  </article>;
}
