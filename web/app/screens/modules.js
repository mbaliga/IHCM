// The modules beyond the first four, and how each is laid out wide or narrow.
import { T, row, col, text, deco, label, button, mosaic } from '../kit.js';
import pay from './pay.js';
import { expenses, benefits } from './money.js';
import { people, hiring, assets } from './people.js';
import { growth, helpdesk, policies } from './work.js';
import { reports, country } from './admin.js';
import { checks } from './checks.js';
import { chips } from './common.js';

export const MODULES = [pay, expenses, people, hiring, growth, benefits, assets, helpdesk, policies, reports, country, checks];
const plain = (route) => route.replace(/~form$/, '');
export const moduleFor = (ctx) => { const id = plain(ctx.route).split('/')[0]; return MODULES.find((m) => m.id === id && m.shows(ctx.store)) || null; };
export const moduleNeeds = (ctx) => MODULES.flatMap((m) => (m.needs && m.shows(ctx.store) ? m.needs(ctx) : []));
export const viewOf = (ctx, module) => { const [, sub, arg] = plain(ctx.route).split('/'); return module.view(ctx, sub, arg); };
export const tabRow = (ctx, view, w) => (view.tabs ? chips(w, view.tabs.map(([route, name]) => [name, ctx.route === route, () => ctx.open(route)])) : null);

/** The wide layout: the records on the left, the form for adding to them on the right. */
export function wideBody(ctx, view, w) {
  const side = view.form ? 420 : 0;
  const main = side ? w - side - 32 : Math.min(w, view.tabs || !view.back ? w : 900);
  return col({ width: w, gap: 18 }, tabRow(ctx, view, w),
    row({ width: w, gap: 32, alignItems: 'flex-start' },
      col({ width: main, gap: 14 }, ...view.main(main)),
      view.form ? col({ width: side, gap: 12 }, label(view.form.title), ...view.form.body(side).filter(Boolean), view.form.submit ? row({ width: side, justifyContent: 'flex-end' }, button(view.form.submit[0], view.form.submit[1], { w: 190, hh: 50, forward: true })) : null) : null));
}

/** Everything, as one block of cells. */
export function moreGrid(ctx, w, items, columns) {
  const cells = items.map(([route, title, line]) => ({ words: title, line, run: () => ctx.open(route) }));
  const leans = [[20, -14, 18], [-18, 16, -12], [14, -20, 10], [-14, 18, -16], [18, -10, 14]];
  const rows = [];
  for (let i = 0; i < cells.length; i += columns) rows.push({ hh: columns > 2 ? 118 : 96, leans: leans[rows.length % leans.length].slice(0, columns - 1), cells: cells.slice(i, i + columns) });
  return mosaic(w, rows, (c, cw, ch) => col({ width: cw, height: ch, alignItems: 'center', justifyContent: 'center', gap: 5, padding: '0 10px' }, deco(c.words, columns > 2 ? 22 : 18), text(c.line, columns > 2 ? 12 : 11, T.ink3, { textAlign: 'center', width: cw - 24 })), rows.slice(1).map((_, i) => (i % 2 ? 8 : -8)));
}
export function everything(ctx) {
  const { state, viewer, can } = ctx.store;
  const me = viewer().id;
  const journeys = can('people.journeys') || state.journeys[me];
  return [
    ['today', 'Today', 'Clock in and what needs you'], ['leave', 'Leave', 'Balances, approvals, your team'], ['travel', 'Travel', 'Trips and estimates'], ['calendar', 'Calendar', 'Holidays and who is away'],
    ['letters', 'Letters', 'Salary, address and experience'], ...MODULES.filter((m) => m.shows(ctx.store)).map((m) => [m.id, m.title, m.line]),
    ...(journeys ? [['joining', 'Joining and leaving', 'The steps, and who does them']] : []), ['graph', 'Graph', 'How your records connect'],
    ...(can('setup.manage') ? [['setup', 'Setup', 'Company, roles and the record']] : []),
  ];
}
