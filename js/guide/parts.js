import { h } from '../lib/dom.js';
import { number, sum } from '../lib/format.js';
import { batchesIn, finished, pastResults, plantMapOf } from '../model/batches.js';
import { table } from '../ui/table.js';

/* Building blocks for the entries of both guides */

export const p = (...x) => h('p', {}, ...x);
export const ul = a =>
  h(
    'ul',
    {},
    a.filter(Boolean).map(x => h('li', {}, x)),
  );
export const ol = a =>
  h(
    'ol',
    {},
    a.map(x => h('li', {}, x)),
  );
export const b = x => h('b', {}, x);
export const go = (k, t) => h('a', { href: '#' + k }, t);
export const calc = x => h('p', { class: 'gcalc' }, x);
export const ex = (t, ...x) => h('div', { class: 'gex' }, h('h4', {}, t), ...x);
export const trust = (...x) => h('div', { class: 'gtrust' }, h('h4', {}, 'How far to trust it'), ...x);
export const nm = x => `${x.strain}, Flower ${x.room}, Cycle ${x.cycle}`;
export const n1 = x => number(x, 1);
export const and = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
export const pts = n => `${n} point${Math.abs(n) === 1 ? '' : 's'}`;
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : w.endsWith('ch') ? 'es' : 's'}`;
/* The batch used in the examples: the newest finished one whose target rests on at least 2 batches, in a room where the logs and the plant map agree on the plants */
const agrees = x => {
  const m = plantMapOf(x);
  return (
    !!m &&
    batchesIn(x.room, x.cycle).every(
      z =>
        sum(
          m
            .flat()
            .filter(y => y[0] === z.strain)
            .map(y => y[1]),
        ) === z.plants,
    )
  );
};
export const newest = a =>
  [...a].sort((x, y) => (x.cut < y.cut ? 1 : x.cut > y.cut ? -1 : x.room - y.room))[0];
/* The example batch */
export const E = () => {
  const a = finished.filter(x => x.tg && pastResults(x.strain, x.cycle).n > 1);
  return newest(a.filter(agrees)) || newest(a) || newest(finished);
};
export const steps = a => table(['Step', 'This batch', 'Result'], a);
export const cuts = (a, unit) => [
  ...a.map((c, i) => [i ? `${c} up to ${a[i - 1]}${unit}` : `${c}${unit} or more`, `${a.length - i}`]),
];
