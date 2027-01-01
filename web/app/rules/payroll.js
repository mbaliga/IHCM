// Pay for one month, from an annual gross and a country pack. Amounts are whole units of the pack's currency.
import { figure, effective } from './pack.js';

const round = Math.round;
export const monthEnd = (month) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).toISOString().slice(0, 10);
const monthNo = (month) => Number(month.slice(5));
/** April is 0. The tax year runs April to March. */
export const taxMonth = (month) => (monthNo(month) + 8) % 12;
export const taxYearStart = (month) => `${Number(month.slice(0, 4)) - (monthNo(month) < 4 ? 1 : 0)}-04`;

/** Monthly parts of an annual gross: half basic, a house rent allowance, and the rest. */
export function structure(annual) {
  const gross = round(annual / 12);
  const basic = round(gross * 0.5), hra = round(gross * 0.2);
  return { basic, hra, allowance: gross - basic - hra, gross };
}

/** "Wages" as the labour codes define them: pay less the excluded parts, which may not pass half of the whole. */
export function statutoryWages(pack, parts, date) {
  const total = parts.basic + parts.hra + parts.allowance;
  const cap = total * figure(pack, 'wages.exclusionCap', date);
  return round(total - Math.min(parts.hra, cap));
}

const slabTax = (slabs, income) => {
  let tax = 0, from = 0;
  for (const [upTo, rate] of slabs) { const top = upTo ?? Infinity; if (income > from) tax += (Math.min(income, top) - from) * rate; from = top; }
  return tax;
};

/** A year's income tax on taxable income, with rebate, surcharge, marginal relief and cess. */
export function incomeTax(pack, regime, taxable, date) {
  const slabs = figure(pack, `tax.${regime}.slabs`, date);
  const rebate = figure(pack, `tax.${regime}.rebate`, date);
  const base = (income) => {
    let tax = slabTax(slabs, income);
    if (income <= rebate.limit) tax -= Math.min(tax, rebate.max);
    else if (rebate.marginal) tax = Math.min(tax, income - rebate.limit);
    return tax;
  };
  const bands = figure(pack, `tax.${regime}.surcharge`, date);
  const at = bands.findIndex(([upTo]) => taxable <= (upTo ?? Infinity));
  let tax = base(taxable);
  let total = tax * (1 + bands[at][1]);
  if (at > 0) {
    const threshold = bands[at - 1][0];
    total = Math.min(total, base(threshold) * (1 + bands[at - 1][1]) + (taxable - threshold));
  }
  return round(total * (1 + figure(pack, 'tax.cess', date)));
}

export function professionTax(pack, state, gross, month, { women = false } = {}) {
  const rule = figure(pack, `pt.${state}`, monthEnd(month));
  if (!rule) return 0;
  if (rule.period === 'half' && !rule.months.includes(monthNo(month))) return 0;
  const basis = rule.period === 'half' ? gross * 6 : gross;
  const slabs = (women && rule.women) || rule.slabs;
  const amount = slabs.find(([upTo]) => basis <= (upTo ?? Infinity))[1];
  return rule.february && monthNo(month) === 2 && amount === 200 ? rule.february : amount;
}

/** The provident fund ceiling for a month, split by days when it changed part way through. */
export function pfCeiling(pack, month) {
  const end = monthEnd(month), days = Number(end.slice(8));
  let sum = 0;
  for (let d = 1; d <= days; d++) sum += figure(pack, 'pf.ceiling', `${month}-${String(d).padStart(2, '0')}`) ?? 0;
  return round(sum / days);
}

/**
 * One month's slip.
 * person: { pay, state, regime, deductions, womenSlab }
 * input: { month, lopDays, overtimeHours, encashDays, reimburse, deduct, paidGross, paidTax, policy, pfOnFull, pfOn, esiOn }
 */
