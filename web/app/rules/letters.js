// A letter is drafted from the record. Pay is written only when the person asked for it.
import { long } from './dates.js';

export const KINDS = { salary: 'Salary certificate', address: 'Address proof', experience: 'Experience letter' };

export function draft(state, letter) {
  const p = state.people.find((x) => x.id === letter.personId);
  const c = state.company;
  const lines = [];
  if (letter.kind === 'salary') lines.push(`This is to confirm that ${p.name}, employee ${p.code}, has worked with ${c.legal} since ${long(p.joined)}, and is a ${p.title} in the ${p.team} team.`);
  if (letter.kind === 'address') lines.push(`This is to confirm that ${p.name}, employee ${p.code}, works with ${c.legal} as a ${p.title}. Our records show their address as ${p.address}.`);
  if (letter.kind === 'experience') lines.push(`This is to certify that ${p.name} has worked with ${c.legal} from ${long(p.joined)} to date, as a ${p.title} in the ${p.team} team.`);
  if (letter.includePay) lines.push(`The employee’s annual gross pay is ₹${p.pay.toLocaleString('en-IN')}.`);
  lines.push(`This letter is issued at the employee’s request${letter.purpose ? `, for ${letter.purpose}` : ''}.`);
  return lines;
}
