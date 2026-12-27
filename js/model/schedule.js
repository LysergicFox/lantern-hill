import { TODAY } from '../clock.js';
import { DATA } from '../data/index.js';
import { addDays, daysBetween, showDate } from '../lib/format.js';
import { SETTINGS } from '../settings.js';
import { batches, batchesIn } from './batches.js';

/* ===== rooms and schedule ===== */
export const schedule = DATA.sched;

export const turnFor = (r, c) => schedule.find(s => s.r === r && s.c === c);

/* The dates in the week a room is cut. nx is the next cycle in that room */
export const turnDays = (s0, nx) => ({
  'Cut-day prep': addDays(s0.cut, -1),
  Cut: s0.cut,
  'Wash and reset': s0.reset,
  'Load next cycle': nx?.start || null,
});

/* What is in a room today. Between the cut and the reload the room is empty and the next cycle is shown. */
export function roomNow(r) {
  let g = batches.filter(b => b.room === r && b.status === 'Growing');
  if (g.length) return { g, b: g[0], empty: false };
  const nx = batches
    .filter(b => b.room === r && b.status === 'Planned')
    .sort((a, b) => (a.start < b.start ? -1 : 1))[0];
  return nx ? { g: batchesIn(r, nx.cycle), b: nx, empty: true } : { g: [], b: null, empty: true };
}

const STEPS = [
  ['clone', 'Take clones'],
  ['transplant', 'Transplant'],
  ['start', 'Load room'],
  ['clean1', 'Under-clean 1'],
  ['defol1', 'Defoliation 1'],
  ['trellis', 'Upper trellis'],
  ['clean2', 'Under-clean 2'],
  ['defol2', 'Defoliation 2'],
  ['finalClean', 'Final clean-up'],
  ['cut', 'Cut'],
  ['reset', 'Reset room'],
  ['takedown', 'Take down and shuck'],
];

export const TASKS = [];
schedule.forEach(s => {
  STEPS.forEach(([k, t]) => s[k] && TASKS.push({ d: s[k], t, k, r: s.r, c: s.c }));
});
TASKS.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.r - b.r));
export const upcoming = n => TASKS.filter(t => t.d >= TODAY && daysBetween(TODAY, t.d) <= n);
export const when = d => {
  const n = daysBetween(TODAY, d);
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : showDate(d);
};
export const dryEnd = x => addDays(x.cut, SETTINGS.dryDays);
