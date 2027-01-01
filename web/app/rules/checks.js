// What the company asks for at sign-in and clock-in, and the sites people clock in from. The judging is done by
// the shared security kit; this turns the company's choices into the kit's gates.
import { checkSites, defineGate } from '../../vendor/security-kit/index.js';

export const MOMENTS = { 'clock-in': 'clockIn', 'sign-in': 'signIn' };

const HEAD_OFFICE = { id: 'head-office', name: 'Head office', lat: 17.4435, lng: 78.3772, radiusM: 200, outside: 'flag' };

/** To start with, only the place is checked, and nothing is refused. */
export const defaultChecks = () => ({
  clockIn: { place: true, unlock: false, match: false },
  signIn: { unlock: false, match: false },
  sites: [{ ...HEAD_OFFICE }],
});

const fenced = (s) => ({ id: s.id, outside: s.outside, fence: { type: 'circle', lat: s.lat, lng: s.lng, radiusM: s.radiusM } });

/**
 * The kit's gate for a moment, or null when the company asks for nothing. Face and voice always come with the
 * phone unlock. At sign-in they are asked only of someone who has set one up, since nobody else could approve.
 */
export function gateFor(config, moment, { enrolled = true } = {}) {
  if (!Object.hasOwn(MOMENTS, moment)) throw new Error(`No security rule for "${moment}".`);
  const want = config[MOMENTS[moment]];
  const sites = config.sites.map(fenced);
  const require = [];
  if (want.place && sites.length) require.push('location');
  if (want.unlock || want.match) require.push('device');
  const oneOf = want.match && (enrolled || moment === 'clock-in') ? ['face', 'voice'] : [];
  if (!require.length && !oneOf.length) return null;
  return defineGate({ require, oneOf, sites: require.includes('location') ? sites : undefined, fallback: moment === 'clock-in' ? 'approval' : null });
}

/** The company's choices after one switch. */
export function withCheck(config, moment, key, on) {
  const key0 = MOMENTS[moment];
  const next = { ...config[key0], [key]: Boolean(on) };
  if (key === 'match' && on) next.unlock = true;
  if (key === 'unlock' && !on) next.match = false;
  return { ...config, [key0]: next };
}

export function siteProblem(site, others = []) {
  if (!site.name?.trim()) return 'Give the site a name.';
  if (others.some((s) => s.name.toLowerCase() === site.name.trim().toLowerCase())) return 'There is a site with that name.';
  if (!(Math.abs(site.lat) <= 90) || !(Math.abs(site.lng) <= 180)) return 'Give the latitude and longitude as numbers.';
  if (!(site.radiusM >= 25 && site.radiusM <= 5000)) return 'The radius is 25 to 5,000 metres.';
  try { checkSites([fenced({ ...site, id: 'new' })]); } catch { return 'That is not a place.'; }
  return null;
}

/** What a flagged clock-in or out says about where the person was. */
export function flagWords(flags = []) {
  const has = (...any) => any.some((f) => flags.includes(f));
  if (has('MOCK_LOCATION')) return 'Marked: the phone reported a pretend location.';
  if (has('OUTSIDE_FENCE')) return 'Marked as outside the site.';
  if (has('DENIED', 'TIMEOUT', 'UNSUPPORTED', 'UNAVAILABLE', 'NO_LOCATION')) return 'Saved without a location.';
  if (has('INACCURATE', 'STALE')) return 'Marked: the location was too rough to place you.';
  if (has('IMPOSSIBLE_TRAVEL', 'CLOCK_SKEW')) return 'Marked for a second look.';
  return '';
}
