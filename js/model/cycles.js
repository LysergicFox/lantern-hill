import { sum, toPounds } from '../lib/format.js';
import {
  CYCLES,
  FIRST_CYCLE,
  actualValue,
  batches,
  expectedGrams,
  expectedValue,
  lastFull,
  noTarget,
  worth,
} from './batches.js';
import { estimateFor } from './estimates.js';
import { roomNow } from './schedule.js';

/* Expected and actual totals for one cycle: lbp and lbr in pounds, p and r at internal prices */
export const chartCycles = CYCLES.filter(c => c >= FIRST_CYCLE + 2);

export const openCycles = chartCycles.filter(c => c > lastFull);

export const cycleTotals = c => {
  const a = batches.filter(b => b.cycle === c && b.tg);
  const f = a.filter(b => b.y);
  const e = a.map(b => (b.y ? { flower: b.f + b.p, trim: b.t } : estimateFor(b)));
  const est = a.length && f.length < a.length && e.every(Boolean);
  return {
    c,
    e: est ? sum(e.map(x => worth(x.flower, x.trim))) : null,
    lbe: est ? toPounds(sum(e.map(x => x.flower))) : null,
    p: sum(a.map(expectedValue)),
    lbp: toPounds(sum(a.map(expectedGrams))),
    full: f.length > 0 && f.length === a.length,
    r: f.length ? sum(f.map(actualValue)) : null,
    lbr: f.length ? toPounds(sum(f.map(b => b.f + b.p))) : null,
    n: f.length,
    k: a.length,
    x: noTarget(batches.filter(b => b.cycle === c)),
  };
};

export const currentCycle = () => {
  const a = [1, 2, 3, 4, 5].map(r => roomNow(r).b?.cycle).filter(Boolean);
  return a.length ? Math.min(...a) : openCycles[0];
};

export const partlyFinishedNote = T => {
  const p = T.filter(x => x.r && !x.full).map(x => x.c);
  return p.length ? ` Cycle ${p.join(' and ')} ${p.length > 1 ? 'are' : 'is'} partly finished.` : '';
};
