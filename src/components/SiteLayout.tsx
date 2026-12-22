import { useEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import Footer from './Footer';
import { AnalyticsChoices, AnalyticsPage } from './Analytics';
import { analyticsConfigured } from '@/lib/analytics';
import Header from './Header';
import { isHindi } from '@/lib/passenger-paths';

const SiteLayout = () => {
  const { key, pathname } = useLocation();
  const navigationType = useNavigationType();
  const hi = isHindi(pathname);
  const main = useRef<HTMLElement>(null);
  const previousKey = useRef(key);

  useEffect(() => {
    if (previousKey.current === key) return;
    previousKey.current = key;
    main.current?.focus({ preventScroll: true });
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [key, navigationType]);

  return (
    <div className="site flex min-h-screen flex-col">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-3">
        {hi ? 'मुख्य जानकारी पर जाएँ' : 'Skip to main content'}
      </a>
      {analyticsConfigured && <AnalyticsPage />}
      {hi ? <header className="bg-slate-950 text-white"><nav className="page-width flex flex-wrap items-center justify-between gap-3 py-4">
        <a href="/hi" className="text-xl font-bold">हरियाणा बस</a>
        <a href="/" className="underline">बस खोजें (अंग्रेज़ी)</a>
      </nav></header> : <Header />}
      <main id="main-content" ref={main} tabIndex={-1} className="min-w-0 flex-1">
        <Outlet />
      </main>
      {analyticsConfigured && pathname !== '/privacy' && <AnalyticsChoices />}
      {hi ? <footer className="bg-slate-900 text-white"><div className="page-width flex flex-wrap gap-5 py-6">
        <a href="/hi">सभी हिंदी मार्ग</a><a href="/bus-stands">बस अड्डों के नंबर</a><a href="/privacy">गोपनीयता</a>
      </div></footer> : <Footer />}
    </div>
  );
};

export default SiteLayout;
