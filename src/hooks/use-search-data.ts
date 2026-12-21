import { useCallback, useEffect, useRef, useState } from 'react';
import { getSearchData, loadSearchData, type SearchData } from '@/lib/search-data';

export function useSearchData() {
  const [data, setData] = useState<SearchData | undefined>(getSearchData);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const start = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const places = await loadSearchData();
      if (mounted.current) setData(places);
      return places;
    } catch {
      if (mounted.current) setFailed(true);
      return undefined;
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);
  return { data, loading, failed, start };
}
