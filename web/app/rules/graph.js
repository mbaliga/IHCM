// The graph of linked records, filtered for the viewer before anything walks it, as in graph-core.
import { may } from './access.js';
import { short, span } from './dates.js';

export const SIGHT = { OPEN: 'open', LOCKED: 'locked', ABSENT: 'absent' };

export function viewFor(nodes, edges, sight, shows = () => true) {
  const seen = new Map(nodes.map((n) => [n.id, sight(n)]));
  const kept = nodes.filter((n) => seen.get(n.id) !== SIGHT.ABSENT);
  const ids = new Set(kept.map((n) => n.id));
  return {
    nodes: kept,
    locked: new Set(kept.filter((n) => seen.get(n.id) === SIGHT.LOCKED).map((n) => n.id)),
    edges: edges.filter((e) => ids.has(e.from) && ids.has(e.to) && (seen.get(e.from) === SIGHT.OPEN || seen.get(e.to) === SIGHT.OPEN) && shows(e)),
  };
}

/** Everything a node touches within a few links, nearest first. A locked node is reached and never walked through. */
export function touches(view, start, maxSteps = 3) {
  if (view.locked.has(start) || !view.nodes.some((n) => n.id === start)) return [];
  const around = new Map();
  for (const e of view.edges) {
    (around.get(e.from) || around.set(e.from, []).get(e.from)).push([e, e.to]);
    (around.get(e.to) || around.set(e.to, []).get(e.to)).push([e, e.from]);
  }
  const reached = new Set([start]), found = [];
  let front = [{ end: start, steps: [] }];
  for (let i = 0; i < maxSteps; i++) {
    const next = [];
    for (const path of front) {
      if (view.locked.has(path.end)) continue;
      for (const [edge, other] of around.get(path.end) || []) {
        if (!reached.has(other)) { reached.add(other); next.push({ end: other, steps: [...path.steps, edge] }); }
      }
    }
    found.push(...next);
    front = next;
  }
  return found;
}

/** The records around one person, and what this viewer may see of each. */
export function personGraph(state, personId, viewer) {
  const p = state.people.find((x) => x.id === personId);
  const nodes = [], edges = [];
  const put = (id, kind, label, sub, from, type) => { nodes.push({ id, kind, label, sub }); if (from) edges.push({ from, type, to: id }); };
  put(p.id, 'person', p.name, p.title);
  const lead = state.people.find((x) => x.id === p.managerId);
  if (lead) put(lead.id, 'person', lead.name, lead.title, p.id, 'reports to');
  put(`team:${p.team}`, 'team', p.team, `${state.people.filter((x) => x.team === p.team).length} people`, p.id, 'in');
  for (const g of state.goals.filter((g) => g.owner === p.id)) put(g.id, 'goal', g.title, `Due ${short(g.due)}`, p.id, 'owns');
  for (const r of state.requests.filter((r) => r.personId === p.id && r.kind === 'leave' && r.status !== 'withdrawn')) put(r.id, 'leave', `Leave, ${span(r.from, r.to)}`, r.status, p.id, 'away');
  for (const t of state.trips.filter((t) => t.personId === p.id && t.status !== 'declined')) {
    put(t.id, 'trip', `${t.city}, ${span(t.from, t.to)}`, t.status, p.id, 'goes');
    if (t.goalId) edges.push({ from: t.id, type: 'is for', to: t.goalId });
  }
  put(`pay:${p.id}`, 'pay', 'Pay', `₹${p.pay.toLocaleString('en-IN')} a year`, p.id, 'paid');
  for (const l of state.letters.filter((l) => l.personId === p.id)) {
    put(l.id, 'letter', l.title, l.status, p.id, 'asked');
    if (l.includePay) edges.push({ from: `pay:${p.id}`, type: 'figures used', to: l.id });
  }

  const self = viewer.id === p.id;
  const can = (perm) => may(state.roles, viewer, perm, p);
  const sight = (n) => {
    if (n.kind === 'person' || n.kind === 'team') return SIGHT.OPEN;
    if (n.kind === 'pay') return self || can('pay.see') ? SIGHT.OPEN : SIGHT.LOCKED;
    if (self) return SIGHT.OPEN;
    if (n.kind === 'goal') return can('talent.see') || state.goals.find((g) => g.id === n.id).shared ? SIGHT.OPEN : SIGHT.ABSENT;
    if (n.kind === 'leave' || n.kind === 'trip') return viewer.team === p.team || can('time.dates') ? SIGHT.OPEN : SIGHT.ABSENT;
    if (n.kind === 'letter') return can('letters.issue') ? SIGHT.OPEN : SIGHT.ABSENT;
    return SIGHT.ABSENT;
  };
  // A colleague sees both a trip and a goal, and is still not told that one is for the other.
  return viewFor(nodes, edges, sight, (e) => e.type !== 'is for' || self || can('talent.see'));
}
