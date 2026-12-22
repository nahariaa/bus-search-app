import { BUS_STAND_ENQUIRIES_URL } from './site';

export const standVersion = 1;
export const checked = '2026-12-22';
export const sources = {
  hr: ['Haryana Roadways', BUS_STAND_ENQUIRIES_URL],
  ctu: ['Chandigarh Transport Undertaking', 'https://chdctu.gov.in/contact-us'],
  dtidc: ['Delhi terminal enquiries', 'https://dtidc.co.in/Home/ContactUsList'],
  anand: ['Anand Vihar ISBT', 'https://dtidc.co.in/Home/IsbtDetail/2'],
  sarai: ['Sarai Kale Khan ISBT', 'https://dtidc.co.in/Home/IsbtDetail/3'],
};

function line(raw: string, source: keyof typeof sources = 'hr', desk = 'Haryana Roadways enquiry', display = raw) {
  return { raw, display, desk, source, checked, href: 'tel:+91' + display.replace(/^0/, '').replace('-', '') };
}

function stand(id: string, name: string, numbers: string | ReturnType<typeof line>[], aliases: string[] = [], area?: string) {
  return { id, placeId: id, path: '/bus-stands/' + id, name, aliases, area,
    scope: area ? 'terminal' : 'city', lines: typeof numbers === 'string' ? [line(numbers)] : numbers };
}

// An area offers a choice. A terminal ID never inherits the area or its siblings.
export const stands = [
  stand('ambala-cantt', 'Ambala Cantt Bus Stand', '0171-2640821', ['Ambala Cantt.', 'Ambala Cant'], 'ambala'),
  stand('ambala-city', 'Ambala City Bus Stand', '0171-2556388', [], 'ambala'),
  stand('bhiwani', 'Bhiwani Bus Stand', '01664-242230'),
  stand('charkhi-dadri', 'Charkhi Dadri Bus Stand', '01250-220144'),
  stand('isbt-sector-17-chandigarh', 'Chandigarh ISBT Sector 17', [
    line('0172-2704014'), line('0172-2700006', 'ctu', 'CTU long routes'),
  ], ['ISBT 17', 'CHD.17', 'Chandigarh Sector 17'], 'chandigarh'),
  stand('isbt-sector-43-chandigarh', 'Chandigarh ISBT Sector 43', [
    line('0172-2624403', 'ctu', 'CTU long routes'),
  ], ['ISBT 43', 'CHD.43', 'Chandigarh Sector 43'], 'chandigarh'),
  stand('isbt-anand-vihar-delhi', 'Delhi ISBT Anand Vihar', [
    line('7303060848', 'dtidc', 'DTIDC general enquiry'),
    line('011-22149089', 'anand', 'Terminal helpline 1'),
    line('011-22148097', 'anand', 'Terminal helpline 2'),
  ], ['Vivekanand ISBT'], 'delhi'),
  stand('isbt-kashmiri-gate-delhi', 'Delhi ISBT Kashmere Gate', [
    line('23860290', 'dtidc', 'DTIDC general enquiry 1', '011-23860290'),
    line('23865472', 'dtidc', 'DTIDC general enquiry 2', '011-23865472'),
  ], ['Kashmiri Gate', 'Maharana Pratap ISBT'], 'delhi'),
  stand('isbt-sarai-kale-khan-delhi', 'Delhi ISBT Sarai Kale Khan', [
    line('011-24358343', 'sarai', 'Terminal helpline'),
  ], ['SKK', 'Veer Hakikat Rai ISBT'], 'delhi'),
  stand('faridabad', 'Faridabad Bus Stand', '0129-2244953'),
  stand('fatehabad', 'Fatehabad Bus Stand', '01667-220617'),
  stand('gohana', 'Gohana Bus Stand', '01263-252140'),
  stand('gurugram', 'Gurugram Bus Stand', [
    line('0124-2320222', 'hr', 'Haryana Roadways enquiry 1'),
    line('0124-4912626', 'hr', 'Haryana Roadways enquiry 2'),
  ], ['Gurgaon', 'GGM']),
  stand('hansi', 'Hansi Bus Stand', '01663-254081'),
  stand('hisar', 'Hisar Bus Stand', '01662-233285', ['Hissar']),
  stand('jind', 'Jind Bus Stand', '01681-245370'),
  stand('kaithal', 'Kaithal Bus Stand', '01746-224214'),
  stand('karnal-old-bus-stand', 'Karnal Old Bus Stand', '0184-2251158', ['Karnal (Old Bus Stand)'], 'karnal'),
  stand('kurukshetra', 'Kurukshetra Bus Stand', '01744-220468'),
  stand('loharu', 'Loharu Bus Stand', '01252-258207'),
  stand('mahendergarh', 'Mahendergarh Bus Stand', '01285-222100', ['Mohindergarh', 'Mahindergarh']),
  stand('naraingarh', 'Naraingarh Bus Stand', '01734-284038'),
  stand('narnaul', 'Narnaul Bus Stand', '01282-251947'),
  stand('narwana', 'Narwana Bus Stand', '01684-240104'),
  stand('palwal', 'Palwal Bus Stand', '01275-240285'),
  stand('panchkula', 'Panchkula Bus Stand', '0172-2562200'),
  stand('panipat', 'Panipat Bus Stand', '0180-2646544'),
  stand('pehowa', 'Pehowa Bus Stand', '01741-220102'),
  stand('rewari', 'Rewari Bus Stand', '01274-256751'),
  stand('rohtak', 'Rohtak Bus Stand', '01262-276641'),
  stand('safidon', 'Safidon Bus Stand', '01686-262235'),
  stand('sirsa', 'Sirsa Bus Stand', '01666-220866'),
  stand('sonipat', 'Sonipat Bus Stand', '0130-2201101', ['Sonepat']),
  stand('tohana', 'Tohana Bus Stand', '01692-220036'),
  stand('yamunanagar', 'Yamunanagar Bus Stand', '01732-227717', ['Yamuna Nagar']),
];

export type Stand = typeof stands[number];
export const standsFor = (id?: string) => id ? stands.filter(s => s.placeId === id || s.area === id) : [];
