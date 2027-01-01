// Sign-in and checks: what is yours on this device, what the company asks for, and what was marked.
import { T, col, row, text, medium, panel, toggle, status, field } from '../kit.js';
import { long, short } from '../rules/dates.js';
import { MOMENTS, flagWords } from '../rules/checks.js';
import { value, input, card, section, empty, note, actions } from './common.js';

const half = (w) => Math.min(w, 420);
const KINDS = { face: 'face', voice: 'voice' };

const asks = (config, moment) => {
  const want = config[MOMENTS[moment]];
  const words = [want.place && config.sites.length ? 'your place' : null, want.unlock ? 'the phone unlock' : null, want.match ? 'your face or voice' : null].filter(Boolean);
  return words.length ? words.join(words.length > 2 ? ', ' : ' and ') : 'nothing extra';
};

const NOTICE = [
  ['What is kept', 'Numbers that describe your face or voice. Never a picture or a recording.'],
  ['Where', 'On this device only, sealed.'],
  ['What for', 'Signing in and clocking in.'],
  ['How long', 'Until you delete it, or after a year unused.'],
  ['Without it', 'Your manager approves your clock in.'],
];

function yours(ctx, w) {
  const me = ctx.store.viewer();
  const config = ctx.store.state.security;
  const held = ctx.device?.personId === me.id ? ctx.device : null;
  if (!held) ctx.readDevice?.();
  const top = [
    status('wait', `Clocking in asks for ${asks(config, 'clock-in')}.`, 13),
    status('wait', `Signing in asks for ${asks(config, 'sign-in')}.`, 13),
  ];
  if (!held) return [...top, empty('Looking at this device…')];
  const run = (work, done) => () => ctx.onDevice(work, done);

  const unlock = card(w, {
    title: 'Phone unlock',
    sub: held.unlock ? 'Set up on this device.' : held.support ? 'Face ID, fingerprint or the screen lock.' : 'This page has no screen lock it can use.',
    below: held.support || held.unlock ? actions(w - 32, [held.unlock ? 'Set up again' : 'Set up', run((s) => s.setUpUnlock(me.id), 'Phone unlock set up.'), !held.unlock]) : null,
  });

  const match = (kind) => {
    const name = KINDS[kind];
    const agreed = Boolean(value(ctx, `agree-${kind}`, false));
    const setUp = () => (value(ctx, `agree-${kind}`, false) ? ctx.onDevice((s) => s.setUp(kind, me.id), `Your ${name} is set up.`) : ctx.say('Read the notice and agree first.'));
    const title = `${name[0].toUpperCase()}${name.slice(1)} match`;
    if (held[kind]) {
      return card(w, {
        title, sub: 'Set up on this device.',
        below: actions(w - 32, held.models ? ['Record again', run((s) => s.setUp(kind, me.id), `Your ${name} is recorded again.`)] : null,
          [`Delete my ${name}`, run((s) => s.remove(kind, me.id), `Your ${name} is deleted.`), false, 170]),
      });
    }
    const why = !held.models ? 'Not in this build.' : !held.unlock ? 'Set up the phone unlock first.' : null;
    return card(w, {
      title, sub: why || 'Not set up.',
      below: why ? null : col({ width: w - 32, gap: 10 },
        toggle('I have read the notice and agree', agreed, () => ctx.form({ [`agree-${kind}`]: !agreed }), { w: half(w - 32) }),
        actions(w - 32, [`Set up my ${name}`, setUp, true, 180])),
    });
  };

  const armed = Boolean(value(ctx, 'erase', false));
  const anything = held.unlock || held.face || held.voice;
  return [
    ...top,
    unlock,
    panel({ width: w, padding: 16, gap: 8, borderRadius: 8 }, medium('Before you set up face or voice', 14),
      ...NOTICE.map(([head, words]) => row({ width: w - 32, gap: 10, alignItems: 'flex-start' }, text(head, 12.5, T.ink3, { width: 92 }), text(words, 12.5, T.ink2, { width: w - 134 })))),
    match('face'),
    match('voice'),
    anything ? actions(w, [armed ? 'Tap again to delete' : 'Delete everything of mine', () => (armed
      ? ctx.onDevice(async (s) => {
        const r = await s.erase(me.id);
        if (r.ok) ctx.say(r.passkeyLeft ? 'Deleted. Remove the passkey in your password settings too.' : 'Deleted.');
        return r;
      })
      : ctx.form({ erase: true })), false, 220]) : null,
  ];
}

