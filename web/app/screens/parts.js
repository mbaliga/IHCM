// Pieces that the web and phone screens share.
import { T, K, PRINT, poly, boxPath, h, row, col, gap, text, deco, medium, label, mark, status, buttons, button, toggle, who, panel, svg, mosaic, tap, bar } from '../kit.js';
import { art } from '../art.js';
import { add, addMonths, gridStart, isWeekend, isoWeek, parse, range, short, span, long, weekday, hours, MONTHS } from '../rules/dates.js';
import { TYPES, balance, daysTaken, awayWith, isWorking } from '../rules/leave.js';
import { draft } from '../rules/letters.js';
import { personGraph, SIGHT } from '../rules/graph.js';

export const money = (n) => `₹${n.toLocaleString('en-IN')}`;
export const KINDS = [
  { key: 'attendance', words: 'Attendance', route: 'apply/regularise' },
  { key: 'leave', words: 'Leave', route: 'apply/leave' },
  { key: 'holiday', words: 'Optional holiday', route: 'apply/holiday' },
  { key: 'overtime', words: 'Planned overtime', route: 'apply/overtime' },
  { key: 'encash', words: 'Leave encashment', route: 'apply/encash' },
];
export const REQUEST = { leave: 'Leave', regularise: 'Attendance fix', clockin: 'Missed clock in', punch: 'Clock check', holiday: 'Optional holiday', overtime: 'Overtime', encash: 'Leave encashment' };
export const STATE = { pending: ['wait', 'Waiting'], approved: ['ok', 'Approved'], sentback: ['needs', 'Sent back'], declined: ['needs', 'Declined'], withdrawn: ['wait', 'Taken back'], asked: ['wait', 'With HR'], signed: ['ok', 'Signed'] };
export const stateOf = (s, size = 12.5) => status(STATE[s][0], STATE[s][1], size);

export function describe(state, r) {
  if (r.kind === 'leave') { const n = daysTaken(state.holidays, r); return `${TYPES[r.type].name} leave, ${span(r.from, r.to)}, ${n} ${n === 1 ? 'day' : 'days'}`; }
  if (r.kind === 'regularise') return `${short(r.date)}, ${r.from} to ${r.to}`;
  if (r.kind === 'clockin') return `${short(r.date)}, clock in ${r.from}`;
  if (r.kind === 'punch') return `${short(r.date)}, clock ${r.way} ${r.from}, check not passed${r.flags.includes('OUTSIDE_FENCE') ? ', outside the site' : ''}`;
  if (r.kind === 'holiday') return `${state.holidays.find((x) => x.date === r.date)?.name || 'Holiday'}, ${short(r.date)}`;
  if (r.kind === 'overtime') return `${short(r.date)}, ${r.hours} hours`;
  return `${r.days} earned days`;
}

/** A day with a clock in and no clock out, before today. */
export const openDays = (state, personId, today) => state.punches.filter((p) => p.personId === personId && !p.out && p.date < today
  && !state.requests.some((r) => r.personId === personId && r.date === p.date && ['regularise', 'clockin', 'punch'].includes(r.kind) && r.status === 'pending'));

/** The apply tiles: one block with walls that lean different ways. */
export function applyTiles(ctx, w, { columns = 5, hh = 108, size = 92, wide = false } = {}) {
  const cells = KINDS.map((k) => ({ ...k, run: () => ctx.open(k.route) }));
  const leans = [[26, -18, 32, -22], [-22], [28], []];
  const draw = (c, cw, ch) => (wide
    ? row({ width: cw, height: ch, alignItems: 'center', justifyContent: 'center', gap: 10 }, art(c.key, size), medium(c.words, 14))
    : col({ width: cw, height: ch, alignItems: 'center', justifyContent: 'center', gap: 6 }, art(c.key, size), medium(c.words, columns === 3 ? 12 : 14)));
  if (columns === 5) return mosaic(w, [{ hh, leans: leans[0], cells }], draw);
  if (columns === 3) return mosaic(w, [{ hh, leans: [22, -16], cells: cells.slice(0, 3) }, { hh, leans: [-20], cells: cells.slice(3) }], draw, [-8]);
  return mosaic(w, [{ hh, leans: leans[1], cells: cells.slice(0, 2) }, { hh, leans: leans[2], cells: cells.slice(2, 4) }, { hh, leans: [], cells: cells.slice(4) }], draw, [-10, 9]);
}

