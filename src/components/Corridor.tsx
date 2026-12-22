import rows from '../../.tools/generated/corridors.json';
import { standsFor } from '@/lib/stands';
import { cityHubs } from '@/lib/public-timetables';
import { OFFICIAL_TIMETABLE_DIRECTORY_URL } from '@/lib/site';

const airportCities = ['faridabad', 'gurugram', 'kurukshetra', 'chandigarh', 'palwal', 'hisar', 'narnaul', 'panipat', 'ambala'];

function Airport() {
  return <>
    <p>The <a href="https://www.niairport.in/en/passengers/transport/transport/public-transport">airport passenger page</a> names nine Haryana Roadways connections. It lists no Haryana departure times. The <a href="https://www.niairport.in/en/company/news/2025/2025-02-20">February 2025 agreement</a> describes plans.</p>
    <section><h2>Confirm the terminal before leaving</h2>
      <p>Ask for Noida International Airport at Jewar, the date, boarding bay, last return and the stop for the terminal shuttle. Allow time for the transfer. Ordinary Noida and Delhi IGI services go elsewhere.</p>
      <p>Two Ballabgarh–Bulandshahr records mention Jewar town in the <a href="https://hartrans.gov.in/bus-time-table-depot-wise/">Faridabad timetable</a>, page 1. Neither confirms an airport stop.</p>
    </section>
    <h2>Ask at the departure stand</h2>
    <div className="resource-list">{airportCities.map(id => {
      const city = cityHubs.find(c => c.id === id)!;
      return <section key={id}><h3>{city.name}{id === 'gurugram' && ' (Gurgaon)'}</h3>
        {standsFor(id).map(s => <p key={s.id}><a href={s.path}>{s.name} enquiries →</a></p>)}
      </section>;
    })}</div>
  </>;
}

const advice = {
  '152d': <>
    <p>152D is the Trans-Haryana Expressway. Board at the listed city or terminal. Only the departures below explicitly name this road. The linked timetables include other routings.</p>
    <p>The <a href="https://hartrans.gov.in/traffic-branch/">February 2026 reservation circular</a> also mentions Narnaul to Chandigarh via 152D. Check the road with the stand. Reservation proposals are separate from the depot timings below.</p>
    <p className="notice">For <a href="/routes/jind-to-chandigarh">Jind to Chandigarh</a>, the three disputed departures remain via Kaithal. Ask the stand which road your bus takes. A return bus can take a different route.</p>
  </>,
  'khatu-shyam': <>
    <p>Ask for Khatu Shyam Ji as the destination. The printed spellings vary. Palsana–Khatushyam Mor is a turnoff. A bus for a nearby town may need a transfer.</p>
    <p className="notice">The Hisar listing marked Temp is temporary. Confirm the running dates even if its day column says All Days. Karnal lists Monday, Thursday and Saturday. Check festival arrangements separately.</p>
  </>,
  salasar: <p>Choose the Salasar or Sh Salasar Ji destination. Check whether the vehicle ends there or continues. Panipat has two published name forms, shown together here. Look under Salasar for the independently listed return to Panipat.</p>,
  'delhi-igi': <>
    <p>Chandigarh Sector 17 lists IGI Domestic. It does not specify a numbered terminal. A general IGI entry cannot establish T3. An ISBT or Delhi city ticket alone does not establish an airport stop.</p>
    <p className="notice">For a via service, the time below is departure from the first named point. Confirm the airport stop, pickup time and return bay separately. T3 appears in the app itinerary records.</p>
  </>,
  haridwar: <>
    <p>Look for your exact starting point. Haridawar is another published spelling. A Night or Up-Down label supplies no separate return time. Where Haridwar is a stop en route, ask where to get off.</p>
    <section><h2>Kumbh 2027 travel checks</h2>
      <p>The <a href="https://governoruk.gov.in/30-09-2026kumbh-mela-officer-ms-sonika-and-inspector-general-of-police-dr-yogendra-rawat-paid-a-courtesy-visit-to-governor/">30 September 2026 Uttarakhand update</a> concerns preparations. We found no confirmed event timetable here. Check <a href="https://haridwar.nic.in/">Haridwar district notices</a> and ask both stands about temporary bays and return arrangements before leaving.</p>
      <p>The listings below come from regular publications. No event dates, diversions, extra trips or special fares are assumed.</p>
    </section>
  </>,
};

export default function Corridor({ topic }: { topic: string }) {
  const selected = rows.filter(r => r.topic === topic);
  const origins = [...new Set(selected.map(r => r.board))];
  return <>
    {topic === 'noida-airport' ? <Airport /> : <>
      {advice[topic as keyof typeof advice]}
      <h2>Choose a boarding point</h2>
      <p>Times are listed departures in 24-hour format. Check the service day before travel. Different publications can list the same bus. Use the complete timetable for all records and sources.</p>
      {origins.map(id => {
        const trips = selected.filter(r => r.board === id);
        const desk = standsFor(id);
        return <details className="trip-group" key={id}>
          <summary>{trips[0].from} · {trips.length} listed</summary>
          {desk.map(s => <p key={s.id}><a href={s.path}>{s.name} enquiries</a></p>)}
          <ul>{trips.map((trip, i) => <li key={i}>
            <strong>{trip.time} → {trip.to}</strong>{trip.via && ' via ' + (trip.via === 'haridwar' ? 'Haridwar' : trip.via === 'igi-airport-t3' ? 'IGI T3' : 'IGI Airport')}
            <p>{trip.days} · {trip.source ? <a href={trip.source}>{trip.file} · archive p. {trip.page}</a> : 'Android timetable'}</p>
            <a href={trip.path}>{trip.path.startsWith('/search') ? 'Search this listing' : 'Complete timetable'}</a>
            {trip.reverse && <> · <a href={trip.reverse}>Return timetable</a></>}
          </li>)}</ul>
        </details>;
      })}
      <p>See the <a href={OFFICIAL_TIMETABLE_DIRECTORY_URL}>official depot PDFs</a>. For a missing return, <a href="/">search the reverse direction</a> or ask at the stand.</p>
    </>}
    <p>Sources checked 22 December 2026. <a href="/bus-stands">Confirm service with the stand</a> and <a href="/guides/booking">check online availability</a> separately.</p>
  </>;
}