function company(ctx, w) {
  const { state } = ctx.store;
  const config = state.security;
  const flip = (moment, key, words) => {
    const on = config[MOMENTS[moment]][key];
    return toggle(words, on, () => ctx.act(ctx.store.setCheck(moment, key, !on)), { w: half(w) });
  };
  const options = [['', 'Any site'], ...config.sites.map((s) => [s.id, s.name])];
  return [
    section('When clocking in', w, flip('clock-in', 'place', 'Check where people are'), flip('clock-in', 'unlock', 'Ask for the phone unlock'), flip('clock-in', 'match', 'Ask for face or voice too')),
    section('When signing in', w, flip('sign-in', 'unlock', 'Ask for the phone unlock'), flip('sign-in', 'match', 'Ask for face or voice too')),
    note('Face and voice come with the phone unlock. At clock in, anyone who cannot pass goes to their manager.', w),
    section('Sites', w, ...(config.sites.length ? config.sites.map((s) => card(w, {
      title: s.name,
      sub: `${s.lat}, ${s.lng}, ${s.radiusM} m. Outside it is ${s.outside === 'block' ? 'refused' : 'flagged'}.`,
      below: actions(w - 32, [s.outside === 'block' ? 'Flag instead' : 'Refuse instead', () => ctx.act(ctx.store.setSiteRule(s.id, s.outside === 'block' ? 'flag' : 'block'), 'Saved.'), false, 160],
        ['Remove', () => ctx.act(ctx.store.removeSite(s.id), 'Removed.'), false, 110]),
    })) : [empty('No sites, so place is not checked.')])),
    config.sites.length > 1 ? section('Who works where', w, note('Someone with no site of their own is held to the strictest one.', w),
      ...state.people.map((person) => field(person.name, { key: `site-${person.id}`, type: 'select', value: person.siteId || '', options, set: (v) => ctx.act(ctx.store.setPersonSite(person.id, v)) }, { w: half(w) }))) : null,
  ];
}

const addSite = (ctx) => ({
  title: 'New site', open: 'Add a site',
  body: (w) => [
    input(ctx, 'Name', 'name', w), input(ctx, 'Latitude', 'lat', w, { type: 'number' }), input(ctx, 'Longitude', 'lng', w, { type: 'number' }),
    input(ctx, 'Radius in metres', 'radiusM', w, { type: 'number', fallback: '200' }),
    toggle('Refuse outside, not only flag', Boolean(value(ctx, 'block', false)), () => ctx.form({ block: !value(ctx, 'block', false) }), { w }),
    actions(w, ['Use where I am', () => ctx.useHere(), false, 170]),
  ],
  submit: ['Add site', () => ctx.act(ctx.store.addSite({ name: value(ctx, 'name'), lat: value(ctx, 'lat'), lng: value(ctx, 'lng'), radiusM: value(ctx, 'radiusM', '200'), outside: value(ctx, 'block', false) ? 'block' : 'flag' }), 'Site added.', 'checks/company')],
});

const marked = (ctx) => {
  const { state, manages, viewer } = ctx.store;
  return state.punches.filter((p) => (p.flags.length || p.approvedBy) && p.personId !== viewer().id && manages(p.personId)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
};
const flagged = (ctx, w) => {
  const list = marked(ctx);
  return list.length ? list.map((p) => card(w, {
    title: `${ctx.store.person(p.personId).name}, ${short(p.date)}`,
    sub: `${p.in || 'No clock in'} to ${p.out || 'now'}. ${flagWords(p.flags)}${p.approvedBy ? ` Approved by ${ctx.store.person(p.approvedBy).name}.` : ''}`.trim(),
  })) : [empty('Nothing is marked.')];
};

export const checks = {
  id: 'checks', title: 'Sign-in and checks', line: 'Phone unlock, face, voice and sites',
  shows: () => true,
  view(ctx, sub) {
    const { state, today, viewer, can, manages } = ctx.store;
    const admin = can('setup.manage');
    const leads = state.people.some((p) => p.id !== viewer().id && manages(p.id));
    const tabs = [['checks', 'Yours'], admin ? ['checks/company', 'Company'] : null, leads ? ['checks/flagged', 'Marked'] : null].filter(Boolean);
    const head = { tabs: tabs.length > 1 ? tabs : null };
    if (sub === 'company' && admin) return { ...head, title: 'Checks and sites', sub: 'What the company asks for', main: (w) => company(ctx, w), form: addSite(ctx) };
    if (sub === 'flagged' && leads) return { ...head, title: 'Marked clock ins', sub: `As of ${long(today)}`, main: (w) => flagged(ctx, w) };
    return { ...head, title: 'Sign-in and checks', sub: 'Yours, on this device', main: (w) => yours(ctx, w) };
  },
};