/** The day, as a ruler whose ticks lean. It shows the shift, today's punches and now. */
export function dayRuler(ctx, w, { hh = 92, start = 8, end = 21, punch, now, small = false } = {}) {
  const { shift } = ctx.store.state;
  const X = (t) => ((Math.min(end, Math.max(start, t)) - start) / (end - start)) * (w - 40) + 16;
  const base = small ? 36 : 60, tall = small ? 20 : 34, low = small ? 10 : 14;
  let b = `<path d="${poly([[X(hours(shift.from)) + K * (tall + 8), base - tall - 8], [X(hours(shift.to)) + K * (tall + 8), base - tall - 8], [X(hours(shift.to)), base], [X(hours(shift.from)), base]], 3)}" fill="${T.pane}"/>`;
  for (let t = start; t <= end + 0.01; t += small ? 1 : 0.25) {
    const whole = Math.abs(t - Math.round(t)) < 0.01, len = whole ? tall : low;
    b += `<path d="M${X(t) + K * len} ${base - len}L${X(t)} ${base}" stroke="${T.edge}" stroke-opacity="${whole ? 0.9 : 0.45}" stroke-width="1"/>`;
  }
  if (punch?.in) {
    const a = hours(punch.in), z = punch.out ? hours(punch.out) : now;
    b += `<path d="${poly([[X(a) + K * 18, base - 18], [X(z) + K * 18, base - 18], [X(z), base], [X(a), base]], 2)}" fill="${T.washFocus}"/>`;
  }
  b += `<path d="M${X(now) + K * (tall + 18)} ${base - tall - 18}L${X(now)} ${base + 2}" stroke="${T.accentInk}" stroke-width="3"/>`;
  const ticks = [];
  for (let t = start; t <= end; t += small ? 3 : 1) ticks.push(h('div', { style: { position: 'absolute', left: X(t) - 14, top: base + 6 } }, text(`${String(t).padStart(2, '0')}:00`, small ? 10 : 10.5, T.ink3)));
  return h('div', { style: { width: w, height: hh, position: 'relative', flexShrink: 0 } },
    svg(w, hh, b, { position: 'absolute', left: 0, top: 0 }), ...ticks,
    small ? null : h('div', { style: { position: 'absolute', left: X(hours(shift.to)) - 96, top: 6 } }, text(shift.name, 11, T.ink3)));
}

// ---- calendar ----
const TEX = {
  holiday: (c) => `<circle cx="3" cy="3" r="1.7" fill="${c}"/>`,
  leave: (c) => `<rect width="6" height="6" fill="${c}"/>`,
  pending: (c) => `<rect width="3.5" height="6" fill="${c}"/>`,
  absent: (c) => `<path d="M0 3h6M3 0v6" stroke="${c}" stroke-width="1.3" fill="none"/>`,
  travel: (c) => `<path d="M0 3h6M3 0v6" stroke="${c}" stroke-width="1.3" fill="none"/>`,
};
const inkOf = (k) => (k === 'absent' ? T.signalInk : k === 'holiday' ? T.accentInk : T.ink2);
export const texture = (k, w = 16, hh = 8) => svg(w, hh, `<defs><pattern id="k" width="6" height="6" patternUnits="userSpaceOnUse">${TEX[k](inkOf(k))}</pattern></defs><path d="${boxPath(0, 0, w, hh, 1.5)}" fill="url(#k)"/>`);
export const legend = (kinds, gapPx = 16) => row({ gap: gapPx, alignItems: 'center', flexWrap: 'wrap' }, ...kinds.map(([k, n]) => row({ gap: 6, alignItems: 'center' }, texture(k), text(n, 11.5, T.ink2))));

