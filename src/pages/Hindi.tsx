import { useLocation } from 'react-router-dom';
import data from '../../.tools/generated/hindi.json';
import Breadcrumbs from '@/components/Breadcrumbs';
import SEO from '@/components/SEO';
import { connectionFrom } from '@/lib/public-timetables';
import { hindiRoutes } from '@/lib/passenger-paths';
import { standsFor, checked } from '@/lib/stands';
import { ANDROID_TIMETABLE_APP_URL } from '@/lib/android-source';

const names: Record<string, string> = {
  ambala: 'अंबाला', 'ambala-cantt': 'अंबाला छावनी', 'ambala-city': 'अंबाला शहर', ballabgarh: 'बल्लभगढ़',
  bhiwani: 'भिवानी', chandigarh: 'चंडीगढ़', 'charkhi-dadri': 'चरखी दादरी', fatehabad: 'फ़तेहाबाद',
  gurugram: 'गुरुग्राम', hisar: 'हिसार', 'isbt-kashmiri-gate-delhi': 'कश्मीरी गेट, दिल्ली',
  'isbt-sarai-kale-khan-delhi': 'सराय काले खाँ, दिल्ली', 'isbt-anand-vihar-delhi': 'आनंद विहार, दिल्ली',
  'isbt-sector-17-chandigarh': 'सेक्टर 17, चंडीगढ़', 'isbt-sector-43-chandigarh': 'सेक्टर 43, चंडीगढ़',
  'karnal-old-bus-stand': 'करनाल पुराना बस अड्डा', jind: 'जींद', kaithal: 'कैथल', karnal: 'करनाल',
  kurukshetra: 'कुरुक्षेत्र', narnaul: 'नारनौल', panipat: 'पानीपत', rewari: 'रेवाड़ी', rohtak: 'रोहतक',
  sonipat: 'सोनीपत', agra: 'आगरा', ajmer: 'अजमेर', alwar: 'अलवर', amritsar: 'अमृतसर', bahadurgarh: 'बहादुरगढ़',
  bahal: 'बहल', 'bahu-jholri': 'बहू झोलरी', baijnath: 'बैजनाथ', balaji: 'बालाजी', bharatpur: 'भरतपुर',
  bhattu: 'भट्टू', dabwali: 'डबवाली', dehradun: 'देहरादून', delhi: 'दिल्ली', ellenabad: 'ऐलनाबाद',
  faridabad: 'फ़रीदाबाद', ganganagar: 'गंगानगर', hansi: 'हाँसी', haridwar: 'हरिद्वार', hasanpur: 'हसनपुर',
  hodal: 'होडल', jaipur: 'जयपुर', jalandhar: 'जालंधर', jhajjar: 'झज्जर', jhunjhunu: 'झुंझुनू',
  jodhpur: 'जोधपुर', kalka: 'कालका', katra: 'कटरा', 'khatu-shyam': 'खाटू श्याम', kosli: 'कोसली',
  kota: 'कोटा', ladwa: 'लाडवा', loharu: 'लोहारू', lucknow: 'लखनऊ', ludhiana: 'लुधियाना',
  mahendergarh: 'महेंद्रगढ़', mathura: 'मथुरा', moradabad: 'मुरादाबाद', narnaund: 'नारनौंद', nuh: 'नूंह',
  palwal: 'पलवल', panchkula: 'पंचकूला', panchrukhi: 'पंचरुखी', paonta: 'पांवटा', 'paonta-sahib': 'पांवटा साहिब',
  pontasahib: 'पांवटा साहिब', pathankot: 'पठानकोट', pehowa: 'पिहोवा', pilani: 'पिलानी', punhana: 'पुन्हाना',
  salasar: 'सालासर', shimla: 'शिमला', sikar: 'सीकर', sirsa: 'सिरसा', tauru: 'तावड़ू', tosham: 'तोशाम',
  vrindavan: 'वृंदावन', yamunanagar: 'यमुनानगर',
};
const terms: Record<string, string> = {
  Ordinary: 'साधारण', ORDINARY: 'साधारण', AC: 'एसी', 'AC Bus': 'एसी', 'AC Mercedes': 'एसी मर्सिडीज़',
  'AC Volvo': 'एसी वोल्वो', Express: 'एक्सप्रेस', 'H.V.A.C': 'एचवीएसी', HVAC: 'एचवीएसी',
  'Himdhara AC (2×3)': 'हिमधारा एसी (2×3)', 'Super Luxury': 'सुपर लग्ज़री', VOLVO: 'वोल्वो', Volvo: 'वोल्वो',
  Mon: 'सोम', Monday: 'सोम', Tue: 'मंगल', Wed: 'बुध', Thu: 'गुरु', Fri: 'शुक्र', Sat: 'शनि', Sun: 'रवि', Sunday: 'रवि',
};
function label(id: string) {
  const text = terms[id] ?? names[id.toLowerCase()];
  if (!text) throw Error('Hindi label missing for ' + id);
  return text;
}
function days(value: string) {
  if (!value) return 'दिन दर्ज नहीं हैं';
  if (/^(all days?|daily|everyday)$/i.test(value)) return 'प्रतिदिन';
  if (value === 'Alternative Days') return 'एक दिन छोड़कर, तारीख़ पूछें';
  return value.split(', ').map(label).join(', ');
}
const operators = new Map([
  ['HR', 'हरियाणा रोडवेज़'], ['CTU', 'सीटीयू'], ['HRTC', 'एचआरटीसी'],
  ['PRTC', 'पीआरटीसी'], ['RSRTC', 'आरएसआरटीसी'],
]);