export function payslip(pack, person, input) {
  const { month, lopDays = 0, overtimeHours = 0, encashDays = 0, reimburse = 0, deduct = 0, paidGross = 0, paidTax = 0, policy = {}, pfOnFull = false, pfOn = true, esiOn = true } = input;
  const date = monthEnd(month);
  const days = Number(date.slice(8));
  const full = structure(person.pay);
  const share = Math.max(0, days - lopDays) / days;
  const parts = { basic: round(full.basic * share), hra: round(full.hra * share), allowance: round(full.allowance * share) };
  const wages = statutoryWages(pack, parts, date);
  const dailyWage = statutoryWages(pack, full, date) / figure(pack, 'gratuity.divisor', date);
  const overtime = round((dailyWage / figure(pack, 'hours.day', date)) * effective(pack, policy, 'overtime.rate', person.state, date) * overtimeHours);
  const encash = round(dailyWage * encashDays);
  const earnings = [['Basic', parts.basic], ['House rent allowance', parts.hra], ['Special allowance', parts.allowance], ['Overtime', overtime], ['Leave encashment', encash]].filter(([, v]) => v);
  const gross = earnings.reduce((s, [, v]) => s + v, 0);

  const deductions = [], employer = [];
  if (pfOn) {
    const base = pfOnFull ? wages : Math.min(wages, pfCeiling(pack, month));
    const pensionBase = Math.min(wages, pfCeiling(pack, month));
    const own = round(base * figure(pack, 'pf.employeeRate', date));
    const theirs = round(base * figure(pack, 'pf.employerRate', date));
    const pension = round(pensionBase * figure(pack, 'pf.epsRate', date));
    deductions.push(['Provident fund', own]);
    employer.push(['Provident fund', theirs - pension], ['Pension', pension], ['Deposit insurance (EDLI)', round(pensionBase * figure(pack, 'pf.edliRate', date))], ['PF admin charge', round(base * figure(pack, 'pf.adminRate', date))]);
  }
  // State insurance goes by the normal month's wages, and is rounded up.
  if (esiOn && statutoryWages(pack, full, date) <= figure(pack, 'esi.limit', date)) {
    deductions.push(['State insurance', Math.ceil(gross * figure(pack, 'esi.employeeRate', date))]);
    employer.push(['State insurance', Math.ceil(gross * figure(pack, 'esi.employerRate', date))]);
  }
  const pt = professionTax(pack, person.state, gross, month, { women: person.womenSlab });
  if (pt) deductions.push(['Profession tax', pt]);
  const lwf = figure(pack, `lwf.${person.state}`, date);
  if (lwf?.months.includes(monthNo(month))) { deductions.push(['Welfare fund', lwf.employee]); employer.push(['Welfare fund', lwf.employer]); }

  // Tax: estimate the year, take off what was already deducted, and spread the rest over the months left.
  const regime = person.regime === 'old' ? 'old' : 'new';
  let left = 12 - taxMonth(month);
  if (person.leaveOn) {
    const until = (Number(person.leaveOn.slice(0, 4)) - Number(month.slice(0, 4))) * 12 + Number(person.leaveOn.slice(5, 7)) - monthNo(month) + 1;
    left = Math.max(1, Math.min(left, until));
  }
  const yearGross = paidGross + gross + full.gross * (left - 1);
  let taxable = yearGross - figure(pack, `tax.${regime}.standardDeduction`, date);
  if (regime === 'old') taxable -= (person.deductions || 0) + pt * 12;
  taxable = Math.max(0, Math.round(taxable / 10) * 10);
  const yearTax = incomeTax(pack, regime, taxable, date);
  const tax = Math.max(0, round((yearTax - paidTax) / left));
  if (tax) deductions.push(['Income tax', tax]);
  if (deduct) deductions.push(['Benefits', deduct]);

  const taken = deductions.reduce((s, [, v]) => s + v, 0);
  const net = gross - taken + reimburse;
  return { month, days, lopDays, wages, earnings, gross, deductions, taken, reimburse, net, employer, employerCost: gross + employer.reduce((s, [, v]) => s + v, 0), tax: { regime, taxable, yearTax }, pack: pack.version };
}

/** Whole years that count for gratuity: a part year of more than six months counts as one. */
export function serviceYears(joined, left) {
  const a = new Date(`${joined}T00:00:00Z`), b = new Date(`${left}T00:00:00Z`);
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() - (b.getUTCDate() < a.getUTCDate() ? 1 : 0);
  months = Math.max(0, months);
  return { complete: Math.floor(months / 12), counted: Math.floor(months / 12) + (months % 12 > 6 ? 1 : 0) };
}

export function gratuity(pack, person, leavingOn, policy = {}) {
  const years = serviceYears(person.joined, leavingOn);
  const need = person.fixedTerm ? 1 : effective(pack, policy, 'gratuity.minYears', person.state, leavingOn);
  if (years.complete < need) return { amount: 0, years: years.complete, need };
  const wages = statutoryWages(pack, structure(person.pay), leavingOn);
  const amount = round((wages * effective(pack, policy, 'gratuity.days', person.state, leavingOn) * years.counted) / figure(pack, 'gratuity.divisor', leavingOn));
  return { amount: Math.min(amount, figure(pack, 'gratuity.ceiling', leavingOn)), years: years.counted, need };
}

/** The statutory bonus for a year of full months, or 0 when the wage is above the limit. */
export function statutoryBonus(pack, person, date, policy = {}) {
  const wages = statutoryWages(pack, structure(person.pay), date);
  if (wages > figure(pack, 'bonus.eligibility', date)) return 0;
  return round(Math.min(wages, figure(pack, 'bonus.calcCeiling', date)) * 12 * effective(pack, policy, 'bonus.rate', person.state, date));
}
