// Shown in place of the app until a person who has set up the phone unlock passes it. Without a server this
// keeps the screen closed on this device; it is not a sign-in.
import { T, col, row, text, deco, medium, status, button, who, tap, grow } from '../kit.js';

export function lockScreen(ctx) {
  const me = ctx.store.viewer();
  const w = Math.min(360, ctx.width - 40);
  const waiting = Boolean(ctx.locked.pending);
  const others = Boolean(ctx.ui.form.others);
  const people = ctx.store.state.people.filter((p) => p.id !== me.id && p.joined <= ctx.store.today);
  const list = col({ width: w, gap: 8, flexGrow: 1, flexShrink: 1, minHeight: 0, overflow: 'auto' }, ...people.map((p) => tap(() => ctx.signIn(p.id),
    row({ width: w, height: 52, alignItems: 'center', gap: 12, padding: '0 14px', borderRadius: 12, backgroundColor: T.pane, flexShrink: 0 }, who(p.initials, 32, p.name), medium(p.name, 14)), p.name)));
  list.props.scroll = 'lock';
  return col({ width: ctx.width, height: ctx.height, alignItems: 'center', gap: 14, padding: '24px 0 20px', backgroundColor: T.ground },
    others ? null : grow(),
    who(me.initials, 72, me.name), deco(me.name, 28),
    ctx.locked.reason ? status('needs', ctx.locked.reason, 13) : text(waiting ? 'One moment.' : 'Unlock to continue.', 14, T.ink2),
    others ? list : grow(),
    waiting ? null : others ? null : button('Someone else', () => ctx.form({ others: true }), { w, hh: 44 }),
    waiting ? null : button('Unlock', () => ctx.unlock(), { w, hh: 54, size: 15, forward: true }));
}
