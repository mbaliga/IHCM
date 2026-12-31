// Check-in rules, the same as presence-core in Shared-Libraries-asoc. A flagged check-in is accepted and flagged.
const EARTH_M = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;
export function distanceM(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}
/** Inside the circle, or within the fix's accuracy (at most 100 m) of it. */
export const isInside = (fence, fix) => distanceM(fence, fix) <= fence.radiusM + Math.min(100, Math.max(0, fix.accuracyM || 0));
