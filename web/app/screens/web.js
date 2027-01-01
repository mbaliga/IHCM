// The web layout, on a 1440 wide canvas that scales to the window.
import { T, h, row, col, gap, grow, text, deco, medium, label, mark, status, buttons, button, stacked, field, toggle, who, panel, insight, svg, bar, rule, boxPath, tap } from '../kit.js';
import { add, clock, hours, long, short, span, range, weekday, WEEKDAYS, monthStart, parse } from '../rules/dates.js';
import { TYPES, balance, daysTaken, refusal, bestBridge, isWorking, awayWith } from '../rules/leave.js';
import { PERMISSIONS } from '../rules/access.js';
import { broken } from '../rules/audit.js';
import { CITIES, POLICY, estimate } from '../rules/travel.js';
import { KINDS as LETTERS } from '../rules/letters.js';
import * as p from './parts.js';
import { MODULES, moduleFor, moduleNeeds, viewOf, wideBody, moreGrid, everything } from './modules.js';
import { security } from '../security.js';

const W = 1440, IN = 1344;
const SECTIONS = { today: 'Today', leave: 'Leave', travel: 'Travel', calendar: 'Calendar', pay: 'Pay', expenses: 'Expenses', people: 'People', letters: 'Letters', more: 'More' };

export const sections = () => Object.keys(SECTIONS);

function nav(ctx, tab) {
  const me = ctx.store.viewer();
  return row({ width: IN, height: 92, alignItems: 'center', gap: 28, flexShrink: 0 },
    col({ gap: 3, width: 130 }, ctx.store.state.company.logo ? h('img', { src: ctx.store.state.company.logo, style: { height: 30, width: 120, objectFit: 'contain', objectPosition: 'left' } }) : deco('IHCM', 26), text(ctx.store.state.company.name, 11.5, T.ink3)),
    row({ gap: 22, alignItems: 'center', paddingTop: 6 }, ...sections(ctx).map((k) => {
      const on = k === tab;
      const node = col({ alignItems: 'center', gap: 5 }, text(SECTIONS[k], 15, on ? T.accentInk : T.ink2, { fontWeight: on ? 700 : 500, lineHeight: 1.1 }), h('div', { style: { height: 2, width: '100%', backgroundColor: on ? T.accentInk : 'transparent' } }));
      node.props.pressed = on;
      return tap(() => ctx.open(k), node, SECTIONS[k]);
    })),
    grow(),
    tap(() => ctx.open('me'), row({ alignItems: 'center', gap: 10 }, who(me.initials, 40, me.name), col({ gap: 1 }, medium(me.name, 13), text(me.title, 11.5, T.ink3))), `Signed in as ${me.name}. Change`));
}
const page = (ctx, tab, ...body) => col({ width: W, minHeight: 900, backgroundColor: T.ground, padding: '0 48px 48px', alignItems: 'stretch' }, nav(ctx, tab), col({ width: IN, paddingTop: 14 }, ...body));
const head = (title, sub, right) => row({ width: IN, alignItems: 'flex-end', justifyContent: 'space-between', paddingBottom: 22 },
  col({ gap: 6 }, deco(title, 40), sub ? text(sub, 14, T.ink3) : null), right || null);

/* ---------------- today ---------------- */
function needs(ctx) {
  const { state, today, viewer, can } = ctx.store;
  const me = viewer();
  const out = [];
  for (const d of p.openDays(state, me.id, today)) out.push(['needs', `${short(d.date)} has no clock out`, 'Give the time you left.', 'Fix', () => ctx.open('apply/regularise', { day: d.date })]);
  const w = p.waiting(ctx);
  for (const r of w.requests) out.push(['needs', `${ctx.store.person(r.personId).name}: ${p.REQUEST[r.kind].toLowerCase()}`, p.describe(state, r), 'Review', () => ctx.open('leave')]);
  for (const t of w.trips) out.push(['needs', `${ctx.store.person(t.personId).name}: trip to ${t.city}`, span(t.from, t.to), 'Review', () => ctx.open('travel')]);
  if (can('letters.issue')) for (const l of state.letters.filter((l) => l.status === 'asked' && l.personId !== me.id)) out.push(['needs', `${ctx.store.person(l.personId).name}: ${l.title.toLowerCase()}`, 'Drafted from the record.', 'Open', () => ctx.open('letters', { letter: l.id })]);
  for (const [id, j] of Object.entries(state.journeys)) if (id === me.id) { const n = j.tasks.filter((t) => !t[2] && t[1] === me.name.split(' ')[0]).length; if (n) out.push(['wait', `${n} steps are yours`, j.kind === 'joining' ? 'Before and after your first day.' : 'Before your last day.', 'Open', () => ctx.open('joining')]); }
  for (const l of state.letters.filter((l) => l.personId === me.id && l.status === 'signed')) out.push(['ok', `${l.title} is signed`, 'Ready to print.', 'Get', () => ctx.open('letters', { letter: l.id })]);
  return [...out, ...moduleNeeds(ctx)];
}
export function clockState(ctx) {
  const { state, today, viewer } = ctx.store;
  const punch = state.punches.find((x) => x.personId === viewer().id && x.date === today);
  const words = !punch ? 'You have not clocked in.' : punch.out ? `Done for today: ${punch.in} to ${punch.out}.` : `Clocked in at ${punch.in}.`;
  const flag = punch?.flags.includes('OUTSIDE_FENCE') ? ' Marked as outside the office.' : punch?.flags.includes('NO_LOCATION') ? ' Saved without a location.' : '';
  return { punch, words: words + flag, action: !punch ? 'Clock in' : punch.out ? null : 'Clock out' };
}
export const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

