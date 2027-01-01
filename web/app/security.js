// The place for the shared security layer: device sign-in, face and voice match, and location fencing across
// several sites. It is being built as a shared module for all apps, so this app only calls it. Until it is
// connected, every check passes and says that nothing was checked.
export const security = {
  connected: false,
  coming: [['Fingerprint or face sign-in on the device', 'Sign-in'], ['Face and voice match, with consent and a way without them', 'Sign-in and clocking in'], ['Fencing for several sites, each one flagging or blocking', 'Clocking in']],
  /** Called before a moment that matters, such as 'clock-in'. */
  async check() { return { ok: true, method: null }; },
};
