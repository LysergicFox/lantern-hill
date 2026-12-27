import { TODAY } from '../clock.js';
import { DATA } from '../data/index.js';
import { MONTH_NAMES, addMonths, monthName, sum, unique } from '../lib/format.js';

/* ===== months ===== */
export const thisMonth = TODAY.slice(0, 7);

/* ===== sales ===== */
export const SALES = DATA.sales.map(x => ({
  m: x[0],
  strain: x[1],
  type: x[2],
  g: x[3],
  rev: x[4],
  room: x[5],
  cycle: x[6],
  n: x[7],
}));

export const TYPES = ['Flower', 'Popcorn', 'Trim'];
export const salesIn = ms => SALES.filter(x => ms.includes(x.m));
export const revenueIn = m => {
  const a = SALES.filter(x => x.m === m);
  return a.length ? sum(a.map(x => x.rev)) : (DATA.prev[m] ?? null);
};
export const revenueOver = ms => sum(ms.map(m => revenueIn(m) || 0));
const soldMonths = unique(SALES.map(x => x.m)).sort();
export const fullMonths = soldMonths.filter(m => m < thisMonth);
export const YEAR = fullMonths.at(-1).slice(0, 4);
export const LAST_YEAR = String(YEAR - 1);
export const yearMonths = fullMonths.filter(m => m.startsWith(YEAR));
export const yearBefore = ms => ms.map(m => addMonths(m, -12));
export const linesWithoutBatch = a => sum(a.filter(x => !x.cycle).map(x => x.n));

export const monthSpan = ms =>
  ms.length === 1 ? monthName(ms[0], 1) : `${MONTH_NAMES[+ms[0].slice(5) - 1]} to ${monthName(ms.at(-1), 1)}`;