function today(ctx) {
  const { state, today: day, viewer } = ctx.store;
  const me = viewer();
  const c = clockState(ctx);
  const list = needs(ctx).slice(0, 5);
  const bridge = bestBridge(state, me.id, day);
  return page(ctx, 'today',
    row({ width: IN, justifyContent: 'space-between', alignItems: 'center' },
      col({ gap: 6 }, deco(`${greeting()}, ${me.name.split(' ')[0]}`, 52), text(`${WEEKDAYS[weekday(day)]}, ${long(day)}. ${c.words}`, 14.5, T.ink2)),
      row({ gap: 14, alignItems: 'center' },
        col({ alignItems: 'flex-end', gap: 2 }, deco(clock(), 34), text(`Shift starts ${state.shift.from}`, 12, T.ink3)),
        c.action ? stacked(c.action, () => ctx.punch(), { w: 148, hh: 84, icon: 'in' }) : status('ok', 'Done for today', 14))),
    gap(0, 14),
    p.dayRuler(ctx, IN, { punch: c.punch, now: hours(clock()) }),
    gap(0, 16),
    row({ gap: 24, width: IN },
      col({ width: 396, gap: 10 }, label('Needs you'),
        ...(list.length ? list.map(([kind, title, why, word, run]) => row({ width: 396, alignItems: 'center', gap: 12, height: 62 }, mark(kind, 15), col({ gap: 2, width: 269 }, medium(title, 14.5, T.ink, { whiteSpace: 'nowrap', overflow: 'hidden' }), text(why, 12, T.ink3)), button(word, run, { w: 100, hh: 36, size: 13, forward: kind !== 'ok' }))) : [status('ok', 'Nothing is waiting for you.', 14)])),
      rule(300),
      col({ width: 390, gap: 10 }, label('Your time off'),
        row({ gap: 20 }, p.figure(ctx, 'earned', 118), p.figure(ctx, 'casual', 118), p.figure(ctx, 'sick', 118)),
        gap(0, 4),
        bridge ? row({ gap: 10, alignItems: 'flex-start' }, h('div', { style: { paddingTop: 3 } }, mark('local', 13)), text(`Take ${short(bridge.day)} and you get ${bridge.off} days off. Nobody else in ${me.team} is away.`, 13.5, T.ink, { width: 360 })) : null,
        buttons([{ label: 'Calendar', run: () => ctx.open('calendar') }, { label: 'Plan it', forward: true, run: () => ctx.open('apply/leave', bridge ? { from: bridge.day, to: bridge.day, type: 'casual', month: monthStart(bridge.day) } : {}) }], { w: 260, hh: 38, size: 13 })),
      rule(300),
      col({ width: 450, gap: 10 }, label('Your team, next weeks'), p.teamStrip(ctx, 450))),
    gap(0, 18), label('Apply for'), gap(0, 8),
    p.applyTiles(ctx, IN, { wide: true }));
}

/* ---------------- applying ---------------- */
function applyShell(ctx, save, ...panes) {
  return col({ width: W, minHeight: 900, backgroundColor: T.ground },
    row({ width: W, height: 92, alignItems: 'center', justifyContent: 'space-between', padding: '0 8px 0 40px', borderBottom: `1.4px solid ${T.line}`, flexShrink: 0 },
      tap(() => ctx.open('today'), row({ gap: 14, alignItems: 'center' }, svg(16, 16, `<path d="M2 2l12 12M14 2L2 14" stroke="${T.ink}" stroke-width="2"/>`), deco('Application', 28)), 'Close'),
      row({ gap: 26, alignItems: 'center' },
        tap(() => ctx.open('apply'), col({ width: 76, alignItems: 'center', gap: 6 }, svg(18, 18, `<path d="M3 3l12 12M15 3L3 15" stroke="${T.ink2}" stroke-width="1.7"/>`), text('Discard', 12.5, T.ink2)), 'Discard'),
        save ? stacked(save[0], save[1]) : gap(104, 72))),
    row({ width: W, flexGrow: 1, alignItems: 'stretch' }, ...panes));
}
const pane = (width, tinted, last, ...c) => col({ width, padding: '24px 40px 32px', gap: 12, backgroundColor: tinted ? T.pane : T.ground, borderRight: last ? 'none' : `1.4px solid ${T.line}`, flexShrink: 0 }, ...c);
const policy = (items) => col({ gap: 14 }, medium('Policy', 14.5), ...items.map(([q, a]) => col({ gap: 3, width: 390 }, medium(q, 12.5), text(a, 12.5, T.ink3))));
const approver = (ctx) => { const me = ctx.store.viewer(); const m = ctx.store.person(me.managerId || me.id); return col({ gap: 10 }, medium('Goes to', 14.5), row({ gap: 12, alignItems: 'center' }, who(m.initials, 36, m.name), medium(me.managerId ? m.name : 'Nobody is above you to decide this', 14))); };
const blank = (words) => col({ width: 380, alignItems: 'center', paddingTop: 160, gap: 0 }, text(words, 17, T.ink2, { textAlign: 'center', width: 360, justifyContent: 'center' }));
const reason = (ctx, w, options) => field('Reason', { key: 'reason', type: 'select', value: ctx.ui.form.reason || '', options: [['', 'Pick a reason'], ...options.map((o) => [o, o])], set: (v) => ctx.form({ reason: v }) }, { w });
const message = (ctx, w) => field('Message', { key: 'message', value: ctx.ui.form.message || '', placeholder: 'Add a message', set: (v) => ctx.type({ message: v }) }, { w });

