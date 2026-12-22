import { Routes, Route, useLocation } from 'react-router-dom';
import SiteLayout from './components/SiteLayout';
import SearchResults from './pages/SearchResults';
import NotFound from './pages/NotFound';
import { publicRoutes } from './routes';
import RouteTimetable from './pages/RouteTimetable';
import { lazy, Suspense, type ComponentType } from 'react';
import { passengerTitles, isHindi } from './lib/passenger-paths';
import { stands } from './lib/stands';
import { InitialJourney, cityHubs } from './lib/public-timetables';
import { adsConfig, earlyAdOptOutScript } from './lib/ads';
import type { RoutePage } from './lib/route-pages';

const deferred = {
  City: lazy(() => import('./pages/DepartureCity')),
  Stand: lazy(() => import('./pages/StandPage')),
  Hindi: lazy(() => import('./pages/Hindi')),
  Guide: lazy(() => import('./pages/Guide')),
};

export default function App({ initialJourney, screens = deferred }: {
  initialJourney?: RoutePage; screens?: Record<keyof typeof deferred, ComponentType>;
}) {
  const { City, Stand, Hindi, Guide } = screens;
  const { pathname } = useLocation();
  const screen = (Page: ComponentType) => <Suspense fallback={<p role="status">…</p>}><Page /></Suspense>;
  return <InitialJourney.Provider value={initialJourney}>
      {adsConfig && <script dangerouslySetInnerHTML={{ __html: earlyAdOptOutScript }} />}
      <Routes>
        <Route element={<SiteLayout />}>
          {publicRoutes.map(route => <Route key={route.path} path={route.path} element={route.element} />)}
          <Route path="/routes/:slug" element={<RouteTimetable />} />
          {/* Unknown paths must hydrate the same 404 tree as the static server. */}
          {cityHubs.some(c => c.path === pathname) && <Route path="/cities/:slug" element={screen(City)} />}
          {stands.some(s => s.path === pathname) && <Route path="/bus-stands/:slug" element={screen(Stand)} />}
          {passengerTitles.has(pathname) && <Route path={pathname} element={screen(isHindi(pathname) ? Hindi : Guide)} />}
          <Route path="/search" element={<SearchResults />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
  </InitialJourney.Provider>;
}
