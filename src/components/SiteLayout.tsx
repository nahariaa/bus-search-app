import { useEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import Footer from './Footer';
import { AnalyticsChoices, AnalyticsPage } from './Analytics';
import { analyticsConfigured } from '@/lib/analytics';
import Header from './Header';

const SiteLayout = () => {
  const { key, pathname } = useLocation();
  const navigationType = useNavigationType();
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
        Skip to main content
      </a>
      {analyticsConfigured && <AnalyticsPage />}
      <Header />
      <main id="main-content" ref={main} tabIndex={-1} className="min-w-0 flex-1">
        <Outlet />
      </main>
      {analyticsConfigured && pathname !== '/privacy' && <AnalyticsChoices />}
      <Footer />
    </div>
  );
};

export default SiteLayout;