/** What each day holds for a person. */
export function marks(ctx, personId) {
  const { state, today } = ctx.store;
  const m = {};
  for (const x of state.holidays) if (!x.optional) m[x.date] = 'holiday';
  for (const r of state.requests) if (r.personId === personId && r.kind === 'leave' && (r.status === 'approved' || r.status === 'pending')) for (const d of range(r.from, r.to)) if (isWorking(state.holidays, d)) m[d] = r.status === 'approved' ? 'leave' : 'pending';
  for (const p of openDays(state, personId, today)) m[p.date] = 'absent';
  return m;
}

/** A month as upright cells with week numbers. `picked` and `between` are the chosen days. */
export function monthGrid(ctx, { month, w, rh = 52, weeks = 6, picked = [], between = [], dayMarks = {}, pick }) {
  const wk = w > 420 ? 36 : 26;
  const cw = (w - wk) / 7;
  const start = gridStart(month);
  let body = `<defs>${Object.entries(TEX).map(([k, f]) => `<pattern id="${k}" width="6" height="6" patternUnits="userSpaceOnUse">${f(inkOf(k))}</pattern>`).join('')}<pattern id="off" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(12)"><path d="M0 0L8 8" stroke="${T.ink3}" stroke-opacity="0.3" stroke-width="1.2"/></pattern></defs>`;
  const kids = [];
  const at = (x, y, node, ww) => h('div', { style: { position: 'absolute', left: x, top: y, width: ww } }, node);
  for (let r = 0; r < weeks; r++) {
    for (let c = 0; c < 7; c++) {
      const d = add(start, r * 7 + c), x = wk + c * cw, y = r * rh + 22;
      const sel = picked.includes(d), inside = between.includes(d), weekend = isWeekend(d), outside = d.slice(0, 7) !== month.slice(0, 7);
      const shape = boxPath(x + 1, y, cw - 2, rh - 2, 3);
      body += `<path d="${shape}" fill="${sel ? T.go : inside ? T.washFocus : weekend ? 'none' : T.pane}"/>`;
      if (weekend) body += `<path d="${shape}" fill="url(#off)"/>`;
      if (dayMarks[d]) body += `<path d="${boxPath(x + 5, y + rh - 9, cw - 10, 6, 1.5)}" fill="url(#${dayMarks[d]})"/>`;
      const num = h('div', { style: { position: 'absolute', left: x, top: y, width: cw, height: rh - 2, alignItems: 'center', justifyContent: 'center' } },
        text(parse(d).getUTCDate(), 15, sel ? T.onAccent : outside || weekend ? T.ink3 : T.ink, { fontWeight: sel ? 700 : 400 }));
      if (pick) { num.props.pressed = sel; kids.push(tap(() => pick(d), num, long(d))); } else kids.push(num);
    }
    kids.push(at(0, r * rh + 22 + rh / 2 - 8, text(`WK ${isoWeek(add(start, r * 7 + 1))}`, wk > 30 ? 9.5 : 8, T.ink3, { fontWeight: 500 }), wk));
  }
  const heads = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((n, c) => at(wk + c * cw, 0, text(n, 11.5, T.ink3, { width: cw, justifyContent: 'center', fontWeight: 500 }), cw));
  const H = weeks * rh + 22;
  return h('div', { style: { width: w, height: H, position: 'relative', flexShrink: 0 } }, svg(w, H, body, { position: 'absolute', left: 0, top: 0 }), ...heads, ...kids);
}
export const monthHead = (ctx, w, size = 24) => row({ width: w, alignItems: 'center', justifyContent: 'space-between' },
  deco(`${MONTHS[parse(ctx.ui.month).getUTCMonth()]} ${parse(ctx.ui.month).getUTCFullYear()}`, size),
  buttons([{ label: 'Earlier', run: () => ctx.set({ month: addMonths(ctx.ui.month, -1) }) }, { label: 'Later', run: () => ctx.set({ month: addMonths(ctx.ui.month, 1) }) }], { w: 150, hh: 34, size: 12.5 }));

