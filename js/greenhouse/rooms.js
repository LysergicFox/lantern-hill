import { TODAY } from '../clock.js';
import { h } from '../lib/dom.js';
import { addDays, daysBetween, sum } from '../lib/format.js';
import { plantMapOf } from '../model/batches.js';
import { roomNow, schedule } from '../model/schedule.js';
import { drenches } from '../model/week.js';
import { IPM_PRODUCTS, tagged } from '../ui/ipmTags.js';
import { lampAt } from './color.js';

/* What grows in each of the 5 rows: [[strain, plants], ...]. Without a plant map the rows are shared out by canopy. */
function rowsIn(g) {
  const m = plantMapOf(g[0]);
  if (m) return m.map(x => x.map(y => [y[0], y[1]]));
  const all = sum(g.map(b => b.sqft || 1));
  let at = 0;
  const cuts = g.map(b => [b.strain, (at += (b.sqft || 1) / all)]);
  return [0.1, 0.3, 0.5, 0.7, 0.9].map(x => [[cuts.find(c => x <= c[1] + 1e-9)[0], null]]);
}

export const facilityRooms = () =>
  [1, 2, 3, 4, 5].map(r => {
    const { g, b, empty } = roomNow(r);
    if (!b) return { r, on: false, rows: [] };
    const len = daysBetween(b.start, b.cut);
    const d = daysBetween(b.start, TODAY);
    const p = empty ? 0 : d / len;
    return { r, b, g, on: !empty, len, d, p, rows: rowsIn(g), light: lampAt(p) };
  });

/* What a room is going through today: grow, load (plants arrive), harvest (cut day), reset (just cut), or empty (waiting to be loaded) */
export function roomPhase(r) {
  const { b, empty } = roomNow(r);
  if (b && !empty) return b.start === TODAY ? 'load' : b.cut <= TODAY ? 'harvest' : 'grow';
  const s0 = schedule.filter(x => x.r === r && x.cut < TODAY).at(-1);
  return s0 && TODAY <= (s0.reset || addDays(s0.cut, 1)) ? 'reset' : 'empty';
}

/* The drench of a day in a room, as the IPM Calendar has it: the product of the day, and what that room's own line adds */
export function drenchIn(r, d = TODAY) {
  const x = drenches.find(y => y.d === d);
  if (!x) return null;
  const l = x.l.slice(1).filter(y => /^F\d/.test(y) && y.split(' - ')[0].includes('F' + r));
  return l.length
    ? {
        product: x.l[0],
        lines: l,
        extra: IPM_PRODUCTS.map(p => p[0]).filter(p =>
          l.some(y => y.split(' - ').slice(1).join().toLowerCase().includes(p.toLowerCase())),
        ),
      }
    : null;
}

export const drenchTag = (d, short) =>
  h(
    'span',
    { class: 'drtag' },
    h('b', {}, 'Drench today'),
    tagged(d.product.split(' (')[0]),
    short ? d.extra.length > 0 && h('span', {}, `+${d.extra.length} more`) : d.extra.map(tagged),
  );
