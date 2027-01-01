// Expense claims and benefit plans.
import { T, text, status, toggle, h } from '../kit.js';
import { short } from '../rules/dates.js';
import { CLAIMS } from '../hr/pay.js';
import { money, value, input, pick, card, section, empty, note, actions, chooseFile } from './common.js';

const STATE = { pending: ['wait', 'Waiting'], approved: ['ok', 'Approved'], sentback: ['needs', 'Sent back'], paid: ['ok', 'Paid'] };
const over = (e) => CLAIMS[e.category].cap && e.amount > CLAIMS[e.category].cap;

function receipt(ctx) {
  chooseFile('image/*', false, (data) => {
    const picture = new Image();
    picture.onerror = () => ctx.say('That picture could not be read.');
    picture.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(picture.width, picture.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(picture.width * scale);
      canvas.height = Math.round(picture.height * scale);
      canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
      const small = canvas.toDataURL('image/jpeg', 0.7);
      if (small.length > 420000) return ctx.say('That photo is still too large.');
      ctx.form({ receipt: small });
    };
    picture.src = data;
  });
}
const toDecide = (ctx) => ctx.store.state.expenses.filter((e) => e.status === 'pending' && e.personId !== ctx.store.viewer().id && ctx.store.manages(e.personId));

export const expenses = {
  id: 'expenses', title: 'Expenses', line: 'Claim money back and approve claims',
  shows: () => true,
  needs: (ctx) => toDecide(ctx).map((e) => ['needs', `${ctx.store.person(e.personId).name.split(' ')[0]}: expense`, `${CLAIMS[e.category].name}, ${money(e.amount)}`, 'Review', () => ctx.open('expenses')]),
  view(ctx) {
    const { state, viewer, today } = ctx.store;
    const me = viewer();
    const mine = state.expenses.filter((e) => e.personId === me.id).slice().reverse();
    const waiting = toDecide(ctx);
    const claim = (w, e, whose) => card(w, {
      title: `${whose ? `${ctx.store.person(e.personId).name}: ` : ''}${CLAIMS[e.category].name}, ${money(e.amount)}`,
      sub: `${short(e.date)}. ${e.note}`,
      right: whose ? null : status(STATE[e.status][0], e.status === 'paid' ? `Paid, ${e.paidIn}` : STATE[e.status][1], 12.5),
      below: over(e) || e.receipt || whose ? h('div', { style: { flexDirection: 'column', gap: 8, width: w - 32 } },
        over(e) ? status('needs', `Over the ${money(CLAIMS[e.category].cap)} limit.`, 12.5) : null,
        e.receipt ? h('img', { src: e.receipt, style: { height: 90, maxWidth: w - 32, objectFit: 'contain', alignSelf: 'flex-start' } }) : whose ? text('No receipt attached.', 12, T.ink3) : null,
        whose ? actions(w - 32, ['Send back', () => ctx.act(ctx.store.decideExpense(e.id, false), 'Sent back.'), false, 130], ['Approve', () => ctx.act(ctx.store.decideExpense(e.id, true), 'Approved.'), true, 150]) : null) : null,
    });
    return {
      title: 'Expenses', sub: 'Approved claims are paid with the next payroll',
      main: (w) => [
        waiting.length ? section('Waiting for you', w, ...waiting.map((e) => claim(w, e, true))) : null,
        section('Your claims', w, ...(mine.length ? mine.map((e) => claim(w, e)) : [empty('No claims yet.')])),
      ],
      form: {
        title: 'New claim', open: 'Claim an expense',
        body: (w) => [
          pick(ctx, 'What for', 'category', w, [['', 'Pick one'], ...Object.entries(CLAIMS).map(([k, c]) => [k, c.cap ? `${c.name}, up to ${money(c.cap)}` : c.name])]),
          input(ctx, 'Amount in rupees', 'amount', w, { type: 'number' }),
          input(ctx, 'Day', 'date', w, { type: 'date', fallback: today }),
          input(ctx, 'What it was', 'note', w, { placeholder: 'Cab to the airport' }),
          actions(w, [value(ctx, 'receipt') ? 'Change photo' : 'Add receipt', () => receipt(ctx), false, 150]),
          value(ctx, 'receipt') ? status('ok', 'Receipt attached.', 12.5) : note('The photo is made smaller and kept on this device.', w),
        ],
        submit: ['Send claim', () => ctx.act(ctx.store.claimExpense({ category: value(ctx, 'category'), amount: value(ctx, 'amount'), date: value(ctx, 'date', today), note: value(ctx, 'note'), receipt: value(ctx, 'receipt') }), 'Sent to your manager.', 'expenses')],
      },
    };
  },
};

export const benefits = {
  id: 'benefits', title: 'Benefits', line: 'Health cover and other plans',
  shows: () => true,
  view(ctx) {
    const { state, viewer, can } = ctx.store;
    const me = viewer();
    const inPlan = (id) => state.enrolments.some((e) => e.personId === me.id && e.planId === id);
    const cost = state.plans.filter((p) => inPlan(p.id)).reduce((s, p) => s + p.monthly, 0);
    return {
      title: 'Benefits', sub: cost ? `${money(cost)} comes out of your pay each month` : 'Nothing comes out of your pay',
      main: (w) => state.plans.map((p) => card(w, {
        title: p.name, sub: `${p.detail} ${p.monthly ? `You pay ${money(p.monthly)} a month.` : 'No cost to you.'}`,
        below: toggle(inPlan(p.id) ? 'You are in this plan' : 'Join this plan', inPlan(p.id), () => ctx.act(ctx.store.enrol(p.id)), { w: Math.min(360, w - 32), hh: 44 }),
      })),
      form: can('people.edit') ? {
        title: 'New plan', open: 'Add a plan',
        body: (w) => [input(ctx, 'Name', 'name', w), input(ctx, 'What it covers', 'detail', w), input(ctx, 'Monthly cost to a person', 'monthly', w, { type: 'number', fallback: 0 }), input(ctx, 'Monthly cost to the company', 'employer', w, { type: 'number', fallback: 0 })],
        submit: ['Add plan', () => ctx.act(ctx.store.addPlan({ name: value(ctx, 'name'), detail: value(ctx, 'detail'), monthly: value(ctx, 'monthly', 0), employer: value(ctx, 'employer', 0) }), 'Added.', 'benefits')],
      } : null,
    };
  },
};
