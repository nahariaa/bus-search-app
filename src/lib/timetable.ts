import snapshot from '../data/timetable.json';
import { createPlaceLookup, type Place } from './place-lookup';

export { cleanLocation, type Place } from './place-lookup';

export interface BusRoute {
  id: string;
  fromId: string;
  toId: string;
  viaIds: string[];
  from: string;
  to: string;
  via: string;
  viaSource: string;
  roadTags: string[];
  departureTime: string;
  typeOfService: string;
  operator: string;
  serviceDays: string[];
  sourceTimetable: string;
  operatingDepot: string;
  depotSource: string;
  pdfPage?: number;
  sourceRefs: string[];
  android?: AndroidItinerary;
  matchedVia?: string;
}

interface AndroidItinerary {
  version: string;
  tripNumber: number;
  stops: { name: string; time: string }[];
}

export const snapshotId = snapshot.id;
export const places: Place[] = snapshot.places;
export const { placesById, resolvePlace, locationKey, canonicalPlaceName, placeName, placeIncludes,
  placeSuggestions, buildSearchUrl } = createPlaceLookup(places);

type PackedService = [string, string, string, string[], string, string, string, string[], string, string, string, number, string[], number, number?];
type PackedAndroidTrip = [number, [placeId: string, label: string, time: string][]];
const descriptions = snapshot.viaDescriptions as [string, string[]][];
const androidTrips: AndroidItinerary[] = (snapshot.androidTrips as PackedAndroidTrip[]).map(([tripNumber, stops]) => ({
  version: snapshot.androidSource.version,
  tripNumber,
  stops: stops.map(([id, label, time]) => ({ name: id ? placeName(id) : label, time })),
}));

// A single versioned snapshot supplies the app and future static page generation.
// Column tuples avoid shipping the same field names and display names 20,000 times.
export const busRoutes: BusRoute[] = (snapshot.services as PackedService[]).map(row => {
  const [id, fromId, toId, viaIds, departureTime, typeOfService, operator, serviceDays,
    sourceTimetable, operatingDepot, depotSource, pdfPage, sourceRefs, viaDescriptionId, androidTripIndex] = row;
  const [viaSource, roadTags] = descriptions?.[viaDescriptionId ?? 0] ?? ['', []];
  return { id, fromId, toId, viaIds, from: placeName(fromId), to: placeName(toId),
    via: [...viaIds.map(placeName), ...roadTags].join(' · '), viaSource, roadTags, departureTime, typeOfService, operator, serviceDays,
    sourceTimetable, operatingDepot, depotSource, sourceRefs, ...(pdfPage ? { pdfPage } : {}),
    ...(androidTripIndex === undefined ? {} : { android: androidTrips[androidTripIndex] }) };
});
