// The phone layout (Android, iOS and narrow windows). The main forward button sits at the foot.
import { T, h, row, col, gap, grow, text, deco, medium, label, mark, status, buttons, button, stacked, field, toggle, who, panel, insight, svg, bar, rule, tap } from '../kit.js';
import { add, clock, hours, long, short, span, range, weekday, monthStart, WEEKDAYS } from '../rules/dates.js';
import { TYPES, balance, daysTaken, bestBridge } from '../rules/leave.js';
import { KINDS as LETTERS } from '../rules/letters.js';
import * as p from './parts.js';
import * as web from './web.js';
import { moduleFor, moduleNeeds, viewOf, tabRow, moreGrid, everything } from './modules.js';

const TABS = [['today', 'Today'], ['leave', 'Leave'], ['calendar', 'Calendar'], ['pay', 'Pay'], ['more', 'More']];

function screen(ctx, { title, back, tab, aside, foot }, ...body) {
  const side = 20, w = ctx.width;
  const chevron = svg(20, 20, `<path d="M12.5 3.5L6 10l6.5 6.5" fill="none" stroke="${T.ink}" stroke-width="2.2"/>`);
  const head = row({ width: w, padding: `14px ${side}px 12px`, justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 },
    row({ alignItems: 'center', gap: 14 }, back ? tap(() => ctx.open(back), row({ width: 28, height: 36, alignItems: 'center' }, chevron), 'Back') : null, deco(title, back ? 26 : 31)),
    aside || null);
  const list = col({ width: w, flexGrow: 1, flexShrink: 1, minHeight: 0, overflow: 'auto', padding: `0 ${side}px 12px`, alignItems: 'flex-start' }, ...body);
  list.props.scroll = ctx.route;
  return col({ width: w, height: ctx.height, backgroundColor: T.ground, overflow: 'hidden' },
    head, list,
    foot ? col({ width: w, padding: `8px ${side}px 10px`, flexShrink: 0, alignItems: 'flex-end' }, ...[foot].flat()) : null,
    back ? null : row({ width: w, padding: `10px ${side}px 14px`, justifyContent: 'space-between', flexShrink: 0 }, ...TABS.map(([k, n]) => {
      const on = k === tab;
      const node = col({ alignItems: 'center', gap: 5 }, text(n, 13, on ? T.accentInk : T.ink2, { fontWeight: on ? 700 : 500 }), h('div', { style: { height: 2, width: '100%', backgroundColor: on ? T.accentInk : 'transparent' } }));
      node.props.pressed = on;
      return tap(() => ctx.open(k), node, n);
    })));
}
const inner = (ctx) => ctx.width - 40;
const wide = (ctx, words, run) => button(words, run, { w: inner(ctx), hh: 54, size: 15, forward: true });
const pair = (ctx, quiet, forward) => buttons([{ label: quiet[0], run: quiet[1] }, { label: forward[0], run: forward[1], forward: true }], { w: inner(ctx), hh: 52, widths: [1, 1.6] });
const me = (ctx) => ctx.store.viewer();
const face = (ctx) => tap(() => ctx.open('me'), who(me(ctx).initials, 38, me(ctx).name), `Signed in as ${me(ctx).name}. Change`);