// ---- people and time ----
export const nextWorking = (ctx, n) => { const out = []; for (let d = ctx.store.today; out.length < n; d = add(d, 1)) if (!isWeekend(d)) out.push(d); return out; };
export function teamStrip(ctx, w, count = 10, names = 72) {
  const { state } = ctx.store;
  const me = ctx.store.viewer();
  const days = nextWorking(ctx, count);
  const people = state.people.filter((p) => p.team === me.team && p.joined <= ctx.store.today).slice(0, 8);
  const cw = (w - names) / count, ch = 26;
  const cell = (p, d) => {
    const hol = state.holidays.some((x) => x.date === d && !x.optional);
    const leave = state.requests.find((r) => r.personId === p.id && r.kind === 'leave' && ['approved', 'pending'].includes(r.status) && r.from <= d && r.to >= d);
    const trip = state.trips.find((t) => t.personId === p.id && t.status !== 'declined' && t.from <= d && t.to >= d);
    const k = hol ? 'holiday' : leave ? (leave.status === 'approved' ? 'leave' : 'pending') : trip ? 'travel' : null;
    const shape = boxPath(0, 0, cw - 2, ch, 2);
    return svg(cw, ch, k ? `<defs><pattern id="k" width="6" height="6" patternUnits="userSpaceOnUse">${TEX[k](inkOf(k))}</pattern></defs><path d="${shape}" fill="url(#k)"/>` : `<path d="${shape}" fill="${T.pane}"/>`);
  };
  return col({ width: w, gap: 5 },
    row({ width: w }, gap(names, 1), ...days.map((d) => text(parse(d).getUTCDate(), 11, T.ink3, { width: cw, justifyContent: 'center' }))),
    ...people.map((p) => row({ width: w, alignItems: 'center' }, text(p.id === me.id ? 'You' : p.name.split(' ')[0], 12.5, T.ink2, { width: names }), ...days.map((d) => cell(p, d)))),
    row({ paddingTop: 6 }, legend([['leave', 'Leave'], ['pending', 'Asked'], ['travel', 'Travel'], ['holiday', 'Holiday']], 12)));
}

/** One balance, big. */
export const figure = (ctx, type, w) => {
  const me = ctx.store.viewer().id;
  const left = balance(ctx.store.state, me, type);
  return col({ gap: 6, width: w }, deco(left, w > 100 ? 50 : 34), text(TYPES[type].name, 12.5, T.ink2), bar(left / TYPES[type].allot, w - 14, 8, T.accent));
};

/** Requests that wait for the viewer: team mates' requests and trips. */
export function waiting(ctx) {
  const { state, viewer, manages } = ctx.store;
  const me = viewer().id;
  return {
    requests: state.requests.filter((r) => r.status === 'pending' && r.personId !== me && manages(r.personId)),
    trips: state.trips.filter((t) => t.status === 'pending' && t.personId !== me && manages(t.personId)),
  };
}
/** A request or trip with what a yes touches, and the two answers. */
export function approvalCard(ctx, item, w) {
  const { state } = ctx.store;
  const p = ctx.store.person(item.personId);
  const trip = !item.kind;
  const away = item.kind === 'leave' ? awayWith(state, p.id, item.from, item.to) : [];
  return panel({ width: w, gap: 10, padding: 16 },
    row({ gap: 12, alignItems: 'center' }, who(p.initials, 36, p.name), col({ gap: 1 }, medium(p.name, 14.5), text(trip ? `${item.city}, ${span(item.from, item.to)}. ${item.why}` : `${REQUEST[item.kind]}: ${describe(state, item)}`, 12.5, T.ink3, { width: w - 80 }))),
    item.reason ? text(`“${item.reason}”`, 13, T.ink2, { width: w - 32 }) : null,
    item.kind === 'leave' ? status('local', away.length ? `Also away: ${away.map((a) => a.name.split(' ')[0]).join(', ')}.` : `Nobody else in ${p.team} is away.`, 12.5) : null,
    buttons([
      { label: trip ? 'Decline' : 'Send back', run: () => ctx.act(trip ? ctx.store.decideTrip(item.id, false) : ctx.store.decide(item.id, false), 'Sent back.') },
      { label: 'Approve', forward: true, run: () => ctx.act(trip ? ctx.store.decideTrip(item.id, true) : ctx.store.decide(item.id, true), 'Approved.') },
    ], { w: w - 32, hh: 44, widths: [1, 1.7] }));
}

