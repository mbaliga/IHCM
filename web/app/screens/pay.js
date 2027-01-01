// Payslips, the monthly run and leavers' settlements.
import { T, row, col, text, deco, medium, label, status, panel } from '../kit.js';
import { MONTHS, long } from '../rules/dates.js';
import { statutoryBonus, monthEnd } from '../rules/payroll.js';
import { packOf, settlement, onPayroll } from '../hr/pay.js';
import { money, card, section, empty, note, chips, figures, lines, actions, input, pick, copy, csv, canPrint } from './common.js';

export const monthName = (m) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const runs = (ctx) => ctx.store.can('pay.run');
const total = (slip, list, name) => slip[list].filter(([n]) => n === name).reduce((s, [, v]) => s + v, 0);

export function slipView(ctx, person, slip, w) {
  const { state } = ctx.store;
  const inner = w - 40;
  const two = inner > 520;
  const half = two ? (inner - 24) / 2 : inner;
  const node = panel({ width: w, padding: 20, gap: 14, borderRadius: 8, flexShrink: 0 },
    row({ width: inner, justifyContent: 'space-between', alignItems: 'flex-end' },
      col({ gap: 3 }, deco(monthName(slip.month), 24), text(`${person.name}, ${person.code}, ${state.company.legal}`, 12.5, T.ink3, { width: inner - 170 })),
      col({ alignItems: 'flex-end', gap: 2 }, text('Net pay', 11.5, T.ink3), deco(money(slip.net), 28, T.accentInk))),
    row({ width: inner, gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' },
      col({ width: half, gap: 6 }, label('Earnings'), lines(half, slip.earnings), lines(half, [['Gross', slip.gross]], { strong: true })),
      col({ width: half, gap: 6 }, label('Deductions'), lines(half, slip.deductions.length ? slip.deductions : [['None', 0]]), lines(half, [['Total', slip.taken]], { strong: true }))),
    slip.reimburse ? lines(inner, [['Expenses paid back', slip.reimburse]], { strong: true }) : null,
    col({ width: inner, gap: 6 }, label('The company also pays'), lines(inner, slip.employer.filter(([, v]) => v).map(([n, v]) => [n, v]))),
    note(`${slip.lopDays ? `${slip.lopDays} of ${slip.days} days unpaid. ` : ''}Tax estimate for the year, ${slip.tax.regime} regime: ${money(slip.tax.yearTax)} on ${money(slip.tax.taxable)}.`, inner),
    note(`${packOf(state).name} pack ${slip.pack}. ${packOf(state).notice}`, inner));
  node.props.print = true;
  return node;
}

function mine(ctx, arg) {
  const { state, viewer } = ctx.store;
  const me = viewer();
  const paid = state.payRuns.filter((r) => r.status === 'paid' && r.slips[me.id]).reverse();
  const chosen = paid.find((r) => r.month === arg) || paid[0];
  const regime = ctx.ui.form.regime || me.regime;
  const list = (w) => (paid.length ? paid.map((r) => card(w, { title: monthName(r.month), sub: `Net ${money(r.slips[me.id].net)}`, on: ctx.width > 820 && chosen?.month === r.month, run: () => ctx.open(`pay/slip/${r.month}`) })) : [empty('No payslips yet.')]);
  const slip = (w) => (chosen ? [slipView(ctx, me, chosen.slips[me.id], w), canPrint() ? actions(w, ['Print or save', () => window.print(), true, 170]) : note('Print payslips from the web version.', w)] : []);
  if (arg && ctx.width <= 820) return { title: 'Payslip', back: 'pay', main: (w) => slip(w) };
  return {
    title: 'Pay', sub: `${money(me.pay)} a year, before deductions`,
    main: (w) => (ctx.width > 820 ? [row({ width: w, gap: 24, alignItems: 'flex-start' }, col({ width: 240, gap: 8 }, label('Payslips'), ...list(240)), col({ width: w - 264, gap: 12 }, ...slip(w - 264)))] : [section('Payslips', w, ...list(w))]),
    form: {
      title: 'Your tax', open: 'Tax choices',
      body: (w) => [
        chips(w, [['New regime', regime === 'new', () => ctx.form({ regime: 'new' })], ['Old regime', regime === 'old', () => ctx.form({ regime: 'old' })]]),
        regime === 'old' ? input(ctx, 'Deductions you can claim this year', 'deductions', w, { type: 'number', fallback: me.deductions }) : null,
        note('This changes the estimate from the next pay run. Your filed return is separate.', w),
      ],
      submit: ['Save', () => {
        let result = ctx.store.setRegime(regime);
        if (result.ok && regime === 'old') result = ctx.store.setDeductions(value(ctx, me));
        ctx.act(result, 'Saved.', 'pay');
      }],
    },
  };
}
const value = (ctx, me) => ctx.ui.form.deductions ?? me.deductions;

const register = (ctx, run) => csv([['Code', 'Name', 'Gross', 'Deductions', 'Expenses', 'Net', 'Employer cost'], ...Object.entries(run.slips).map(([id, s]) => { const p = ctx.store.person(id); return [p.code, p.name, s.gross, s.taken, s.reimburse, s.net, s.employerCost]; })]);
const statutory = (ctx, run) => csv([['Code', 'Name', 'Wages', 'PF employee', 'PF employer', 'Pension', 'ESI employee', 'ESI employer', 'Profession tax', 'Welfare fund', 'Income tax'],
  ...Object.entries(run.slips).map(([id, s]) => { const p = ctx.store.person(id); return [p.code, p.name, s.wages, total(s, 'deductions', 'Provident fund'), total(s, 'employer', 'Provident fund'), total(s, 'employer', 'Pension'), total(s, 'deductions', 'State insurance'), total(s, 'employer', 'State insurance'), total(s, 'deductions', 'Profession tax'), total(s, 'deductions', 'Welfare fund'), total(s, 'deductions', 'Income tax')]; })]);

function payRun(ctx) {
  const { state, today } = ctx.store;
  const current = today.slice(0, 7);
  const months = [...new Set([...state.payRuns.map((r) => r.month), current])].sort().slice(-4);
  const month = ctx.ui.form.month || current;
  const run = state.payRuns.find((r) => r.month === month);
  const slips = run ? Object.entries(run.slips) : [];
  const sum = (f) => slips.reduce((s, [, x]) => s + f(x), 0);
  const bonus = onPayroll(state, current).map((p) => [p, statutoryBonus(packOf(state), p, monthEnd(current), state.policy)]).filter(([, v]) => v);
  return {
    title: 'Payroll', sub: !run ? `${monthName(month)} is not prepared yet` : run.status === 'draft' ? `${monthName(month)}, draft` : `${monthName(month)}, closed`,
    main: (w) => [
      chips(w, months.map((m) => [monthName(m), m === month, () => ctx.form({ month: m })])),
      run?.status === 'paid' ? status('ok', 'Closed. Payslips are out.', 13.5) : actions(w, [run ? 'Work out again' : 'Prepare', () => ctx.act(ctx.store.preparePayroll(month), 'Prepared.'), !run, 160], run ? ['Close the month', () => ctx.act(ctx.store.closePayroll(month), 'Closed. Payslips are out.'), true, 180] : null),
      run ? figures(w, [[money(sum((s) => s.gross)), 'Gross'], [money(sum((s) => s.net)), 'Net to people'], [money(sum((s) => s.employerCost)), 'Cost to company'], [String(slips.length), 'People']]) : null,
      run ? section('Set aside to pay', w, lines(w, [
        ['Income tax deducted', sum((s) => total(s, 'deductions', 'Income tax'))],
        ['Provident fund and pension', sum((s) => total(s, 'deductions', 'Provident fund') + s.employer.filter(([n]) => n !== 'State insurance' && n !== 'Welfare fund').reduce((a, [, v]) => a + v, 0))],
        ['State insurance', sum((s) => total(s, 'deductions', 'State insurance') + total(s, 'employer', 'State insurance'))],
        ['Profession tax', sum((s) => total(s, 'deductions', 'Profession tax'))],
        ['Welfare fund', sum((s) => total(s, 'deductions', 'Welfare fund') + total(s, 'employer', 'Welfare fund'))],
      ])) : null,
      run ? actions(w, ['Copy register', () => copy(ctx, register(ctx, run), 'Register copied.'), false, 160], ['Copy statutory', () => copy(ctx, statutory(ctx, run), 'Statutory figures copied.'), false, 160]) : null,
      run ? section('People', w, ...slips.map(([id, s]) => card(w, { title: ctx.store.person(id).name, sub: `Gross ${money(s.gross)}, deductions ${money(s.taken)}${s.reimburse ? `, expenses ${money(s.reimburse)}` : ''}`, right: medium(money(s.net), 14) }))) : null,
      bonus.length ? section('Statutory bonus, due within 8 months of year end', w, lines(w, bonus.map(([p, v]) => [p.name, v]))) : null,
      note('No money moves from here and nothing is filed. Pay and file through your bank and the government sites.', w),
      note(packOf(state).notice, w),
    ],
  };
}

function settle(ctx) {
  const { state } = ctx.store;
  const leavers = state.people.filter((p) => p.leaveOn && p.pay > 0);
  return {
    title: 'Settlements', sub: 'Due on leaving, beyond the last month’s pay',
    main: (w) => (leavers.length ? leavers.map((p) => {
      const s = settlement(state, p);
      return section(`${p.name}, last day ${long(s.lastDay)}`, w, lines(w, [[`Earned leave, ${s.earnedDays} days`, s.leave], [s.gratuity.amount ? `Gratuity, ${s.gratuity.years} years` : `Gratuity, needs ${s.gratuity.need} years`, s.gratuity.amount]]), lines(w, [['Total', s.total]], { strong: true }),
        s.held.length ? status('needs', `Still holds ${s.held.map((a) => a.tag).join(', ')}.`, 13) : status('ok', 'Nothing left to return.', 13));
    }).concat([note('Notice pay, recoveries and tax on these amounts are not worked out here.', w)]) : [empty('Nobody is leaving.')]),
  };
}

export default {
  id: 'pay', title: 'Pay', line: 'Payslips, payroll and settlements',
  shows: () => true,
  needs: (ctx) => {
    const { state, today } = ctx.store;
    const run = state.payRuns.find((r) => r.month === today.slice(0, 7));
    return runs(ctx) && run?.status !== 'paid' ? [['needs', `${monthName(today.slice(0, 7))} pay is open`, run ? 'Check the draft and close it.' : 'Prepare the draft.', 'Open', () => ctx.open('pay/run')]] : [];
  },
  view(ctx, sub, arg) {
    const tabs = runs(ctx) ? [['pay', 'My pay'], ['pay/run', 'Payroll'], ['pay/settle', 'Settlements']] : null;
    const page = runs(ctx) && sub === 'run' ? payRun(ctx) : runs(ctx) && sub === 'settle' ? settle(ctx) : mine(ctx, sub === 'slip' ? arg : null);
    return { tabs: page.back ? null : tabs, ...page };
  },
};
