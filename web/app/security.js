// The device side of sign-in and clock-in checks, through the shared security kit. What the company asks for is
// kept with its records (rules/checks.js). Device keys, consent and face or voice templates stay on this device,
// in the kit's own store, and never enter the records. Nothing here is binding without a server.
import * as kit from '../vendor/security-kit/index.js';
import { gateFor } from './rules/checks.js';

export const NOTICE_VERSION = 'ihcm-2027-01';

const WHY = {
  'camera-refused': 'The camera is switched off for this app.',
  'camera-or-model': 'The camera or the face model could not start.',
  'camera-stopped': 'The camera stopped.',
  'microphone-refused': 'The microphone was not used.',
  microphone: 'The microphone could not start.',
  'too-little-speech': 'Too little was heard. Speak for a few seconds.',
  'voices-differ': 'The recordings sounded too different. Try somewhere quieter.',
  'too-slow': 'That took too long.',
  'face-lost': 'Keep your face in view.',
  'face-jumped': 'Keep your face in view.',
  'face-changed': 'The face changed partway.',
  'more-than-one-face': 'Only one face in view, please.',
};
export const why = (result) => (result.status === 'declined' ? 'The phone unlock was cancelled.'
  : result.status === 'locked' ? 'Too many tries. Wait 15 minutes.'
    : WHY[result.reason] || 'That did not work. Try again.');

const clear = { ok: true, method: null, flagged: false, needsApproval: false, flags: [] };

/** Everything the device does is handed in, so the rules can be tried without one. */
export function createSecurity({ keys = kit.memoryStore(), vault = kit.createVault({ store: keys }), device = kit, readLocation = kit.readLocation, models = null, screen = null } = {}) {
  const keyOf = (personId) => `device:${personId}`;
  const record = async (personId) => { try { return (await keys.get(keyOf(personId))) || null; } catch { return null; } };
  const unlock = async (personId) => {
    const r = await record(personId);
    return r ? device.unlockDevice(r, { reason: 'Confirm it is you' }) : { status: 'unavailable' };
  };
  const authorise = async (personId) => (await unlock(personId)).status === 'pass';
  const enrolled = async (personId, kind) => {
    try { return Boolean(await vault.load(personId, kind, kit.MODELS[kind].id)); } catch { return false; }
  };

  let loading = null;
  const checkers = () => (loading ??= Promise.resolve(models?.load({ vault, authorise, screen })).catch(() => { loading = null; return null; }));
  const match = async (kind, personId) => {
    // Nothing is loaded and no camera opens for someone who has not set this up.
    if (!(await enrolled(personId, kind))) return { status: 'unavailable', reason: 'not-enrolled' };
    const made = await checkers();
    if (!made) return { status: 'unavailable', reason: 'no-model' };
    try { return await made[kind].verify(personId, { onPrompt: screen?.say }); } finally { screen?.close(); }
  };

  return {
    /** True when this person is to be stopped at sign-in: the company asks, and they have set up the unlock here. */
    async locks(config, personId) {
      return Boolean(gateFor(config, 'sign-in') && await record(personId));
    },

    /** Before a moment that matters: 'clock-in' or 'sign-in'. */
    async check(moment, { config, person }) {
      const has = moment === 'sign-in' ? (await enrolled(person.id, 'face')) || (await enrolled(person.id, 'voice')) : true;
      const gate = gateFor(config, moment, { enrolled: has });
      if (!gate) return { ...clear };
      const runners = {
        location: async () => {
          const reading = await readLocation();
          return gate.sites.some((s) => s.id === person.siteId) ? { ...reading, siteId: person.siteId } : reading;
        },
        device: () => unlock(person.id),
        face: () => match('face', person.id),
        voice: () => match('voice', person.id),
      };
      const checked = await kit.createAppCheck({ moments: { [moment]: gate }, runners }).check(moment);
      const noKey = gate.require.includes('device') && !checked.ok && !(await record(person.id));
      return {
        ...checked,
        reason: noKey && checked.needsApproval ? 'The phone unlock is not set up on this device.' : checked.reason,
        flags: checked.outcome.reasons.filter((r) => r.startsWith('location:')).map((r) => r.slice('location:'.length)),
      };
    },

    /** What this device holds for a person. */
    async status(personId) {
      const support = await Promise.resolve().then(() => device.deviceSupport()).catch(() => null);
      return {
        personId,
        support: Boolean(support?.available),
        models: Boolean(await Promise.resolve(models?.available()).catch(() => false)),
        unlock: Boolean(await record(personId)),
        face: await enrolled(personId, 'face'),
        voice: await enrolled(personId, 'voice'),
      };
    },

    async setUpUnlock(personId) {
      const old = await record(personId);
      // Replacing a set-up needs the old one, so a borrowed, open app cannot take it over.
      if (old) {
        const proof = await device.unlockDevice(old, { reason: 'Confirm it is you' });
        if (proof.status !== 'pass' && proof.status !== 'lost') return { ok: false, reason: 'Unlock with the present set-up first.' };
      }
      try {
        await keys.set(keyOf(personId), await device.enrolDevice({ subject: personId, appName: 'IHCM' }));
        return { ok: true };
      } catch {
        return { ok: false, reason: 'The phone unlock could not be set up here.' };
      }
    },

    /** Call only once the person has read the notice and said yes. */
    async setUp(kind, personId) {
      if (!(await record(personId))) return { ok: false, reason: 'Set up the phone unlock first.' };
      const made = await checkers();
      if (!made) return { ok: false, reason: 'This build does not carry the face and voice models.' };
      const had = await enrolled(personId, kind);
      try {
        await vault.grantConsent(personId, kind, { noticeVersion: NOTICE_VERSION, purpose: 'Signing in and clocking in' });
        const result = await made[kind].enrol(personId, { onPrompt: screen?.say });
        if (result.status === 'pass') return { ok: true };
        // A failed first try leaves no yes behind. A failed second one leaves what was there.
        if (!had) await vault.withdrawConsent(personId, kind);
        return { ok: false, reason: why(result) };
      } catch {
        return { ok: false, reason: 'That could not be saved on this device.' };
      } finally {
        screen?.close();
      }
    },

    /** Takes back consent and deletes the template at once. */
    async remove(kind, personId) {
      try { await vault.withdrawConsent(personId, kind); return { ok: true }; } catch { return { ok: false, reason: 'It could not be deleted. Try again.' }; }
    },

    /** Everything this device holds for a person. A browser passkey can only be removed in password settings. */
    async erase(personId) {
      try {
        const r = await record(personId);
        await vault.erase(personId);
        if (r) await Promise.resolve().then(() => device.forgetDevice(r)).catch(() => false);
        await keys.delete(keyOf(personId));
        return { ok: true, passkeyLeft: r?.method === 'passkey' };
      } catch {
        return { ok: false, reason: 'It could not all be deleted. Try again.' };
      }
    },
  };
}