function applyStart(ctx) {
  const me = ctx.store.viewer();
  return applyShell(ctx, null,
    pane(480, true, false, text('Applying for', 14, T.ink2), row({ gap: 12, alignItems: 'center' }, who(me.initials, 40, me.name), col({ gap: 1 }, text('Myself', 11.5, T.ink3), medium(me.name, 14.5))), gap(0, 4), p.applyTiles(ctx, 400, { columns: 2, hh: 164, size: 116 })),
    pane(960, false, true, row({ width: 880, justifyContent: 'center' }, blank('Pick a type on the left and its form opens here'))));
}

export function leaveForm(ctx) {
  const me = ctx.store.viewer().id;
  const f = ctx.ui.form;
  const request = { personId: me, type: f.type || 'casual', from: f.from, to: f.to || f.from, halfStart: Boolean(f.halfStart), halfEnd: Boolean(f.halfEnd), reason: f.reason || '', message: f.message || '' };
  const n = daysTaken(ctx.store.state.holidays, request);
  const why = refusal(ctx.store.state, request);
  const summary = why || (request.type === 'unpaid' ? `${n} working days without pay.` : `${n} working ${n === 1 ? 'day' : 'days'}, leaving ${balance(ctx.store.state, me, request.type) - n} of your ${TYPES[request.type].name.toLowerCase()} leave.`);
  const send = () => ctx.act(ctx.store.applyLeave(request), 'Sent for approval.', 'leave');
  const pick = (d) => (!f.from || (f.to && f.to !== f.from) || d < f.from ? ctx.form({ from: d, to: d }) : ctx.form({ to: d }));
  return { request, why, summary, send, pick };
}
export const typeChooser = (ctx, w, current) => buttons(['casual', 'earned', 'sick', 'unpaid'].map((t) => ({ label: TYPES[t].name, on: current === t, run: () => ctx.form({ type: t }) })), { w, hh: 44, size: 13 });

function applyLeave(ctx) {
  const me = ctx.store.viewer().id;
  const { state } = ctx.store;
  const f = ctx.ui.form;
  const form = leaveForm(ctx);
  const type = form.request.type;
  const left = balance(state, me, type);
  const to = f.to || f.from;
  const away = f.from ? awayWith(state, me, f.from, to) : [];
  return applyShell(ctx, ['Save', form.send],
    pane(480, true, false,
      row({ width: 400, justifyContent: 'space-between', alignItems: 'flex-end' }, deco(`${TYPES[type].name} leave`, 24), deco(type === 'unpaid' ? '0' : left, 38, T.accentInk)),
      type === 'unpaid' ? null : bar(left / TYPES[type].allot, 400, 8, T.accent),
      row({ width: 400, justifyContent: 'space-between' }, text('Annual allotment', 13.5, T.ink2), deco(TYPES[type].allot, 22)),
      gap(0, 8), policy([['What counts', 'Weekends and company holidays are never taken off your balance.'], ['Half days', 'On the first or the last day.'], ['Who approves', 'Your manager.'], ['Leave year', '1 April to 31 March.']])),
    pane(476, false, false, p.monthHead(ctx, 396), p.monthGrid(ctx, { month: ctx.ui.month, w: 396, weeks: 6, picked: [f.from, to], between: f.from ? range(f.from, to) : [], dayMarks: p.marks(ctx, me), pick: form.pick }), p.legend([['holiday', 'Holiday'], ['leave', 'Leave'], ['pending', 'Pending'], ['absent', 'No clock out']])),
    pane(484, false, true,
      approver(ctx), typeChooser(ctx, 400, type),
      row({ gap: 10 }, field('From', { key: 'from', type: 'date', value: f.from || '', set: (v) => ctx.form({ from: v, to: f.to && f.to >= v ? f.to : v, month: v ? monthStart(v) : ctx.ui.month }) }, { w: 195 }), field('To', { key: 'to', type: 'date', value: to || '', set: (v) => ctx.form({ to: v }) }, { w: 195 })),
      toggle('Start with the second half', f.halfStart, () => ctx.form({ halfStart: !f.halfStart }), { w: 400, hh: 42 }),
      toggle('End with the first half', f.halfEnd, () => ctx.form({ halfEnd: !f.halfEnd }), { w: 400, hh: 42 }),
      reason(ctx, 400, ['Family', 'Travel', 'Health', 'Personal']), message(ctx, 400),
      text(form.summary, 14, form.why && f.from ? T.signalInk : T.ink, { width: 400 }),
      away.length ? status('cloud', `Also away: ${away.map((a) => a.name.split(' ')[0]).join(', ')}.`) : f.from ? status('local', 'Nobody else in your team is away.') : null));
}

