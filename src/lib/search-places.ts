import index from '../../.tools/generated/search-places.json';
import { createPlaceLookup } from './place-lookup';

const lookup = createPlaceLookup(index.places);
// The first position in each ordered list is its boarding point.
const origins = index.journeys.map(([from]) => index.places[from].name);
const destinations = new Map(index.journeys.map(([from, ...to]) =>
  [index.places[from].id, to.map(id => index.places[id].name)]));
export const { canonicalPlaceName, locationKey, placeSuggestions, buildSearchUrl } = lookup;
export const boardingPoints = () => origins;
export const destinationsFrom = (from: string) => destinations.get(locationKey(from)) ?? [];
