// The screen kit. Screens are plain trees of boxes and SVG; dom.js puts them on the page. Buttons are angular
// with a hard lower edge, only the ones that take you a step ahead lean, and a state is never told by colour alone.
import { cellPath } from '../vendor/hyle/membrane.js';

export const THEMES = {
  light: {
    name: 'light', ground: '#ffffff', pane: '#f4f4f6', control: '#e9e9ed', pressed: '#dcdce2', line: '#cfcfd7', edge: '#7c7c87', badge: '#ffffff',
    ink: '#17171c', ink2: '#4d4d57', ink3: '#65656f', accent: '#5b45d6', onAccent: '#ffffff', accentInk: '#5b45d6', go: '#5b45d6', goLip: '#2f1c8f', goTop: '#7c69e6',
    quiet: '#e9e9ed', quietLip: '#b4b4bf', quietEdge: '#c3c3cd', local: '#4a5f00', cloud: '#00617d', signal: '#ff5c20', signalInk: '#b23400', ok: '#30a568',
    off: '#83838c', washFocus: 'rgba(142,123,255,0.34)', paper: '#ffffff', paperInk: '#17171c',
  },
  dark: {
    name: 'dark', ground: '#07070a', pane: '#16161a', control: '#212128', pressed: '#2c2c34', line: '#3a3a44', edge: '#74747f', badge: '#34343d',
    ink: '#d9d6d2', ink2: '#a3a19f', ink3: '#878686', accent: '#8e7bff', onAccent: '#ffffff', accentInk: '#a593ff', go: '#6a4ff0', goLip: '#3a22b0', goTop: '#8f7bff',
    quiet: '#27272f', quietLip: '#121217', quietEdge: '#52525e', local: '#ccec75', cloud: '#3ed4ff', signal: '#ff5c20', signalInk: '#ff7a47', ok: '#30a568',
    off: '#83838c', washFocus: 'rgba(142,123,255,0.38)', paper: '#ffffff', paperInk: '#17171c',
  },
};
export let T = THEMES.light;
/** Put on a theme. A company's own accent replaces the violet of the buttons and marks. */
export function wear(name, accent) {
  T = { ...THEMES[name] };
  if (accent && accent.toLowerCase() !== '#5b45d6') {
    const mix = (hex, other, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t) + parseInt(other.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
    Object.assign(T, { accent, go: accent, goLip: mix(accent, '#000000', 0.45), goTop: mix(accent, '#ffffff', 0.25), accentInk: name === 'dark' ? mix(accent, '#ffffff', 0.45) : accent });
  }
}

export const DECO = 'Hyle Grotesk';
export const SANS = 'Sans';
export const PRINT = 'Hyle Print';

export function h(type, props = {}, ...children) {
  const kids = children.flat(9).filter((c) => c !== null && c !== undefined && c !== false);
  const p = { ...props };
  if (type === 'div') p.style = { display: 'flex', boxSizing: 'border-box', ...(p.style || {}) };
  return { type, props: p, kids };
}
export const row = (style, ...c) => h('div', { style: { flexDirection: 'row', ...style } }, ...c);
export const col = (style, ...c) => h('div', { style: { flexDirection: 'column', ...style } }, ...c);
export const gap = (w = 0, hh = 0) => h('div', { style: { width: w, height: hh, flexShrink: 0 } });
export const grow = () => h('div', { style: { flexGrow: 1 } });
/** Make a box pressable. */
export const tap = (fn, node, label) => { node.props.onTap = fn; if (label) node.props.label = label; return node; };

export function text(s, size = 14, color = T.ink, extra = {}) {
  return h('div', { style: { fontFamily: SANS, fontSize: size, color, lineHeight: 1.35, ...extra } }, String(s));
}
export const deco = (s, size = 28, color = T.ink, extra = {}) => text(s, size, color, { fontFamily: DECO, lineHeight: 1.1, ...extra });
export const medium = (s, size = 14, color = T.ink, extra = {}) => text(s, size, color, { fontWeight: 500, ...extra });
export const label = (s, color = T.ink3, extra = {}) => text(s, 11, color, { letterSpacing: 2.2, textTransform: 'uppercase', fontWeight: 500, ...extra });

const base64 = (s) => btoa(unescape(encodeURIComponent(s)));
export function svg(w, hh, body, style = {}, pad = 0) {
  const W = w + pad * 2, H = hh + pad * 2;
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${-pad} ${-pad} ${W} ${H}">${body}</svg>`;
  return h('img', { src: `data:image/svg+xml;base64,${base64(s)}`, width: W, height: H, style: { width: W, height: H, flexShrink: 0, ...style } });
}

// ---- shapes ----
export const K = 0.22; // the one angle
export function poly(pts, radii) {
  const n = pts.length;
  const toward = (a, b, r) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, t = Math.min(r, l / 2); return [a[0] + (dx / l) * t, a[1] + (dy / l) * t]; };
  return pts.map((p, i) => {
    const r = Array.isArray(radii) ? radii[i] : radii;
    const a = toward(p, pts[(i + n - 1) % n], r), b = toward(p, pts[(i + 1) % n], r);
    return `${i ? 'L' : 'M'}${a[0]} ${a[1]}Q${p[0]} ${p[1]} ${b[0]} ${b[1]}`;
  }).join('') + 'Z';
}
export const boxPath = (x, y, w, hh, r = 2) => poly([[x, y], [x + w, y], [x + w, y + hh], [x, y + hh]], r);
export const rule = (hh, color) => svg(2, hh, `<path d="M1 0V${hh}" stroke="${color || T.line}" stroke-width="1.4" fill="none"/>`);
/** An angular button face. `slant` leans its left side; `meet` makes its right side follow a leaning neighbour. */
export function slab(x, w, hh, { slant = false, meet = false, kind = 'quiet' } = {}) {
  const lip = hh >= 44 ? 4 : 3;
  const lean = (dy) => (slant ? K * dy : 0);
  const out = meet ? K * hh : 0;
  const whole = [[x + lean(hh), 0], [x + w + out, 0], [x + w, hh], [x, hh]];
  const face = [[x + lean(hh), 0], [x + w + out, 0], [x + w + (meet ? K * lip : 0), hh - lip], [x + lean(lip), hh - lip]];
  const lit = kind === 'go';
  const rim = lit ? 'stroke="none"' : `stroke="${T.quietEdge}" stroke-width="1"`;
  return `<path d="${poly(whole, 1.5)}" fill="${lit ? T.goLip : T.quietLip}"/><path d="${poly(face, 1.5)}" fill="${lit ? T.go : T.quiet}" ${rim}/>`
    + (lit ? `<path d="M${x + lean(hh) + 1.5} 0.75H${x + w - 1.5}" stroke="${T.goTop}" stroke-width="1.5"/>` : '');
}

