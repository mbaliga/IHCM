import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../web/app/store.js';
import { daysTaken, balance, bestBridge } from '../web/app/rules/leave.js';
import { personGraph, touches } from '../web/app/rules/graph.js';
import { sha256, broken } from '../web/app/rules/audit.js';
import { distanceM, isInside } from '../web/app/rules/presence.js';
import { estimate } from '../web/app/rules/travel.js';
import { draft } from '../web/app/rules/letters.js';
import { add, gridStart, isoWeek } from '../web/app/rules/dates.js';

const TODAY = '2026-12-31';
const make = () => createStore({ today: TODAY, now: () => new Date('2026-12-31T10:05:00') });
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('dates: week numbers and month grids', () => {
  assert.equal(isoWeek('2026-12-31'), 53);
  assert.equal(isoWeek('2027-01-04'), 1);
  assert.equal(gridStart('2027-02-17'), '2027-01-31');
});

test('leave counts working days only', () => {
  const holidays = [{ date: '2027-01-14', name: 'Sankranti' }];
  assert.equal(daysTaken(holidays, { from: '2027-01-13', to: '2027-01-18' }), 3);
  assert.equal(daysTaken(holidays, { from: '2027-01-13', to: '2027-01-13', halfStart: true, halfEnd: true }), 0.5);
  assert.equal(daysTaken(holidays, { from: '2027-01-16', to: '2027-01-17' }), 0);
});

test('a leave request is checked, spoken for, and decided by the manager only', () => {
  const s = make();
  const before = balance(s.state, 'asha', 'earned');
  assert.equal(s.applyLeave({ type: 'earned', from: '2027-02-17', to: '2027-02-19' }).ok, true);
  assert.equal(balance(s.state, 'asha', 'earned'), before - 3);
  assert.equal(s.applyLeave({ type: 'casual', from: '2027-02-18', to: '2027-02-18' }).ok, false);
  assert.equal(s.applyLeave({ type: 'casual', from: '2027-03-01', to: '2027-03-31' }).ok, false);
  const id = s.state.requests.at(-1).id;
  assert.equal(s.decide(id, true).ok, false, 'nobody decides their own');
  s.setViewer('neha');
  assert.equal(s.decide(id, true).ok, false);
  s.setViewer('vikram');
  assert.equal(s.decide(id, true).ok, true);
  assert.equal(s.decide(id, false).ok, false, 'only once');
});

test('a sent back request gives the days back', () => {
  const s = make();
  const before = balance(s.state, 'asha', 'casual');
  s.applyLeave({ type: 'casual', from: '2027-02-17', to: '2027-02-17' });
  const id = s.state.requests.at(-1).id;
  s.setViewer('vikram');
  s.decide(id, false);
  assert.equal(balance(s.state, 'asha', 'casual'), before);
});

test('clocking in outside the office is accepted and flagged', () => {
  const s = make();
  const r = s.punch({ lat: 12.97, lng: 77.59, accuracyM: 20 });
  assert.equal(r.ok, true);
  assert.deepEqual(r.flags, ['OUTSIDE_FENCE']);
  assert.equal(s.punch(null).ok, true, 'clock out');
  assert.equal(s.punch(null).ok, false);
});

test('presence: distance and fence', () => {
  assert.ok(Math.abs(distanceM({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }) - 111195) < 200);
  assert.equal(isInside({ lat: 17.4435, lng: 78.3772, radiusM: 200 }, { lat: 17.4436, lng: 78.3773, accuracyM: 10 }), true);
});

test('approving a regularisation fixes the day', () => {
  const s = make();
  const day = s.state.punches.find((p) => !p.out).date;
  assert.equal(s.apply('regularise', { date: day, from: '10:00', to: '18:40' }).ok, true);
  const id = s.state.requests.at(-1).id;
  s.setViewer('vikram');
  s.decide(id, true);
  assert.equal(s.state.punches.find((p) => p.personId === 'asha' && p.date === day).out, '18:40');
});

