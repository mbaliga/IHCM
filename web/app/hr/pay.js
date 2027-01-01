// Payroll, expenses and benefits. No money moves here: a run produces payslips and files.
import { add, addMonths, monthStart } from '../rules/dates.js';
import { daysTaken, balance } from '../rules/leave.js';
import { payslip, monthEnd, taxYearStart, statutoryWages, structure, gratuity } from '../rules/payroll.js';
import { figure } from '../rules/pack.js';
import builtIn from '../packs/in.js';

export const packOf = (state) => state.importedPack || builtIn;
export const CLAIMS = { travel: { name: 'Travel', cap: null }, meals: { name: 'Meals', cap: 1000 }, phone: { name: 'Phone and internet', cap: 1500 }, learning: { name: 'Learning', cap: 5000 }, other: { name: 'Other', cap: null } };

const inputsFor = (state, person, month) => {
  const first = `${month}-01`, last = monthEnd(month);
  const days = Number(last.slice(8));
  const mine = (kind) => state.requests.filter((r) => r.personId === person.id && r.kind === kind && r.status === 'approved' && !r.paidIn);
  let lopDays = state.requests.filter((r) => r.personId === person.id && r.kind === 'leave' && r.type === 'unpaid' && r.status === 'approved' && r.from <= last && r.to >= first)
    .reduce((s, r) => s + daysTaken(state.holidays, { from: r.from < first ? first : r.from, to: r.to > last ? last : r.to, halfStart: r.from >= first && r.halfStart, halfEnd: r.to <= last && r.halfEnd }), 0);
  // Days before joining or after leaving are not paid.
  if (person.joined > first) lopDays += Number(person.joined.slice(8)) - 1;
  if (person.leaveOn && person.leaveOn < last) lopDays += days - Number(person.leaveOn.slice(8));
  const from = taxYearStart(month);
  const earlier = (state.payRuns || []).filter((r) => r.status === 'paid' && r.month >= from && r.month < month).map((r) => r.slips[person.id]).filter(Boolean);
  const benefits = (state.enrolments || []).filter((e) => e.personId === person.id).reduce((s, e) => s + (state.plans.find((p) => p.id === e.planId)?.monthly || 0), 0);
  return {
    month, lopDays,
    overtimeHours: mine('overtime').filter((r) => r.date <= last).reduce((s, r) => s + Number(r.hours), 0),
    encashDays: mine('encash').reduce((s, r) => s + Number(r.days), 0),
    reimburse: (state.expenses || []).filter((e) => e.personId === person.id && e.status === 'approved').reduce((s, e) => s + e.amount, 0),
    deduct: benefits,
    paidGross: earlier.reduce((s, x) => s + x.gross, 0),
    paidTax: earlier.reduce((s, x) => s + (x.deductions.find(([n]) => n === 'Income tax')?.[1] || 0), 0),
    policy: state.policy, ...state.statutory,
  };
};

export const onPayroll = (state, month) => state.people.filter((p) => p.pay > 0 && p.joined <= monthEnd(month) && (!p.leaveOn || p.leaveOn >= `${month}-01`));

export function computeRun(state, month) {
  const slips = {};
  for (const p of onPayroll(state, month)) slips[p.id] = payslip(packOf(state), p, inputsFor(state, p, month));
  return slips;
}

/** What is due to someone who is leaving, beyond the last month's slip. */
export function settlement(state, person) {
  const pack = packOf(state), on = person.leaveOn;
  const daily = statutoryWages(pack, structure(person.pay), on) / figure(pack, 'gratuity.divisor', on);
  const earnedDays = Math.max(0, balance(state, person.id, 'earned'));
  const leave = Math.round(daily * earnedDays);
  const g = gratuity(pack, person, on, state.policy);
  const held = state.assets.filter((a) => a.holderId === person.id);
  return { lastDay: on, earnedDays, leave, gratuity: g, total: leave + g.amount, held };
}

export function seedPay(state, today) {
  Object.assign(state, {
    importedPack: null, policy: {}, statutory: { pfOn: true, esiOn: true, pfOnFull: false }, payRuns: [],
    expenses: [
      { id: 'e1', personId: 'asha', category: 'travel', amount: 2140, date: add(today, -6), note: 'Cabs for the client workshop', receipt: '', status: 'pending', paidIn: null },
      { id: 'e2', personId: 'neha', category: 'learning', amount: 3500, date: add(today, -12), note: 'Accessibility course', receipt: '', status: 'approved', paidIn: null },
    ],
    plans: [
      { id: 'b1', name: 'Group health cover', detail: 'You and one partner. The company pays.', monthly: 0, employer: 1400 },
      { id: 'b2', name: 'Parents’ health top-up', detail: 'Adds your parents to the cover.', monthly: 900, employer: 900 },
      { id: 'b3', name: 'Accident cover', detail: 'Paid by the company for everyone.', monthly: 0, employer: 120 },
    ],
    enrolments: [{ personId: 'asha', planId: 'b1', since: '2025-04-01' }, { personId: 'asha', planId: 'b3', since: '2025-04-01' }],
  });
  // Earlier months of this tax year, already paid, so that tax and payslips have a history.
  const month = today.slice(0, 7);
  for (let m = taxYearStart(month); m < month; m = addMonths(monthStart(`${m}-01`), 1).slice(0, 7)) {
    const plain = { ...state, requests: [], expenses: [] };
    state.payRuns.push({ month: m, status: 'paid', slips: computeRun(plain, m) });
  }
}