export function attendanceForm(ctx, kind) {
  const f = ctx.ui.form;
  const day = f.day || p.openDays(ctx.store.state, ctx.store.viewer().id, ctx.store.today)[0]?.date || add(ctx.store.today, -1);
  const request = { date: day, from: f.start || ctx.store.state.shift.from, to: kind === 'regularise' ? f.end || '18:30' : undefined, place: f.place || 'office', reason: f.reason || '', message: f.message || '' };
  return { day, request, send: () => ctx.act(ctx.store.apply(kind, request), 'Sent for approval.', 'leave') };
}
function applyAttendance(ctx, kind) {
  const me = ctx.store.viewer().id;
  const form = attendanceForm(ctx, kind);
  const mine = ctx.store.state.requests.filter((r) => r.personId === me && r.kind === kind);
  return applyShell(ctx, ['Save', form.send],
    pane(480, true, false,
      deco(kind === 'regularise' ? 'Attendance regularisation' : 'Clock in request', 24),
      text(`${mine.length} sent, ${mine.filter((r) => r.status === 'pending').length} waiting`, 12, T.ink3),
      buttons([{ label: 'Regularise', on: kind === 'regularise', run: () => ctx.open('apply/regularise') }, { label: 'Clock in', on: kind === 'clockin', run: () => ctx.open('apply/clockin') }], { w: 260, hh: 38, size: 13 }),
      gap(0, 8), policy([['What this is for', kind === 'regularise' ? 'Correct the hours of a day that has passed.' : 'Add a clock in that was missed.'], ['How far back', 'Up to 30 days.'], ['Who approves', 'Your manager.']])),
    pane(476, false, false, p.monthHead(ctx, 396), p.monthGrid(ctx, { month: ctx.ui.month, w: 396, weeks: 6, picked: [form.day], dayMarks: p.marks(ctx, me), pick: (d) => ctx.form({ day: d }) }), p.legend([['holiday', 'Holiday'], ['leave', 'Leave'], ['pending', 'Pending'], ['absent', 'No clock out']])),
    pane(484, false, true,
      approver(ctx), medium(long(form.day), 15),
      text('Where were you', 13, T.ink2), buttons([{ label: 'Home', on: form.request.place === 'home', run: () => ctx.form({ place: 'home' }) }, { label: 'Office', on: form.request.place === 'office', run: () => ctx.form({ place: 'office' }) }], { w: 220, hh: 40, size: 13 }),
      row({ gap: 10 }, field(kind === 'regularise' ? 'Start' : 'Clock in time', { key: 'start', type: 'time', value: form.request.from, set: (v) => ctx.form({ start: v }) }, { w: 195 }), kind === 'regularise' ? field('End', { key: 'end', type: 'time', value: form.request.to, set: (v) => ctx.form({ end: v }) }, { w: 195 }) : null),
      reason(ctx, 400, ['Forgot to clock', 'Phone was off', 'Worked elsewhere']), message(ctx, 400)));
}

export function holidayList(ctx, w) {
  const { state, today } = ctx.store;
  const list = state.holidays.filter((x) => x.optional && x.date >= today).slice(0, 6);
  return col({ width: w, gap: 6 }, ...list.map((x) => {
    const on = ctx.ui.form.day === x.date;
    const node = row({ width: w, height: 50, alignItems: 'center', gap: 14, padding: '0 14px', borderRadius: 4, backgroundColor: on ? T.washFocus : T.pane },
      h('div', { style: { width: 15, height: 15, borderRadius: 2, border: `1.4px solid ${on ? T.go : T.edge}`, backgroundColor: on ? T.go : 'transparent' } }),
      deco(short(x.date), 18, T.ink, { width: 70 }), text(WEEKDAYS[weekday(x.date)], 12.5, T.ink2, { width: 92 }), medium(x.name, 13));
    node.props.pressed = on;
    return tap(() => ctx.form({ day: x.date }), node, x.name);
  }));
}
export const sendHoliday = (ctx) => () => ctx.act(ctx.store.apply('holiday', { date: ctx.ui.form.day }), 'Sent for approval.', 'leave');
export const overtimeForm = (ctx) => { const f = ctx.ui.form; const request = { date: f.day || ctx.store.today, hours: Number(f.hours || 2), message: f.message || '' }; return { request, send: () => ctx.act(ctx.store.apply('overtime', request), 'Sent for approval.', 'leave') }; };
export const encashForm = (ctx) => { const days = Number(ctx.ui.form.days || 1); return { days, send: () => ctx.act(ctx.store.apply('encash', { days, message: ctx.ui.form.message || '' }), 'Sent for approval.', 'leave') }; };

function applySimple(ctx, kind) {
  const holder = (title, note, save, ...fields) => applyShell(ctx, ['Save', save],
    pane(480, true, false, deco(title, 24), text(note, 13, T.ink2, { width: 400 })),
    pane(960, false, true, approver(ctx), ...fields));
  if (kind === 'holiday') return holder('Optional holiday', 'You may take two of these a year. No leave is deducted.', sendHoliday(ctx), holidayList(ctx, 520));
  if (kind === 'overtime') { const o = overtimeForm(ctx); return holder('Planned overtime', 'Ask before the day. Between 1 and 8 hours.', o.send, field('Day', { key: 'day', type: 'date', value: o.request.date, min: ctx.store.today, set: (v) => ctx.form({ day: v }) }, { w: 400 }), field('Hours', { key: 'hours', type: 'number', value: o.request.hours, min: 1, max: 8, set: (v) => ctx.form({ hours: v }) }, { w: 400 }), message(ctx, 400)); }
  const e = encashForm(ctx);
  return holder('Leave encashment', `You have ${balance(ctx.store.state, ctx.store.viewer().id, 'earned')} earned days. Encashed days are paid with salary.`, e.send, field('Days', { key: 'days', type: 'number', value: e.days, min: 1, set: (v) => ctx.form({ days: v }) }, { w: 400 }), message(ctx, 400));
}

/* ---------------- leave, travel, calendar ---------------- */
function leave(ctx) {
  const me = ctx.store.viewer();
  const w = p.waiting(ctx);
  return page(ctx, 'leave',
    head('Leave and attendance', `${me.team}`, button('Apply', () => ctx.open('apply'), { w: 150, hh: 48, forward: true })),
    row({ width: IN, gap: 40, alignItems: 'flex-start' },
      col({ width: 876, gap: 16 }, label('Your team, next three weeks'), p.teamStrip(ctx, 876, 15, 100), gap(0, 10), label('What you asked for'), p.myRequests(ctx, 876, 8)),
      col({ width: 428, gap: 12 }, label(w.requests.length ? `Waiting for you, ${w.requests.length}` : 'Waiting for you'),
        ...(w.requests.length ? w.requests.map((r) => p.approvalCard(ctx, r, 428)) : [status('ok', 'Nothing to decide.', 13.5)]))));
}

