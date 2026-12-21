export interface Place {
  id: string;
  name: string;
  aliases: string[];
  members: string[];
}

export const cleanLocation = (value: string) => value.trim().replace(/\s+/g, ' ');
const normalized = (value: string) => cleanLocation(value).toLowerCase();

// Both the authoritative timetable and its disposable suggestion index use this resolver.
export function createPlaceLookup(places: Place[]) {
  const placesById = new Map(places.map(place => [place.id, place]));
  const placeLookup = new Map<string, Place>();
  for (const place of places) {
    for (const alias of [place.id, place.name, ...place.aliases]) placeLookup.set(normalized(alias), place);
  }

  const resolvePlace = (value: string): Place | undefined => placeLookup.get(normalized(value));
  const locationKey = (value: string): string => resolvePlace(value)?.id ?? normalized(value);
  const canonicalPlaceName = (value: string) => resolvePlace(value)?.name ?? cleanLocation(value);
  const placeName = (id: string) => placesById.get(id)?.name ?? id;
  const placeIncludes = (queryId: string, actualId: string) =>
    queryId === actualId || !!placesById.get(queryId)?.members.includes(actualId);

  function placeSuggestions(query: string, available: string[]): string[] {
    const term = normalized(query);
    if (!term) return available.slice();
    // Buckets retain the original eligible order within each rank. The combobox
    // truncates only after ranking, so even the last exact match is selectable.
    const ranks: string[][] = [[], [], [], [], []];
    for (const name of available) {
      const place = resolvePlace(name);
      let rank = ranks.length;
      for (const [index, value] of [name, place?.id ?? '', ...(place?.aliases ?? [])].entries()) {
        const label = normalized(value);
        const start = label.indexOf(term);
        if (start < 0) continue;
        if (label === term) {
          rank = index === 0 ? 0 : 1;
          break;
        }
        // Only aliases can describe a route. A match must start in the place
        // part, but typing a compound alias from the start remains valid.
        if (index >= 2) {
          const via = label.search(/\bvia\b/);
          if (via >= 0 && start >= via) continue;
        }
        const prefix = start === 0 ? 2 : /[\s,-]/.test(label[start - 1]) ? 3 : 4;
        rank = Math.min(rank, prefix);
      }
      if (rank < ranks.length) ranks[rank].push(name);
    }
    return ranks.flat();
  }

  function buildSearchUrl(from: string, to: string): string {
    return `/search?${new URLSearchParams({ from: locationKey(from), to: locationKey(to) })}`;
  }

  return { placesById, resolvePlace, locationKey, canonicalPlaceName, placeName, placeIncludes,
    placeSuggestions, buildSearchUrl };
}