function ServiceInfo({ row }: { row: typeof data[number]['rows'][number] }) {
  const operator = operators.get(row.operator);
  return <>
    <p>{days(row.days)} · {row.kind ? label(row.kind) : 'श्रेणी अज्ञात'}
      {operator && <> · {operator}</>}
      {!row.operator && ' · संचालक अज्ञात'}
    </p>
    {row.operator && !operator && <details className="text-sm">
      <summary>स्रोत में संचालक के लिए दर्ज मान</summary>
      <p><bdi lang="en">{row.operator}</bdi> · इस मान से संचालक की पहचान की पुष्टि नहीं होती।</p>
    </details>}
  </>;
}

function EnquiryEnd({ id, heading }: { id: string; heading: string }) {
  const desks = standsFor(id);
  return <div className="mt-4">
    <h3>{heading} · {label(id)}</h3>
    {desks.length > 1 && <p>अपने बस अड्डे का नंबर चुनें।</p>}
    {desks.some(s => s.id === 'karnal-old-bus-stand') &&
      <p>यह नंबर केवल पुराने बस अड्डे का है। सही अड्डे की पुष्टि करें।</p>}
    {desks.map(s => <div key={s.id} className="desk"><a href={s.path}>{label(s.id)}</a>
      {s.lines.map(l => <a className="phone" key={l.href} href={l.href} aria-label={label(s.id) + ' फ़ोन ' + l.display}>
        {l.source === 'ctu' ? 'सीटीयू' : l.source === 'hr' ? 'रोडवेज़' : 'टर्मिनल'} {l.display}</a>)}</div>)}
    {!desks.length && <p>{label(id)} बस अड्डे का पुष्ट फ़ोन नंबर उपलब्ध नहीं है।{' '}
      <a href="/bus-stands">अन्य बस अड्डों के नंबर देखें</a></p>}
  </div>;
}

export function HindiEnquiries({ fromId, toId }: { fromId: string; toId: string }) {
  return <section>
    <h2 id="desks">बस अड्डे पर पूछताछ</h2>
    <p>यात्रा से पहले बस का दिन, समय और प्लेटफ़ॉर्म पूछें। नंबरों की सूची {checked} को जाँची गई थी।</p>
    <EnquiryEnd id={fromId} heading="प्रस्थान" />
    <EnquiryEnd id={toId} heading="गंतव्य" />
  </section>;
}

const entriesIn = (count: number) => count === 1 ? 'एक प्रविष्टि में' : count + ' प्रविष्टियों में';
const index = { path: '/hi', name: 'हिंदी में समय सारणी' };
const title = (p: typeof data[number]) => label(p.fromId) + ' से ' + label(p.toId);

