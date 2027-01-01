// The one place records change. Every change checks who may make it, and is written to the audit chain.
import { seed } from './seed.js';
import { todayLocal, clock, add } from './rules/dates.js';
import { refusal, balance, daysTaken, TYPES } from './rules/leave.js';
import { may, refuseAccessChange } from './rules/access.js';
import { defaultChecks, withCheck, siteProblem, MOMENTS } from './rules/checks.js';
import { append } from './rules/audit.js';
import { estimate } from './rules/travel.js';
import { KINDS } from './rules/letters.js';
import { peopleActions } from './hr/people.js';
import { payActions } from './hr/pay.js';
import { workActions } from './hr/work.js';
import { complianceActions } from './hr/compliance.js';

const KEY = 'ihcm-state-v2';

export function createStore({ storage, today = todayLocal(), now = () => new Date() } = {}) {
  let state = null;
  try { const saved = storage?.getItem(KEY); if (saved) state = JSON.parse(saved); } catch { state = null; }
  if (!state || state.version !== 2) state = seed(today);
  // Records saved before there were several sites keep their one circle.
  if (!state.security) {
    state.security = defaultChecks();
    if (state.fence) Object.assign(state.security.sites[0], { lat: state.fence.lat, lng: state.fence.lng, radiusM: state.fence.radiusM });
    delete state.fence;
  }
  const listeners = new Set();
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(state)); } catch { /* private browsing: keep going in memory */ } listeners.forEach((fn) => fn()); };

  const person = (id) => state.people.find((p) => p.id === id);
  const viewer = () => person(state.viewerId);
  const can = (permission, targetId = state.viewerId) => may(state.roles, viewer(), permission, person(targetId));
  const manages = (personId) => person(personId).managerId === state.viewerId || viewer().roles.includes('superadmin');
  const log = (what) => { state.audit = append(state.audit, state.viewerId, what, now().toISOString()); };
  const nextId = (prefix) => `${prefix}${state.audit.length + 1}-${now().getTime().toString(36)}`;
  const no = (reason) => ({ ok: false, reason });
  const yes = (extra = {}) => { save(); return { ok: true, ...extra }; };

  const actions = {
    setViewer(id) { if (!person(id)) return no('No such person.'); state.viewerId = id; return yes(); },
    setTheme(theme) { state.theme = theme === 'dark' ? 'dark' : 'light'; return yes(); },
    reset() { const theme = state.theme; state = seed(today); state.theme = theme; return yes(); },

    applyLeave(form) {
      const request = { kind: 'leave', halfStart: false, halfEnd: false, reason: '', message: '', ...form, personId: state.viewerId, id: nextId('l'), status: 'pending', at: today };
      const why = refusal(state, request);
      if (why) return no(why);
      state.requests.push(request);
      log(`Asked for ${daysTaken(state.holidays, request)} days of ${TYPES[request.type].name.toLowerCase()} leave from ${request.from}`);
      return yes({ id: request.id });
    },
    /** Regularise a day, add a missed clock in, take an optional holiday, plan overtime or encash leave. */
    apply(kind, form) {
      if (kind === 'punch') return no('That is sent when a check does not pass.');
      const request = { ...form, kind, personId: state.viewerId, id: nextId('r'), status: 'pending', at: today };
      const mine = state.requests.filter((r) => r.personId === state.viewerId && r.kind === kind && r.status !== 'withdrawn' && r.status !== 'sentback');
      if ((kind === 'regularise' || kind === 'clockin') && (!form.date || form.date > today || form.date < add(today, -30))) return no('Pick a day in the last 30 days.');
      if (kind === 'regularise' && (!form.from || !form.to || form.from === form.to)) return no('Give the start and end times.');
      if (kind === 'clockin' && !form.from) return no('Give the clock in time.');
      if (kind === 'holiday') {
        if (!state.holidays.some((h) => h.optional && h.date === form.date && h.date >= today)) return no('Pick an optional holiday that is still to come.');
        if (mine.some((r) => r.date === form.date)) return no('You have asked for that day already.');
        if (mine.filter((r) => r.date.slice(0, 4) === form.date.slice(0, 4)).length >= 2) return no('Both optional holidays for that year are used.');
      }
      if (kind === 'overtime' && (!form.date || form.date < today || !(form.hours > 0 && form.hours <= 8))) return no('Pick a day from today and 1 to 8 hours.');
      if (kind === 'encash') {
        const left = balance(state, state.viewerId, 'earned');
        if (!(form.days > 0 && form.days <= left)) return no(`You can encash up to ${Math.max(0, left)} days.`);
      }
      state.requests.push(request);
      log(`Sent a ${kind} request`);
      return yes({ id: request.id });
    },
    decide(id, approve) {
      const r = state.requests.find((x) => x.id === id);
      if (!r || r.status !== 'pending') return no('That request is no longer waiting.');
      if (r.personId === state.viewerId) return no('Someone else decides your own request.');
      if (!manages(r.personId)) return no('Only their manager decides this.');
      r.status = approve ? 'approved' : 'sentback';
      r.decidedBy = state.viewerId;
      if (approve && (r.kind === 'regularise' || r.kind === 'clockin')) {
        const punch = state.punches.find((p) => p.personId === r.personId && p.date === r.date) || (state.punches.push({ personId: r.personId, date: r.date, in: null, out: null, flags: [] }), state.punches[state.punches.length - 1]);
        punch.in = r.from;
        if (r.to) punch.out = r.to;
      }
      if (approve && r.kind === 'punch') {
        let punch = state.punches.find((p) => p.personId === r.personId && p.date === r.date);
        if (!punch) { punch = { personId: r.personId, date: r.date, in: null, out: null, flags: [] }; state.punches.push(punch); }
        punch[r.way] = r.from;
        punch.flags = [...new Set([...punch.flags, ...r.flags])];
        punch.approvedBy = state.viewerId;
      }
      log(`${approve ? 'Approved' : 'Sent back'} ${person(r.personId).name}’s ${r.kind} request`);
      return yes();
    },
    withdraw(id) {
      const r = state.requests.find((x) => x.id === id);
      if (!r || r.personId !== state.viewerId || r.status !== 'pending') return no('Only your own waiting request can be taken back.');
      r.status = 'withdrawn';
      log(`Took back a ${r.kind} request`);
      return yes();
    },
    /**
     * Clock in or out, after the checks the company asks for (security.js). A place that only flags is recorded
     * with its flags; one that blocks never gets here.
     */
    punch({ flags = [], method = null } = {}) {
      let p = state.punches.find((x) => x.personId === state.viewerId && x.date === today);
      if (p?.out) return no('You have clocked out for today.');
      if (!p) { p = { personId: state.viewerId, date: today, in: clock(now()), out: null, flags: [...flags] }; state.punches.push(p); log(`Clocked in${flags.length ? ', flagged' : ''}`); }
      else { p.out = clock(now()); p.flags = [...new Set([...p.flags, ...flags])]; log(`Clocked out${flags.length ? ', flagged' : ''}`); }
      if (method) p.method = method;
      return yes({ flags });
    },
    /** A clock in or out whose check did not pass waits for the manager. */
    askPunch({ flags = [] } = {}) {
      const p = state.punches.find((x) => x.personId === state.viewerId && x.date === today);
      if (p?.out) return no('You have clocked out for today.');
      const way = p?.in ? 'out' : 'in';
      if (state.requests.some((r) => r.kind === 'punch' && r.personId === state.viewerId && r.date === today && r.way === way && r.status === 'pending')) return no('Your manager already has that one.');
      state.requests.push({ id: nextId('r'), kind: 'punch', personId: state.viewerId, date: today, from: clock(now()), way, flags: [...flags], status: 'pending', at: today });
      log(`Asked to clock ${way} without passing the check`);
      return yes();
    },

    setCheck(moment, key, on) {
      if (!can('setup.manage')) return no('Only someone who may set up the company.');
      const group = MOMENTS[moment];
      if (!group || !Object.hasOwn(state.security[group], key)) return no('No such check.');
      state.security = withCheck(state.security, moment, key, on);
      log(`Turned ${on ? 'on' : 'off'} a ${moment} check`);
      return yes();
    },
    addSite(form) {
      if (!can('setup.manage')) return no('Only someone who may set up the company.');
      const number = (v) => (String(v ?? '').trim() === '' ? NaN : Number(v));
      const site = { id: nextId('s'), name: String(form.name ?? '').trim(), lat: number(form.lat), lng: number(form.lng), radiusM: number(form.radiusM), outside: form.outside === 'block' ? 'block' : 'flag' };
      const why = siteProblem(site, state.security.sites);
      if (why) return no(why);
      state.security.sites.push(site);
      log(`Added the site ${site.name}`);
      return yes();
    },
    setSiteRule(id, outside) {
      if (!can('setup.manage')) return no('Only someone who may set up the company.');
      const site = state.security.sites.find((s) => s.id === id);
      if (!site || !['flag', 'block'].includes(outside)) return no('No such site.');
      site.outside = outside;
      log(`${site.name} now ${outside}s what is outside`);
      return yes();
    },
    removeSite(id) {
      if (!can('setup.manage')) return no('Only someone who may set up the company.');
      const site = state.security.sites.find((s) => s.id === id);
      if (!site) return no('No such site.');
      state.security.sites = state.security.sites.filter((s) => s.id !== id);
      for (const p of state.people) if (p.siteId === id) delete p.siteId;
      log(`Removed the site ${site.name}`);
      return yes();
    },
    setPersonSite(personId, siteId) {
      if (!can('setup.manage')) return no('Only someone who may set up the company.');
      const p = person(personId);
      if (!p || (siteId && !state.security.sites.some((s) => s.id === siteId))) return no('No such person or site.');
      if (siteId) p.siteId = siteId; else delete p.siteId;
      log(`Changed where ${p.name} clocks in`);
      return yes();
    },

    planTrip({ city, from, to, why }) {
      const e = estimate(city, from, to);
      if (!e || from < today) return no('Pick a city and days from today.');
      if (!why?.trim()) return no('Say what the trip is for.');
      state.trips.push({ id: nextId('t'), personId: state.viewerId, city, from, to, why: why.trim(), status: 'pending', goalId: null });
      log(`Asked for a trip to ${city}`);
      return yes();
    },
    decideTrip(id, approve) {
      const t = state.trips.find((x) => x.id === id);
      if (!t || t.status !== 'pending') return no('That trip is no longer waiting.');
      if (t.personId === state.viewerId || !manages(t.personId)) return no('Only their manager decides this.');
      t.status = approve ? 'approved' : 'declined';
      log(`${approve ? 'Approved' : 'Declined'} ${person(t.personId).name}’s trip to ${t.city}`);
      return yes();
    },

    askLetter({ kind, addressedTo, purpose, includePay }) {
      if (!KINDS[kind]) return no('Pick a letter.');
      state.letters.push({ id: nextId('x'), personId: state.viewerId, kind, title: KINDS[kind], addressedTo: addressedTo?.trim() || 'To whom it may concern', purpose: purpose?.trim() || '', includePay: kind === 'salary' && Boolean(includePay), status: 'asked', at: today, code: `TW-${kind.slice(0, 2).toUpperCase()}-${String(state.audit.length + 400).padStart(4, '0')}` });
      log(`Asked for a ${KINDS[kind].toLowerCase()}`);
      return yes();
    },
    signLetter(id) {
      const l = state.letters.find((x) => x.id === id);
      if (!l || l.status === 'signed') return no('That letter is not waiting.');
      if (!can('letters.issue', l.personId)) return no('You cannot issue letters.');
      if (l.personId === state.viewerId) return no('Someone else signs your own letter.');
      l.status = 'signed';
      l.signedBy = state.viewerId;
      log(`Signed ${person(l.personId).name}’s ${l.title.toLowerCase()}`);
      return yes();
    },

    toggleTask(personId, index) {
      const task = state.journeys[personId]?.tasks[index];
      if (!task) return no('No such step.');
      if (!can('people.journeys', personId) && personId !== state.viewerId && !manages(personId)) return no('You cannot change this list.');
      task[2] = !task[2];
      log(`${task[2] ? 'Finished' : 'Reopened'} “${task[0]}” for ${person(personId).name}`);
      return yes();
    },
    setGoal(id, progress) {
      const g = state.goals.find((x) => x.id === id);
      if (!g || (g.owner !== state.viewerId && !manages(g.owner))) return no('Only the owner or their manager changes a goal.');
      g.progress = Math.max(0, Math.min(100, progress));
      log(`Moved “${g.title}” to ${g.progress}%`);
      return yes();
    },

    setCompany(field, value) {
      if (!can('setup.manage')) return no('Only someone who may set up the company.');
      if (!(field in state.company)) return no('No such setting.');
      if (field === 'accent' && !/^#[0-9a-f]{6}$/i.test(value)) return no('That is not a colour.');
      if (field === 'logo' && value) {
        if (!/^data:image\/(png|jpeg|svg\+xml);base64,[a-z0-9+/=]+$/i.test(value)) return no('Pick a PNG, JPEG or SVG picture.');
        if (value.length > 280000) return no('Pick a picture under 200 KB.');
      }
      state.company[field] = value;
      log(`Changed the company ${field}`);
      return yes();
    },
    setPermission(roleId, permission, on) {
      if (!can('setup.manage')) return no('Only someone who may set up the company.');
      if (viewer().roles.includes(roleId)) return no('You cannot change your own access.');
      const role = state.roles[roleId];
      role.can = on ? [...new Set([...role.can, permission])] : role.can.filter((p) => p !== permission);
      log(`${on ? 'Gave' : 'Took'} ${permission} ${on ? 'to' : 'from'} ${role.name}`);
      return yes();
    },
    setRole(personId, roleId, grant) {
      if (!can('setup.manage')) return no('Only someone who may set up the company.');
      const why = refuseAccessChange(viewer(), person(personId), roleId, grant, state.people);
      if (why) return no(why);
      const p = person(personId);
      p.roles = grant ? [...new Set([...p.roles, roleId])] : p.roles.filter((r) => r !== roleId);
      log(`${grant ? 'Made' : 'Removed'} ${p.name} ${grant ? '' : 'as '}${state.roles[roleId].name}`);
      return yes();
    },
  };

  // The other modules use the same checks, log and save as the ones above.
  const api = { get: () => state, today, now, person, viewer, can, manages, log, nextId, no, yes };
  Object.assign(actions, peopleActions(api), payActions(api), workActions(api), complianceActions(api));

  return {
    get state() { return state; },
    today,
    viewer,
    person,
    can,
    manages,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    ...actions,
  };
}
