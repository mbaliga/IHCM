// Reviews and goals, the helpdesk, and company policies.
import { add } from '../rules/dates.js';

export const TICKET_KINDS = ['Pay', 'Leave', 'IT', 'HR', 'Office'];
export const RATINGS = ['Well below', 'Below', 'As expected', 'Above', 'Well above'];
/** Half years: April to September, and October to March. */
export function cycleOf(today) {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
  if (m >= 4 && m <= 9) return `April to September ${y}`;
  const start = m >= 10 ? y : y - 1;
  return `October ${start} to March ${start + 1}`;
}

export function seedWork(state, today) {
  const cycle = cycleOf(today);
  Object.assign(state, {
    reviews: [
      { personId: 'neha', cycle, self: { rating: 4, text: 'Shipped the first half of Release 3.0.', at: add(today, -8) }, manager: null, shared: false },
    ],
    tickets: [
      { id: 'h1', personId: 'asha', kind: 'IT', subject: 'Second monitor for the design desk', status: 'open', at: add(today, -2), messages: [{ by: 'asha', text: 'Could I have the spare 27 inch monitor?', at: add(today, -2) }] },
    ],
    policies: [
      { id: 'p1', title: 'Leave and holidays', version: 1, at: add(today, -200), body: 'Apply before you are away. Weekends and company holidays never come off your balance. Your manager approves. Tell your team if you are ill and apply when you are back.' },
      { id: 'p2', title: 'Travel and expenses', version: 1, at: add(today, -200), body: 'Ask before you book. Claim within 90 days with what it was for. Meals are covered up to ₹1,000 a day and phone and internet up to ₹1,500 a month.' },
      { id: 'p3', title: 'Respect at work', version: 1, at: add(today, -200), body: 'No harassment, and no retaliation against anyone who raises a concern. Raise it with your manager, HR or the internal committee.' },
    ],
    acks: { p1: ['asha', 'neha'], p2: ['neha'], p3: [] },
  });
}

export function workActions({ get, today, person, viewer, can, manages, log, nextId, no, yes }) {
  const review = (personId) => {
    const state = get(), cycle = cycleOf(today);
    let r = state.reviews.find((x) => x.personId === personId && x.cycle === cycle);
    if (!r) state.reviews.push(r = { personId, cycle, self: null, manager: null, shared: false });
    return r;
  };
  const filled = (rating, text) => RATINGS[rating - 1] && text?.trim();
  const answers = () => can('helpdesk.answer');
  return {
    reviewSelf(rating, text) {
      if (!filled(rating, text)) return no('Pick a rating and write a few lines.');
      const r = review(viewer().id);
      if (r.shared) return no('That review is closed.');
      r.self = { rating: Number(rating), text: text.trim(), at: today };
      log('Sent a self review');
      return yes();
    },
    reviewTeam(personId, rating, text) {
      if (personId === viewer().id || !manages(personId)) return no('Only their manager writes this.');
      if (!filled(rating, text)) return no('Pick a rating and write a few lines.');
      const r = review(personId);
      if (r.shared) return no('That review is closed.');
      r.manager = { rating: Number(rating), text: text.trim(), by: viewer().id, at: today };
      log(`Reviewed ${person(personId).name}`);
      return yes();
    },
    shareReview(personId) {
      if (personId === viewer().id || !manages(personId)) return no('Only their manager shares this.');
      const r = review(personId);
      if (!r.manager) return no('Write your review first.');
      r.shared = true;
      log(`Shared ${person(personId).name}’s review with them`);
      return yes();
    },
    addGoal({ title, due }) {
      if (!title?.trim() || !due || due < today) return no('Give the goal and a day from today.');
      get().goals.push({ id: nextId('g'), title: title.trim(), owner: viewer().id, due, progress: 0, shared: true });
      log(`Added the goal “${title.trim()}”`);
      return yes();
    },

    raiseTicket({ kind, subject, message }) {
      if (!TICKET_KINDS.includes(kind)) return no('Pick who it is for.');
      if (!subject?.trim() || !message?.trim()) return no('Give a short subject and say what you need.');
      get().tickets.push({ id: nextId('h'), personId: viewer().id, kind, subject: subject.trim(), status: 'open', at: today, messages: [{ by: viewer().id, text: message.trim(), at: today }] });
      log('Raised a helpdesk request');
      return yes();
    },
    replyTicket(id, text) {
      const t = get().tickets.find((x) => x.id === id);
      if (!t || (t.personId !== viewer().id && !answers())) return no('This request is not yours.');
      if (!text?.trim()) return no('Write the reply first.');
      t.messages.push({ by: viewer().id, text: text.trim(), at: today });
      t.status = t.personId === viewer().id ? 'open' : 'answered';
      log('Replied on a helpdesk request');
      return yes();
    },
    closeTicket(id) {
      const t = get().tickets.find((x) => x.id === id);
      if (!t || (t.personId !== viewer().id && !answers())) return no('This request is not yours.');
      t.status = 'closed';
      log('Closed a helpdesk request');
      return yes();
    },

    acknowledge(id) {
      const state = get();
      if (!state.policies.some((p) => p.id === id)) return no('No such policy.');
      const list = (state.acks[id] ||= []);
      if (!list.includes(viewer().id)) { list.push(viewer().id); log('Confirmed reading a policy'); }
      return yes();
    },
    savePolicy({ id, title, body }) {
      const state = get();
      if (!can('people.edit')) return no('Only HR writes policies.');
      if (!title?.trim() || !body?.trim()) return no('Give a title and the words.');
      const p = state.policies.find((x) => x.id === id);
      // A changed policy has to be read again.
      if (p) { Object.assign(p, { title: title.trim(), body: body.trim(), version: p.version + 1, at: today }); state.acks[p.id] = []; }
      else state.policies.push({ id: nextId('p'), title: title.trim(), body: body.trim(), version: 1, at: today });
      log(`${p ? 'Changed' : 'Added'} the policy ${title.trim()}`);
      return yes();
    },
  };
}