export function myRequests(ctx, w, limit = 6) {
  const { state } = ctx.store;
  const mine = state.requests.filter((r) => r.personId === ctx.store.viewer().id).slice(-limit).reverse();
  if (!mine.length) return text('Nothing asked for yet.', 13, T.ink3);
  return col({ width: w, gap: 4 }, ...mine.map((r) => row({ width: w, justifyContent: 'space-between', alignItems: 'center', height: 48 },
    col({ gap: 2 }, medium(describe(state, r), 13.5), text(REQUEST[r.kind], 11.5, T.ink3)),
    row({ gap: 12, alignItems: 'center' }, stateOf(r.status), r.status === 'pending' ? button('Take back', () => ctx.act(ctx.store.withdraw(r.id), 'Taken back.'), { w: 96, hh: 32, size: 12 }) : null))));
}

// ---- letters ----
export function paper(ctx, letter, w) {
  const { state } = ctx.store;
  const c = state.company;
  const signer = ctx.store.person(letter.signedBy || c.signer);
  const s = w / 420;
  const line = (words, extra = {}) => text(words, 13 * s, T.paperInk, { fontFamily: PRINT, lineHeight: 1.55, width: w - 56 * s, ...extra });
  const node = col({ width: w, minHeight: 540 * s, backgroundColor: T.paper, border: `1px solid ${T.line}`, borderRadius: 4, padding: 28 * s, gap: 12 * s, flexShrink: 0 },
    row({ width: w - 56 * s, justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: `2px solid ${c.accent}`, paddingBottom: 10 * s },
      c.logo ? row({ gap: 10 * s, alignItems: 'center' }, h('img', { src: c.logo, style: { height: 26 * s, maxWidth: 110 * s, objectFit: 'contain' } }), text(c.name, 17 * s, T.paperInk, { fontFamily: 'Hyle Grotesk' })) : text(c.name, 19 * s, T.paperInk, { fontFamily: 'Hyle Grotesk' }),
      col({ alignItems: 'flex-end' }, text(c.contact, 9.5 * s, '#55555f'), text(long(letter.at), 9.5 * s, '#55555f'))),
    gap(0, 4), line(/^to /i.test(letter.addressedTo) ? letter.addressedTo : `To ${letter.addressedTo}`), line(letter.title, { fontSize: 16 * s, fontWeight: 500 }),
    ...draft(state, letter).map((p) => line(p)),
    gap(0, 10), line(`For ${c.legal}`),
    letter.status === 'signed'
      ? line(`Signed in the app by ${signer.name}`, { color: '#1a6e43' })
      : col({ width: 160 * s, height: 40 * s, border: '1px dashed #7c7c87', borderRadius: 3, alignItems: 'center', justifyContent: 'center' }, text('Not signed yet', 10 * s, '#65656f')),
    line(`${signer.name}, ${signer.title}`),
    h('div', { style: { flexGrow: 1 } }),
    row({ width: w - 56 * s, justifyContent: 'space-between' }, text(`${c.office}${c.showCode ? `. Check this letter with code ${letter.code}` : ''}`, 9 * s, '#65656f'), c.pageNumbers ? text('1 of 1', 9 * s, '#65656f') : gap(1, 1)));
  node.props.print = true;
  return node;
}