// ---- marks: every state has a form, not only a colour ----
export function mark(kind, size = 14) {
  const c = size / 2;
  let b = '';
  if (kind === 'local') b = `<circle cx="${c}" cy="${c}" r="${c * 0.72}" fill="#ccec75" ${T.name === 'light' ? 'stroke="#07070a" stroke-width="1.4"' : ''}/>`;
  if (kind === 'cloud') b = `<circle cx="${c}" cy="${c}" r="${c * 0.66}" fill="none" stroke="${T.cloud}" stroke-width="${size * 0.16}"/>`;
  if (kind === 'needs') b = `<circle cx="${c}" cy="${c}" r="${c * 0.66}" fill="none" stroke="${T.signal}" stroke-width="${size * 0.18}" stroke-linecap="round" stroke-dasharray="${size * 1.25} ${size * 0.82}"/>`;
  if (kind === 'ok') b = `<circle cx="${c}" cy="${c}" r="${c}" fill="${T.ok}"/><path d="M${c * 0.52} ${c * 1.06}L${c * 0.86} ${c * 1.38}L${c * 1.5} ${c * 0.66}" fill="none" stroke="#07070a" stroke-width="${size * 0.13}"/>`;
  if (kind === 'wait') b = `<circle cx="${c}" cy="${c}" r="${c * 0.72}" fill="none" stroke="${T.ink3}" stroke-width="1.3" stroke-dasharray="2.4 2.4"/>`;
  return svg(size, size, b);
}
export const status = (kind, words, size = 13, color) => row({ alignItems: 'center', gap: 7 }, mark(kind, size + 1), text(words, size, color || T.ink2));