function today(ctx) {
  const { state, today: day } = ctx.store;
  const w = inner(ctx);
  const c = web.clockState(ctx);
  const bridge = bestBridge(state, me(ctx).id, day);
  const open = p.openDays(state, me(ctx).id, day);
  const wait = p.waiting(ctx);
  const needs = [
    ...open.map((d) => ['needs', `${short(d.date)} has no clock out`, 'Give the time you left.', 'Fix', () => ctx.open('apply/regularise', { day: d.date })]),
    ...wait.requests.map((r) => ['needs', `${ctx.store.person(r.personId).name.split(' ')[0]}: ${p.REQUEST[r.kind].toLowerCase()}`, p.describe(state, r), 'Review', () => ctx.open('leave')]),
    ...state.letters.filter((l) => l.personId === me(ctx).id && l.status === 'signed').map((l) => ['ok', `${l.title} is signed`, 'Ready to print.', 'Get', () => ctx.open('letter', { letter: l.id })]),
    ...(state.journeys[me(ctx).id] ? [['wait', state.journeys[me(ctx).id].kind === 'joining' ? 'Your first week' : 'Your last days', 'The steps, in order.', 'Open', () => ctx.open('joining')]] : []),
    ...moduleNeeds(ctx),
  ];
  return screen(ctx, { title: `${web.greeting().replace('Good ', '').replace(/^./, (x) => x.toUpperCase())}, ${me(ctx).name.split(' ')[0]}`, tab: 'today', aside: face(ctx) },
    row({ width: w, justifyContent: 'space-between', alignItems: 'center' },
      col({ gap: 2, width: w - 144 }, deco(clock(), 38), text(c.words, 12.5, T.ink2)),
      c.action ? stacked(c.action, () => ctx.punch(), { w: 132, hh: 76, icon: 'in' }) : status('ok', 'Done', 14)),
    gap(0, 6),
    p.dayRuler(ctx, w, { small: true, hh: 56, punch: c.punch, now: hours(clock()) }),
    gap(0, 10),
    row({ gap: 8, width: w, alignItems: 'center' }, p.figure(ctx, 'earned', (w - 16 - 4) / 3), p.figure(ctx, 'casual', (w - 20) / 3), p.figure(ctx, 'sick', (w - 20) / 3)),
    bridge ? gap(0, 10) : null,
    bridge ? insight('local', `Take ${short(bridge.day)} and get ${bridge.off} days off.`, 'Nobody else in your team is away.', { w, action: 'Plan it', forward: true, run: () => ctx.open('apply/leave', { from: bridge.day, to: bridge.day, type: 'casual', month: monthStart(bridge.day) }) }) : null,
    gap(0, 14), label('Apply for'), gap(0, 8),
    p.applyTiles(ctx, w, { columns: 3, hh: 104, size: 60 }),
    gap(0, 14), label('Needs you'), gap(0, 4),
    ...(needs.length ? needs.slice(0, 5).map(([kind, title, why, word, run]) => row({ width: w, alignItems: 'center', gap: 10, height: 60, flexShrink: 0 }, mark(kind, 15), col({ gap: 2, width: w - 125 }, medium(title, 14), text(why, 12, T.ink3)), button(word, run, { w: 90, hh: 34, size: 12.5, forward: kind !== 'ok' }))) : [status('ok', 'Nothing is waiting for you.', 13.5)]));
}

const sheet = (ctx, title, back, send, sendWords, ...body) => screen(ctx, { title, back, foot: wide(ctx, sendWords, send) }, col({ width: inner(ctx), gap: 12, flexShrink: 0 }, ...body));
const message = (ctx) => field('Message', { key: 'message', value: ctx.ui.form.message || '', placeholder: 'Add a message', set: (v) => ctx.type({ message: v }) }, { w: inner(ctx) });
const dateField = (ctx, name, key, value, w, set) => field(name, { key, type: 'date', value, set }, { w });

function applyForm(ctx, kind) {
  const w = inner(ctx);
  const f = ctx.ui.form;
  if (kind === 'leave') {
    const form = web.leaveForm(ctx);
    return sheet(ctx, 'Apply for leave', 'apply', form.send, 'Send for approval',
      web.typeChooser(ctx, w, form.request.type),
      row({ gap: 10 }, dateField(ctx, 'From', 'from', f.from || '', (w - 10) / 2, (v) => ctx.form({ from: v, to: f.to && f.to >= v ? f.to : v })), dateField(ctx, 'To', 'to', f.to || f.from || '', (w - 10) / 2, (v) => ctx.form({ to: v }))),
      toggle('Start with the second half', f.halfStart, () => ctx.form({ halfStart: !f.halfStart }), { w }),
      toggle('End with the first half', f.halfEnd, () => ctx.form({ halfEnd: !f.halfEnd }), { w }),
      field('Reason', { key: 'reason', type: 'select', value: f.reason || '', options: [['', 'Pick a reason'], ...['Family', 'Travel', 'Health', 'Personal'].map((o) => [o, o])], set: (v) => ctx.form({ reason: v }) }, { w }),
      message(ctx),
      insight(form.why && f.from ? 'needs' : 'local', form.summary, null, { w }));
  }
  if (kind === 'regularise' || kind === 'clockin') {
    const form = web.attendanceForm(ctx, kind);
    return sheet(ctx, kind === 'regularise' ? 'Fix a day' : 'Missed clock in', 'apply', form.send, 'Send for approval',
      buttons([{ label: 'Regularise', on: kind === 'regularise', run: () => ctx.open('apply/regularise') }, { label: 'Clock in', on: kind === 'clockin', run: () => ctx.open('apply/clockin') }], { w, hh: 44, size: 13 }),
      dateField(ctx, 'Day', 'day', form.day, w, (v) => ctx.form({ day: v })),
      buttons([{ label: 'Home', on: form.request.place === 'home', run: () => ctx.form({ place: 'home' }) }, { label: 'Office', on: form.request.place === 'office', run: () => ctx.form({ place: 'office' }) }], { w, hh: 44, size: 13 }),
      row({ gap: 10 }, field(kind === 'regularise' ? 'Start' : 'Clock in time', { key: 'start', type: 'time', value: form.request.from, set: (v) => ctx.form({ start: v }) }, { w: (w - 10) / 2 }), kind === 'regularise' ? field('End', { key: 'end', type: 'time', value: form.request.to, set: (v) => ctx.form({ end: v }) }, { w: (w - 10) / 2 }) : null),
      message(ctx));
  }
  if (kind === 'holiday') return sheet(ctx, 'Optional holiday', 'apply', web.sendHoliday(ctx), 'Send for approval', text('Two a year. No leave is deducted.', 13, T.ink2), web.holidayList(ctx, w));
  if (kind === 'overtime') { const o = web.overtimeForm(ctx); return sheet(ctx, 'Planned overtime', 'apply', o.send, 'Send for approval', dateField(ctx, 'Day', 'day', o.request.date, w, (v) => ctx.form({ day: v })), field('Hours', { key: 'hours', type: 'number', value: o.request.hours, min: 1, max: 8, set: (v) => ctx.form({ hours: v }) }, { w }), message(ctx)); }
  const e = web.encashForm(ctx);
  return sheet(ctx, 'Encash leave', 'apply', e.send, 'Send for approval', text(`You have ${balance(ctx.store.state, me(ctx).id, 'earned')} earned days.`, 13, T.ink2), field('Days', { key: 'days', type: 'number', value: e.days, min: 1, set: (v) => ctx.form({ days: v }) }, { w }), message(ctx));
}
function applyStart(ctx) {
  const w = inner(ctx);
  return screen(ctx, { title: 'Apply', back: 'today' },
    row({ width: w, alignItems: 'center', gap: 12 }, who(me(ctx).initials, 40, me(ctx).name), col({ gap: 1 }, text('Applying for myself', 11.5, T.ink3), medium(me(ctx).name, 15))),
    gap(0, 14), p.applyTiles(ctx, w, { columns: 2, hh: 150, size: 96 }));
}

