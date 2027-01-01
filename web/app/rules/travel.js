// Trip estimates against the company's limits. The fares are made up: a booking service is not connected.
import { diff } from './dates.js';

export const CITIES = { Pune: { fare: 4350, hotel: 4200, cab: 1200 }, Bengaluru: { fare: 3900, hotel: 4800, cab: 1100 }, Delhi: { fare: 7100, hotel: 5600, cab: 1300 }, Chennai: { fare: 3600, hotel: 4000, cab: 900 }, Mumbai: { fare: 4700, hotel: 6200, cab: 1500 } };
export const POLICY = { fareEachWay: 5000, hotelNight: 5500, perDay: 1200, trip: 20000 };

export function estimate(city, from, to) {
  const c = CITIES[city];
  if (!c || !from || !to || to < from) return null;
  const nights = diff(from, to);
  const parts = { flights: c.fare * 2, hotel: c.hotel * nights, perDiem: POLICY.perDay * (nights + 1), cabs: c.cab };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  const over = [];
  if (c.fare > POLICY.fareEachWay) over.push(`Fare is ₹${(c.fare - POLICY.fareEachWay).toLocaleString('en-IN')} over the limit each way.`);
  if (nights && c.hotel > POLICY.hotelNight) over.push(`Hotel is ₹${(c.hotel - POLICY.hotelNight).toLocaleString('en-IN')} a night over the limit.`);
  if (total > POLICY.trip) over.push(`Trip is ₹${(total - POLICY.trip).toLocaleString('en-IN')} over the trip limit.`);
  return { parts, total, nights, over };
}
