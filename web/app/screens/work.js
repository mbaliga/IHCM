// Reviews, goals and skills; the helpdesk; company policies.
import { T, text, status, who } from '../kit.js';
import { short, long, add } from '../rules/dates.js';
import { cycleOf, RATINGS, TICKET_KINDS } from '../hr/work.js';
import { value, input, pick, card, section, empty, note, actions } from './common.js';
import { goalList, skillGrid } from './web.js';

const ratingOptions = [['', 'Pick a rating'], ...RATINGS.map((r, i) => [String(i + 1), r])];
const reviewOf = (state, id, cycle) => state.reviews.find((r) => r.personId === id && r.cycle === cycle);
const teamOf = (ctx) => ctx.store.state.people.filter((p) => p.id !== ctx.store.viewer().id && ctx.store.manages(p.id) && p.joined <= ctx.store.today);

export const growth = {
  id: 'growth', title: 'Growth', line: 'Reviews, goals and skills',
  shows: () => true,
  needs: (ctx) => {
    const cycle = cycleOf(ctx.store.today);
    return teamOf(ctx).filter((p) => { const r = reviewOf(ctx.store.state, p.id, cycle); return r?.self && !r.manager; }).map((p) => ['needs', `${p.name.split(' ')[0]}: review`, 'Their self review is in.', 'Write', () => ctx.open(`growth/${p.id}`)]);
  },
  view(ctx, sub) {
    const { state, viewer, today } = ctx.store;
    const me = viewer();
    const cycle = cycleOf(today);
    const tabs = [['growth', 'Reviews'], ['growth/goals', 'Goals'], ['growth/skills', 'Skills']];
    if (sub === 'goals') return {
      title: 'Growth', sub: 'Goals you own or may see', tabs, main: (w) => [goalList(ctx, w)],
      form: { title: 'New goal', open: 'Add a goal', body: (w) => [input(ctx, 'Goal', 'title', w), input(ctx, 'Due', 'due', w, { type: 'date', fallback: add(today, 90) })], submit: ['Add goal', () => ctx.act(ctx.store.addGoal({ title: value(ctx, 'title'), due: value(ctx, 'due', add(today, 90)) }), 'Added.', 'growth/goals')] },
    };
    if (sub === 'skills') return { title: 'Growth', sub: me.team, tabs, main: (w) => [skillGrid(ctx, w)] };
    const their = sub && sub !== 'new' && teamOf(ctx).find((p) => p.id === sub);
    const write = (title, w, r, fallback) => [
      pick(ctx, 'Rating', 'rating', w, ratingOptions, fallback ? String(fallback.rating) : ''),
      input(ctx, title, 'text', w, { type: 'textarea', fallback: fallback?.text || '' }),
    ];
    const said = (w, title, x) => section(title, w, x ? card(w, { title: x.text, sub: `${RATINGS[x.rating - 1]}, ${short(x.at)}` }) : empty('Not written yet.'));
    if (their) {
      const r = reviewOf(state, their.id, cycle);
      return {
        title: their.name, sub: cycle, back: 'growth',
        main: (w) => [said(w, 'What they wrote', r?.self), said(w, 'What you wrote', r?.manager),
          r?.shared ? status('ok', 'Shared with them.', 13.5) : r?.manager ? actions(w, ['Share with them', () => ctx.act(ctx.store.shareReview(their.id), 'Shared.'), true, 180]) : null],
        form: r?.shared ? null : { title: 'Your review', open: r?.manager ? 'Change your review' : 'Write your review', body: (w) => write('What went well and what next', w, r, r?.manager),
          submit: ['Save review', () => ctx.act(ctx.store.reviewTeam(their.id, Number(value(ctx, 'rating', r?.manager?.rating)), value(ctx, 'text', r?.manager?.text || '')), 'Saved.', `growth/${their.id}`)] },
      };
    }
    const own = reviewOf(state, me.id, cycle);
    const team = teamOf(ctx);
    return {
      title: 'Growth', sub: cycle, tabs,
      main: (w) => [
        said(w, 'Your self review', own?.self),
        own?.shared ? said(w, `From ${ctx.store.person(own.manager.by).name}`, own.manager) : status('wait', 'Your manager’s review appears once they share it.', 13),
        team.length ? section('Your team', w, ...team.map((p) => { const r = reviewOf(state, p.id, cycle); return card(w, { title: p.name, sub: r?.shared ? 'Shared' : r?.manager ? 'Written, not shared' : r?.self ? 'Waiting for your review' : 'No self review yet', right: who(p.initials, 30, p.name), run: () => ctx.open(`growth/${p.id}`) }); })) : null,
      ],
      form: own?.shared ? null : { title: 'Self review', open: own?.self ? 'Change yours' : 'Write yours', body: (w) => write('What you did this half', w, own, own?.self),
        submit: ['Send', () => ctx.act(ctx.store.reviewSelf(Number(value(ctx, 'rating', own?.self?.rating)), value(ctx, 'text', own?.self?.text || '')), 'Sent.', 'growth')] },
    };
  },
};

const answers = (ctx) => ctx.store.can('helpdesk.answer');
const TICKET = { open: ['wait', 'Open'], answered: ['ok', 'Answered'], closed: ['ok', 'Closed'] };