export function tripForm(ctx) {
  const f = ctx.ui.form;
  const request = { city: f.city || 'Pune', from: f.from || add(ctx.store.today, 14), to: f.to || f.from || add(ctx.store.today, 15), why: f.why || '' };
  const e = estimate(request.city, request.from, request.to);
  return { request, e, send: () => ctx.act(ctx.store.planTrip(request), 'Sent for approval.', 'travel') };
}
export function tripFields(ctx, w) {
  const t = tripForm(ctx);
  return col({ width: w, gap: 12 },
    field('To', { key: 'city', type: 'select', value: t.request.city, options: Object.keys(CITIES).map((c) => [c, c]), set: (v) => ctx.form({ city: v }) }, { w }),
    row({ gap: 10 }, field('Leave', { key: 'from', type: 'date', value: t.request.from, min: ctx.store.today, set: (v) => ctx.form({ from: v, to: t.request.to < v ? v : t.request.to }) }, { w: (w - 10) / 2 }), field('Back', { key: 'to', type: 'date', value: t.request.to, set: (v) => ctx.form({ to: v }) }, { w: (w - 10) / 2 })),
    field('Why', { key: 'why', value: t.request.why, placeholder: 'What the trip is for', set: (v) => ctx.type({ why: v }) }, { w }),
    t.e ? insight('cloud', `Estimate ${p.money(t.e.total)} of ${p.money(POLICY.trip)} allowed.`, `Flights ${p.money(t.e.parts.flights)}, hotel ${p.money(t.e.parts.hotel)}, per diem ${p.money(t.e.parts.perDiem)}, cabs ${p.money(t.e.parts.cabs)}. Sample fares.`, { w }) : null,
    ...(t.e?.over || []).map((o) => status('needs', o, 13)));
}
export const tripList = (ctx, w) => {
  const mine = ctx.store.state.trips.filter((t) => t.personId === ctx.store.viewer().id).slice().reverse();
  if (!mine.length) return text('No trips yet.', 13, T.ink3);
  return col({ width: w, gap: 8 }, ...mine.map((t) => panel({ width: w, padding: 16, gap: 4 }, row({ width: w - 32, justifyContent: 'space-between' }, deco(`${t.city}, ${span(t.from, t.to)}`, 22), p.stateOf(t.status)), text(t.why, 13, T.ink2))));
};
function travel(ctx) {
  const w = p.waiting(ctx);
  const form = tripForm(ctx);
  return page(ctx, 'travel', head('Travel and planning', 'Fares are samples. Nothing is booked from here.'),
    row({ width: IN, gap: 40, alignItems: 'flex-start' },
      col({ width: 520, gap: 12 }, label('Your trips'), tripList(ctx, 520)),
      col({ width: 372, gap: 12 }, label('Plan a trip'), tripFields(ctx, 372), row({ width: 372, justifyContent: 'flex-end' }, button('Ask your manager', form.send, { w: 220, hh: 50, forward: true }))),
      col({ width: 372, gap: 12 }, label('Waiting for you'), ...(w.trips.length ? w.trips.map((t) => p.approvalCard(ctx, t, 372)) : [status('ok', 'No trips to decide.', 13.5)]))));
}

export function dayEvents(ctx, day) {
  const { state, viewer } = ctx.store;
  const me = viewer();
  const out = [];
  for (const x of state.holidays.filter((x) => x.date === day)) out.push(['holiday', x.optional ? `${x.name}, optional` : x.name]);
  for (const r of state.requests.filter((r) => r.kind === 'leave' && ['approved', 'pending'].includes(r.status) && r.from <= day && r.to >= day && isWorking(state.holidays, day))) {
    const who_ = ctx.store.person(r.personId);
    if (who_.team === me.team) out.push([r.status === 'approved' ? 'leave' : 'pending', `${who_.id === me.id ? 'You' : who_.name.split(' ')[0]} ${r.status === 'approved' ? 'away' : 'asked'}`]);
  }
  for (const t of state.trips.filter((t) => t.status !== 'declined' && t.from <= day && t.to >= day)) if (ctx.store.person(t.personId).team === me.team) out.push(['travel', `${t.personId === me.id ? 'You' : ctx.store.person(t.personId).name.split(' ')[0]}, ${t.city}`]);
  return out;
}
function calendar(ctx) {
  const month = ctx.ui.month;
  const first = add(monthStart(month), -((weekday(monthStart(month)) + 6) % 7));
  const cw = 192, ch = 112;
  const cell = (d) => {
    const out = d.slice(0, 7) !== month.slice(0, 7);
    const events = dayEvents(ctx, d).slice(0, 3);
    return col({ width: cw - 4, height: ch - 4, margin: 2, borderRadius: 6, padding: '8px 9px', gap: 4, backgroundColor: isWorking(ctx.store.state.holidays, d) ? T.pane : T.ground, border: `2px solid ${d === ctx.store.today ? T.accentInk : isWorking(ctx.store.state.holidays, d) ? T.pane : T.line}` },
      text(parse(d).getUTCDate(), 13, out ? T.ink3 : T.ink, { fontWeight: d === ctx.store.today ? 700 : 400 }),
      ...events.map(([k, words]) => row({ gap: 6, alignItems: 'center' }, p.texture(k, 12, 8), text(words, 11.5, T.ink2, { whiteSpace: 'nowrap', overflow: 'hidden' }))));
  };
  return page(ctx, 'calendar', p.monthHead(ctx, IN, 40), gap(0, 18),
    row({ width: IN }, ...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((n) => text(n, 12, T.ink3, { width: cw, paddingLeft: 10 }))),
    ...[0, 1, 2, 3, 4, 5].map((wk) => row({ width: IN }, ...[0, 1, 2, 3, 4, 5, 6].map((i) => cell(add(first, wk * 7 + i))))),
    gap(0, 14), p.legend([['holiday', 'Holiday'], ['leave', 'Leave'], ['pending', 'Asked'], ['travel', 'Travel']]));
}