function leave(ctx) {
  const w = inner(ctx);
  const wait = p.waiting(ctx);
  return screen(ctx, { title: 'Leave', tab: 'leave', aside: face(ctx), foot: pair(ctx, ['Calendar', () => ctx.open('calendar')], ['Apply for leave', () => ctx.open('apply/leave')]) },
    row({ gap: 8, width: w }, ...['earned', 'casual', 'sick'].map((t) => p.figure(ctx, t, (w - 16) / 3))),
    gap(0, 14),
    ...(wait.requests.length ? [label(`Waiting for you, ${wait.requests.length}`), gap(0, 8), col({ gap: 10, flexShrink: 0 }, ...wait.requests.map((r) => p.approvalCard(ctx, r, w))), gap(0, 14)] : []),
    label('Your team'), gap(0, 8), p.teamStrip(ctx, w, 7, 56),
    gap(0, 14), label('What you asked for'), gap(0, 4), p.myRequests(ctx, w));
}
function travel(ctx) {
  const w = inner(ctx);
  const wait = p.waiting(ctx);
  return screen(ctx, { title: 'Travel', back: 'more', aside: face(ctx), foot: wide(ctx, 'Plan a trip', () => ctx.open('travel/plan')) },
    ...(wait.trips.length ? [label('Waiting for you'), gap(0, 8), col({ gap: 10, flexShrink: 0 }, ...wait.trips.map((t) => p.approvalCard(ctx, t, w))), gap(0, 14)] : []),
    label('Your trips'), gap(0, 8), web.tripList(ctx, w));
}
function travelPlan(ctx) {
  const form = web.tripForm(ctx);
  return sheet(ctx, 'Plan a trip', 'travel', form.send, 'Ask your manager', web.tripFields(ctx, inner(ctx)));
}
function calendar(ctx) {
  const w = inner(ctx);
  const month = ctx.ui.month;
  const day = ctx.ui.picked || ctx.store.today;
  const events = web.dayEvents(ctx, day);
  return screen(ctx, { title: 'Calendar', tab: 'calendar', aside: face(ctx), foot: wide(ctx, 'Plan leave', () => ctx.open('apply/leave', { from: day, to: day, month: monthStart(day) })) },
    p.monthHead(ctx, w, 20), gap(0, 8),
    p.monthGrid(ctx, { month, w, rh: 44, weeks: 6, picked: [day], dayMarks: p.marks(ctx, me(ctx).id), pick: (d) => ctx.set({ picked: d }) }),
    gap(0, 10), medium(`${WEEKDAYS[weekday(day)]}, ${long(day)}`, 14), gap(0, 6),
    ...(events.length ? events.map(([k, words]) => row({ width: w, height: 30, alignItems: 'center', gap: 10, flexShrink: 0 }, p.texture(k, 16, 8), text(words, 13.5, T.ink))) : [text('Nothing on this day.', 13, T.ink3)]));
}
function letters(ctx) {
  const w = inner(ctx);
  const list = web.lettersFor(ctx);
  return screen(ctx, { title: 'Letters', back: 'more', aside: face(ctx), foot: wide(ctx, 'Ask for a letter', () => ctx.open('letters/ask')) },
    ...(list.length ? list.map((l) => tap(() => ctx.open('letter', { letter: l.id }), row({ width: w, height: 62, justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }, col({ gap: 2 }, medium(l.title, 14.5), text(l.personId === me(ctx).id ? `Asked ${short(l.at)}` : ctx.store.person(l.personId).name, 12.5, T.ink3)), p.stateOf(l.status)))) : [text('No letters yet.', 13.5, T.ink3)]));
}
const lettersAsk = (ctx) => sheet(ctx, 'Ask for a letter', 'letters', web.letterForm(ctx).send, 'Ask HR', web.letterFields(ctx, inner(ctx)));
function letter(ctx) {
  const w = inner(ctx);
  const list = web.lettersFor(ctx);
  const chosen = list.find((l) => l.id === ctx.ui.letter) || list[0];
  if (!chosen) return letters(ctx);
  return screen(ctx, { title: 'Letter', back: 'letters', foot: web.signButton(ctx, chosen, w) }, p.paper(ctx, chosen, w));
}
function graph(ctx) {
  const w = inner(ctx);
  const g = p.graphPicture(ctx, me(ctx).id, w, Math.max(440, ctx.height - 260));
  return screen(ctx, { title: 'Your graph', back: 'more', aside: face(ctx) }, g.node);
}
function joining(ctx) { return screen(ctx, { title: 'Steps', back: 'today' }, web.journeyList(ctx, inner(ctx))); }
function meScreen(ctx) {
  const w = inner(ctx);
  return screen(ctx, { title: 'Who you are', back: 'today' },
    row({ gap: 10, flexShrink: 0 }, button('Your growth', () => ctx.open('growth'), { w: (w - 10) / 2 }), button('Joining and leaving', () => ctx.open('joining'), { w: (w - 10) / 2 })),
    gap(0, 12), p.mePanel(ctx, w), gap(0, 10), text('Company setup and the record of changes are on the web layout.', 12.5, T.ink3, { width: w }));
}

