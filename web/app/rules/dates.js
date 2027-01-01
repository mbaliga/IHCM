// Calendar dates as 'YYYY-MM-DD' strings, worked in UTC so that no time zone can move a day.
export const DAY = 864e5;
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const parse = (iso) => new Date(`${iso}T00:00:00Z`);
export const iso = (d) => d.toISOString().slice(0, 10);
export const add = (day, n) => iso(new Date(parse(day).getTime() + n * DAY));
export const diff = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
export const weekday = (day) => parse(day).getUTCDay();
export const isWeekend = (day) => weekday(day) === 0 || weekday(day) === 6;
export const short = (day) => `${parse(day).getUTCDate()} ${MON[parse(day).getUTCMonth()]}`;
export const long = (day) => `${parse(day).getUTCDate()} ${MONTHS[parse(day).getUTCMonth()]} ${parse(day).getUTCFullYear()}`;
export const range = (a, b) => { const out = []; for (let d = a; d <= b; d = add(d, 1)) out.push(d); return out; };
export const span = (a, b) => (a === b ? short(a) : `${short(a)} to ${short(b)}`);
export const monthStart = (day) => `${day.slice(0, 7)}-01`;
export const addMonths = (day, n) => { const d = parse(monthStart(day)); d.setUTCMonth(d.getUTCMonth() + n); return iso(d); };
/** The Sunday on or before the first of the month, so that a month draws as whole weeks. */
export const gridStart = (day) => add(monthStart(day), -weekday(monthStart(day)));
export const isoWeek = (day) => { const t = parse(add(day, 4 - (weekday(day) || 7))); const y = Date.UTC(t.getUTCFullYear(), 0, 1); return Math.ceil(((t - y) / DAY + 1) / 7); };
export const todayLocal = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
export const clock = (now = new Date()) => `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
export const hours = (t) => { const [h, m] = t.split(':').map(Number); return h + m / 60; };
