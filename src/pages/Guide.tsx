import { useLocation } from 'react-router-dom';
import Breadcrumbs from '@/components/Breadcrumbs';
import SEO from '@/components/SEO';
import { corridors, passengerTitles } from '@/lib/passenger-paths';
import FareCalculator from '@/components/FareCalculator';
import Corridor from '@/components/Corridor';
import Depots from '@/components/Depots';

const portal = 'https://ebooking.hrtransport.gov.in/';
const orders = 'https://hartrans.gov.in/free-concessional-travelling/';
const guide = { name: 'Passenger guides', path: '/guides' };
const tools = ['/fare-calculator', '/depots', '/guides/booking', '/guides/passes'];
const descriptions: Record<string, string> = {
  '/guides': 'Plan a bus journey with Haryana Roadways fare, pass and reservation help, airport transfers, pilgrimage routes and depot contacts.',
  '/fare-calculator': 'Estimate Haryana Roadways fares by kilometre for ordinary, HVAC and two luxury categories using the 2020 gazette, with rounding and toll limits.',
  '/depots': 'Match Haryana Roadways depot timetables to local bus stands, terminal contacts and dates of official PDF checks.',
  '/guides/booking': 'Check eligibility and availability, retrieve an e-ticket and understand Haryana Roadways cancellation deductions and payment support.',
  '/guides/passes': 'Compare bus pass options and concession orders for students, women and senior citizens on Haryana Roadways.',
  '/guides/152d': 'Check explicit 152D Trans-Haryana Expressway bus listings by boarding point, including Chandigarh to Narnaul and the Jind routing caveat.',
  '/guides/khatu-shyam': 'Find buses to Khatu Shyam Ji, including restricted days from Karnal, temporary listings and turnoff warnings.',
  '/guides/salasar': 'Check Salasar bus times, published service days, departure stands and listed return buses to Panipat.',
  '/guides/delhi-igi': 'Compare Delhi airport departures and services via IGI, with separate domestic, Terminal 3 and city boarding guidance.',
  '/guides/noida-airport': 'Check the nine Haryana connections named by Noida International Airport, find enquiry desks and distinguish Jewar town from terminal travel.',
  '/guides/haridwar': 'Find published Haridwar buses by origin, return options and official information to check ahead of Kumbh 2027.',
};

function Booking() {
  return <>
    <p>The <a href="https://hartrans.gov.in/">department</a> links to reservation for Volvo and ordinary buses. A listed departure may have no online quota. Check your date on the operator’s website.</p>
    <a className="action" href={portal + '#/bustime'}>Open Haryana Roadways booking ↗</a>
    <p>The <a href="https://hartrans.gov.in/traffic-branch/">26 February 2026 listing</a> covers long-distance and interstate reservations. Proposed seat quotas in the attachment cannot confirm a seat for your journey.</p>
    <section><h2>Find a seat</h2>
      <ol className="list-decimal pl-5">
        <li>Choose Book eTicket. Enter From and To, select the bus type and journey date, then Search.</li>
        <li>Check availability, boarding point, service and total price on the portal before you pay. The terms list a window from ten days ahead until five hours before departure. Check the actual offered dates.</li>
        <li>Save your PNR. For another copy use <a href={portal + '#/reprintticket'}>Reprint Booked eTicket</a> with your booking email or phone and PNR. Take a printout and valid photo ID. Arrive at least 20 minutes early.</li>
      </ol>
    </section>
    <section><h2>Change of plan</h2>
      <p>Use <a href={portal + '#/cancelticket'}>Cancel Booked eTicket</a>. Choose guest mobile verification or registered login. Check the deduction before confirming.</p>
      <p>The portal lists deductions on basic fare. Each pair below shows super luxury / ordinary.</p>
      <ul><li>Over 72 hours · 10% / 5%</li><li>72 to 24 hours · 25% / 10%</li>
        <li>24 to 12 hours · 50% / 15%</li><li>12 to 3 hours · 70% / 20%</li><li>Under 3 hours or no-show · no refund</li></ul>
      <p>Confirm exact cutoffs with the operator. Reservation and transaction charges and service tax are excluded. The terms describe a card refund, with no cash option. If the operator delays or cancels, request rescheduling or a refund before the delayed departure.</p>
    </section>
    <section><h2>Debited without a ticket?</h2>
      <p>Check the ticket and payment status before retrying. Keep the transaction reference and time. Use Support → Grievance on the <a href={portal}>operator portal</a> or contact transport [at] hry [dot] nic [dot] in. Never share an OTP, password, UPI PIN or card details with support.</p>
      <p>Public screens and footer Terms &amp; Conditions checked 22 December 2026. Seat selection, payment and refund processing were not tested.</p>
    </section>
  </>;
}