/* ---------------- letters ---------------- */
export const lettersFor = (ctx) => ctx.store.state.letters.filter((l) => l.personId === ctx.store.viewer().id || ctx.store.can('letters.issue', l.personId)).slice().reverse();
export function letterForm(ctx) {
  const f = ctx.ui.form;
  const request = { kind: f.kind || 'salary', addressedTo: f.addressedTo || '', purpose: f.purpose || '', includePay: Boolean(f.includePay) };
  return { request, send: () => ctx.act(ctx.store.askLetter(request), 'Sent to HR.', 'letters') };
}
export function letterFields(ctx, w) {
  const l = letterForm(ctx);
  return col({ width: w, gap: 12 },
    buttons(Object.entries(LETTERS).map(([k, n]) => ({ label: n.replace('certificate', '').replace(' letter', '').trim(), on: l.request.kind === k, run: () => ctx.form({ kind: k }) })), { w, hh: 44, size: 13 }),
    field('Addressed to', { key: 'addressedTo', value: l.request.addressedTo, placeholder: 'To whom it may concern', set: (v) => ctx.type({ addressedTo: v }) }, { w }),
    field('What it is for', { key: 'purpose', value: l.request.purpose, placeholder: 'A home loan', set: (v) => ctx.type({ purpose: v }) }, { w }),
    l.request.kind === 'salary' ? toggle('Include salary figures', l.request.includePay, () => ctx.form({ includePay: !l.request.includePay }), { w }) : null);
}
export const signButton = (ctx, letter, w) => {
  if (letter.status === 'asked' && ctx.store.can('letters.issue', letter.personId) && letter.personId !== ctx.store.viewer().id) return button('Sign and send', () => ctx.act(ctx.store.signLetter(letter.id), 'Signed.'), { w, hh: 52, forward: true });
  // Android and iOS web views cannot print, so the app says where to do it.
  if (letter.status === 'signed' && window.Capacitor?.isNativePlatform?.()) return status('ok', 'Signed. Print it from the web version.', 13.5);
  // A page shown inside another page, such as a preview, cannot open the print dialog either.
  if (letter.status === 'signed' && window.self !== window.top) return status('ok', 'Signed. Printing is off in this preview.', 13.5);
  if (letter.status === 'signed') return button('Print or save', () => window.print(), { w, hh: 52, forward: true });
  return status('wait', 'Waiting for HR to sign', 13.5);
};
function letters(ctx) {
  const list = lettersFor(ctx);
  const chosen = list.find((l) => l.id === ctx.ui.letter) || list[0];
  return page(ctx, 'letters', head('Letters', `${list.filter((l) => l.status === 'asked').length} waiting`),
    row({ width: IN, gap: 32, alignItems: 'flex-start' },
      col({ width: 372, gap: 10 }, label('Ask for a letter'), letterFields(ctx, 372), row({ width: 372, justifyContent: 'flex-end' }, button('Ask HR', letterForm(ctx).send, { w: 180, hh: 50, forward: true }))),
      col({ width: 320, gap: 10 }, label('Letters'), ...list.map((l) => {
        const on = chosen?.id === l.id;
        const node = col({ width: 320, padding: '12px 16px', borderRadius: 8, gap: 3, backgroundColor: on ? T.control : T.pane }, medium(ctx.store.person(l.personId).name, 14), text(l.title, 12.5, T.ink3), p.stateOf(l.status));
        node.props.pressed = on;
        return tap(() => ctx.set({ letter: l.id }), node);
      }), chosen ? gap(0, 8) : null, chosen ? signButton(ctx, chosen, 320) : null),
      chosen ? p.paper(ctx, chosen, 588) : text('No letters yet.', 14, T.ink3)));
}

/* ---------------- joining, talent, graph ---------------- */
export function journeyList(ctx, w) {
  const { state, viewer, can } = ctx.store;
  const me = viewer().id;
  const ids = Object.keys(state.journeys).filter((id) => id === me || can('people.journeys', id) || ctx.store.manages(id));
  if (!ids.length) return text('Nobody is joining or leaving.', 13.5, T.ink3);
  return col({ width: w, gap: 24 }, ...ids.map((id) => {
    const j = state.journeys[id], who_ = ctx.store.person(id);
    return col({ width: w, gap: 8 },
      row({ gap: 12, alignItems: 'center' }, who(who_.initials, 40, who_.name), col({ gap: 1 }, deco(who_.name, 24), text(`${j.kind === 'joining' ? 'Joining' : 'Leaving'}, ${j.tasks.filter((t) => t[2]).length} of ${j.tasks.length} done`, 12.5, T.ink3))),
      ...j.tasks.map(([title, owner, done], i) => {
        const node = row({ width: w, height: 48, alignItems: 'center', gap: 12, padding: '0 14px', borderRadius: 8, backgroundColor: T.pane }, mark(done ? 'ok' : 'wait', 15), medium(title, 13.5, T.ink, { flexGrow: 1 }), text(owner, 12, T.ink3));
        node.props.pressed = done;
        return tap(() => ctx.act(ctx.store.toggleTask(id, i)), node, title);
      }));
  }));
}
const joining = (ctx) => page(ctx, 'more', head('Joining and leaving', 'Press a step to tick it.'), journeyList(ctx, 720));

