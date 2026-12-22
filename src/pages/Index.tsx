import BusSearchForm from '@/components/BusSearchForm';
import Advertisement from '@/components/Advertisement';
import PopularRoutes from '@/components/PopularRoutes';
import SEO from '@/components/SEO';
import { ArrowUpRight, CircleHelp, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cityHubs } from '@/lib/public-timetables';
import { BUS_STAND_ENQUIRIES_URL, CONTACT_EMAIL_LINK } from '@/lib/site';

const Index = () => (
  <>
    <SEO
      title="Haryana Roadways Bus Timetable & Route Timings | HaryanaBus"
      description="Search published Haryana Roadways bus timetables by boarding point and destination. See departure times, route stops and service days on HaryanaBus."
      path="/"
    />
    <div className="page-width home">
      <div className="home-intro">
        <h1>Haryana Roadways bus timings</h1>
        <p>Search published timetables by boarding point and destination.</p>
      </div>
      <BusSearchForm />
      <section className="city-shortcuts" aria-labelledby="browse-cities">
        <h2 id="browse-cities">Browse by departure city</h2>
        <ul>
          {cityHubs.filter(city => ['jind', 'chandigarh'].includes(city.id)).map(city => <li key={city.id}>
            <Link to={city.path} aria-label={`Departures from ${city.name}`}><MapPin aria-hidden="true" />{city.name}</Link>
          </li>)}
          <li><Link to="/routes" aria-label="All depots and connections">All depots <ArrowUpRight aria-hidden="true" /></Link></li>
        </ul>
      </section>
      <Advertisement path="/" position="home" />
      <PopularRoutes />
      <section className="passenger-help" aria-labelledby="passenger-help">
        <h2 id="passenger-help"><CircleHelp aria-hidden="true" />Timetable sources and passenger help</h2>
        <p>Schedules come from published depot timetables. Check your boarding point and service day before travel.</p>
        <ul>
          <li><Link to="/about">How we use timetable sources</Link></li>
          <li><Link to="/bus-stands">Bus stand phone numbers</Link></li>
          <li><a href="/hi" lang="hi">हिंदी में बस समय सारणी</a></li>
          <li><a href="/fare-calculator">Estimate a fare</a></li>
          <li><a href="/guides">Airports, pilgrimages, booking and passes</a></li>
          <li><a href="/depots">Find your depot and enquiry desk</a></li>
          <li><a href={BUS_STAND_ENQUIRIES_URL}>Official bus stand enquiries</a></li>
          <li><a href={CONTACT_EMAIL_LINK}>Report a timetable issue</a></li>
        </ul>
      </section>
    </div>
  </>
);

export default Index;