// ---- buttons ----
/**
 * Buttons side by side: [{ label, run, forward, on }]. A forward one leans, and its quiet neighbour on the left
 * takes the same angle. `on` marks the choice in a chooser, which stands upright.
 */
export function buttons(items, { w, hh = 48, size = 14, widths } = {}) {
  const parts = widths || items.map(() => w / items.length);
  const total = parts.reduce((a, b) => a + b, 0);
  let at = 0;
  const seg = parts.map((p, i) => { const x0 = at, x1 = at + p * (w / total); at = x1; return [x0 + (i ? 1.5 : 0), x1 - (i === items.length - 1 ? 0 : 1.5)]; });
  const meets = items.map((it, i) => !it.forward && Boolean(items[i + 1]?.forward));
  const body = seg.map(([x0, x1], i) => slab(x0, x1 - x0, hh, { slant: items[i].forward, meet: meets[i], kind: items[i].forward || items[i].on ? 'go' : 'quiet' })).join('');
  return h('div', { style: { width: w, height: hh, position: 'relative', flexShrink: 0 } },
    svg(w, hh, body, { position: 'absolute', left: -3, top: -3 }, 3),
    ...items.map((it, i) => {
      const [x0, x1] = seg[i];
      const lean = it.forward ? K * hh * 0.5 : 0;
      const lit = it.forward || it.on;
      const cell = h('div', { style: { position: 'absolute', left: x0 + lean, top: 0, width: x1 - x0 - lean + (meets[i] ? K * hh * 0.5 : 0), height: hh - 3, alignItems: 'center', justifyContent: 'center' } },
        text(it.label, size, lit ? T.onAccent : T.ink, { fontWeight: lit ? 700 : 500, lineHeight: 1, whiteSpace: 'nowrap' }));
      if (it.on !== undefined) cell.props.pressed = it.on;
      return it.run ? tap(it.run, cell) : cell;
    }));
}
export const button = (words, run, { w = 120, hh = 44, forward = false, size = 14 } = {}) => buttons([{ label: words, run, forward }], { w, hh, size });
/** A forward button with its mark over its name, as Save is drawn. */
export function stacked(words, run, { w = 104, hh = 72, icon = 'tick' } = {}) {
  const ink = T.onAccent;
  const glyph = icon === 'in' ? `<path d="M12 3h6v16h-6M2 11h11M9 6l5 5-5 5" fill="none" stroke="${ink}" stroke-width="2.2"/>` : `<path d="M3 12l5 5 10-11" fill="none" stroke="${ink}" stroke-width="2.2"/>`;
  return tap(run, h('div', { style: { width: w, height: hh, position: 'relative', flexShrink: 0 } },
    svg(w, hh, slab(0, w, hh, { slant: true, kind: 'go' }), { position: 'absolute', left: 0, top: 0 }),
    col({ position: 'absolute', left: K * hh * 0.6, top: 0, width: w - K * hh * 0.6, height: hh - 3, alignItems: 'center', justifyContent: 'center', gap: 4 },
      svg(21, 21, glyph), text(words, 13, ink, { fontWeight: 700, lineHeight: 1 }))), words);
}