export function skillGrid(ctx, w) {
  const { state, viewer, can } = ctx.store;
  const me = viewer();
  const people = state.people.filter((x) => state.skills.by[x.id] && x.team === me.team && (x.id === me.id || can('talent.see', x.id)));
  const nameW = Math.min(150, w * 0.3), cw = (w - nameW) / state.skills.names.length;
  const pill = (level) => svg(cw - 10, 26, `<rect x="1" y="1" width="${cw - 12}" height="24" rx="12" fill="none" stroke="${T.ink2}" stroke-width="1.2" ${level ? '' : 'stroke-dasharray="3 3"'}/>${level ? `<rect x="4" y="4" width="${(cw - 18) * (level === 2 ? 1 : 0.55)}" height="18" rx="9" fill="${T.ink2}"/>` : ''}`);
  return col({ width: w, gap: 8 },
    row({ width: w }, gap(nameW, 1), ...state.skills.names.map((n) => text(n, w > 500 ? 12.5 : 10.5, T.ink3, { width: cw }))),
    ...people.map((x) => row({ width: w, alignItems: 'center', height: 32 }, text(x.id === me.id ? 'You' : x.name, 13, T.ink2, { width: nameW }), ...state.skills.by[x.id].map((l) => row({ width: cw }, pill(l))))),
    text('Full pill: can lead. Part: can help. Dashed: not yet.', 11.5, T.ink3));
}
export function goalList(ctx, w) {
  const { state, viewer, can } = ctx.store;
  const me = viewer();
  const list = state.goals.filter((g) => g.owner === me.id || g.shared || can('talent.see', g.owner));
  return col({ width: w, gap: 10 }, ...list.map((g) => panel({ width: w, padding: 14, gap: 8 },
    row({ width: w - 28, justifyContent: 'space-between' }, medium(g.title, 14), text(`${ctx.store.person(g.owner).name.split(' ')[0]}, due ${short(g.due)}`, 12, T.ink3)),
    row({ width: w - 28, justifyContent: 'space-between', alignItems: 'center' }, bar(g.progress / 100, w - 170, 10), medium(`${g.progress}%`, 13),
      g.owner === me.id || ctx.store.manages(g.owner) ? buttons([{ label: 'Less', run: () => ctx.act(ctx.store.setGoal(g.id, g.progress - 10)) }, { label: 'More', run: () => ctx.act(ctx.store.setGoal(g.id, g.progress + 10)) }], { w: 100, hh: 30, size: 11.5 }) : gap(100, 30)))));
}

export const around = (ctx) => { const me = ctx.store.viewer(); return ctx.store.state.people.filter((x) => x.team === me.team || x.id === me.id || ctx.store.can('pay.see', x.id) || ctx.store.can('letters.issue', x.id)); };
function graph(ctx) {
  const me = ctx.store.viewer();
  const id = ctx.ui.person || me.id;
  const g = p.graphPicture(ctx, id, 1010, 640);
  return page(ctx, 'more', head(ctx.store.person(id).name, `Everything connected to one person, as ${me.id === id ? 'you' : me.name} may see it.`),
    row({ width: IN, gap: 24, alignItems: 'flex-start' },
      col({ width: 310, gap: 6 }, label('Whose'), ...around(ctx).map((x) => {
        const on = x.id === id;
        const node = row({ width: 310, height: 40, alignItems: 'center', gap: 10, padding: '0 12px', borderRadius: 8, backgroundColor: on ? T.control : T.ground }, who(x.initials, 28, x.name), text(x.name, 13.5, T.ink));
        node.props.pressed = on;
        return tap(() => ctx.set({ person: x.id }), node);
      }), gap(0, 12), g.view.locked.size ? status('wait', 'A dashed box is there, and closed to you.', 12.5) : status('ok', 'Nothing here is closed to you.', 12.5)),
      g.node));
}

/* ---------------- setup ---------------- */
const ACCENTS = [['#5b45d6', 'Violet'], ['#0f6f66', 'Teal'], ['#9c4a2c', 'Clay'], ['#44546a', 'Slate']];
function chooseLogo(ctx) {
  if (typeof document === 'undefined') return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/png,image/jpeg,image/svg+xml';
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => ctx.act(ctx.store.setCompany('logo', reader.result), 'Logo changed.');
    reader.readAsDataURL(file);
  };
  input.click();
}
export const securityPanel = (ctx, w) => col({ width: w, gap: 10 },
  status(security.connected ? 'ok' : 'wait', security.connected ? 'The shared security layer is connected.' : 'The shared security layer is not connected yet.', 14),
  ...security.coming.map(([what, when]) => panel({ width: w, padding: 14, gap: 4, borderRadius: 8 }, medium(what, 14, T.ink, { width: w - 28 }), text(when, 12.5, T.ink3))),
  text('Today there is no sign-in. Clocking in checks one circle around the office and flags what falls outside it.', 13, T.ink2, { width: w }));
