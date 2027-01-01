// The directory, hiring and assets.
import { T, row, col, text, medium, status, toggle, who, tap } from '../kit.js';
import { long, short } from '../rules/dates.js';
import { STAGES, ASSET_KINDS } from '../hr/people.js';
import { packOf } from '../hr/pay.js';
import { money, value, input, pick, card, section, empty, note, chips, lines, actions } from './common.js';

const teams = (state) => [...new Set(state.people.map((p) => p.team))].sort();
const options = (list) => list.map((x) => [x, x]);
const peopleOptions = (state, none) => [['', none], ...state.people.map((p) => [p.id, p.name])];
const face = (p, w, ctx, sub) => card(w, { title: p.name, sub: sub || `${p.title}, ${p.team}`, right: who(p.initials, 34, p.name), run: () => ctx.open(`people/${p.id}`) });

function profile(ctx, p) {
  const { state, viewer, can, today } = ctx.store;
  const me = viewer();
  const self = me.id === p.id;
  const boss = p.managerId && ctx.store.person(p.managerId);
  const reports = state.people.filter((x) => x.managerId === p.id);
  const held = state.assets.filter((a) => a.holderId === p.id);
  const editor = can('people.edit', p.id);
  const payer = can('pay.change', p.id) && !self;
  const states = Object.entries(packOf(state).states);
  const v = (k) => value(ctx, k, p[k] ?? '');
  return {
    title: p.name, sub: `${p.title}, ${p.team}`, back: 'people',
    main: (w) => [
      lines(w, [['Employee code', p.code], ['Joined', long(p.joined)], ['Works in', packOf(state).states[p.state] || p.state], ['Manager', boss ? boss.name : 'None'],
        ...(self || can('people.contact', p.id) ? [['Address', p.address || 'Not given']] : []), ...(self || can('pay.see', p.id) ? [['Yearly pay', money(p.pay)]] : []), ...(p.leaveOn ? [['Last day', long(p.leaveOn)]] : [])]),
      reports.length ? section('Reports to them', w, ...reports.map((x) => face(x, w, ctx))) : null,
      held.length ? section('Holds', w, ...held.map((a) => card(w, { title: a.name, sub: `${a.tag}, since ${long(a.since)}` }))) : null,
    ],
    form: editor || payer ? {
      title: 'Change', open: 'Change details',
      body: (w) => [
        editor ? input(ctx, 'Title', 'title', w, { fallback: p.title }) : null,
        editor ? input(ctx, 'Team', 'team', w, { fallback: p.team }) : null,
        editor ? pick(ctx, 'Manager', 'managerId', w, peopleOptions(state, 'Nobody').filter(([id]) => id !== p.id), p.managerId || '') : null,
        editor ? pick(ctx, 'State they work in', 'state', w, states, p.state) : null,
        editor && p.state === 'MH' ? toggle('Use the women’s profession tax slab', Boolean(v('womenSlab')), () => ctx.form({ womenSlab: !v('womenSlab') }), { w }) : null,
        editor ? toggle('On a fixed-term contract', Boolean(v('fixedTerm')), () => ctx.form({ fixedTerm: !v('fixedTerm') }), { w }) : null,
        payer ? input(ctx, 'Yearly pay, before deductions', 'pay', w, { type: 'number', fallback: p.pay }) : null,
        editor && !self && !p.leaveOn ? input(ctx, 'Last day, if they are leaving', 'lastDay', w, { type: 'date' }) : null,
        editor && !self && !p.leaveOn ? actions(w, ['Record leaving', () => ctx.act(ctx.store.startLeaving(p.id, value(ctx, 'lastDay')), 'Recorded.'), false, 170]) : null,
      ],
      submit: ['Save', () => {
        const changes = {};
        if (editor) Object.assign(changes, { title: v('title'), team: v('team'), managerId: v('managerId') || (p.managerId ? '' : p.managerId), state: v('state'), womenSlab: Boolean(v('womenSlab')), fixedTerm: Boolean(v('fixedTerm')) });
        if (payer) changes.pay = v('pay');
        ctx.act(ctx.store.updatePerson(p.id, changes), 'Saved.', `people/${p.id}`);
      }],
    } : null,
  };
}

function chart(ctx, w) {
  const { state } = ctx.store;
  const branch = (p, depth) => [
    tap(() => ctx.open(`people/${p.id}`), row({ width: w - depth * 26, marginLeft: depth * 26, height: 48, alignItems: 'center', gap: 10, padding: '0 12px', borderRadius: 8, backgroundColor: T.pane, flexShrink: 0 }, who(p.initials, 30, p.name), col({ gap: 1 }, medium(p.name, 13.5), text(p.title, 11.5, T.ink3))), p.name),
    ...state.people.filter((x) => x.managerId === p.id).flatMap((x) => branch(x, depth + 1)),
  ];
  return col({ width: w, gap: 6 }, ...state.people.filter((p) => !p.managerId).flatMap((p) => branch(p, 0)));
}