function Passes() {
  return <>
    <p>A pass covers a specified journey or period. A concession reduces the fare under a particular order. Confirm your bus class and route before relying on either.</p>
    <nav className="flex flex-wrap gap-4"><a href="#students">Students</a><a href="#women">Women</a><a href="#seniors">Senior citizens</a><a href="#regular">Regular passes</a></nav>
    <p>The <a href="https://cdnbbsr.s3waas.gov.in/s32b0f658cbffd284984fb11d90254081f/uploads/2026/04/2026041756492302.pdf#page=105">state survey, page 105 of the PDF</a> summarises the schemes below. Use the specific orders and the issuing office to check your case.</p>
    <section id="students"><h2>School and college students</h2>
      <p>The survey lists a monthly pass for male students at ten single fares and free travel for girl students. Confirm that your service accepts the pass, particularly on an interstate or premium bus.</p>
      <p>Ask your institution to verify recognition or affiliation, enrolment, boarding stop and route. The department’s student order covers recognised or affiliated institutions. Ask the pass office for the current distance limit, fee, term dates and renewal proof before applying.</p>
      <p>The <a href={orders}>July 2017 girl-student order</a> extends the free bus pass distance from 60 to 150 km for eligible students. Check your institution and route with the depot. Carry the issued pass and student ID.</p>
    </section>
    <section id="women"><h2>Women travelling by bus</h2>
      <p>For a college commute, check the girl-student order above. For age-based help, see the senior rules below. For regular travel, compare a paid route pass. No general year-round free entitlement was verified.</p>
      <p>Raksha Bandhan arrangements depend on a dated order. Check the eligible day, hours, destinations and bus classes in <a href={orders}>department notices</a> before boarding.</p>
    </section>
    <section id="seniors"><h2>Senior citizens</h2>
      <p>The <a href={orders}>2017 out-of-state order</a> lists a 50% concession for Haryana residents, women from age 60 and men then from age 65. The <a href="https://cdnbbsr.s3waas.gov.in/s314ea0d5b0cf49525d1866cb1e95ada5d/uploads/2024/03/20240319546450580.pdf">28 March 2023 order</a> lowers the male age to 60 from 1 April 2023. Outside Haryana the benefit is limited to Haryana Roadways buses.</p>
      <p>Haryana residence proof is mandatory. The later order requires online application, Parivar Pehchan Patra verification and an issued concession pass for the 60–65 group. Carry proof of age, residence and the required pass. Confirm current documentation for older passengers, eligible classes, validity and renewal with your depot.</p>
    </section>
    <section><h2>Does your family qualify for HAPPY?</h2>
      <p>The state survey describes up to 1,000 km of free Haryana Roadways travel per year for eligible families with annual income up to ₹1 lakh. Look under Cards → Apply HAPPY Card on the <a href={portal}>operator portal</a>. Check approval, remaining distance and validity before travel.</p>
    </section>
    <section id="regular"><h2>Paying for a regular route pass</h2>
      <p>The <a href="https://hartrans.gov.in/bus-passes/">public pass instructions</a> list one, three or six months for 40, 110 or 200 single fares respectively, with a 10 km one-way minimum. They cover Standard and Haryana Uday CNG Standard buses from Haryana within the state and to Delhi or Chandigarh.</p>
      <p>Take a photo and route details to the General Manager’s office serving either end on a working day, 10 am to 3 pm. Check fees first. The published ₹15 extra includes ₹5 processing, waived for renewal within three days after expiry. Carry the original pass.</p>
    </section>
    <p>Checked 22 December 2026. The operator’s <a href={portal + '#/ppp/apply'}>Passes → Apply for Pass</a> requires login. Check Pass Re-New for renewals. Scheme availability behind login, current concession fees and any later route exceptions remain unverified. Confirm with the <a href="/depots">depot</a>.</p>
  </>;
}

export default function Guide() {
  const { pathname } = useLocation();
  const title = passengerTitles.get(pathname)!;
  const home = pathname === guide.path;
  return <article className="page-width resource">
    <SEO path={pathname} title={title + (home ? '' : ' | Haryana Roadways') + ' | HaryanaBus'} description={descriptions[pathname]} />
    <Breadcrumbs trail={home ? [guide] : [guide, { path: pathname, name: title }]} />
    <h1>{title}</h1>
    {home ? <>
      <p>Choose a task or destination. Check your exact stop and service day before leaving.</p>
      <h2>Plan your trip</h2><div className="resource-list">{tools.map(path => <a href={path} key={path}>{passengerTitles.get(path)} →</a>)}</div>
      <h2>Airports, pilgrimages and expressway buses</h2>
      <div className="resource-list">{Object.entries(corridors).map(([path, name]) => <a href={path} key={path}>{name} →</a>)}</div>
    </> : pathname === '/fare-calculator' ? <FareCalculator /> : pathname === '/depots' ? <Depots />
      : pathname === '/guides/booking' ? <Booking /> : pathname === '/guides/passes' ? <Passes />
        : <Corridor topic={pathname.slice(8)} />}
    <nav className="flex flex-wrap gap-5"><a href="/">Search timetables</a><a href="/bus-stands">Call a stand</a>
      {!home && <a href="/guides">All guides</a>}</nav>
  </article>;
}
