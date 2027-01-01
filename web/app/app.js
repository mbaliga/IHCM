// Routing, the screen-local choices, and the redraw loop.
import { T, wear, h, col, text } from './kit.js';
import { paint } from './dom.js';
import { createStore } from './store.js';
import { monthStart } from './rules/dates.js';
import { webScreen } from './screens/web.js';
import { phoneScreen } from './screens/phone.js';
import { security } from './security.js';

const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const store = createStore({ storage });
const root = document.getElementById('app');
const note = document.getElementById('note');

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
  async punch() {
    const checked = await security.check('clock-in');
    if (!checked.ok) return ctx.say(checked.reason);
    const save = (fix) => ctx.act(store.punch(fix), fix ? 'Saved.' : 'Saved without a location.');
    if (!navigator.geolocation) return save(null);
    ctx.say('Finding where you are…');
    navigator.geolocation.getCurrentPosition((pos) => save({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracyM: pos.coords.accuracy }), () => save(null), { timeout: 6000, maximumAge: 30000 });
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
    paint(root, phone ? phoneScreen(ctx) : webScreen(ctx));
  } catch (error) {
    console.error(error);
    paint(root, col({ padding: 24, gap: 8 }, text('This screen could not be drawn.', 16), text(error.message, 13, T.ink3)));
  } finally {
    drawing = false;
  }
}

store.subscribe(render);
window.addEventListener('hashchange', () => { const route = location.hash.slice(1) || 'today'; if (route !== ctx.route) { ctx.ui.form = {}; ctx.route = route; render(); } });
let width = window.innerWidth;
window.addEventListener('resize', () => { if (window.innerWidth !== width || !document.activeElement?.dataset?.key) { width = window.innerWidth; render(); } });
setInterval(() => { if (ctx.route === 'today' && !document.activeElement?.dataset?.key) render(); }, 60000);
render();