export const people = {
  id: 'people', title: 'People', line: 'Directory, profiles and who reports to whom',
  shows: () => true,
  view(ctx, sub) {
    const { state, today, can } = ctx.store;
    const p = sub && sub !== 'new' && sub !== 'chart' && ctx.store.person(sub);
    if (p) return profile(ctx, p);
    const tabs = [['people', 'Directory'], ['people/chart', 'Reporting lines']];
    if (sub === 'chart') return { title: 'People', sub: 'Who reports to whom', tabs, main: (w) => [chart(ctx, w)] };
    const q = value(ctx, 'q').toLowerCase();
    const found = state.people.filter((x) => !q || `${x.name} ${x.title} ${x.team}`.toLowerCase().includes(q));
    return {
      title: 'People', sub: `${state.people.length} in the company`, tabs,
      main: (w) => {
        const per = w > 700 ? 2 : 1, cw = (w - 10 * (per - 1)) / per;
        return [
          row({ width: w, gap: 10, alignItems: 'flex-end' }, input(ctx, null, 'q', w - 120, { placeholder: 'Name, title or team' }), actions(110, ['Find', () => ctx.form({}), false, 110])),
          row({ width: w, gap: 10, flexWrap: 'wrap' }, ...found.map((x) => face(x, cw, ctx))),
          found.length ? null : empty('Nobody matches.'),
        ];
      },
      form: can('people.edit') ? {
        title: 'New person', open: 'Add a person',
        body: (w) => [
          input(ctx, 'Name', 'name', w), input(ctx, 'Title', 'title', w), pick(ctx, 'Team', 'team', w, [['', 'Pick a team'], ...options(teams(state))]),
          pick(ctx, 'Manager', 'managerId', w, peopleOptions(state, 'Nobody')), input(ctx, 'First day', 'joined', w, { type: 'date', fallback: today }),
          can('pay.change') ? input(ctx, 'Yearly pay', 'pay', w, { type: 'number' }) : note('Payroll sets their pay.', w),
        ],
        submit: ['Add them', () => {
          const result = ctx.store.addPerson({ name: value(ctx, 'name'), title: value(ctx, 'title'), team: value(ctx, 'team'), managerId: value(ctx, 'managerId'), joined: value(ctx, 'joined', today), pay: value(ctx, 'pay') });
          ctx.act(result, 'Added, with a joining list.', result.ok ? `people/${result.id}` : null);
        }],
      } : null,
    };
  },
};

const hires = (ctx, o) => ctx.store.can('hiring.manage') || o.managerId === ctx.store.viewer().id;

function candidate(ctx, c) {
  const { state, can } = ctx.store;
  const o = state.openings.find((x) => x.id === c.openingId);
  return {
    title: c.name, sub: `${o.title}, ${c.stage}`, back: 'hiring',
    main: (w) => [
      c.stage === 'Joined' ? status('ok', 'Joined. They are in People.', 13.5) : section('Stage', w, chips(w, STAGES.filter((s) => s !== 'Joined').map((s) => [s, c.stage === s, () => ctx.act(ctx.store.moveCandidate(c.id, s))]))),
      section('Notes', w, ...(c.notes.length ? c.notes.map((n) => card(w, { title: n.text, sub: `${ctx.store.person(n.by).name}, ${short(n.at)}` })) : [empty('No notes yet.')])),
      input(ctx, 'Add a note', 'text', w), actions(w, ['Save note', () => { const r = ctx.store.noteCandidate(c.id, value(ctx, 'text')); if (r.ok) ctx.ui.form = {}; ctx.act(r, 'Saved.'); ctx.form({}); }, false, 140]),
    ],
    form: can('hiring.manage') && c.stage !== 'Joined' ? {
      title: 'Offer', open: 'Make an offer',
      body: (w) => [
        input(ctx, 'Yearly pay offered', 'pay', w, { type: 'number', fallback: c.pay || '' }),
        input(ctx, 'Joining day', 'joinOn', w, { type: 'date', fallback: c.joinOn }),
        c.stage === 'Offer' && c.pay > 0 ? status('ok', `Offer recorded: ${money(c.pay)}, from ${long(c.joinOn)}.`, 12.5) : null,
        c.stage === 'Offer' && c.pay > 0 ? actions(w, ['They accepted', () => { const r = ctx.store.hire(c.id); ctx.act(r, 'Added to People, with a joining list.', r.ok ? `people/${r.id}` : null); }, false, 170]) : null,
        note('This records the offer. Send the letter yourself.', w),
      ],
      submit: ['Record offer', () => ctx.act(ctx.store.setOffer(c.id, value(ctx, 'pay', c.pay), value(ctx, 'joinOn', c.joinOn)), 'Offer recorded.')],
    } : null,
  };
}