// ---- capsules: fields and switches ----
function ground(w, hh, wash) {
  return `<rect width="${w}" height="${hh}" rx="${hh / 2}" fill="${T.pane}"/>` + (wash
    ? `<defs><radialGradient id="w" gradientUnits="userSpaceOnUse" cx="${hh / 2}" cy="${hh / 2}" r="${(w - hh / 2) * 0.55}"><stop offset="0" stop-color="${T.washFocus}"/><stop offset="1" stop-color="${T.washFocus}" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${hh}" rx="${hh / 2}" fill="url(#w)"/>`
    : '');
}
const badge = (filled, hh) => `<g transform="translate(${hh / 2} ${hh / 2}) scale(${hh / 272})">${filled
  ? `<circle r="73" fill="${T.ok}"/><path d="M-28 4L-8 24L30 -20" fill="none" stroke="#07070a" stroke-width="14"/>`
  : `<circle r="45" fill="${T.badge}" stroke="${T.edge}" stroke-width="6"/>`}</g>`;
/**
 * A field: a full pill with a badge on the left, holding a real control.
 * control: { key, type: 'text'|'date'|'time'|'number'|'select', value, placeholder, options, min, max, set }
 */
export function field(name, control, { w, hh = 48 } = {}) {
  // Several lines: the same surface, upright, with room to write.
  if (control.type === 'textarea') {
    const box = h('textarea', { ...control, label: name || control.placeholder, style: { width: w, height: 132, padding: '12px 16px', borderRadius: 14, border: 'none', outline: 'none', resize: 'vertical', backgroundColor: T.pane, fontFamily: SANS, fontSize: 15, lineHeight: 1.5, color: T.ink, colorScheme: T.name, flexShrink: 0 } });
    return name ? col({ gap: 7, width: w }, text(name, 13, T.ink2, { paddingLeft: 4 }), box) : box;
  }
  const filled = control.value !== undefined && control.value !== null && control.value !== '';
  const pill = h('div', { style: { width: w, height: hh, position: 'relative', flexShrink: 0 } },
    svg(w, hh, ground(w, hh) + badge(filled, hh), { position: 'absolute', left: 0, top: 0 }),
    h(control.type === 'select' ? 'select' : 'input', { ...control, label: name || control.placeholder, style: { position: 'absolute', left: hh * 1.02, top: 1, width: w - hh * 1.4, height: hh - 2, fontFamily: SANS, fontSize: Math.round(hh * 0.31), color: T.ink, background: 'transparent', border: 'none', outline: 'none', colorScheme: T.name } }));
  return name ? col({ gap: 7, width: w }, text(name, 13, T.ink2, { paddingLeft: 4 }), pill) : pill;
}
/** A settings row with Hyle's disc: off grey and lying flat, on green and upright. */
export function toggle(words, on, flip, { w, hh = 52 } = {}) {
  const d = hh * 0.74;
  const dot = `<g transform="translate(${hh / 2} ${hh / 2}) scale(${hh / 272})">${on ? `<circle r="70" fill="${T.ok}" opacity="0.28"/>` : ''}<circle r="45" fill="${T.badge}" stroke="${on ? T.ok : T.edge}" stroke-width="7"/></g>`;
  const disc = `<g transform="translate(${w - hh / 2} ${hh / 2})"><circle r="${d / 2}" fill="${on ? T.ok : T.off}"/><rect x="${-d * 0.085}" y="${-d * 0.42}" width="${d * 0.17}" height="${d * 0.84}" rx="${d * 0.085}" fill="#fff" transform="rotate(${on ? 0 : 90})"/></g>`;
  const node = tap(flip, h('div', { style: { width: w, height: hh, position: 'relative', flexShrink: 0 } },
    svg(w, hh, ground(w, hh) + dot + disc, { position: 'absolute', left: 0, top: 0 }),
    h('div', { style: { position: 'absolute', left: hh * 1.05, top: 0, height: hh, alignItems: 'center' } }, text(words, Math.min(14.5, hh * 0.3), T.ink, { lineHeight: 1 }))), words);
  node.props.pressed = Boolean(on);
  return node;
}

