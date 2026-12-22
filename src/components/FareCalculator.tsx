import { useState } from 'react';
import { classes, estimateFare } from '@/lib/fare';

export default function FareCalculator() {
  const [distance, setDistance] = useState('');
  const [service, setService] = useState('ordinary');
  const [touched, setTouched] = useState(false);
  const fare = estimateFare(distance, service);
  const invalid = touched && !fare;
  return <>
    <p>Estimate one passenger’s base fare using Haryana’s 15 May 2020 schedule. Check the actual ticket price before travel.</p>
    <section className="fare">
      <label htmlFor="distance">Distance in whole kilometres</label>
      <input id="distance" inputMode="numeric" autoComplete="off" placeholder="e.g. 101"
        aria-describedby="distance-help" aria-invalid={invalid} value={distance} onBlur={() => setTouched(true)}
        onChange={event => { setTouched(true); setDistance(event.target.value); }} />
      <p id="distance-help">Enter 1 to 2,000 km. This is the calculator’s input range.</p>
      <label htmlFor="class">Bus type</label>
      <select id="class" value={service} onChange={event => setService(event.target.value)}>
        {Object.entries(classes).map(([key, name]) => <option value={key} key={key}>{name}</option>)}
      </select>
      <p>{service === 'ordinary' ? 'Paved roads in the plains' : service === 'hvac' ? 'Heating, ventilation and air conditioning'
        : service === 'luxury' ? 'Older Delhi–Chandigarh Volvo or Mercedes' : 'Chandigarh–Delhi–Gurugram Volvo or Mercedes'}</p>
      <noscript>Turn on JavaScript to calculate, or use the worked examples below.</noscript>
      <output htmlFor="distance class" aria-live="polite" aria-atomic="true">
        {fare ? <><strong>₹{fare.low}{fare.high !== fare.low && '–₹' + fare.high}</strong>
          {fare.km} km × {fare.rate} paise = ₹{(fare.gross / 100).toFixed(2)}
          {fare.gross < 500 && ' · ₹5 minimum'}
          {fare.low !== fare.high && ' · rounding varies'}
          <span>Illustration only · tolls excluded</span></>
          : invalid ? 'Enter a whole number from 1 to 2,000 without commas.' : 'Enter a distance to see the estimate.'}
      </output>
    </section>
    <section><h2>Which rate applies?</h2>
      <p>Ordinary buses on paved roads in the plains cost 100 paise per km up to 100 km. Beyond that, 105 paise applies to <strong>every kilometre</strong>, including the first 100.</p>
      <p>HVAC costs 150 paise per km. Choose 175 only for the older luxury Volvo or Mercedes category on state long routes connecting Delhi and Chandigarh. The super luxury category on Chandigarh–Delhi–Gurugram uses 250. Confirm the class before choosing.</p>
      <p>These gross rates include passenger tax. City services have separate distance bands. Interstate sections, special services, concessions, reservation fees and tolls are outside this estimate. Tolls depend on the actual tolled stretch. The attached toll circular refers to pandemic measures.</p>
    </section>
    <section><h2>How rounding changes the result</h2>
      <p>For 100 km ordinary, the base is ₹100. At 101 km it is ₹106.05. The gazette says nearest rupee (₹106), while the department table rounds up (₹107). We show both possibilities, including both directions at exactly 50 paise.</p>
      <p>At 2 km ordinary the ₹5 minimum applies. At 80 km by HVAC the result is ₹120. The gazette ignores fractions under half a kilometre and counts larger fractions as a kilometre. Ask about exact halves and the operator’s fare stages.</p>
      <p>Checked 22 December 2026. A newer applicable rate could not be confirmed. See the <a href="https://hartrans.gov.in/fare-structur/">fare table</a> and <a href="https://hartrans.gov.in/document/notification-of-latest-fare-structure-and-toll-tax-information/">gazette, page 695, and toll order</a>.</p>
    </section>
  </>;
}