export function payActions({ get, today, person, viewer, can, manages, log, nextId, no, yes }) {
  const runner = () => can('pay.run');
  return {
    setRegime(regime) {
      if (!['new', 'old'].includes(regime)) return no('Pick the new or the old regime.');
      viewer().regime = regime;
      log(`Chose the ${regime} tax regime`);
      return yes();
    },
    setDeductions(amount) {
      if (!(Number(amount) >= 0)) return no('Give a number.');
      viewer().deductions = Number(amount);
      log('Declared deductions for the old regime');
      return yes();
    },
    preparePayroll(month) {
      const state = get();
      if (!runner()) return no('Only payroll runs pay.');
      if (month > today.slice(0, 7)) return no('That month has not started.');
      const run = state.payRuns.find((r) => r.month === month);
      if (run?.status === 'paid') return no('That month is closed.');
      const next = { month, status: 'draft', preparedBy: viewer().id, slips: computeRun(state, month) };
      state.payRuns = [...state.payRuns.filter((r) => r.month !== month), next].sort((a, b) => a.month.localeCompare(b.month));
      log(`Prepared pay for ${month}`);
      return yes();
    },
    closePayroll(month) {
      const state = get();
      const run = state.payRuns.find((r) => r.month === month);
      if (!runner()) return no('Only payroll closes a month.');
      if (!run || run.status !== 'draft') return no('Prepare that month first.');
      // Work it out again, so that nothing approved since is left behind.
      run.slips = computeRun(state, month);
      run.status = 'paid';
      run.closedBy = viewer().id;
      state.requests.forEach((r) => { if (r.status === 'approved' && run.slips[r.personId] && (r.kind === 'encash' || (r.kind === 'overtime' && r.date <= monthEnd(month)))) r.paidIn = month; });
      state.expenses.forEach((e) => { if (e.status === 'approved' && run.slips[e.personId]) { e.status = 'paid'; e.paidIn = month; } });
      log(`Closed pay for ${month}`);
      return yes();
    },

    claimExpense({ category, amount, date, note, receipt = '' }) {
      if (!CLAIMS[category]) return no('Pick what it was for.');
      if (!(Number(amount) > 0)) return no('Give the amount.');
      if (!date || date > today || date < add(today, -90)) return no('Pick a day in the last 90 days.');
      if (!note?.trim()) return no('Say what it was.');
      if (receipt && (!/^data:image\/(png|jpeg);base64,/.test(receipt) || receipt.length > 420000)) return no('Add a photo under 300 KB.');
      get().expenses.push({ id: nextId('e'), personId: viewer().id, category, amount: Math.round(Number(amount)), date, note: note.trim(), receipt, status: 'pending', paidIn: null });
      log(`Claimed an expense`);
      return yes();
    },
    decideExpense(id, approve) {
      const e = get().expenses.find((x) => x.id === id);
      if (!e || e.status !== 'pending') return no('That claim is no longer waiting.');
      if (e.personId === viewer().id) return no('Someone else decides your own claim.');
      if (!manages(e.personId)) return no('Only their manager decides this.');
      e.status = approve ? 'approved' : 'sentback';
      e.decidedBy = viewer().id;
      log(`${approve ? 'Approved' : 'Sent back'} ${person(e.personId).name}’s expense`);
      return yes();
    },

    enrol(planId) {
      const state = get();
      if (!state.plans.some((p) => p.id === planId)) return no('No such plan.');
      const at = state.enrolments.findIndex((e) => e.personId === viewer().id && e.planId === planId);
      if (at >= 0) state.enrolments.splice(at, 1); else state.enrolments.push({ personId: viewer().id, planId, since: today });
      log(`${at >= 0 ? 'Left' : 'Joined'} a benefit plan`);
      return yes();
    },
    addPlan({ name, detail, monthly, employer }) {
      if (!can('people.edit')) return no('Only HR adds a plan.');
      if (!name?.trim() || !(Number(monthly) >= 0)) return no('Give a name and what it costs a person each month.');
      get().plans.push({ id: nextId('b'), name: name.trim(), detail: detail?.trim() || '', monthly: Number(monthly), employer: Number(employer) || 0 });
      log(`Added the plan ${name.trim()}`);
      return yes();
    },
  };
}
