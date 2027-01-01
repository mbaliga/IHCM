// People, hiring and assets: the records, and who may change them.
import { add } from '../rules/dates.js';

export const STAGES = ['Applied', 'Screen', 'Interview', 'Offer', 'Joined', 'Not taken'];
export const ASSET_KINDS = ['Laptop', 'Phone', 'Monitor', 'Access card', 'Other'];
const JOINING = [['Offer accepted', 'them', true], ['Address proof', 'them'], ['Appointment letter', 'HR'], ['Laptop', 'IT desk'], ['Email and accounts', 'IT desk'], ['Meet your manager', 'them'], ['Read the policies', 'them'], ['First goals', 'Manager'], ['Probation check-in', 'Manager']];
const LEAVING = [['Resignation accepted', 'Manager', true], ['Hand over work', 'them'], ['Return laptop', 'IT desk'], ['Exit talk', 'HR'], ['Final settlement', 'Payroll'], ['Relieving letter', 'HR']];
const checklist = (list, first) => list.map(([title, owner, done]) => [title, owner === 'them' ? first : owner, Boolean(done)]);

export function seedPeople(state, today) {
  state.people.forEach((p) => Object.assign(p, { state: 'TS', regime: 'new', deductions: 0, womenSlab: false, fixedTerm: false, status: 'active' }));
  state.journeys.imran.leaveOn = add(today, 20);
  state.people.find((p) => p.id === 'imran').leaveOn = add(today, 20);
  Object.assign(state, {
    openings: [
      { id: 'o1', title: 'Senior designer', team: 'Design', managerId: 'vikram', count: 1, status: 'open' },
      { id: 'o2', title: 'Payments engineer', team: 'Engineering', managerId: 'farah', count: 1, status: 'open' },
    ],
    candidates: [
      { id: 'c1', openingId: 'o1', name: 'Ritu Menon', stage: 'Interview', pay: 0, joinOn: '', notes: [{ by: 'vikram', text: 'Strong systems work. Ask about research.', at: add(today, -4) }] },
      { id: 'c2', openingId: 'o1', name: 'Arjun Das', stage: 'Screen', pay: 0, joinOn: '', notes: [] },
      { id: 'c3', openingId: 'o2', name: 'Fatima Sheikh', stage: 'Offer', pay: 2600000, joinOn: add(today, 30), notes: [] },
    ],
    assets: [
      { id: 'a1', tag: 'TW-LT-014', kind: 'Laptop', name: '14 inch laptop', holderId: 'asha', since: '2025-03-03' },
      { id: 'a2', tag: 'TW-LT-009', kind: 'Laptop', name: '14 inch laptop', holderId: 'imran', since: '2023-01-09' },
      { id: 'a3', tag: 'TW-AC-142', kind: 'Access card', name: 'Office access card', holderId: 'asha', since: '2025-03-03' },
      { id: 'a4', tag: 'TW-MN-003', kind: 'Monitor', name: '27 inch monitor', holderId: null, since: '' },
    ],
  });
}

