import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../web/app/store.js';
import { createSecurity } from '../web/app/security.js';
import { defaultChecks, gateFor, withCheck, flagWords } from '../web/app/rules/checks.js';
import { createVault, memoryStore, MODELS } from '../web/vendor/security-kit/index.js';

const TODAY = '2026-12-31';
const make = (storage) => createStore({ storage, today: TODAY, now: () => new Date('2026-12-31T10:05:00') });
const OFFICE = { lat: 17.4435, lng: 78.3772 };
const AWAY = { lat: 12.97, lng: 77.59 };
const at = (place, accuracyM = 20) => async () => ({ fix: { ...place, accuracyM, atMs: Date.now() } });
const asha = { id: 'asha' };

/** A phone whose unlock answers as told, and face and voice models that always keep one sample. */
function phone({ unlock = 'pass', read = at(OFFICE), face = 'pass' } = {}) {
  const state = { unlock, read, face, forgotten: 0, loads: 0 };
  const keys = memoryStore();
  const vault = createVault({ store: keys });
  const device = {
    deviceSupport: async () => ({ available: true }),
    enrolDevice: async ({ subject }) => ({ method: 'native', keyId: subject, publicKey: 'x' }),
    unlockDevice: async () => ({ status: state.unlock }),
    forgetDevice: async () => { state.forgotten++; return true; },
  };
  const models = {
    available: async () => true,
    load: async () => {
      state.loads++;
      const check = (kind, length) => ({
        enrol: async (id) => { await vault.save(id, kind, MODELS[kind].id, [new Array(length).fill(0.1)]); return { status: 'pass' }; },
        verify: async () => ({ status: state.face }),
      });
      return { face: check('face', 128), voice: check('voice', 256) };
    },
  };
  return { state, security: createSecurity({ keys, vault, device, readLocation: () => state.read(), models }) };
}
const on = (...switches) => switches.reduce((config, [moment, key]) => withCheck(config, moment, key, true), defaultChecks());

test('to start with, only the place is checked and nothing is refused', async () => {
  const config = defaultChecks();
  assert.equal(gateFor(config, 'sign-in'), null);
  const { security, state } = phone();
  const inside = await security.check('clock-in', { config, person: asha });
  assert.deepEqual([inside.ok, inside.flags], [true, []]);
  state.read = at(AWAY);
  const outside = await security.check('clock-in', { config, person: asha });
  assert.deepEqual([outside.ok, outside.flags], [true, ['OUTSIDE_FENCE']]);
  state.read = async () => ({ error: 'denied' });
  const denied = await security.check('clock-in', { config, person: asha });
  assert.deepEqual([denied.ok, denied.flags], [true, ['DENIED']]);
  state.read = at(OFFICE, 900);
  assert.ok((await security.check('clock-in', { config, person: asha })).flags.includes('INACCURATE'));
  assert.throws(() => gateFor(config, 'clockin'), /No security rule/);
});

test('a site may refuse, the strictest holds for someone with no site, and a person’s own site is the one judged', async () => {
  const config = defaultChecks();
  config.sites.push({ id: 'plant', name: 'Plant', ...AWAY, radiusM: 300, outside: 'block' });
  const { security, state } = phone({ read: at({ lat: 18, lng: 79 }) });
  const nowhere = await security.check('clock-in', { config, person: asha });
  assert.deepEqual([nowhere.ok, nowhere.needsApproval], [false, false]);
  const office = await security.check('clock-in', { config, person: { id: 'asha', siteId: 'head-office' } });
  assert.deepEqual([office.ok, office.flagged], [true, true]);
  // At the other site: fine with no site of their own, outside for someone tied to head office.
  state.read = at(AWAY);
  assert.equal((await security.check('clock-in', { config, person: asha })).flagged, false);
  assert.equal((await security.check('clock-in', { config, person: { id: 'asha', siteId: 'head-office' } })).flagged, true);
  // A site that is gone is ignored.
  assert.equal((await security.check('clock-in', { config, person: { id: 'asha', siteId: 'closed' } })).ok, true);
});

test('without the unlock set up, clocking in goes to a person; with it, it passes', async () => {
  const config = on(['clock-in', 'unlock']);
  const { security, state } = phone();
  const before = await security.check('clock-in', { config, person: asha });
  assert.deepEqual([before.ok, before.needsApproval], [false, true]);
  assert.match(before.reason, /not set up/);
  assert.equal((await security.setUpUnlock('asha')).ok, true);
  const after = await security.check('clock-in', { config, person: asha });
  assert.deepEqual([after.ok, after.method], [true, 'device']);
  state.unlock = 'declined';
  assert.equal((await security.check('clock-in', { config, person: asha })).needsApproval, true);
  assert.equal((await security.setUpUnlock('asha')).ok, false, 'replacing it needs the old one');
});

