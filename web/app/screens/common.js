// Pieces the module screens share, so that each is written once for wide and narrow.
import { T, row, col, text, deco, medium, label, field, button, panel, tap } from '../kit.js';

export const money = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const value = (ctx, key, fallback = '') => ctx.ui.form[key] ?? fallback;

/** A field bound to the screen's form. Typed fields keep their words without a redraw. */
export function input(ctx, name, key, w, { type = 'text', fallback = '', options, placeholder } = {}) {
  const typed = type === 'text' || type === 'number' || type === 'textarea';
  return field(name, { key: `${ctx.route}:${key}`, type, options, placeholder, value: value(ctx, key, fallback), set: (v) => (typed ? ctx.type({ [key]: v }) : ctx.form({ [key]: v })) }, { w });
}
export const pick = (ctx, name, key, w, options, fallback = '') => input(ctx, name, key, w, { type: 'select', options, fallback });

/** One record: a name, a line under it, something on the right, and perhaps a press. */
export function card(w, { title, sub, right, run, on = false, below }) {
  const node = col({ width: w, padding: '12px 16px', borderRadius: 8, gap: 8, backgroundColor: on ? T.control : T.pane, flexShrink: 0 },
    row({ width: w - 32, justifyContent: 'space-between', alignItems: 'center', gap: 12 },
      col({ gap: 3, flexShrink: 1, minWidth: 0 }, medium(title, 14), sub ? text(sub, 12.5, T.ink3) : null), right || null),
    below || null);
  if (on) node.props.pressed = true;
  return run ? tap(run, node, title) : node;
}
export const section = (title, w, ...nodes) => col({ width: w, gap: 8, flexShrink: 0 }, label(title), ...nodes);
export const empty = (words) => text(words, 13.5, T.ink3);
export const note = (words, w) => text(words, 12, T.ink3, { width: w });
export const chip = (words, on, run) => {
  const node = row({ padding: '7px 13px', borderRadius: 2, backgroundColor: on ? T.accent : T.control }, text(words, 12.5, on ? T.onAccent : T.ink, { fontWeight: on ? 700 : 500, lineHeight: 1.1 }));
  node.props.pressed = on;
  return tap(run, node, words);
};
export const chips = (w, items) => row({ width: w, gap: 8, flexWrap: 'wrap', flexShrink: 0 }, ...items.map(([words, on, run]) => chip(words, on, run)));
export const figures = (w, items) => {
  const per = w > 500 ? items.length : 2;
  const cw = (w - 10 * (per - 1)) / per;
  return row({ width: w, gap: 10, flexWrap: 'wrap', flexShrink: 0 }, ...items.map(([v, words]) => panel({ width: cw, padding: 14, gap: 4, borderRadius: 8 }, deco(v, w > 500 ? 30 : 24), text(words, 12, T.ink3))));
};
/** Lines of [name, amount]. */
export const lines = (w, rows, { strong } = {}) => col({ width: w, flexShrink: 0 }, ...rows.map(([name, amount]) => row({ width: w, justifyContent: 'space-between', height: 28, alignItems: 'center', borderBottom: `1px solid ${T.line}` },
  text(name, 13, strong ? T.ink : T.ink2), (strong ? medium : text)(typeof amount === 'number' ? money(amount) : amount, 13))));
export const actions = (w, ...items) => row({ width: w, gap: 10, flexWrap: 'wrap', flexShrink: 0 }, ...items.filter(Boolean).map(([words, run, forward, bw]) => button(words, run, { w: bw || 150, hh: 40, size: 13, forward })));

export async function copy(ctx, words, done) {
  try { await navigator.clipboard.writeText(words); ctx.say(done); } catch { ctx.say('Copying is not allowed here.'); }
}
const cell = (v) => {
  let s = String(v ?? '');
  // A spreadsheet must read a name as a name, never as a formula.
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const csv = (rows) => rows.map((r) => r.map(cell).join(',')).join('\n');

/** Ask for a file and read it. */
export function chooseFile(accept, asText, done) {
  if (typeof document === 'undefined') return;
  const el = document.createElement('input');
  el.type = 'file';
  el.accept = accept;
  el.onchange = () => {
    const file = el.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => done(reader.result, file);
    if (asText) reader.readAsText(file); else reader.readAsDataURL(file);
  };
  el.click();
}
export const canPrint = () => !window.Capacitor?.isNativePlatform?.() && window.self === window.top;
