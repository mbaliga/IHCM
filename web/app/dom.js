// Puts a screen tree on the page. A screen is drawn whole each time the records change; the field being typed in
// keeps its caret, and scrolled areas keep their place.
const UNITLESS = new Set(['flexGrow', 'flexShrink', 'fontWeight', 'lineHeight', 'opacity', 'zIndex', 'flex']);
const BOXES = new Set(['div', 'img', 'input', 'select', 'option', 'textarea']);

function style(el, styles = {}) {
  for (const [k, v] of Object.entries(styles)) el.style[k] = typeof v === 'number' && !UNITLESS.has(k) ? `${v}px` : v;
}

export function build(node) {
  if (typeof node === 'string') return document.createTextNode(node);
  const { type, props, kids } = node;
  const el = document.createElement(BOXES.has(type) ? type : 'div');
  style(el, props.style);
  if (type === 'img') { el.src = props.src; el.alt = ''; el.draggable = false; }
  if (type === 'input') {
    el.type = props.type || 'text';
    if (props.placeholder) el.placeholder = props.placeholder;
    if (props.min !== undefined) el.min = props.min;
    if (props.max !== undefined) el.max = props.max;
    el.value = props.value ?? '';
    el.addEventListener(props.type === 'text' || !props.type ? 'input' : 'change', () => props.set(el.value));
  }
  if (type === 'textarea') {
    el.value = props.value ?? '';
    if (props.placeholder) el.placeholder = props.placeholder;
    el.addEventListener('input', () => props.set(el.value));
  }
  if (type === 'select') {
    for (const [value, words] of props.options) { const o = document.createElement('option'); o.value = value; o.textContent = words; el.appendChild(o); }
    el.value = props.value ?? '';
    el.addEventListener('change', () => props.set(el.value));
  }
  if (type === 'input' || type === 'select' || type === 'textarea') { el.dataset.key = props.key; el.setAttribute('aria-label', props.label || props.key); }
  if (props.scroll) el.dataset.scroll = props.scroll;
  if (props.print) el.dataset.print = 'yes';
  if (props.onTap) {
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    el.style.cursor = 'pointer';
    if (props.label) el.setAttribute('aria-label', props.label);
    el.addEventListener('click', (e) => { e.stopPropagation(); props.onTap(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); props.onTap(); } });
  }
  if (props.pressed !== undefined) el.setAttribute('aria-pressed', String(props.pressed));
  for (const kid of kids) el.appendChild(build(kid));
  return el;
}

export function paint(root, tree) {
  const active = document.activeElement;
  const key = active?.dataset?.key;
  const caret = key && (active.type === 'text' || active.type === 'textarea') ? active.selectionStart : null;
  const scrolls = [...root.querySelectorAll('[data-scroll]')].map((el) => [el.dataset.scroll, el.scrollTop]);
  root.replaceChildren(build(tree));
  for (const [name, top] of scrolls) { const el = root.querySelector(`[data-scroll="${name}"]`); if (el) el.scrollTop = top; }
  if (key) {
    const el = root.querySelector(`[data-key="${key}"]`);
    if (el) { el.focus({ preventScroll: true }); if (caret !== null) el.setSelectionRange(caret, caret); }
  }
}
