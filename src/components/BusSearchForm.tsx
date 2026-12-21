import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { analyticsChoice, trackSearch } from '@/lib/analytics';
import { useNavigate } from 'react-router-dom';
import PlaceInput from './PlaceInput';
import { ArrowLeftRight, Search } from 'lucide-react';
import './journey-form.css';
import { useSearchData } from '@/hooks/use-search-data';

interface BusSearchFormProps {
  initialFrom?: string;
  initialTo?: string;
}

const BusSearchForm = ({ initialFrom = '', initialTo = '' }: BusSearchFormProps) => {
  const [fromCity, setFromCity] = useState(initialFrom);
  const [toCity, setToCity] = useState(initialTo);
  const navigate = useNavigate();
  const { data, loading, failed, start } = useSearchData();
  const statusId = useId();
  const editing = useRef(false);
  const pending = useRef<symbol>();
  const [error, setError] = useState<{ id: string; text: string }>();
  const cancelSubmit = () => {
    pending.current = undefined;
    setError(undefined);
  };
  const beginSearch = () => {
    if (!editing.current) trackSearch('search_start');
    editing.current = true;
  };
  useEffect(() => {
    if (failed) trackSearch('search_load_error');
  }, [failed]);

  const origins = useMemo(() => data?.boardingPoints() ?? [], [data]);
  const destinations = useMemo(() => data?.destinationsFrom(fromCity) ?? [], [data, fromCity]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending.current) return;
    const form = e.currentTarget;
    const request = pending.current = Symbol();
    const consented = analyticsChoice() === 'yes';
    const places = data ?? await start();
    if (!form.isConnected || pending.current !== request) return;
    if (!places) return cancelSubmit();
    const from = places.canonicalPlaceName(fromCity);
    const to = places.canonicalPlaceName(toCity);

    if (!from || !to || places.locationKey(from) === places.locationKey(to)) {
      pending.current = undefined;
      const id = !from ? 'from-city' : 'to-city';
      setError({ id, text: !from ? 'Enter a boarding point.' : !to ? 'Enter a destination.'
        : 'Choose a destination different from the boarding point.' });
      form.querySelector<HTMLInputElement>(`#${id}`)?.focus();
      return;
    }

    setFromCity(from);
    setToCity(to);
    if (consented) {
      beginSearch();
      trackSearch('search_submit');
    }
    navigate(places.buildSearchUrl(from, to), { state: { timetableSubmit: true } });
  };

  const swapCities = () => {
    cancelSubmit();
    const temp = fromCity;
    setFromCity(toCity);
    setToCity(temp);
  };

  return <div className="journey-form">
    <form onSubmit={handleSearch} onChangeCapture={beginSearch}
      onFocusCapture={() => { if (!data && !loading && !failed) void start(); }}>
      <div className="journey-fields">
        <PlaceInput id="from-city" label="Boarding From" value={fromCity}
          onChange={value => { cancelSubmit(); setFromCity(value); }}
          prefilled={Boolean(initialFrom) && initialFrom === fromCity}
          available={origins} suggest={data?.placeSuggestions} statusId={statusId}
          placeholder="City or terminal" error={error?.id === 'from-city' ? error.text : undefined} />
        <button type="button" className="swap" onClick={swapCities} aria-label="Swap boarding point and destination">
          <ArrowLeftRight aria-hidden="true" />
        </button>
        <PlaceInput id="to-city" label="Where are you going?" value={toCity}
          onChange={value => { cancelSubmit(); setToCity(value); }}
          prefilled={Boolean(initialTo) && initialTo === toCity}
          available={destinations} suggest={data?.placeSuggestions} statusId={statusId}
          placeholder="City or stop" error={error?.id === 'to-city' ? error.text : undefined} />
      </div>
      <button type="submit" className="find">
        {loading ? <span aria-hidden="true" className="spinner" /> : <Search aria-hidden="true" />}
        Find Buses
      </button>
    </form>
    <div id={statusId} aria-live="polite" aria-atomic="true">
      {loading && <p role="status" className="sr-only">Loading place suggestions. You can keep typing.</p>}
      {failed && <p className="recovery" role="alert">Could not load place suggestions. <button type="button"
        onClick={() => void start()}>Try again</button> or <a href="/routes">browse published routes</a>.</p>}
    </div>
  </div>;
};

export default BusSearchForm;