// ---- the graph ----
/** One person's records around them. Locked things show that they are there and nothing else. */
export function graphPicture(ctx, personId, w, hh) {
  const view = personGraph(ctx.store.state, personId, ctx.store.viewer());
  const centre = view.nodes.find((n) => n.id === personId);
  const rest = view.nodes.filter((n) => n.id !== personId);
  // A wide screen puts people and records in a ring. A phone has no room for that, so it uses two columns.
  const narrow = w <= 500;
  const bw = narrow ? 108 : 156;
  const cx = w / 2, cy = hh / 2, rx = w / 2 - 90, ry = hh / 2 - 34;
  const pos = new Map([[personId, [cx, cy]]]);
  const left = Math.ceil(rest.length / 2);
  rest.forEach((n, i) => {
    if (narrow) {
      const side = i % 2, count = side ? rest.length - left : left;
      pos.set(n.id, [side ? w - bw / 2 : bw / 2, count < 2 ? cy : 40 + (Math.floor(i / 2) * (hh - 80)) / (count - 1)]);
    } else {
      const a = -Math.PI / 2 + (i / rest.length) * Math.PI * 2 + 0.2;
      pos.set(n.id, [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
  });
  let body = '';
  const words = [];
  for (const e of view.edges) {
    const [ax, ay] = pos.get(e.from), [bx, by] = pos.get(e.to);
    const hot = e.type === 'is for';
    body += `<path d="M${ax} ${ay}${hot ? `Q${cx + (ax + bx - 2 * cx) * 0.75} ${cy + (ay + by - 2 * cy) * 0.75} ` : 'L'}${bx} ${by}" fill="none" stroke="${hot ? T.accentInk : T.line}" stroke-width="${hot ? 2 : 1.3}"/>`;
    if (!hot && !narrow) words.push(h('div', { style: { position: 'absolute', left: (ax + bx) / 2 - 36, top: (ay + by) / 2 - 8, width: 72, justifyContent: 'center' } }, text(e.type, 10.5, T.ink3, { backgroundColor: T.ground, padding: '0 4px', whiteSpace: 'nowrap' })));
  }
  const box = (n) => {
    const [x, y] = pos.get(n.id);
    const locked = view.locked.has(n.id), mid = n.id === personId;
    const how = narrow && !mid ? view.edges.find((e) => e.from === personId && e.to === n.id)?.type : null;
    return h('div', { style: { position: 'absolute', left: x - bw / 2, top: y - (how ? 32 : 24), width: bw, minHeight: 48, flexDirection: 'column', justifyContent: 'center', alignItems: 'center', padding: '6px 8px', borderRadius: n.kind === 'pay' ? 24 : 8, backgroundColor: locked ? T.ground : mid ? T.control : T.pane, border: `${mid ? 2 : 1}px ${locked ? 'dashed' : 'solid'} ${mid ? T.accentInk : T.edge}` } },
      how ? text(how, 9.5, T.accentInk, { textAlign: 'center' }) : null,
      medium(n.label, narrow ? 11 : 12.5, T.ink, { textAlign: 'center' }),
      text(locked ? 'You cannot open this' : n.sub || '', narrow ? 9.5 : 11, T.ink3, { textAlign: 'center' }));
  };
  return { view, centre, node: h('div', { style: { width: w, height: hh, position: 'relative', flexShrink: 0 } }, svg(w, hh, body, { position: 'absolute', left: 0, top: 0 }), ...words, ...view.nodes.map(box)) };
}

// ---- sign in stand-in ----
export function mePanel(ctx, w) {
  const { state, person, viewer } = ctx.store;
  const me = viewer();
  return col({ width: w, gap: 8 },
    text('There is no server yet, so pick who you are to see what they see. Everyone here is made up.', 13, T.ink2, { width: w }),
    ...['asha', 'vikram', 'meera', 'rahul', 'farah', 'priya', 'imran'].map((id) => {
      const p = person(id);
      const node = row({ width: w, height: 56, alignItems: 'center', gap: 12, padding: '0 14px', borderRadius: 12, backgroundColor: id === me.id ? T.control : T.pane },
        who(p.initials, 34, p.name), col({ gap: 1 }, medium(p.name, 14), text(p.roles.map((r) => state.roles[r].name).join(', '), 11.5, T.ink3)));
      node.props.pressed = id === me.id;
      return tap(() => ctx.signIn(id), node, p.name);
    }),
    row({ width: w, justifyContent: 'flex-end' }, button('Sign-in and checks', () => ctx.open('checks'), { w: 200, hh: 40 })),
    toggle('Dark mode', state.theme === 'dark', () => ctx.store.setTheme(state.theme === 'dark' ? 'light' : 'dark'), { w }),
    row({ width: w, justifyContent: 'flex-end' }, button('Reset sample data', () => { ctx.store.reset(); ctx.open('today'); }, { w: 180, hh: 40 })));
}
