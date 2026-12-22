import { corridors } from '@/lib/passenger-paths';

const places = {
  '/guides/152d': 'chandigarh narnaul bhiwani charkhi-dadri kurukshetra ambala rewari jaipur jind',
  '/guides/khatu-shyam': 'chandigarh narnaul charkhi-dadri rohtak loharu hansi tosham faridabad ballabgarh gurugram mahendergarh kosli rewari karnal hisar',
  '/guides/salasar': 'loharu sirsa bhiwani hisar chandigarh panipat rohtak salasar',
  '/guides/delhi-igi': 'chandigarh gurugram delhi',
  '/guides/noida-airport': 'faridabad gurugram kurukshetra chandigarh palwal hisar narnaul panipat ambala',
  '/guides/haridwar': 'ambala bathinda budlada chandigarh charkhi-dadri dabwali delhi falaudi faridkot fatehabad ganganagar gohana gurdaspur hansi hisar hosiyarpur jhajjar jind kaithal kapurthala karnal kurukshetra mukatshar palwal panipat patiala rohtak sirsa sonipat tohana yamunanagar gurugram faridabad bhiwani rewari haridwar',
};
export default function GuideLinks({ id, to }: { id: string; to?: string }) {
  const pair = id + ' ' + to;
  const matches = (Object.keys(places) as (keyof typeof places)[]).filter(path => {
    if (!to) return places[path].split(' ').includes(id);
    switch (path) {
      case '/guides/152d': return /^(chandigarh (narnaul|jaipur|bhiwani|rewari)|kurukshetra narnaul|(bhiwani|charkhi-dadri|jind) chandigarh|narnaul (ambala|kurukshetra))$/.test(pair);
      case '/guides/delhi-igi': return /igi-|gurugram chandigarh|chandigarh gurugram/.test(pair);
      case '/guides/khatu-shyam': return pair.includes('khatu');
      case '/guides/salasar': return pair.includes('salasar');
      case '/guides/haridwar': return pair.includes('harid');
      default: return false;
    }
  });
  return <nav aria-label="Passenger guides" className="flex flex-wrap gap-x-4 text-sm text-blue-700 [&_a]:py-3 [&_a]:underline">
    {matches.map(path => <a key={path} href={path}>{corridors[path]} guide</a>)}
    {to ? <><a href="/guides/booking">Check booking options</a><a href="/fare-calculator">Estimate fare</a></> :
      <a href="/depots">Depot enquiries</a>}
  </nav>;
}
