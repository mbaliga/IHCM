// Routing, the screen-local choices, and the redraw loop.
import { T, wear, h, col, text } from './kit.js';
import { paint } from './dom.js';
import { createStore } from './store.js';
import { monthStart } from './rules/dates.js';
import { webScreen } from './screens/web.js';
import { phoneScreen } from './screens/phone.js';
import { deviceSecurity } from './device.js';
import { gateFor, flagWords } from './rules/checks.js';
import { lockScreen } from './screens/lock.js';
import { readLocation } from '../vendor/security-kit/location.js';

const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const store = createStore({ storage });
const root = document.getElementById('app');
const note = document.getElementById('note');
const security = deviceSecurity();

const ctx = {
  store,
  route: location.hash.slice(1) || 'today',
  ui: { form: {}, month: monthStart(store.today), picked: null, letter: null, person: null, role: null },
  /** Go to a screen, with the choices it starts with. */
  open(route, choices = {}) {
    const { month, letter, ...form } = choices;
    if (route !== ctx.route) ctx.ui.form = {};
    Object.assign(ctx.ui.form, form);
    if (form.day) ctx.ui.month = monthStart(form.day);
    if (month) ctx.ui.month = month;
    if (letter) ctx.ui.letter = letter;
    ctx.route = route;
    if (location.hash.slice(1) !== route) location.hash = route;
    render();
  },
  /** A choice that changes what is shown. */
  form(patch) { Object.assign(ctx.ui.form, patch); render(); },
  set(patch) { Object.assign(ctx.ui, patch); render(); },
  /** Words being typed are kept without redrawing. */
  type(patch) { Object.assign(ctx.ui.form, patch); },
  say(words) { note.textContent = words; note.hidden = !words; clearTimeout(ctx.timer); ctx.timer = setTimeout(() => { note.hidden = true; }, 3500); },
  /** Show how a change went, and move on if it went through. */
  act(result, done, next) {
    if (!result.ok) return ctx.say(result.reason);
    if (done) ctx.say(done);
    // It went through, so the form starts empty again.
    ctx.ui.form = {};
    if (next) ctx.open(next); else render();
  },
  quiet(result) { if (!result.ok) ctx.say(result.reason); },
  /** Clock in or out, after whatever the company asks for. */
  async punch() {
    if (ctx.punching) return;
    ctx.punching = true;
    try {
      const me = store.viewer();
      const config = store.state.security;
      if (store.state.punches.find((p) => p.personId === me.id && p.date === store.today)?.out) return ctx.say('You have clocked out for today.');
      if (gateFor(config, 'clock-in')) ctx.say('Checking…');
      const checked = await security.check('clock-in', { config, person: me });
      // Someone else was picked while the check ran.
      if (store.viewer().id !== me.id) return;
      if (checked.needsApproval) return ctx.act(store.askPunch({ flags: checked.flags }), `${checked.reason} Sent to your manager to approve.`);
      if (!checked.ok) return ctx.say(`${checked.reason} You can ask your manager through Missed clock in.`);
      ctx.act(store.punch({ flags: checked.flags, method: checked.method }), flagWords(checked.flags) || 'Saved.');
    } catch (error) {
      console.error(error);
      ctx.say('The check could not be made. You can use Missed clock in.');
    } finally {
      ctx.punching = false;
    }
  },
  /** Change who is using the app. Someone who set up the unlock here is asked for it. */
  async signIn(id) {
    const guarded = Boolean(gateFor(store.state.security, 'sign-in'));
    ctx.device = null;
    ctx.locked = guarded ? { pending: true } : null;
    ctx.ui.form = {};
    store.setViewer(id);
    ctx.open('today');
    if (guarded) await ctx.guard();
  },
  async guard() {
    const id = store.viewer().id;
    const locked = await security.locks(store.state.security, id);
    if (store.viewer().id !== id) return;
    ctx.locked = locked ? { reason: '' } : null;
    render();
  },
  async unlock() {
    if (ctx.unlocking) return;
    ctx.unlocking = true;
    try {
      const me = store.viewer();
      const checked = await security.check('sign-in', { config: store.state.security, person: me });
      if (store.viewer().id !== me.id) return;
      ctx.locked = checked.ok ? null : { reason: checked.reason };
    } catch (error) {
      console.error(error);
      ctx.locked = { reason: 'The check could not be made.' };
    } finally {
      ctx.unlocking = false;
      render();
    }
  },
  /** What this device holds for the person using it. */
  async readDevice() {
    const id = store.viewer().id;
    if (ctx.reading === id) return;
    ctx.reading = id;
    ctx.device = await security.status(id);
    ctx.reading = null;
    render();
  },
  /** One change to what the device holds, then look again. */
  async onDevice(work, done) {
    if (ctx.working) return;
    ctx.working = true;
    try {
      const result = await work(security);
      if (!result.ok) ctx.say(result.reason);
      else if (done) ctx.say(done);
    } finally {
      ctx.working = false;
      ctx.ui.form = {};
      ctx.device = null;
      render();
    }
  },
  /** Fill the new site's place from where this device is. */
  async useHere() {
    ctx.say('Finding where you are…');
    const { fix } = await readLocation();
    if (!fix) return ctx.say('The location could not be read.');
    ctx.form({ lat: fix.lat.toFixed(5), lng: fix.lng.toFixed(5) });
    ctx.say(`Filled in, give or take ${Math.round(fix.accuracyM)} m.`);
  },
};

let drawing = false;
function render() {
  if (drawing) return;
  drawing = true;
  try {
    const { theme, company } = store.state;
    wear(theme, company.accent);
    const phone = window.innerWidth < 820;
    ctx.width = phone ? window.innerWidth : 1440;
    ctx.height = root.clientHeight || window.innerHeight;
    document.documentElement.dataset.layout = phone ? 'phone' : 'web';
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.setProperty('--ground', T.ground);
    document.documentElement.style.setProperty('--ink', T.ink);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', T.ground);
    root.style.zoom = phone ? 1 : Math.min(1, document.documentElement.clientWidth / 1440);
    paint(root, ctx.locked ? lockScreen(ctx) : phone ? phoneScreen(ctx) : webScreen(ctx));
  } catch (error) {
    console.error(error);
    paint(root, col({ padding: 24, gap: 8 }, text('This screen could not be drawn.', 16), text(error.message, 13, T.ink3)));
  } finally {
    drawing = false;
  }
}

store.subscribe(render);
if (gateFor(store.state.security, 'sign-in')) { ctx.locked = { pending: true }; ctx.guard(); }
window.addEventListener('hashchange', () => { const route = location.hash.slice(1) || 'today'; if (route !== ctx.route) { ctx.ui.form = {}; ctx.route = route; render(); } });
let width = window.innerWidth;
window.addEventListener('resize', () => { if (window.innerWidth !== width || !document.activeElement?.dataset?.key) { width = window.innerWidth; render(); } });
setInterval(() => { if (ctx.route === 'today' && !document.activeElement?.dataset?.key) render(); }, 60000);
render();
