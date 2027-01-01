// Company reports, and the country pack with what the company changes on top of it.
import { T, row, status, toggle } from '../kit.js';
import { long } from '../rules/dates.js';
import { TYPES, daysTaken } from '../rules/leave.js';
import { CHANGEABLE, entry, limit, effective } from '../rules/pack.js';
import { packOf, CLAIMS } from '../hr/pay.js';
import { money, value, input, card, section, note, figures, lines, actions, copy, csv, chooseFile } from './common.js';
import { monthName } from './pay.js';

export const reports = {
  id: 'reports', title: 'Reports', line: 'Headcount, leave, pay cost and expenses',
  shows: (store) => store.can('reports.see'),
  view(ctx) {
    const { state, today } = ctx.store;
    const year = today.slice(0, 4);
    const here = state.people.filter((p) => p.joined <= today && (!p.leaveOn || p.leaveOn >= today));
    const joining = state.people.filter((p) => p.joined > today);
    const leaving = state.people.filter((p) => p.leaveOn && p.leaveOn >= today);
    const by = (list, key) => Object.entries(list.reduce((m, x) => ({ ...m, [x[key]]: (m[x[key]] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
    const taken = ['earned', 'casual', 'sick', 'unpaid'].map((t) => [TYPES[t].name, String(state.requests.filter((r) => r.kind === 'leave' && r.type === t && r.status === 'approved' && r.from.startsWith(year)).reduce((s, r) => s + daysTaken(state.holidays, r), 0))]);
    const last = [...state.payRuns].reverse().find((r) => r.status === 'paid');
    const cost = last ? Object.values(last.slips).reduce((s, x) => s + x.employerCost, 0) : 0;
    const spent = Object.keys(CLAIMS).map((k) => [CLAIMS[k].name, state.expenses.filter((e) => e.category === k && ['approved', 'paid'].includes(e.status)).reduce((s, e) => s + e.amount, 0)]).filter(([, v]) => v);
    const waiting = state.requests.filter((r) => r.status === 'pending').length + state.trips.filter((t) => t.status === 'pending').length + state.expenses.filter((e) => e.status === 'pending').length;
    const directory = () => csv([['Code', 'Name', 'Title', 'Team', 'Manager', 'Joined', 'Last day'], ...state.people.map((p) => [p.code, p.name, p.title, p.team, ctx.store.person(p.managerId)?.name || '', p.joined, p.leaveOn || ''])]);
    return {
      title: 'Reports', sub: `As of ${long(today)}`,
      main: (w) => {
        const two = w > 700, half = two ? (w - 24) / 2 : w;
        return [
          figures(w, [[String(here.length), 'People now'], [String(joining.length), 'Joining'], [String(leaving.length), 'Leaving'], [String(waiting), 'Waiting approvals']]),
          row({ width: w, gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' },
            section('By team', half, lines(half, by(here, 'team').map(([k, n]) => [k, String(n)]))),
            section(`Leave days approved in ${year}`, half, lines(half, taken)),
            last && ctx.store.can('pay.run') ? section(`Pay cost, ${monthName(last.month)}`, half, lines(half, [['Cost to company', cost], ['People paid', String(Object.keys(last.slips).length)]])) : null,
            spent.length ? section('Expenses approved or paid', half, lines(half, spent)) : null),
          actions(w, ['Copy people list', () => copy(ctx, directory(), 'List copied.'), false, 180]),
        ];
      },
    };
  },
};

const SHOWN = ['tax.new.slabs', 'tax.new.standardDeduction', 'tax.new.rebate', 'pf.employeeRate', 'pf.ceiling', 'esi.employeeRate', 'esi.employerRate', 'esi.limit', 'pt.TS', 'lwf.TS', 'gratuity.ceiling', 'bonus.eligibility', 'bonus.calcCeiling', 'hours.week', 'overtime.rate', 'leave.TS.earned', 'maternity.weeks', 'holidays.TS.min'];
const CHECKED = { confirmed: ['ok', 'Read on an official page'], secondary: ['wait', 'From secondary sources'], unconfirmed: ['needs', 'Not confirmed'] };
function say(key, v) {
  if (key.endsWith('slabs') && Array.isArray(v)) return v.map(([upTo, r]) => `${upTo ? `to ${money(upTo)}` : 'above'} ${Math.round(r * 100)}%`).join(', ');
  if (key.endsWith('rebate')) return `No tax up to ${money(v.limit)} of taxable income`;
  if (key.startsWith('pt.')) return v.slabs.map(([upTo, a]) => `${upTo ? `to ${money(upTo)}` : 'above'} ${money(a)}`).join(', ');
  if (key.startsWith('lwf.')) return `${money(v.employee)} from a person, ${money(v.employer)} from the company`;
  if (/Rate|cess|bonus\.rate/.test(key) && v < 1) return `${+(v * 100).toFixed(2)}%`;
  if (/ceiling|limit|eligibility|Deduction|Ceiling/.test(key)) return money(v);
  return String(v);
}
const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

export const country = {
  id: 'country', title: 'Country rules', line: 'Tax and labour figures, and your own on top',
  shows: (store) => store.can('setup.manage'),
  view(ctx, sub) {
    const { state, today } = ctx.store;
    const pack = packOf(state);
    const tabs = [['country', 'Your rules'], ['country/figures', 'Figures'], ['country/holidays', 'Holidays'], ['country/pack', 'Pack']];
    const head = { title: `${pack.name} rules`, sub: `Pack ${pack.version}, as of ${long(pack.asOf)}`, tabs };
    if (sub === 'figures') return { ...head, main: (w) => [status('needs', pack.notice, 13), ...SHOWN.map((key) => {
      const e = entry(pack, key, today);
      return e ? card(w, { title: pack.figures[key].label, sub: `${say(key, e.value)}. From ${long(e.from)}, ${host(e.source)}.${e.note ? ` ${e.note}` : ''}`, below: status(CHECKED[e.checked][0], CHECKED[e.checked][1], 12) }) : null;
    })] };
    if (sub === 'holidays') {
      const coming = state.holidays.filter((h) => h.date >= today).slice(0, 16);
      return { ...head, main: (w) => coming.map((h) => card(w, { title: h.name, sub: `${long(h.date)}${h.optional ? ', optional' : ''}`, right: actions(100, ['Remove', () => ctx.act(ctx.store.removeHoliday(h.date), 'Removed.'), false, 100]) })),
        form: { title: 'New holiday', open: 'Add a holiday', body: (w) => [input(ctx, 'Day', 'date', w, { type: 'date' }), input(ctx, 'Name', 'name', w), toggle('People choose whether to take it', Boolean(value(ctx, 'optional', false)), () => ctx.form({ optional: !value(ctx, 'optional', false) }), { w })],
          submit: ['Add holiday', () => ctx.act(ctx.store.addHoliday({ date: value(ctx, 'date'), name: value(ctx, 'name'), optional: value(ctx, 'optional', false) }), 'Added.', 'country/holidays')] } };
    }
    if (sub === 'pack') return { ...head, main: (w) => [
      note('A country pack is a file of figures with their dates and sources. Taking one in replaces the built-in figures. Your own rules stay where the new law still allows them.', w),
      status(state.importedPack ? 'wait' : 'ok', state.importedPack ? 'Using a pack you took in.' : 'Using the built-in pack.', 13.5),
      actions(w, ['Take in a pack', () => chooseFile('application/json,.json', true, (words) => ctx.act(ctx.store.importPack(words), 'Pack taken in.')), true, 180],
        ['Copy this pack', () => copy(ctx, JSON.stringify(pack, null, 1), 'Pack copied.'), false, 160],
        state.importedPack ? ['Use built-in', () => ctx.act(ctx.store.dropPack(), 'Using the built-in pack.'), false, 140] : null),
    ] };
    return { ...head, main: (w) => [
      note('Change what your company gives. Anything below what the law sets is refused. Tax rates cannot be changed.', w),
      ...Object.entries(CHANGEABLE).map(([key, c]) => {
        const floor = limit(pack, key, 'TS', today);
        const now = effective(pack, state.policy, key, 'TS', today);
        const own = state.policy[key] !== undefined;
        return card(w, { title: c.words, sub: `${floor === null ? '' : `Law: ${c.kind === 'min' ? 'at least' : 'at most'} ${floor}. `}${own ? 'Your rule' : 'Now'}: ${now}.`,
          below: row({ width: w - 32, gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }, input(ctx, null, `v-${key}`, 130, { type: 'number', fallback: state.policy[key] ?? '', placeholder: String(now) }),
            actions(own ? 220 : 100, ['Set', () => { const r = ctx.store.setPolicy(key, value(ctx, `v-${key}`, state.policy[key] ?? '')); ctx.act(r, 'Saved.'); }, false, 100], own ? ['Reset', () => { ctx.ui.form = {}; ctx.act(ctx.store.setPolicy(key, null), 'Back to the usual.'); }, false, 100] : null)) });
      }),
      section('Registrations', w,
        toggle('Provident fund', state.statutory.pfOn, () => ctx.act(ctx.store.setStatutory('pfOn', !state.statutory.pfOn)), { w: Math.min(w, 420) }),
        toggle('State insurance', state.statutory.esiOn, () => ctx.act(ctx.store.setStatutory('esiOn', !state.statutory.esiOn)), { w: Math.min(w, 420) }),
        toggle('Provident fund on full wages, above the ceiling', state.statutory.pfOnFull, () => ctx.act(ctx.store.setStatutory('pfOnFull', !state.statutory.pfOnFull)), { w: Math.min(w, 420) })),
    ] };
  },
};
