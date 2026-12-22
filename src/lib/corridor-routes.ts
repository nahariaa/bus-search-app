// Exact matcher IDs only. Secondary spellings are linked on their guide, never merged into search.
export const corridorPairs: [string, string][] = [];
function towards(to: string, from: string) {
  for (const id of from.split(' ')) corridorPairs.push([id, to]);
}
towards('haridwar', 'ambala bathinda budlada chandigarh charkhi-dadri dabwali delhi falaudi faridkot fatehabad ganganagar gohana gurdaspur hansi hisar hosiyarpur jhajjar jind kaithal kapurthala karnal kurukshetra mukatshar palwal panipat patiala rohtak sirsa sonipat tohana yamunanagar');
towards('haridawar', 'bhiwani rewari');
for (const to of ['shimla', 'una', 'falodi', 'badhmer']) towards(to, 'haridwar');
towards('khatu-shyam', 'chandigarh narnaul');
towards('khatu-shyam-ji', 'charkhi-dadri');
towards('khatu-shyamji', 'rohtak');
towards('khatushyam-ji', 'loharu');
towards('khatushyamji', 'hansi');
towards('khatushyam', 'tosham ballabgarh gurugram mahendergarh kosli');
towards('khatusyam', 'rewari');
towards('sh-khatu-shyam-ji', 'karnal');
towards('salasar', 'loharu sirsa bhiwani hisar chandigarh panipat rohtak');
towards('panipat', 'salasar');
towards('igi-domestic', 'isbt-sector-17-chandigarh');
towards('igi-airport', 'gurugram chandigarh');
towards('chandigarh', 'igi-airport igi-airport-t3');
towards('jaipur', 'chandigarh');
