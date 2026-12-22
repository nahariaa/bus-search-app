import { cityHubs, routesBySlug } from './public-timetables';
import { SITE_URL } from './site';
import { stands } from './stands';
import { passengerTitles } from './passenger-paths';

// Public GA4 web stream ID. A blank build override disables measurement.
const measurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID ?? 'G-B597P833F6';
export const analyticsConfigured = Boolean(import.meta.env.PROD && /^G-[A-Z0-9]{10}$/.test(measurementId ?? ''));
const preference = 'haryanabus-analytics-v1';
type Choice = 'yes' | 'no' | 'undecided' | 'unavailable';
type AnalyticsWindow = Window & { hbAnalytics?: IArguments[] };
let storageFailure = false;
const subscribers = new Set<() => void>();

function available() {
  return analyticsConfigured && location.origin === SITE_URL &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
}

export function analyticsChoice(): Choice {
  if (!available() || storageFailure) return 'unavailable';
  try {
    const value = localStorage.getItem(preference);
    return value === 'yes' || value === 'no' ? value : 'undecided';
  } catch {
    return 'unavailable';
  }
}

function notify() {
  if (analyticsChoice() !== 'yes' && started) {
    Reflect.set(window, 'ga-disable-' + measurementId, true);
    lastView = undefined;
  }
  subscribers.forEach(fn => fn());
}

function syncChoice(event: StorageEvent) {
  if (event.key === preference || event.key === null) notify();
}

export function subscribeAnalytics(fn: () => void) {
  subscribers.add(fn);
  window.addEventListener('storage', syncChoice);
  window.addEventListener('pageshow', notify);
  return () => {
    subscribers.delete(fn);
    if (!subscribers.size) {
      window.removeEventListener('storage', syncChoice);
      window.removeEventListener('pageshow', notify);
    }
  };
}

export function chooseAnalytics(choice: 'yes' | 'no') {
  if (!available()) return;
  try {
    localStorage.setItem(preference, choice);
  } catch {
    // A blocked write must never grant consent or prevent this tab from opting out.
    storageFailure = true;
    if (choice === 'no') {
      try { localStorage.removeItem(preference); } catch { /* Browser has blocked storage. */ }
    }
  }
  notify();
}

// Only known public pages can contribute path segments. Never copy a search
// string, an unknown slug, document.title or a user-entered place into the tag.
const fixedTitles = new Map([
  ['/', 'HaryanaBus'], ['/search', 'Timetable search'], ['/routes', 'Route directory'],
  ['/about', 'About'], ['/privacy', 'Privacy'],
]);
for (const [path, title] of passengerTitles) fixedTitles.set(path, title);
fixedTitles.set('/bus-stands', 'Bus stand directory');
for (const stand of stands) fixedTitles.set(stand.path, stand.name);

function pageFields(path: string) {
  const route = path.startsWith('/routes/') ? routesBySlug.get(path.slice('/routes/'.length)) : undefined;
  const city = cityHubs.find(item => item.path === path);
  const known = fixedTitles.has(path) || route?.path === path || city;
  const title = fixedTitles.get(path) ?? (route?.path === path
    ? route.from + ' to ' + route.to : city?.name ?? 'Page unavailable');
  return { page_location: SITE_URL + (known ? path : '/404'), page_title: title };
}

function externalReferrer() {
  try {
    const url = new URL(document.referrer);
    if (/^https?:$/.test(url.protocol) && /^(www\.)?(google\.(com|co\.in)|bing\.com|duckduckgo\.com)$/.test(url.hostname)) {
      return url.origin + '/';
    }
  } catch { /* No usable referrer. */ }
  return '';
}

let started = false;
let lastView: { key: string; page_location: string; page_title: string; page_referrer: string } | undefined;

function tag(..._args: unknown[]) {
  // eslint-disable-next-line prefer-rest-params -- gtag consumes an Arguments object on its own queue.
  ((window as AnalyticsWindow).hbAnalytics ??= []).push(arguments);
}

export function trackPage(key: string, pathname: string) {
  if (analyticsChoice() !== 'yes' || lastView?.key === key) return;
  const fields = { ...pageFields(pathname), page_referrer: lastView?.page_location ?? externalReferrer() };
  Reflect.set(window, 'ga-disable-' + measurementId, false);
  if (!started) {
    started = true;
    tag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    });
    tag('js', new Date());
    tag('set', fields);
    tag('config', measurementId, {
      send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_expires: 60 * 60 * 24 * 90, cookie_update: false, cookie_flags: 'SameSite=Lax;Secure',
    });
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId + '&l=hbAnalytics';
    document.head.append(script);
  } else {
    tag('set', fields);
  }
  lastView = { key, ...fields };
  tag('event', 'page_view', { ...fields, send_to: measurementId });
}

type SearchAction = 'search_start' | 'search_submit' | 'search_load_error';
export function trackSearch(action: SearchAction) {
  sendSearch(action, {});
}

export function trackResults(count: number, submitted: boolean) {
  sendSearch(count ? 'search_results' : 'search_no_results', {
    result_group: count === 0 ? 'zero' : count <= 5 ? '1-5' : count < 25 ? '6-24' : '25+',
    search_entry: submitted ? 'form' : 'url_or_history',
  });
}

function sendSearch(name: string, fields: Record<string, string>) {
  if (!lastView || analyticsChoice() !== 'yes') return;
  const { page_location, page_title, page_referrer } = lastView;
  tag('event', name, { ...fields, page_location, page_title, page_referrer, send_to: measurementId });
}
