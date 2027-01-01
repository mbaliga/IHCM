import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../web/app/store.js';
import pack from '../web/app/packs/in.js';
import { validatePack, refuseOverride, figure } from '../web/app/rules/pack.js';
import { incomeTax, payslip, pfCeiling, serviceYears, gratuity, statutoryWages, professionTax } from '../web/app/rules/payroll.js';
import { balance } from '../web/app/rules/leave.js';
import { csv } from '../web/app/screens/common.js';

const DAY = '2027-01-31';
const store = (viewer) => { const s = createStore({ today: '2027-01-01' }); if (viewer) s.setViewer(viewer); return s; };

test('the India pack is complete and dated', () => {
  assert.equal(validatePack(pack, pack), null);
  assert.equal(figure(pack, 'pf.ceiling', '2026-09-16'), 15000);
  assert.equal(figure(pack, 'pf.ceiling', '2026-09-17'), 25000);
  assert.equal(pfCeiling(pack, '2026-09'), 19667);
});

test('a pack that lacks a figure or has the wrong shape is refused', () => {
  const copy = () => structuredClone(pack);
  const missing = copy(); delete missing.figures['tax.cess'];
  assert.match(validatePack(missing, pack), /lacks/);
  const odd = copy(); odd.figures['tax.cess'].values[0].value = 'four';
  assert.match(validatePack(odd, pack), /expected form/);
  const open = copy(); open.figures['tax.new.slabs'].values[0].value = [[400000, 0]];
  assert.match(validatePack(open, pack), /expected form/);
  const noState = copy(); delete noState.figures['pt.KA'];
  assert.equal(validatePack(noState, pack), null);
});

test('income tax: rebate, marginal relief, surcharge and cess', () => {
  assert.equal(incomeTax(pack, 'new', 1200000, DAY), 0);
  assert.equal(incomeTax(pack, 'new', 1210000, DAY), 10400);
  assert.equal(incomeTax(pack, 'new', 1300000, DAY), 78000);
  assert.equal(incomeTax(pack, 'old', 500000, DAY), 0);
  // Just over 50 lakh: the surcharge may not take more than the extra income.
  assert.equal(incomeTax(pack, 'new', 5010000, DAY), 1133600);
});

test('a slip adds up, and wages are at least half of pay', () => {
  const s = payslip(pack, { pay: 240000, state: 'TS' }, { month: '2027-01', reimburse: 500 });
  assert.equal(s.gross, 20000);
  assert.equal(s.wages, 16000);
  assert.equal(s.net, s.gross - s.deductions.reduce((a, [, v]) => a + v, 0) + 500);
  assert.deepEqual(s.deductions.find(([n]) => n === 'State insurance'), ['State insurance', 150]);
  assert.equal(statutoryWages(pack, { basic: 20000, hra: 40000, allowance: 0 }, DAY), 30000);
  assert.equal(professionTax(pack, 'KA', 30000, '2027-02'), 300);
});

test('gratuity needs five years and counts a part year over six months', () => {
  assert.deepEqual(serviceYears('2020-08-17', '2027-03-31'), { complete: 6, counted: 7 });
  assert.equal(gratuity(pack, { pay: 2400000, state: 'TS', joined: '2023-01-09' }, '2027-01-21').amount, 0);
  assert.equal(gratuity(pack, { pay: 240000, state: 'TS', joined: '2020-08-17' }, '2027-03-31').amount, Math.round((16000 * 15 * 7) / 26));
});

test('a company may give more than the law and never less', () => {
  assert.match(refuseOverride(pack, 'leave.earned', 14, 'TS', DAY), /at least 15/);
  assert.match(refuseOverride(pack, 'hours.week', 50, 'TS', DAY), /at most 48/);
  assert.match(refuseOverride(pack, 'tax.cess', 0, 'TS', DAY), /cannot be changed/);
  const s = store('farah');
  const before = balance(s.state, 'asha', 'earned');
  assert.equal(s.setPolicy('leave.earned', 20).ok, true);
  assert.equal(balance(s.state, 'asha', 'earned'), before + 2);
  assert.equal(s.removeHoliday('2027-01-26').ok, false);
});

test('only payroll runs pay, and a closed month stays closed', () => {
  assert.equal(store('meera').preparePayroll('2027-01').ok, false);
  const s = store('rahul');
  assert.equal(s.preparePayroll('2027-01').ok, true);
  assert.equal(s.closePayroll('2027-01').ok, true);
  assert.equal(s.closePayroll('2027-01').ok, false);
  assert.equal(s.state.expenses.find((e) => e.id === 'e2').status, 'paid');
  s.setViewer('farah');
  s.setPermission('payroll', 'pay.run', false);
  s.setViewer('rahul');
  assert.equal(s.preparePayroll('2027-01').ok, false);
});

test('a claim is decided by the manager, never by the claimant', () => {
  const s = store('asha');
  assert.equal(s.decideExpense('e1', true).ok, false);
  s.setViewer('vikram');
  assert.equal(s.decideExpense('e1', true).ok, true);
});

test('hiring someone adds them with a joining list', () => {
  const s = store('meera');
  const r = s.hire('c3');
  assert.equal(r.ok, true);
  assert.equal(s.person(r.id).name, 'Fatima Sheikh');
  assert.equal(s.state.journeys[r.id].kind, 'joining');
  assert.equal(store('asha').hire('c3').ok, false);
});

test('nobody changes their own pay or becomes their own manager', () => {
  const s = store('farah');
  assert.equal(s.updatePerson('farah', { pay: 1 }).ok, false);
  assert.equal(s.updatePerson('farah', { managerId: 'asha' }).ok, false);
});

test('a name cannot turn into a spreadsheet formula', () => {
  assert.equal(csv([['=1+1', -5, 'a,b']]), "'=1+1,-5,\"a,b\"");
});