export const helpdesk = {
  id: 'helpdesk', title: 'Helpdesk', line: 'Ask HR, IT or payroll',
  shows: () => true,
  needs: (ctx) => (answers(ctx) ? ctx.store.state.tickets.filter((t) => t.status === 'open' && t.personId !== ctx.store.viewer().id).map((t) => ['needs', `${ctx.store.person(t.personId).name.split(' ')[0]}: ${t.kind} request`, t.subject, 'Open', () => ctx.open(`helpdesk/${t.id}`)]) : []),
  view(ctx, sub) {
    const { state, viewer } = ctx.store;
    const me = viewer();
    const list = state.tickets.filter((t) => t.personId === me.id || answers(ctx)).slice().reverse();
    const t = sub && list.find((x) => x.id === sub);
    const badge = (x) => status(TICKET[x.status][0], TICKET[x.status][1], 12.5);
    if (t) return {
      title: t.subject, sub: `${t.kind}, from ${ctx.store.person(t.personId).name}`, back: 'helpdesk',
      main: (w) => [badge(t), ...t.messages.map((m) => card(w, { title: m.text, sub: `${ctx.store.person(m.by).name}, ${short(m.at)}` })),
        t.status === 'closed' ? null : actions(w, ['Close request', () => ctx.act(ctx.store.closeTicket(t.id), 'Closed.'), false, 160])],
      form: { title: 'Reply', open: 'Reply', body: (w) => [input(ctx, 'Your reply', 'text', w, { type: 'textarea' })], submit: ['Send reply', () => { const r = ctx.store.replyTicket(t.id, value(ctx, 'text')); if (r.ok) ctx.ui.form = {}; ctx.act(r, 'Sent.', `helpdesk/${t.id}`); ctx.form({}); }] },
    };
    return {
      title: 'Helpdesk', sub: answers(ctx) ? 'Everyone’s requests' : 'Your requests',
      main: (w) => (list.length ? list.map((x) => card(w, { title: x.subject, sub: `${x.kind}, ${ctx.store.person(x.personId).name}, ${short(x.at)}`, right: badge(x), run: () => ctx.open(`helpdesk/${x.id}`) })) : [empty('No requests yet.')]),
      form: { title: 'New request', open: 'Ask for help', body: (w) => [pick(ctx, 'Who for', 'kind', w, [['', 'Pick one'], ...TICKET_KINDS.map((k) => [k, k])]), input(ctx, 'Subject', 'subject', w), input(ctx, 'What you need', 'message', w, { type: 'textarea' })],
        submit: ['Send request', () => ctx.act(ctx.store.raiseTicket({ kind: value(ctx, 'kind'), subject: value(ctx, 'subject'), message: value(ctx, 'message') }), 'Sent.', 'helpdesk')] },
    };
  },
};

export const policies = {
  id: 'policies', title: 'Policies', line: 'Company rules, and who has read them',
  shows: () => true,
  needs: (ctx) => ctx.store.state.policies.filter((p) => !ctx.store.state.acks[p.id]?.includes(ctx.store.viewer().id)).slice(0, 1).map((p) => ['wait', 'A policy to read', p.title, 'Open', () => ctx.open(`policies/${p.id}`)]),
  view(ctx, sub) {
    const { state, viewer, can } = ctx.store;
    const me = viewer();
    const editor = can('people.edit');
    const read = (p) => state.acks[p.id]?.includes(me.id);
    const p = sub && state.policies.find((x) => x.id === sub);
    const form = (x) => (editor ? {
      title: x ? 'Change' : 'New policy', open: x ? 'Change this policy' : 'Add a policy',
      body: (w) => [input(ctx, 'Title', 'title', w, { fallback: x?.title || '' }), input(ctx, 'The words', 'body', w, { type: 'textarea', fallback: x?.body || '' }), x ? note('Saving asks everyone to read it again.', w) : null],
      submit: ['Save policy', () => ctx.act(ctx.store.savePolicy({ id: x?.id, title: value(ctx, 'title', x?.title || ''), body: value(ctx, 'body', x?.body || '') }), 'Saved.', x ? `policies/${x.id}` : 'policies')],
    } : null);
    if (p) {
      const missing = state.people.filter((x) => x.joined <= ctx.store.today && !state.acks[p.id]?.includes(x.id));
      return {
        title: p.title, sub: `Version ${p.version}, ${long(p.at)}`, back: 'policies',
        main: (w) => [text(p.body, 15, T.ink, { width: Math.min(w, 640), lineHeight: 1.6 }),
          read(p) ? status('ok', 'You have read this.', 13.5) : actions(w, ['I have read this', () => ctx.act(ctx.store.acknowledge(p.id), 'Noted.'), true, 180]),
          editor ? section(`Not read yet, ${missing.length}`, w, note(missing.map((x) => x.name).join(', ') || 'Everyone has.', w)) : null],
        form: form(p),
      };
    }
    return {
      title: 'Policies', sub: `${state.policies.filter((x) => !read(x)).length} for you to read`,
      main: (w) => state.policies.map((x) => card(w, { title: x.title, sub: `Version ${x.version}`, right: read(x) ? status('ok', 'Read', 12.5) : status('wait', 'To read', 12.5), run: () => ctx.open(`policies/${x.id}`) })),
      form: form(null),
    };
  },
};
