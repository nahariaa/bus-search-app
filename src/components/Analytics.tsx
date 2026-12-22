import { useEffect, useSyncExternalStore } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { analyticsChoice, chooseAnalytics, subscribeAnalytics, trackPage } from '@/lib/analytics';

const useChoice = () => useSyncExternalStore(subscribeAnalytics, analyticsChoice, () => 'unavailable' as const);

export function AnalyticsPage() {
  const { key, pathname } = useLocation();
  const choice = useChoice();
  useEffect(() => {
    if (choice === 'yes') trackPage(key, pathname);
  }, [choice, key, pathname]);
  return null;
}

export function AnalyticsChoices({ settings = false }: { settings?: boolean }) {
  const choice = useChoice();
  const hi = useLocation().pathname.startsWith('/hi');
  if (choice === 'unavailable') return settings ? <p>Analytics is unavailable or blocked in this browser.</p> : null;
  if (!settings && choice !== 'undecided') return null;
  const style = 'min-h-11 rounded-md border px-3 py-2 text-sm font-medium aria-pressed:bg-slate-200';
  return <section aria-label="Optional analytics" className={settings ? 'space-y-2 text-sm' : 'mx-auto w-full max-w-6xl space-y-2 px-4 py-4 text-sm sm:px-6'}>
    {hi ? <p>बस की खोज बेहतर बनाने के लिए Google Analytics कुकी की अनुमति दें? आप <a href="/privacy" className="underline">गोपनीयता</a> पृष्ठ पर अपना निर्णय बदल सकते हैं।</p> :
      settings ? <p role="status">Analytics is {choice === 'yes' ? 'on' : 'off'} in this browser.</p> :
      <p>Allow Google Analytics cookies to help improve timetable searches? You can change this in{' '}
        <Link to="/privacy" className="underline">Privacy</Link>.</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className={style} aria-pressed={choice === 'yes'} onClick={() => chooseAnalytics('yes')}>
        {hi ? 'अनुमति दें' : 'Allow analytics'}
      </button>
      <button type="button" className={style} aria-pressed={choice === 'no'} onClick={() => chooseAnalytics('no')}>
        {hi ? 'नहीं, धन्यवाद' : choice === 'yes' ? 'Turn off analytics' : 'No thanks'}
      </button>
    </div>
  </section>;
}
