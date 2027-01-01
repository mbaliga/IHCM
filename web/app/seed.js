// Made-up people, company and figures. Dates are laid out around today so the app always has something in it.
import { add, addMonths, isWeekend } from './rules/dates.js';
import { BUILT_IN } from './rules/access.js';
import { append } from './rules/audit.js';
import { defaultChecks } from './rules/checks.js';
import { seedPeople } from './hr/people.js';
import { seedPay } from './hr/pay.js';
import { seedWork } from './hr/work.js';

const person = (id, name, title, team, managerId, roles, pay, joined, n) => ({
  id, name, title, team, managerId, roles, pay, joined, code: `TW-${n}`, initials: name.split(' ').map((w) => w[0]).join(''),
  address: `${n.slice(-2)} Example Road, Hyderabad`,
});

/** The first working day on or after a day. */
const working = (day, holidays) => { let d = day; while (isWeekend(d) || holidays.some((h) => h.date === d && !h.optional)) d = add(d, 1); return d; };

export function seed(today) {
  const year = Number(today.slice(0, 4));
  // The nine paid holidays of the 2027 list for private offices in Telangana. Other years reuse the dates as samples.
  const fixed = [['01-15', 'Sankranti'], ['01-26', 'Republic Day'], ['03-10', 'Ramzan'], ['04-07', 'Ugadi'], ['05-01', 'May Day'], ['06-02', 'Telangana Formation Day'], ['08-15', 'Independence Day'], ['10-02', 'Gandhi Jayanti'], ['12-25', 'Christmas']];
  const optional = [['01-01', 'New Year'], ['02-05', 'Founders’ day'], ['02-12', 'Family day'], ['06-18', 'Volunteering day']];
  const holidays = [year, year + 1].flatMap((y) => [...fixed.map(([d, name]) => ({ date: `${y}-${d}`, name })), ...optional.map(([d, name]) => ({ date: `${y}-${d}`, name, optional: true }))])
    .sort((a, b) => a.date.localeCompare(b.date));
  const w = (n) => working(add(today, n), holidays);
  const past = (n) => { let d = add(today, -n); while (isWeekend(d)) d = add(d, -1); return d; };
  const people = [
    person('asha', 'Asha Rao', 'Product Designer', 'Design', 'vikram', ['employee'], 1840000, '2025-03-03', '0142'),
    person('vikram', 'Vikram Sen', 'Design lead', 'Design', 'farah', ['employee', 'manager'], 3200000, '2023-07-10', '0031'),
    person('neha', 'Neha Kulkarni', 'Designer', 'Design', 'vikram', ['employee'], 1650000, '2024-11-04', '0118'),
    person('dev', 'Dev Patel', 'Designer', 'Design', 'vikram', ['employee'], 1500000, '2025-06-02', '0163'),
    person('sana', 'Sana Ali', 'Researcher', 'Design', 'vikram', ['employee'], 1720000, '2024-02-19', '0087'),
    person('kiran', 'Kiran Roy', 'Writer', 'Design', 'vikram', ['employee'], 1400000, '2025-09-15', '0177'),
    person('meera', 'Meera Iyer', 'HR operations', 'People', 'farah', ['employee', 'hr'], 2100000, '2022-05-16', '0012'),
    person('rahul', 'Rahul Shah', 'Payroll', 'Finance', 'farah', ['employee', 'payroll'], 1900000, '2022-09-05', '0019'),
    person('farah', 'Farah Siddiqui', 'Head of operations', 'People', null, ['employee', 'manager', 'superadmin'], 4200000, '2021-04-01', '0002'),
    person('priya', 'Priya Nair', 'Designer', 'Design', 'vikram', ['employee'], 1550000, add(today, 4), '0201'),
    person('imran', 'Imran Khan', 'Engineer', 'Engineering', 'farah', ['employee'], 2400000, '2023-01-09', '0044'),
    person('lata', 'Lata Devi', 'Office assistant', 'People', 'meera', ['employee'], 240000, '2020-08-17', '0005'),
  ];
  const leave = (id, personId, type, from, to, status, reason = '') => ({ id, kind: 'leave', personId, type, from, to, halfStart: false, halfEnd: false, status, reason, message: '', at: add(today, -3) });
  const state = {
    version: 2,
    company: { name: 'Tamarind Works', legal: 'Tamarind Works Private Limited', office: 'Tamarind House, Hyderabad', contact: 'people@tamarind.example', accent: '#5b45d6', signer: 'meera', showCode: true, pageNumbers: true, logo: '' },
    security: defaultChecks(),
    shift: { name: 'Design shift', from: '10:00', to: '19:30' },
    people,
    holidays,
    opening: {
      asha: { earned: 11.5, casual: 6, sick: 8 }, vikram: { earned: 14, casual: 5, sick: 9 }, neha: { earned: 12, casual: 8, sick: 10 }, dev: { earned: 9, casual: 4, sick: 12 },
      sana: { earned: 13, casual: 7, sick: 11 }, kiran: { earned: 6, casual: 9, sick: 12 }, lata: { earned: 16, casual: 6, sick: 9 },
    },
    requests: [
      leave('l1', 'sana', 'earned', w(8), w(9), 'approved', 'Travel'),
      leave('l2', 'neha', 'earned', w(36), w(40), 'pending', 'Family function'),
      leave('l3', 'asha', 'casual', w(15), w(15), 'pending', 'Family visit'),
    ],
    punches: [
      { personId: 'asha', date: past(3), in: '09:58', out: '18:52', flags: [] },
      { personId: 'asha', date: past(2), in: '10:04', out: null, flags: [] },
      { personId: 'asha', date: past(1), in: '09:49', out: '19:10', flags: [] },
    ],
    trips: [
      { id: 't1', personId: 'asha', city: 'Pune', from: w(19), to: w(20), why: 'Vendor review', status: 'pending', goalId: 'g1' },
      { id: 't2', personId: 'asha', city: 'Bengaluru', from: w(6), to: w(6), why: 'Client workshop', status: 'approved', goalId: null },
    ],
    letters: [
      { id: 'x1', personId: 'asha', kind: 'salary', title: 'Salary certificate', addressedTo: 'The Branch Manager', purpose: 'a home loan', includePay: true, status: 'asked', at: past(1), code: 'TW-SC-0412' },
      { id: 'x2', personId: 'sana', kind: 'address', title: 'Address proof', addressedTo: 'To whom it may concern', purpose: '', includePay: false, status: 'signed', at: past(5), code: 'TW-AP-0398', signedBy: 'meera' },
    ],
    journeys: {
      priya: { kind: 'joining', tasks: [['Offer accepted', 'Priya', true], ['Address proof', 'Priya', false], ['Appointment letter', 'HR', false], ['Laptop', 'IT desk', false], ['Email and accounts', 'IT desk', false], ['Buddy: Dev Patel', 'Vikram', true], ['Meet Vikram', 'Vikram', false], ['Read 3 policies', 'Priya', false], ['First goals', 'Vikram', false], ['Probation check-in', 'Vikram', false]] },
      imran: { kind: 'leaving', tasks: [['Resignation accepted', 'Farah', true], ['Hand over Payments migration', 'Imran', false], ['Return laptop', 'IT desk', false], ['Exit talk', 'HR', false], ['Final settlement', 'Payroll', false], ['Relieving letter', 'HR', false]] },
    },
    goals: [
      { id: 'g1', title: 'Vendor onboarding', owner: 'asha', due: add(today, 29), progress: 60, shared: true },
      { id: 'g2', title: 'Design system refresh', owner: 'asha', due: add(today, 90), progress: 20, shared: false },
      { id: 'g3', title: 'Release 3.0', owner: 'neha', due: add(today, 43), progress: 45, shared: true },
    ],
    skills: { names: ['Research', 'Systems', 'Prototyping', 'Writing'], by: { asha: [2, 2, 1, 1], neha: [0, 1, 2, 1], dev: [0, 2, 2, 0], sana: [1, 0, 1, 2], kiran: [0, 1, 1, 0] } },
    roles: structuredClone(BUILT_IN),
    notes: {},
    audit: [],
    viewerId: 'asha',
    theme: 'light',
  };
  seedPeople(state, today);
  seedPay(state, today);
  seedWork(state, today);
  state.audit = append(state.audit, 'system', 'Sample data loaded', `${addMonths(today, 0)}T00:00:00Z`);
  return state;
}
