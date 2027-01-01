// A country pack is data. The core holds no country's rules: it asks the pack for the figure in force on a day.
// A company may improve on a figure that protects employees, and never go below it.

/** The entry in force on a day, or null. */
export function entry(pack, key, date) {
  const list = pack.figures[key]?.values;
  if (!list) return null;
  return list.filter((e) => e.from <= date).sort((a, b) => a.from.localeCompare(b.from)).pop() || null;
}
export const figure = (pack, key, date) => entry(pack, key, date)?.value ?? null;

/** What a company may change. `floor` names the pack figure that limits it; `min` means it may not go lower. */
export const CHANGEABLE = {
  'leave.earned': { words: 'Earned leave days a year', floor: (s) => `leave.${s}.earned`, kind: 'min', usual: 18 },
  'leave.sick': { words: 'Sick leave days a year', floor: (s) => `leave.${s}.sick`, kind: 'min', usual: 12 },
  'leave.casual': { words: 'Casual leave days a year', floor: (s) => `leave.${s}.casual`, kind: 'min', usual: 12 },
  'overtime.rate': { words: 'Overtime, times normal wages', floor: () => 'overtime.rate', kind: 'min' },
  'hours.week': { words: 'Working hours a week', floor: () => 'hours.week', kind: 'max' },
  'gratuity.days': { words: 'Gratuity days per year of service', floor: () => 'gratuity.days', kind: 'min' },
  'gratuity.minYears': { words: 'Years before gratuity', floor: () => 'gratuity.minYears', kind: 'max' },
  'bonus.rate': { words: 'Bonus rate, as a share', floor: () => 'bonus.rate', kind: 'min', top: () => 'bonus.maxRate' },
  'maternity.weeks': { words: 'Maternity leave weeks', floor: () => 'maternity.weeks', kind: 'min' },
  'paternity.weeks': { words: 'Paternity leave weeks', floor: () => 'paternity.weeks', kind: 'min' },
};

/** The legal limit for a setting in a state, or null where the pack has none. */
export function limit(pack, key, state, date) {
  const c = CHANGEABLE[key];
  return c ? figure(pack, c.floor(state), date) : null;
}

/** Why a company value cannot be set, or null. */
export function refuseOverride(pack, key, value, state, date) {
  const c = CHANGEABLE[key];
  if (!c) return 'That figure is set by law and cannot be changed.';
  if (!Number.isFinite(value) || value < 0) return 'Give a number.';
  const floor = limit(pack, key, state, date);
  if (floor === null) return null;
  if (c.kind === 'min' && value < floor) return `The law sets at least ${floor}.`;
  if (c.kind === 'max' && value > floor) return `The law allows at most ${floor}.`;
  const top = c.top && figure(pack, c.top(), date);
  if (top !== undefined && top !== null && top !== false && value > top) return `The law allows at most ${top}.`;
  return null;
}

/** The value the company actually uses: its own where it set one that is still within the law. */
export function effective(pack, policy, key, state, date) {
  const own = policy?.[key];
  if (own !== undefined && !refuseOverride(pack, key, own, state, date)) return own;
  const usual = CHANGEABLE[key]?.usual;
  const floor = limit(pack, key, state, date) ?? figure(pack, key, date);
  if (usual === undefined) return floor;
  return floor === null ? usual : Math.max(usual, floor);
}

const amount = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const OPTIONAL = new Set(['february', 'women']);
/** Whether a value has the shape of the built-in one. Slab tables must end with an open band. */
function fits(v, model) {
  if (model === null || typeof model === 'number') return v === null || amount(v);
  if (typeof model !== 'object') return typeof v === typeof model;
  if (Array.isArray(model)) {
    if (!Array.isArray(v) || !v.length) return false;
    if (Array.isArray(model[0])) return v.every((pair) => Array.isArray(pair) && pair.length === 2 && (pair[0] === null || amount(pair[0])) && amount(pair[1])) && v[v.length - 1][0] === null;
    return v.every((x) => fits(x, model[0]));
  }
  return Boolean(v) && typeof v === 'object' && Object.keys(model).every((k) => (OPTIONAL.has(k) && v[k] === undefined) || fits(v[k], model[k]));
}
/** Figures for one state may be missing: that state then has no such deduction or floor. */
const perState = (key) => /^(pt|lwf|leave|holidays)\./.test(key);

/** Why a file cannot be taken in as a country pack, or null. */
export function validatePack(pack, model) {
  if (!pack || pack.format !== 'ihcm-country-pack/1') return 'That is not a country pack.';
  if (!/^[A-Z]{2}$/.test(pack.country || '') || !pack.name || !pack.version || !pack.states || !pack.figures) return 'The pack is missing its country, name, version, states or figures.';
  for (const [key, f] of Object.entries(pack.figures)) {
    if (!f?.label || !Array.isArray(f.values) || !f.values.length) return `${key} has no values.`;
    for (const v of f.values) if (!/^\d{4}-\d{2}-\d{2}$/.test(v.from || '') || v.value === undefined || !v.source || !['confirmed', 'secondary', 'unconfirmed'].includes(v.checked)) return `${key} needs a start date, value, source and check mark.`;
  }
  for (const [key, known] of Object.entries(model?.figures || {})) {
    const given = pack.figures[key];
    if (!given) { if (!perState(key)) return `The pack lacks ${known.label.toLowerCase()}, which payroll needs.`; continue; }
    if (!given.values.every((v) => fits(v.value, known.values[known.values.length - 1].value))) return `${given.label} is not in the expected form.`;
  }
  return null;
}