export function peopleActions({ get, today, person, viewer, can, manages, log, nextId, no, yes }) {
  const editor = (id) => can('people.edit', id);
  const recruiter = (opening) => can('hiring.manage') || opening.managerId === viewer().id;
  const blank = (v) => !String(v ?? '').trim();
  const newPerson = ({ name, title, team, managerId, pay, joined, state: where = 'TS' }) => {
    const state = get();
    const words = name.trim().split(/\s+/);
    let id = words[0].toLowerCase().replace(/[^a-z]/g, '') || 'person';
    while (person(id)) id += state.people.length;
    const code = 1 + Math.max(...state.people.map((p) => Number(p.code.split('-')[1]) || 0));
    const p = { id, name: words.join(' '), title: title.trim(), team: team.trim(), managerId: managerId || null, roles: ['employee'], pay: pay || 0, joined, code: `TW-${String(code).padStart(4, '0')}`, initials: words.map((w) => w[0].toUpperCase()).slice(0, 2).join(''), address: '', state: where, regime: 'new', deductions: 0, womenSlab: false, fixedTerm: false, status: 'active' };
    state.people.push(p);
    state.opening[id] = { earned: 0, casual: 0, sick: 0 };
    return p;
  };
  return {
    addPerson(form) {
      if (!editor()) return no('Only HR adds people.');
      if (blank(form.name) || blank(form.title) || blank(form.team) || !form.joined) return no('Give a name, title, team and joining day.');
      const p = newPerson({ ...form, pay: can('pay.change') ? Number(form.pay) || 0 : 0 });
      get().journeys[p.id] = { kind: 'joining', tasks: checklist(JOINING, p.name.split(' ')[0]) };
      log(`Added ${p.name}`);
      return yes({ id: p.id });
    },
    updatePerson(id, changes) {
      const p = person(id);
      if (!p) return no('No such person.');
      const pay = changes.pay !== undefined && Number(changes.pay) !== p.pay;
      const other = ['title', 'team', 'managerId', 'state', 'womenSlab', 'fixedTerm'].filter((k) => changes[k] !== undefined && changes[k] !== p[k]);
      if (pay && (!can('pay.change', id) || id === viewer().id)) return no('Pay is changed by someone else who may change pay.');
      if (pay && !(Number(changes.pay) >= 0)) return no('Give the yearly pay as a number.');
      if (other.length && !editor(id)) return no('Only HR changes these details.');
      if (other.includes('managerId')) for (let up = changes.managerId; up; up = person(up)?.managerId) if (up === id) return no('That would make someone their own manager.');
      if ((other.includes('title') && blank(changes.title)) || (other.includes('team') && blank(changes.team))) return no('A title and a team are needed.');
      other.forEach((k) => { p[k] = changes[k] === '' && k === 'managerId' ? null : changes[k]; });
      if (pay) p.pay = Number(changes.pay);
      if (!pay && !other.length) return yes();
      log(`Changed ${p.name}’s ${[...other, pay ? 'pay' : null].filter(Boolean).join(', ')}`);
      return yes();
    },
    startLeaving(id, lastDay) {
      const p = person(id);
      if (!p || !editor(id)) return no('Only HR records that someone is leaving.');
      if (id === viewer().id) return no('Someone else records your own leaving.');
      if (!lastDay || lastDay < today) return no('Give a last day from today.');
      p.leaveOn = lastDay;
      get().journeys[id] = { kind: 'leaving', leaveOn: lastDay, tasks: checklist(LEAVING, p.name.split(' ')[0]) };
      log(`Recorded that ${p.name} leaves on ${lastDay}`);
      return yes();
    },

    addOpening({ title, team, count }) {
      if (!can('hiring.manage')) return no('Only HR opens a role.');
      if (blank(title) || blank(team)) return no('Give a title and a team.');
      get().openings.push({ id: nextId('o'), title: title.trim(), team: team.trim(), managerId: get().people.find((p) => p.team === team.trim() && p.roles.includes('manager'))?.id || viewer().id, count: Number(count) || 1, status: 'open' });
      log(`Opened the role ${title.trim()}`);
      return yes();
    },
    closeOpening(id) {
      const o = get().openings.find((x) => x.id === id);
      if (!o || !can('hiring.manage')) return no('Only HR closes a role.');
      o.status = o.status === 'open' ? 'closed' : 'open';
      log(`${o.status === 'open' ? 'Reopened' : 'Closed'} the role ${o.title}`);
      return yes();
    },
    addCandidate(openingId, name) {
      const o = get().openings.find((x) => x.id === openingId);
      if (!o || !recruiter(o)) return no('You do not hire for this role.');
      if (o.status !== 'open') return no('That role is closed.');
      if (blank(name)) return no('Give their name.');
      get().candidates.push({ id: nextId('c'), openingId, name: name.trim(), stage: 'Applied', pay: 0, joinOn: '', notes: [] });
      log(`Added a candidate for ${o.title}`);
      return yes();
    },
    moveCandidate(id, stage) {
      const c = get().candidates.find((x) => x.id === id);
      const o = c && get().openings.find((x) => x.id === c.openingId);
      if (!c || !recruiter(o)) return no('You do not hire for this role.');
      if (!STAGES.includes(stage) || stage === 'Joined' || c.stage === 'Joined') return no('Use “Joined” from the offer.');
      c.stage = stage;
      log(`Moved a candidate for ${o.title} to ${stage}`);
      return yes();
    },
    noteCandidate(id, text) {
      const c = get().candidates.find((x) => x.id === id);
      const o = c && get().openings.find((x) => x.id === c.openingId);
      if (!c || !recruiter(o)) return no('You do not hire for this role.');
      if (blank(text)) return no('Write the note first.');
      c.notes.push({ by: viewer().id, text: text.trim(), at: today });
      log(`Added a note on a candidate for ${o.title}`);
      return yes();
    },
    setOffer(id, pay, joinOn) {
      const c = get().candidates.find((x) => x.id === id);
      if (!c || !can('hiring.manage')) return no('Only HR makes an offer.');
      if (!(Number(pay) > 0) || !joinOn || joinOn < today) return no('Give the yearly pay and a joining day.');
      Object.assign(c, { pay: Number(pay), joinOn, stage: 'Offer' });
      log(`Recorded an offer for a candidate`);
      return yes();
    },
    hire(id) {
      const state = get();
      const c = state.candidates.find((x) => x.id === id);
      const o = c && state.openings.find((x) => x.id === c.openingId);
      if (!c || !can('hiring.manage') || !editor()) return no('Only HR adds a new joiner.');
      if (c.stage !== 'Offer' || !(c.pay > 0)) return no('Record the offer first.');
      const p = newPerson({ name: c.name, title: o.title, team: o.team, managerId: o.managerId, pay: c.pay, joined: c.joinOn });
      state.journeys[p.id] = { kind: 'joining', tasks: checklist(JOINING, p.name.split(' ')[0]) };
      c.stage = 'Joined';
      if (state.candidates.filter((x) => x.openingId === o.id && x.stage === 'Joined').length >= o.count) o.status = 'closed';
      log(`${p.name} accepted and was added`);
      return yes({ id: p.id });
    },

    addAsset({ tag, kind, name }) {
      if (!can('assets.manage')) return no('Only whoever manages assets adds one.');
      if (blank(tag) || blank(name)) return no('Give a tag and a name.');
      if (get().assets.some((a) => a.tag === tag.trim())) return no('That tag is already used.');
      get().assets.push({ id: nextId('a'), tag: tag.trim(), kind: ASSET_KINDS.includes(kind) ? kind : 'Other', name: name.trim(), holderId: null, since: '' });
      log(`Added asset ${tag.trim()}`);
      return yes();
    },
    giveAsset(id, personId) {
      const a = get().assets.find((x) => x.id === id);
      if (!a || !can('assets.manage')) return no('Only whoever manages assets gives one out.');
      if (a.holderId) return no('Take it back first.');
      if (!person(personId)) return no('Pick who it goes to.');
      Object.assign(a, { holderId: personId, since: today });
      log(`Gave ${a.tag} to ${person(personId).name}`);
      return yes();
    },
    takeAsset(id) {
      const a = get().assets.find((x) => x.id === id);
      if (!a?.holderId || !can('assets.manage')) return no('Only whoever manages assets takes one back.');
      log(`Took ${a.tag} back from ${person(a.holderId).name}`);
      Object.assign(a, { holderId: null, since: '' });
      return yes();
    },
  };
}
