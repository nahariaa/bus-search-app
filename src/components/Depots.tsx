import { cityHubs } from '@/lib/public-timetables';
import { stands, standsFor } from '@/lib/stands';
import DepotChecks from './DepotChecks';

const local: Record<string, string[]> = {
  ambala: ['naraingarh'], bhiwani: ['loharu'], fatehabad: ['tohana'], hisar: ['hansi'],
  jind: ['narwana', 'safidon'], kurukshetra: ['pehowa'], narnaul: ['mahendergarh'], sonipat: ['gohana'],
};
export default function Depots() {
  return <>
    <p>Choose a timetable area, then the stand where you will board. Nearby stands have their own desks. A <a href="https://hartrans.gov.in/contact-us/">depot office</a> handles administration. For buses use the <a href="/bus-stands">passenger enquiry lines</a>.</p>
    <p>Last verified refers to the published document comparison with our archive. It does not confirm operation, a publication date or a phone check. Stand pages show separate sources and check dates.</p>
    <p>The <a href="https://hartrans.gov.in/depots-sub-depots/">2015 office list</a> separates Faridabad city services (FBD CBS) and lists Panchkula as a sub-depot. We use the <a href="https://hartrans.gov.in/bus-time-table-depot-wise/">timetable directory</a> for current coverage. A separate CBS passenger line was not established.</p>
    <div className="resource-list">{cityHubs.map(({ name, id, path }) => {
      const direct = standsFor(id);
      const nearby = stands.filter(s => local[id]?.includes(s.id));
      return <section key={id} id={id}><h2>{name}</h2>
        <a href={path}>Departures and sources →</a>
        {direct.map(s => <p key={s.id}><a href={s.path}>{s.name} · call options</a></p>)}
        {!direct.length && <p>No verified local desk. Check the <a href="https://hartrans.gov.in/bus-stand-enquiry-numbers/">official directory</a>.</p>}
        {id === 'faridabad' && <p>The directory does not identify NIT or Ballabgarh.</p>}
        {nearby.length > 0 && <p>Nearby desks {nearby.map(s => <a className="mr-2" key={s.id} href={s.path}>{s.name}</a>)}</p>}
        <DepotChecks id={id} primaryOnly />
      </section>;
    })}</div>
  </>;
}
