import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { trackResults, trackSearch } from '@/lib/analytics';
import { loadSearchEngine } from '@/lib/search-data';
import type { BusRoute } from '@/lib/timetable';
import type { Citation } from '@/lib/document-source';
import BusSearchResults from '@/components/BusSearchResults';
import BusSearchForm from '@/components/BusSearchForm';
import { Pencil, X } from 'lucide-react';
import SEO from '@/components/SEO';
import { connectionFrom, loadPublicJourney, type RouteSummary } from '@/lib/public-timetables';
import { Enquiries } from '@/components/Enquiries';

const SearchResults = () => {
  const { search, key, state } = useLocation();
  const navigation = useNavigationType();
  const params = new URLSearchParams(search);
  return <JourneySearch key={key} from={params.get('from') ?? ''} to={params.get('to') ?? ''}
    submitted={navigation === 'PUSH' && state?.timetableSubmit === true} />;
};

function JourneyEditor({ from, to, collapsible }: { from: string; to: string; collapsible: boolean }) {
  const [editing, setEditing] = useState(!collapsible);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (editing && collapsible) panel.current?.querySelector<HTMLInputElement>('#from-city')?.focus();
  }, [editing, collapsible]);

  function close() {
    setEditing(false);
    toggle.current?.focus();
  }

  return <div className="min-w-0 has-[form]:w-full" onKeyDown={event => {
    if (!collapsible || !editing || event.key !== 'Escape' || event.nativeEvent.isComposing) return;
    // The first Escape belongs to the autocomplete menu when it's open.
    if (event.target instanceof Element && event.target.matches('[role="combobox"][aria-expanded="true"]')) return;
    close();
  }}>
    {collapsible && <button type="button" ref={toggle} aria-controls="journey-editor" aria-expanded={editing}
      onClick={() => editing ? close() : setEditing(true)}
      className="edit-toggle">
      {editing ? <X aria-hidden="true" /> : <Pencil aria-hidden="true" />}
      {editing ? 'Cancel edit' : 'Edit journey'}
    </button>}
    <div id="journey-editor" ref={panel} hidden={!editing}>
      {editing && <BusSearchForm initialFrom={from} initialTo={to} />}
    </div>
  </div>;
}

interface SearchResult {
  fromId?: string;
  toId?: string;
  fromCity: string;
  toCity: string;
  path?: string;
  connection?: RouteSummary;
  routes: BusRoute[];
  sources: ReadonlyMap<string, Citation>;
}

// Start the requested import before the first paint of the search shell.
// The async result still renders independently. Static generation has no layout.
const useRequestEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function JourneySearch({ from, to, submitted }: { from: string; to: string; submitted: boolean }) {
  // Only exact IDs may use the manifest directly. A missing page says nothing about service.
  const published = connectionFrom(from, to);
  const [result, setResult] = useState<SearchResult>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useRequestEffect(() => {
    if (!from && !to) return;
    let active = true;
    async function search(): Promise<SearchResult | undefined> {
      if (published?.hasPublishedDepartures) {
        try {
          const journey = await loadPublicJourney(published.slug);
          return { fromId: published.fromId, toId: published.toId,
            fromCity: published.from, toCity: published.to, connection: published,
            routes: journey.services,
            sources: new Map(journey.sources.map(source => [source.file, source])) };
        } catch {
          if (!active) return;
          // A failed journey can still be answered by the complete snapshot.
        }
      }
      const data = await loadSearchEngine();
      if (!active) return;
      const fromCity = data.canonicalPlaceName(from);
      const toCity = data.canonicalPlaceName(to);
      return { fromId: data.resolvePlace(from)?.id, toId: data.resolvePlace(to)?.id,
        fromCity, toCity, path: data.buildSearchUrl(fromCity, toCity),
        connection: connectionFrom(data.locationKey(fromCity), data.locationKey(toCity)),
        routes: data.matchRoutes(fromCity, toCity), sources: data.searchSources };
    }
    search().then(data => {
      if (active && data) setResult(data);
    }).catch(() => {
      if (active) {
        setFailed(true);
        trackSearch('search_load_error');
      }
    });
    return () => { active = false; };
  }, [from, to, published, attempt]);

  const loading = Boolean(from || to) && !result && !failed;
  const connection = result?.connection ?? published;
  const fromCity = result?.fromCity ?? published?.from ?? '';
  const toCity = result?.toCity ?? published?.to ?? '';
  const hasRoute = Boolean(fromCity && toCity);
  const successful = Boolean(result?.routes.length);
  const showControls = successful || Boolean(!result && published?.hasPublishedDepartures);
  useEffect(() => {
    if (result && hasRoute) trackResults(result.routes.length, submitted);
  }, [result, hasRoute, submitted]);

  const heading = hasRoute ? `${fromCity} to ${toCity} bus timetable` : 'Search bus timetables';
  const retry = () => {
    headingRef.current?.focus();
    setFailed(false);
    setAttempt(value => value + 1);
  };

  return (
    <>
      <SEO
        title={`${heading} | HaryanaBus`}
        description={hasRoute
          ? `Check published bus departures from ${fromCity} to ${toCity} in the HaryanaBus timetable search.`
          : 'Search published Haryana Roadways bus timetables by boarding point and destination.'}
        path={hasRoute ? result?.path ?? `/search?${new URLSearchParams({ from, to })}` : '/search'}
        noIndex
      />
      <div className={`page-width timetable search-view ${loading ? 'min-h-screen' : ''}`}>
        <h1 ref={headingRef} tabIndex={-1} className="journey-title">
          {heading}
        </h1>
        {((!failed && !loading) || showControls) && <div className="journey-actions">
          <JourneyEditor from={fromCity} to={toCity} collapsible={showControls} />
          {connection && <Link to={connection.path} className="inline-flex min-h-11 items-center text-blue-700 underline underline-offset-4"
            aria-label={connection.hasPublishedDepartures ? `Published ${connection.from} to ${connection.to} timetable and sources` : undefined}>
            {connection.hasPublishedDepartures ? 'Published timetable' : `${connection.from} to ${connection.to} connection and enquiries`}
          </Link>}
          {(result || published) && <Enquiries fromId={result?.fromId ?? published?.fromId}
            toId={result?.toId ?? published?.toId} />}
        </div>}
        {showControls && <p className="journey-note">
          Times are departures from the listed boarding point. Confirm with the bus stand before travel.
        </p>}
        <div role="status" aria-atomic="true" className={loading ? 'list-title waiting' : 'sr-only'}>
          {loading ? 'Loading search timetables…' : result && hasRoute && `${result.routes.length} matching departures`}
        </div>
        {failed && <p className="recovery" role="alert">Could not load search timetables. <button className="min-h-11 underline" onClick={retry}>Try again</button> or <a href="/routes" className="underline">browse published routes</a>.</p>}
        {hasRoute && result && <BusSearchResults routes={result.routes} fromCity={fromCity} toCity={toCity}
          sources={result.sources} />}
      </div>
    </>
  );
}

export default SearchResults;