test('face and voice come with the unlock, need a yes, and can be taken back', async () => {
  const config = on(['clock-in', 'match']);
  assert.equal(config.clockIn.unlock, true);
  assert.equal(withCheck(config, 'clock-in', 'unlock', false).clockIn.match, false);
  const { security, state } = phone();
  assert.equal((await security.setUp('face', 'asha')).ok, false, 'the unlock comes first');
  await security.setUpUnlock('asha');
  const unenrolled = await security.check('clock-in', { config, person: asha });
  assert.deepEqual([unenrolled.ok, unenrolled.needsApproval, state.loads], [false, true, 0]);
  assert.equal((await security.setUp('face', 'asha')).ok, true);
  assert.equal((await security.status('asha')).face, true);
  assert.equal((await security.check('clock-in', { config, person: asha })).method, 'device+face');
  state.face = 'fail';
  assert.equal((await security.check('clock-in', { config, person: asha })).needsApproval, true);
  assert.equal((await security.remove('face', 'asha')).ok, true);
  assert.equal((await security.status('asha')).face, false);
  assert.equal((await security.erase('asha')).ok, true);
  assert.equal(state.forgotten, 1);
  assert.deepEqual(await security.status('asha'), { personId: 'asha', support: true, models: true, unlock: false, face: false, voice: false });
});

test('sign-in locks only for someone who set up the unlock, and asks for a face only once they have one', async () => {
  const config = on(['sign-in', 'match']);
  const { security, state } = phone();
  assert.equal(await security.locks(config, 'asha'), false);
  await security.setUpUnlock('asha');
  assert.equal(await security.locks(config, 'asha'), true);
  assert.equal(await security.locks(defaultChecks(), 'asha'), false);
  assert.equal((await security.check('sign-in', { config, person: asha })).ok, true);
  await security.setUp('face', 'asha');
  assert.equal((await security.check('sign-in', { config, person: asha })).method, 'device+face');
  state.face = 'fail';
  const failed = await security.check('sign-in', { config, person: asha });
  assert.deepEqual([failed.ok, failed.needsApproval], [false, false]);
});

test('a clock in that did not pass waits for the manager, and approving it writes the day', () => {
  const s = make();
  assert.equal(s.askPunch({ flags: ['OUTSIDE_FENCE'] }).ok, true);
  assert.equal(s.askPunch().ok, false, 'one is enough');
  assert.equal(s.apply('punch', {}).ok, false);
  const id = s.state.requests.at(-1).id;
  assert.equal(s.decide(id, true).ok, false, 'not your own');
  s.setViewer('vikram');
  assert.equal(s.decide(id, true).ok, true);
  const punch = s.state.punches.find((p) => p.personId === 'asha' && p.date === TODAY);
  assert.deepEqual([punch.in, punch.out, punch.flags, punch.approvedBy], ['10:05', null, ['OUTSIDE_FENCE'], 'vikram']);
  s.setViewer('asha');
  assert.equal(s.askPunch().ok, true, 'the clock out can be asked too');
  assert.equal(s.state.requests.at(-1).way, 'out');
});

test('only setup changes the checks and sites', () => {
  const s = make();
  assert.equal(s.setCheck('clock-in', 'unlock', true).ok, false);
  assert.equal(s.addSite({ name: 'Plant', lat: '12.9', lng: '77.5', radiusM: '200' }).ok, false);
  s.setViewer('farah');
  assert.equal(s.setCheck('clock-in', 'match', true).ok, true);
  assert.equal(s.state.security.clockIn.unlock, true);
  assert.equal(s.setCheck('sign-in', 'place', true).ok, false);
  assert.equal(s.addSite({ name: 'Plant', lat: '', lng: '77.5', radiusM: '200' }).ok, false);
  assert.equal(s.addSite({ name: 'Plant', lat: '12.9', lng: '77.5', radiusM: '5' }).ok, false);
  assert.equal(s.addSite({ name: 'Plant', lat: '12.9', lng: '77.5', radiusM: '200', outside: 'block' }).ok, true);
  const plant = s.state.security.sites.at(-1);
  assert.equal(s.setPersonSite('asha', plant.id).ok, true);
  assert.equal(s.setSiteRule(plant.id, 'flag').ok, true);
  assert.equal(s.removeSite(plant.id).ok, true);
  assert.equal(s.person('asha').siteId, undefined);
});

test('records saved with one circle keep it as the first site', () => {
  const m = new Map();
  const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const first = make(storage);
  first.setTheme('light');
  const [key, saved] = [...m][0];
  const old = JSON.parse(saved);
  delete old.security;
  old.fence = { name: 'head office', lat: 1, lng: 2, radiusM: 300 };
  m.set(key, JSON.stringify(old));
  const again = make(storage);
  assert.deepEqual([again.state.security.sites[0].lat, again.state.security.sites[0].radiusM, again.state.fence], [1, 300, undefined]);
});

test('each mark reads as words', () => {
  assert.equal(flagWords([]), '');
  assert.match(flagWords(['DENIED']), /without a location/);
  assert.match(flagWords(['OUTSIDE_FENCE']), /outside/);
  assert.match(flagWords(['INACCURATE']), /rough/);
});