export const hiring = {
  id: 'hiring', title: 'Hiring', line: 'Open roles, candidates and offers',
  shows: (store) => store.can('hiring.manage') || store.state.openings.some((o) => o.managerId === store.viewer().id),
  view(ctx, sub) {
    const { state, can } = ctx.store;
    const c = sub && state.candidates.find((x) => x.id === sub);
    if (c && hires(ctx, state.openings.find((o) => o.id === c.openingId))) return candidate(ctx, c);
    const mine = state.openings.filter((o) => hires(ctx, o));
    const chosen = value(ctx, 'opening', mine.find((o) => o.status === 'open')?.id || '');
    return {
      title: 'Hiring', sub: `${mine.filter((o) => o.status === 'open').length} roles open`,
      main: (w) => [
        ...mine.map((o) => section(`${o.title}, ${o.team}${o.status === 'closed' ? ', closed' : ''}`, w,
          ...state.candidates.filter((x) => x.openingId === o.id).map((x) => card(w, { title: x.name, sub: x.notes[x.notes.length - 1]?.text || 'No notes yet', right: text(x.stage, 12.5, T.ink2), run: () => ctx.open(`hiring/${x.id}`) })),
          can('hiring.manage') ? actions(w, [o.status === 'open' ? 'Close role' : 'Reopen', () => ctx.act(ctx.store.closeOpening(o.id)), false, 130]) : null)),
        mine.length ? null : empty('No open roles.'),
        mine.some((o) => o.status === 'open') ? section('Add a candidate', w, pick(ctx, null, 'opening', w, mine.filter((o) => o.status === 'open').map((o) => [o.id, o.title]), chosen), input(ctx, null, 'candidate', w, { placeholder: 'Their name' }),
          actions(w, ['Add', () => { const r = ctx.store.addCandidate(chosen, value(ctx, 'candidate')); if (r.ok) ctx.ui.form = {}; ctx.act(r, 'Added.'); ctx.form({}); }, true, 130])) : null,
      ],
      form: can('hiring.manage') ? {
        title: 'New role', open: 'Open a role',
        body: (w) => [input(ctx, 'Title', 'title', w), pick(ctx, 'Team', 'team', w, [['', 'Pick a team'], ...options(teams(state))]), input(ctx, 'How many', 'count', w, { type: 'number', fallback: 1 })],
        submit: ['Open role', () => ctx.act(ctx.store.addOpening({ title: value(ctx, 'title'), team: value(ctx, 'team'), count: value(ctx, 'count', 1) }), 'Opened.', 'hiring')],
      } : null,
    };
  },
};

export const assets = {
  id: 'assets', title: 'Assets', line: 'Laptops, cards and who holds them',
  shows: () => true,
  view(ctx) {
    const { state, viewer, can } = ctx.store;
    const manage = can('assets.manage');
    const me = viewer();
    const list = manage ? state.assets : state.assets.filter((a) => a.holderId === me.id);
    return {
      title: 'Assets', sub: manage ? `${state.assets.filter((a) => !a.holderId).length} spare` : 'What you hold',
      main: (w) => (list.length ? list.map((a) => card(w, {
        title: `${a.name}, ${a.tag}`, sub: a.holderId ? `${ctx.store.person(a.holderId).name}, since ${long(a.since)}` : 'Spare',
        below: !manage ? null : a.holderId ? actions(w - 32, ['Take back', () => ctx.act(ctx.store.takeAsset(a.id), 'Taken back.'), false, 130])
          : row({ width: w - 32, gap: 10, alignItems: 'flex-end' }, pick(ctx, null, `to-${a.id}`, Math.min(280, w - 172), peopleOptions(state, 'Give to…')), actions(130, ['Give', () => ctx.act(ctx.store.giveAsset(a.id, value(ctx, `to-${a.id}`)), 'Given.'), true, 130])),
      })) : [empty('Nothing is recorded against you.')]),
      form: manage ? {
        title: 'New asset', open: 'Add an asset',
        body: (w) => [input(ctx, 'Tag', 'tag', w, { placeholder: 'TW-LT-015' }), pick(ctx, 'Kind', 'kind', w, options(ASSET_KINDS), 'Laptop'), input(ctx, 'Name', 'name', w, { placeholder: '14 inch laptop' })],
        submit: ['Add asset', () => ctx.act(ctx.store.addAsset({ tag: value(ctx, 'tag'), kind: value(ctx, 'kind', 'Laptop'), name: value(ctx, 'name') }), 'Added.', 'assets')],
      } : null,
    };
  },
};