function moduleScreen(ctx, module) {
  const form = ctx.route.endsWith('~form');
  const route = ctx.route.replace(/~form$/, '');
  const view = viewOf({ ...ctx, route, ui: ctx.ui }, module);
  const w = inner(ctx);
  if (form && view.form) return screen(ctx, { title: view.form.title, back: route, foot: view.form.submit ? wide(ctx, view.form.submit[0], view.form.submit[1]) : null }, col({ width: w, gap: 12, flexShrink: 0 }, ...view.form.body(w).filter(Boolean)));
  const back = view.back || (module.id === 'pay' ? null : 'more');
  return screen(ctx, { title: view.title, back, tab: module.id, aside: back ? null : face(ctx), foot: view.form ? wide(ctx, view.form.open, () => ctx.open(`${route}~form`)) : null },
    col({ width: w, gap: 12, flexShrink: 0 }, view.sub ? text(view.sub, 13, T.ink3, { width: w }) : null, tabRow(ctx, view, w), ...view.main(w).filter(Boolean)));
}
const more = (ctx) => screen(ctx, { title: 'Everything', tab: 'more', aside: face(ctx) }, moreGrid(ctx, inner(ctx), everything(ctx).filter(([r]) => r !== 'setup'), 2),
  ctx.store.can('setup.manage') ? text('Company setup, roles and the record of changes are on the web layout.', 12.5, T.ink3, { width: inner(ctx), paddingTop: 12 }) : null);

export function phoneScreen(ctx) {
  const [a, b] = ctx.route.split('/');
  if (a === 'apply') return b ? applyForm(ctx, b) : applyStart(ctx);
  if (a === 'travel') return b === 'plan' ? travelPlan(ctx) : travel(ctx);
  if (a === 'letters') return b === 'ask' ? lettersAsk(ctx) : letters(ctx);
  const module = moduleFor({ ...ctx, route: ctx.route.replace(/~form$/, '') });
  if (module) return moduleScreen(ctx, module);
  return ({ today, leave, calendar, letter, graph, joining, more, me: meScreen }[a] || today)(ctx);
}
