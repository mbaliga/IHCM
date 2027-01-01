// The company's country pack and what it changes on top of it.
import { validatePack, refuseOverride, figure, CHANGEABLE } from '../rules/pack.js';
import { packOf } from './pay.js';
import builtIn from '../packs/in.js';

export const paidHolidays = (holidays, year) => holidays.filter((h) => !h.optional && h.date.startsWith(year));
const HOME = 'TS';

export function complianceActions({ get, today, viewer, can, log, no, yes }) {
  const admin = () => can('setup.manage');
  const needsAdmin = () => no('Only someone who may set up the company.');
  return {
    setPolicy(key, value) {
      const state = get();
      if (!admin()) return needsAdmin();
      if (value === null || value === '') { delete state.policy[key]; log(`Went back to the usual ${CHANGEABLE[key]?.words?.toLowerCase() || key}`); return yes(); }
      const why = refuseOverride(packOf(state), key, Number(value), HOME, today);
      if (why) return no(why);
      state.policy[key] = Number(value);
      log(`Set ${CHANGEABLE[key].words.toLowerCase()} to ${Number(value)}`);
      return yes();
    },
    setStatutory(key, on) {
      const state = get();
      if (!admin()) return needsAdmin();
      if (!(key in state.statutory)) return no('No such setting.');
      state.statutory[key] = Boolean(on);
      log(`Turned ${key} ${on ? 'on' : 'off'}`);
      return yes();
    },
    importPack(textOfFile) {
      const state = get();
      if (!admin()) return needsAdmin();
      let pack;
      try { pack = JSON.parse(textOfFile); } catch { return no('That file is not a country pack.'); }
      const why = validatePack(pack, builtIn);
      if (why) return no(why);
      state.importedPack = pack;
      // A company value that the new pack no longer allows falls back to the law's.
      for (const [key, value] of Object.entries(state.policy)) if (refuseOverride(pack, key, value, HOME, today)) delete state.policy[key];
      log(`Took in the ${pack.name} pack, version ${pack.version}`);
      return yes();
    },
    dropPack() {
      if (!admin()) return needsAdmin();
      get().importedPack = null;
      log('Went back to the built-in country pack');
      return yes();
    },
    addHoliday({ date, name, optional = false }) {
      const state = get();
      if (!admin()) return needsAdmin();
      if (!date || !name?.trim()) return no('Give the day and its name.');
      if (state.holidays.some((h) => h.date === date)) return no('That day is already a holiday.');
      state.holidays.push({ date, name: name.trim(), ...(optional ? { optional: true } : {}) });
      state.holidays.sort((a, b) => a.date.localeCompare(b.date));
      log(`Added the holiday ${name.trim()}`);
      return yes();
    },
    removeHoliday(date) {
      const state = get();
      if (!admin()) return needsAdmin();
      const h = state.holidays.find((x) => x.date === date);
      if (!h) return no('No such holiday.');
      const least = figure(packOf(state), `holidays.${HOME}.min`, today);
      if (!h.optional && least && paidHolidays(state.holidays, date.slice(0, 4)).length <= least) return no(`The law sets at least ${least} paid holidays a year.`);
      state.holidays = state.holidays.filter((x) => x.date !== date);
      log(`Removed the holiday ${h.name}`);
      return yes();
    },
  };
}