function setup(ctx, tab) {
  const { state } = ctx.store;
  const c = state.company;
  const tabs = buttons([['setup', 'Company'], ['setup/letters', 'Letters'], ['setup/roles', 'Roles'], ['country', 'Country'], ['setup/security', 'Security'], ['setup/audit', 'Audit']].map(([r, n]) => ({ label: n, on: (tab ? `setup/${tab}` : 'setup') === r, run: () => ctx.open(r) })), { w: 720, hh: 44, size: 13.5 });
  const input = (name, key, w = 420) => field(name, { key: `company-${key}`, value: c[key], set: (v) => ctx.quiet(ctx.store.setCompany(key, v)) }, { w });
  let body;
  if (!tab) body = row({ width: IN, gap: 40, alignItems: 'flex-start' },
    col({ width: 420, gap: 12 }, input('Name', 'name'), input('Legal name', 'legal'), input('Office', 'office'), input('Contact', 'contact'),
      label('Logo'), c.logo ? h('img', { src: c.logo, style: { height: 56, maxWidth: 220, objectFit: 'contain', alignSelf: 'flex-start' } }) : text('None yet. A PNG, JPEG or SVG under 200 KB.', 12.5, T.ink3),
      row({ gap: 10 }, button(c.logo ? 'Change logo' : 'Choose logo', () => chooseLogo(ctx), { w: 180, hh: 44 }), c.logo ? button('Remove', () => ctx.act(ctx.store.setCompany('logo', ''), 'Logo removed.'), { w: 120, hh: 44 }) : null)),
    col({ width: 420, gap: 12 }, label('Accent colour'), buttons(ACCENTS.map(([hex, name]) => ({ label: name, on: c.accent === hex, run: () => ctx.act(ctx.store.setCompany('accent', hex)) })), { w: 420, hh: 44, size: 13 }), text('Buttons and marks across the app take this colour. Status marks keep their own shapes.', 12.5, T.ink3, { width: 420 })));
  else if (tab === 'letters') body = row({ width: IN, gap: 40, alignItems: 'flex-start' },
    col({ width: 420, gap: 12 }, toggle('Print a code to check it by', c.showCode, () => ctx.act(ctx.store.setCompany('showCode', !c.showCode)), { w: 420 }), toggle('Page numbers', c.pageNumbers, () => ctx.act(ctx.store.setCompany('pageNumbers', !c.pageNumbers)), { w: 420 }),
      field('Signed by', { key: 'signer', type: 'select', value: c.signer, options: state.people.filter((x) => x.roles.includes('hr') || x.roles.includes('superadmin')).map((x) => [x.id, x.name]), set: (v) => ctx.act(ctx.store.setCompany('signer', v)) }, { w: 420 }),
      text('The header and footer come from the company details.', 12.5, T.ink3)),
    state.letters[0] ? p.paper(ctx, state.letters[0], 500) : text('No letter to preview yet.', 14, T.ink3));
  else if (tab === 'roles') {
    const roleId = ctx.ui.role || 'hr';
    const role = state.roles[roleId];
    body = row({ width: IN, gap: 32, alignItems: 'flex-start' },
      col({ width: 220, gap: 6 }, label('Roles'), ...Object.entries(state.roles).map(([id, r]) => { const on = id === roleId; const node = col({ width: 220, padding: '9px 14px', borderRadius: 8, backgroundColor: on ? T.control : T.ground }, medium(r.name, 14), text(`Reaches ${r.reach === 'self' ? 'own records' : r.reach}`, 11.5, T.ink3)); node.props.pressed = on; return tap(() => ctx.set({ role: id }), node); })),
      col({ width: 420, gap: 8 }, label(`${role.name} may`), ...Object.entries(PERMISSIONS).map(([k, words]) => toggle(words, role.can.includes(k), () => ctx.act(ctx.store.setPermission(roleId, k, !role.can.includes(k))), { w: 420, hh: 44 }))),
      col({ width: 640, gap: 8 }, label('Who holds it'), ...state.people.map((x) => toggle(x.name, x.roles.includes(roleId), () => ctx.act(ctx.store.setRole(x.id, roleId, !x.roles.includes(roleId))), { w: 360, hh: 44 }))));
  } else if (tab === 'security') {
    body = securityPanel(ctx, 620);
  } else {
    const bad = broken(state.audit);
    body = col({ width: IN, gap: 6 }, bad ? status('needs', `The chain breaks at entry ${bad}.`, 14) : status('ok', state.audit.length === 1 ? 'One entry, sealed.' : `${state.audit.length} entries, each sealed to the one before.`, 14), gap(0, 8),
      ...state.audit.slice(-20).reverse().map((e) => row({ width: IN, height: 34, alignItems: 'center', gap: 16, borderBottom: `1px solid ${T.line}` }, text(e.seq, 12, T.ink3, { width: 40 }), text(e.at.slice(0, 16).replace('T', ' '), 12, T.ink3, { width: 130 }), medium(ctx.store.person(e.who)?.name || 'System', 13, T.ink, { width: 170 }), text(e.what, 13, T.ink2, { flexGrow: 1 }), text(e.hash.slice(0, 10), 11.5, T.ink3))));
  }
  return page(ctx, 'more', head('Setup and access', 'Company details, letters, roles and the record of changes.', tabs), body);
}

export function meScreen(ctx) { return page(ctx, 'me', head('Who you are', null), p.mePanel(ctx, 520)); }

function moduleScreen(ctx, module) {
  const view = viewOf(ctx, module);
  const back = view.back || (SECTIONS[module.id] ? null : module.id === 'country' ? 'setup' : 'more');
  return page(ctx, SECTIONS[module.id] ? module.id : 'more', head(view.title, view.sub, back ? button('Back', () => ctx.open(back), { w: 110, hh: 40 }) : null), wideBody(ctx, view, IN));
}
const more = (ctx) => page(ctx, 'more', head('Everything', 'All the parts of the app'), moreGrid(ctx, IN, everything(ctx), 4));

export function webScreen(ctx) {
  const [a, b] = ctx.route.split('/');
  if (a === 'me') return meScreen(ctx);
  if (a === 'apply') {
    if (b === 'leave') return applyLeave(ctx);
    if (b === 'regularise' || b === 'clockin') return applyAttendance(ctx, b);
    if (b === 'holiday' || b === 'overtime' || b === 'encash') return applySimple(ctx, b);
    return applyStart(ctx);
  }
  const module = moduleFor(ctx);
  if (module) return moduleScreen(ctx, module);
  if (a === 'setup') return ctx.store.can('setup.manage') ? setup(ctx, b) : today(ctx);
  return ({ today, leave, travel, calendar, letters, joining, graph, more }[a] || today)(ctx);
}