/** A person, as a cell. */
export function who(initials, size = 36, seed) {
  return h('div', { style: { width: size, height: size, position: 'relative', flexShrink: 0 } },
    svg(size, size, `<path d="${cellPath(seed || initials, size, size, 'ihcm')}" fill="${T.control}" stroke="${T.edge}" stroke-opacity="0.8"/>`, { position: 'absolute', left: 0, top: 0 }),
    h('div', { style: { position: 'absolute', left: 0, top: 0, width: size, height: size, alignItems: 'center', justifyContent: 'center' } }, medium(initials, Math.round(size * 0.34), T.ink, { lineHeight: 1 })));
}
export const panel = (style, ...c) => col({ backgroundColor: T.pane, borderRadius: 16, padding: 20, ...style }, ...c);
/** Something the app worked out: one plain fact, why, and at most one thing to press. */
export function insight(kind, fact, why, { w, action, run, forward = false } = {}) {
  return col({ width: w, backgroundColor: T.pane, borderRadius: 14, padding: '14px 16px', gap: 10 },
    row({ gap: 11, alignItems: 'flex-start' },
      h('div', { style: { paddingTop: 3 } }, mark(kind, 14)),
      col({ gap: 4, width: w - 57 }, medium(fact, 14.5), why ? text(why, 12.5, T.ink3) : null)),
    action ? row({ paddingLeft: 25 }, button(action, run, { w: 130, hh: 36, size: 13, forward })) : null);
}
/** A plain upright bar. */
export const bar = (p, w, hh = 8, fill) => svg(w, hh, `<path d="${boxPath(0, 0, w, hh, 1.5)}" fill="${T.control}"/>${p > 0 ? `<path d="${boxPath(0, 0, Math.max(6, w * Math.min(1, p)), hh, 1.5)}" fill="${fill || T.ink2}"/>` : ''}`);

/**
 * One hard-edged block cut by walls that lean different ways. rows: [{ hh, cells, leans }], where a lean is how far a
 * wall's top sits to the right of its foot. `tilt` slopes the walls between rows.
 */
export function mosaic(w, rows, draw, tilt = []) {
  const g = 2, tops = [0];
  rows.forEach((r) => tops.push(tops[tops.length - 1] + r.hh));
  const H = tops[rows.length];
  const yAt = (i, x) => tops[i] + (i > 0 && i < rows.length ? (tilt[i - 1] || 0) * (x / w - 0.5) : 0);
  let body = '';
  const kids = [];
  rows.forEach((r, ri) => {
    const n = r.cells.length;
    const seam = (k, y) => (k === 0 ? 0 : k === n ? w : (k * w) / n - (r.leans[k - 1] * (y - tops[ri] - r.hh / 2)) / r.hh);
    r.cells.forEach((c, k) => {
      const gl = k ? g : 0, gr = k < n - 1 ? g : 0, gt = ri ? g : 0, gb = ri < rows.length - 1 ? g : 0;
      const corner = (s, i, dx, dy) => { const x = seam(s, yAt(i, seam(s, tops[i]))); return [x + dx, yAt(i, x) + dy]; };
      const pts = [corner(k, ri, gl, gt), corner(k + 1, ri, -gr, gt), corner(k + 1, ri + 1, -gr, -gb), corner(k, ri + 1, gl, -gb)];
      body += `<path d="${poly(pts, 2)}" fill="${T.pane}" stroke="${T.edge}" stroke-opacity="0.4"/>`;
      const left = Math.max(pts[0][0], pts[3][0]), right = Math.min(pts[1][0], pts[2][0]);
      const node = h('div', { style: { position: 'absolute', left, top: tops[ri], width: right - left, height: r.hh } }, draw(c, right - left, r.hh));
      kids.push(c.run ? tap(c.run, node, c.words) : node);
    });
  });
  return h('div', { style: { width: w, height: H, position: 'relative', flexShrink: 0 } },
    svg(w, H, body, { position: 'absolute', left: -2, top: -2 }, 2), ...kids);
}
export { cellPath };
