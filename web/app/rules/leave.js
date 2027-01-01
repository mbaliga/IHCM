import { add, diff, isWeekend, range, weekday } from './dates.js';

export const TYPES = { earned: { name: 'Earned', allot: 18, carry: true }, casual: { name: 'Casual', allot: 12 }, sick: { name: 'Sick', allot: 12 }, unpaid: { name: 'Unpaid', allot: 0 } };

export const holidayOn = (holidays, day) => holidays.find((h) => h.date === day && !h.optional);
export const isWorking = (holidays, day) => !isWeekend(day) && !holidayOn(holidays, day);

/** Working days a request takes off the balance. Weekends and fixed holidays cost nothing. */
export function daysTaken(holidays, { from, to, halfStart = false, halfEnd = false }) {
  if (!from || !to || to < from) return 0;
  const working = range(from, to).filter((d) => isWorking(holidays, d));
  let n = working.length;
  if (halfStart && working[0] === from) n -= 0.5;
  if (halfEnd && working[working.length - 1] === to && !(from === to && halfStart)) n -= 0.5;
  return n;
}

const LIVE = ['pending', 'approved'];
const leaveOf = (requests, personId) => requests.filter((r) => r.kind === 'leave' && r.personId === personId);

/** Earned, casual or sick: what is left, counting requests still waiting as spoken for. */
export function balance(state, personId, type) {
  const own = state.policy?.[`leave.${type}`];
  const open = (state.opening[personId]?.[type] ?? TYPES[type].allot) + (own === undefined ? 0 : own - TYPES[type].allot);
  const used = leaveOf(state.requests, personId).filter((r) => r.type === type && LIVE.includes(r.status)).reduce((s, r) => s + daysTaken(state.holidays, r), 0);
  const sold = type !== 'earned' ? 0 : state.requests.filter((r) => r.kind === 'encash' && r.personId === personId && LIVE.includes(r.status)).reduce((s, r) => s + Number(r.days), 0);
  return open - used - sold;
}

/** Why a request cannot be sent, or null. */
export function refusal(state, request) {
  if (!request.from || !request.to) return 'Pick the days first.';
  if (request.to < request.from) return 'The last day is before the first.';
  const n = daysTaken(state.holidays, request);
  if (n === 0) return 'Those days are already days off.';
  const clash = leaveOf(state.requests, request.personId).find((r) => r.id !== request.id && LIVE.includes(r.status) && r.from <= request.to && r.to >= request.from);
  if (clash) return 'You already have leave on one of those days.';
  if (request.type !== 'unpaid' && n > balance(state, request.personId, request.type)) return `That is ${n} days and you have ${balance(state, request.personId, request.type)}.`;
  return null;
}

/** Team mates who are away on any of the days. */
export function awayWith(state, personId, from, to) {
  const me = state.people.find((p) => p.id === personId);
  return state.people.filter((p) => p.id !== personId && p.team === me.team && leaveOf(state.requests, p.id).some((r) => LIVE.includes(r.status) && r.from <= to && r.to >= from));
}

/** The nearest working day that, taken off, joins the most days off in a row, with nobody else in the team away. */
export function bestBridge(state, personId, today, horizon = 90) {
  let best = null;
  for (let i = 1; i <= horizon; i++) {
    const day = add(today, i);
    if (!isWorking(state.holidays, day) || awayWith(state, personId, day, day).length) continue;
    let before = 0, after = 0;
    while (!isWorking(state.holidays, add(day, -before - 1))) before++;
    while (!isWorking(state.holidays, add(day, after + 1))) after++;
    const off = before + after + 1;
    if (off >= 4 && (!best || off > best.off)) best = { day, off };
  }
  return best;
}
export { diff, weekday };
