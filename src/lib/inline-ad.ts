import type { BusRoute } from './timetable';

// Return the count of departures before the slot, or null for no inline slot.
export function inlineAdAfter(services: readonly Pick<BusRoute, 'departureTime'>[]): number | null {
  if (services.length < 6) return null;
  const time = services[4].departureTime;
  let count = 5;
  while (count < services.length && services[count].departureTime === time) count++;
  return count < services.length ? count : null;
}