test('optional holidays stop at two', () => {
  const s = make();
  for (const date of ['2027-01-01', '2027-02-05']) assert.equal(s.apply('holiday', { date }).ok, true);
  assert.equal(s.apply('holiday', { date: '2027-02-12' }).ok, false);
});

test('a colleague sees a locked pay record, no private goal, and no link from a trip to a goal', () => {
  const s = make();
  const colleague = personGraph(s.state, 'asha', s.person('neha'));
  assert.ok(colleague.locked.has('pay:asha'));
  assert.ok(!colleague.nodes.some((n) => n.id === 'g2'));
  assert.ok(!colleague.edges.some((e) => e.type === 'is for'));
  assert.ok(!colleague.nodes.some((n) => n.kind === 'letter'));
  const own = personGraph(s.state, 'asha', s.person('asha'));
  assert.equal(own.locked.size, 0);
  assert.ok(own.edges.some((e) => e.type === 'is for'));
  assert.ok(touches(colleague, 'asha').some((p) => p.end === 'pay:asha'));
  assert.deepEqual(touches(colleague, 'pay:asha'), []);
});

test('HR sees pay only once given pay access, and nobody changes their own', () => {
  const s = make();
  assert.ok(personGraph(s.state, 'asha', s.person('meera')).locked.has('pay:asha'));
  s.setViewer('farah');
  assert.equal(s.setPermission('superadmin', 'pay.see', false).ok, false);
  assert.equal(s.setPermission('hr', 'pay.see', true).ok, true);
  assert.equal(s.setRole('farah', 'superadmin', false).ok, false);
  assert.equal(personGraph(s.state, 'asha', s.person('meera')).locked.size, 0);
});

test('letters: pay only when asked, and someone else signs', () => {
  const s = make();
  const asked = s.state.letters.find((l) => l.id === 'x1');
  assert.ok(draft(s.state, asked).join(' ').includes('18,40,000'));
  assert.ok(!draft(s.state, { ...asked, includePay: false }).join(' ').includes('18,40,000'));
  assert.equal(s.signLetter('x1').ok, false);
  s.setViewer('meera');
  assert.equal(s.signLetter('x1').ok, true);
});

test('trips: estimate and policy', () => {
  assert.equal(estimate('Pune', '2027-01-19', '2027-01-20').total, 16500);
  assert.equal(estimate('Delhi', '2027-01-19', '2027-01-20').over.length >= 1, true);
});

test('the audit chain notices an edit', () => {
  assert.equal(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const s = make();
  s.applyLeave({ type: 'casual', from: '2027-02-17', to: '2027-02-17' });
  assert.equal(broken(s.state.audit), null);
  const edited = structuredClone(s.state.audit);
  edited[1].what = 'nothing happened';
  assert.equal(broken(edited), 2);
});

test('records survive a restart, and the sample has a long weekend to suggest', () => {
  const storage = memory();
  const a = createStore({ storage, today: TODAY });
  a.applyLeave({ type: 'casual', from: '2027-02-17', to: '2027-02-17' });
  const b = createStore({ storage, today: TODAY });
  assert.equal(b.state.requests.length, a.state.requests.length);
  assert.equal(b.state.theme, 'light');
  const bridge = bestBridge(b.state, 'asha', TODAY);
  assert.ok(bridge && bridge.off >= 4 && bridge.day > add(TODAY, 0));
});

test('a logo must be a small picture, and only setup may change it', () => {
  const store = createStore({ today: '2026-12-31' });
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(store.setCompany('logo', png).ok, false);
  store.setViewer('farah');
  assert.equal(store.setCompany('logo', png).ok, true);
  assert.equal(store.setCompany('logo', 'https://example.com/a.png').ok, false);
  assert.equal(store.setCompany('logo', `data:image/png;base64,${'A'.repeat(300000)}`).ok, false);
  assert.equal(store.setCompany('logo', '').ok, true);
});