export default function Hindi() {
  const { pathname } = useLocation();
  const page = data.find(p => '/hi' + p.path === pathname);
  if (!page) return <article className="page-width resource" lang="hi">
    <SEO path={index.path} title="हरियाणा बस समय सारणी हिंदी में | 50 बस मार्ग"
      description="हिंदी में 50 मार्गों के लिए बस छूटने का समय, चलने के दिन, बस अड्डे और पूछताछ नंबर देखें।" />
    <Breadcrumbs trail={[index]} />
    <h1>हरियाणा बस समय सारणी</h1>
    <p>अपना मार्ग चुनें। हर पन्ने पर पहली और आख़िरी बस का समय, चलने के दिन और पूछताछ की जानकारी मिलती है। वापसी का समय अलग से देखें।</p>
    <div className="resource-list">{data.map(p => <a href={'/hi' + p.path} key={p.path}>{title(p)} →</a>)}</div>
  </article>;
  const { rows, fromId, toId, path } = page;
  const route = title(page);
  const reverse = connectionFrom(toId, fromId);
  const via = rows.filter(row => row.via).length;
  const missing = rows.filter(row => !row.days).length;
  const alternate = rows.filter(row => row.days === 'Alternative Days');
  const first = rows[0].time;
  const last = rows[rows.length - 1].time;
  return <article className="page-width resource" lang="hi">
    <SEO path={pathname} title={route + ' बस समय सारणी | हरियाणा बस'}
      description={route + ' के लिए ' + (rows.length === 1
        ? 'एक प्रस्थान दर्ज है। समय ' + first
        : rows.length + ' प्रस्थान दर्ज हैं। पहला समय ' + first + ', आख़िरी ' + last)
        + '। बस अड्डे, दिन और पूछताछ नंबर देखें।'} />
    <Breadcrumbs trail={[index, { path: pathname, name: route }]} />
    <h1>{route} बस समय सारणी</h1>
    <div className="summary-band">{['पहला समय', 'आख़िरी समय', 'कुल प्रविष्टियाँ'].map((t, i) =>
      <div key={t}>{t}<strong>{[first, last, rows.length][i]}</strong></div>)}</div>
    <p>समय 24 घंटे के हिसाब से है। हर बस रोज़ चले, यह ज़रूरी नहीं। एक ही बस का ज़िक्र अलग सूचियों में हो सकता है।</p>
    {missing > 0 && <p className="notice">{entriesIn(missing)} बस के चलने के दिन दर्ज नहीं हैं। यात्रा से पहले बस अड्डे से पुष्टि करें।</p>}
    {alternate.length > 0 && <p className="notice">{entriesIn(alternate.length)} एक दिन छोड़कर चलने का उल्लेख है।
      {' '}{alternate.map(r => label(r.board) + ' से ' + r.time + ' बजे').join(' और ')} की सेवा की तारीख़ अड्डे से पूछें।</p>}
    <div className="flex flex-wrap gap-2">
      <a className="action" href="#times">सभी समय देखें</a><a className="phone" href="#desks">अड्डे पर फ़ोन करें</a>
    </div>
    <a className="inline-block" href={path}>पूरा विवरण और रास्ते के ठहराव (अंग्रेज़ी) →</a>
    <section>
      <h2>बस कहाँ से मिलेगी?</h2>
      <p>{[...new Set(rows.map(r => label(r.board)))].join(' • ')}। जहाँ केवल शहर का नाम है, वहाँ सही अड्डा पहले पूछ लें।</p>
      {via > 0 && <p>{entriesIn(via)} {label(toId)} बीच का पड़ाव है। बस पर आगे के शहर का नाम लिखा हो सकता है।</p>}
      <h2 id="times" tabIndex={-1} className="mt-4 scroll-mt-20">प्रस्थान का समय और सेवा के दिन</h2>
      <ol>{rows.map((r, i) => <li key={i} className="hindi-trip">
        <strong>{r.time}</strong><div>{label(r.board)} से {label(r.end)} तक{r.via && ', ' + label(toId) + ' होते हुए'}
          <ServiceInfo row={r} />
        </div>
      </li>)}</ol>
    </section>
    <HindiEnquiries fromId={fromId} toId={toId} />
    {reverse?.hasPublishedDepartures && <a className="action" href={(hindiRoutes.includes(reverse.path) ? '/hi' : '') + reverse.path}>
      वापसी · {label(toId)} से {label(fromId)}{!hindiRoutes.includes(reverse.path) && ' (अंग्रेज़ी)'}</a>}
    <section><h2>समय की जानकारी कहाँ से मिली?</h2>
      {page.android && <p>इस सूची में <a href={ANDROID_TIMETABLE_APP_URL}>एंड्रॉइड ऐप</a> की समय सारणी भी शामिल है। सहेजी गई प्रति (संस्करण 1.1.6) की फ़ाइल 22 दिसंबर 2026 को जाँची गई। चल रही सेवा की पुष्टि अड्डे से करें।</p>}
      {page.documents.length > 0 && <><p>नीचे डिपो के प्रकाशित दस्तावेज़ जाँचने की तारीख़ दी गई है। यह बस चलने की पुष्टि नहीं है।</p>
        {page.documents.map((d, i) => <p key={d.url}><a href={d.url}>{label(d.area)} डिपो · दस्तावेज़ {i + 1}</a> · {d.date}</p>)}</>}
      <a href={path}>हर बस का मूल स्रोत देखें (अंग्रेज़ी)</a>
    </section>
  </article>;
}
