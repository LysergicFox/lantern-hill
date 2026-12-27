import { TODAY } from '../clock.js';
import { average, daysBetween, number, percent, sum, toPounds, unique } from '../lib/format.js';
import { FIRST_CYCLE, averageYield, batches, batchesIn, finished } from '../model/batches.js';
import { render, state } from '../router.js';
import { SETTINGS } from '../settings.js';
import { batchDialog } from '../ui/details.js';

/* ----- Greenhouse enhanced: records and trophies -----
   Only finished batches count, since FIRST_CYCLE and of at least SETTINGS.targetMinArea sq ft: the same size rule as the targets. No money here. */
const countedBatches = finished
  .filter(b => b.cycle >= FIRST_CYCLE && b.sqft >= SETTINGS.targetMinArea)
  .sort((a, b) => (a.cut < b.cut ? -1 : a.cut > b.cut ? 1 : 0));

const perSqFt = v => `${number(v, 1)} g/sq ft`;
const cycleName = b => `Cycle ${b.cycle}`;

/* Best batch by yield, best by THC, and the best whole room. before is the record it beat; on is the day it was finished, if that is known */
const onlyOnce = f => {
  let v;
  return () => (v ??= f());
};

export const records = onlyOnce(() => {
  const best = (a, v) => {
    const s0 = [...a].sort((x, y) => v(y) - v(x) || (x.cut < y.cut ? -1 : 1));
    return s0.length ? [s0[0], s0[1]] : [];
  };
  const rooms = unique(countedBatches.map(b => b.room + '-' + b.cycle))
    .map(k => {
      const [r, c] = k.split('-').map(Number);
      const a = batchesIn(r, c);
      return a.every(b => b.y)
        ? {
            room: r,
            cycle: c,
            a,
            y: averageYield(a),
            cut: a[0].cut,
            trimDone: a.every(b => b.trimDone)
              ? a
                  .map(b => b.trimDone)
                  .sort()
                  .at(-1)
              : null,
          }
        : null;
    })
    .filter(Boolean);
  const [y, y2] = best(countedBatches, b => b.y);
  const [t, t2] = best(countedBatches, b => b.thc);
  const [r, r2] = best(rooms, x => x.y);
  const where = b => `${b.strain}, Flower ${b.room}, ${cycleName(b)}`;
  const o = [];
  if (y)
    o.push({
      k: 'yield',
      t: 'Best yield',
      v: perSqFt(y.y),
      who: where(y),
      st: y.strain,
      on: y.trimDone,
      before: y2 && `${perSqFt(y2.y)}, ${where(y2)}`,
      go: () => batchDialog(y),
    });
  if (t)
    o.push({
      k: 'thc',
      t: 'Highest THC',
      v: `${number(t.thc, 1)}%`,
      who: where(t),
      st: t.strain,
      on: t.trimDone,
      before: t2 && `${number(t2.thc, 1)}%, ${where(t2)}`,
      go: () => batchDialog(t),
    });
  if (r)
    o.push({
      k: 'room',
      t: 'Best room',
      v: perSqFt(r.y),
      who: `Flower ${r.room}, ${cycleName(r)}: ${unique(r.a.map(b => b.strain)).join(', ')}`,
      st: r.a[0].strain,
      on: r.trimDone,
      before: r2 && `${perSqFt(r2.y)}, Flower ${r2.room}, ${cycleName(r2)}`,
      go: () => {
        Object.assign(state, { strain: '', room: r.room, cf: r.cycle, ct: r.cycle });
        render('');
      },
    });
  return o.map(x => ({ ...x, fresh: !!(x.on && x.before && x.on <= TODAY && daysBetween(x.on, TODAY) < 7) }));
});

/* Trophies. Each strain needs SETTINGS.plan.proven batches. each: every strain that earned it. one: a single holder, the highest number wins.
   A test returns null, or [the number that ranks it, the words behind it]. The jokes are about strains, never about people. */
export const trophies = onlyOnce(() => {
  const N0 = SETTINGS.plan.proven;
  const lim = SETTINGS.thcMin;
  const ab = b => 'AB'.includes(b.grade);
  const mean = a => averageYield(a);
  const fp = b => b.f + b.p;
  const grades = a => a.map(b => `${b.grade} in ${cycleName(b)}`).join(', ');
  const rules = [
    [
      'Straight A\u2019s',
      'The last three batches were all graded A',
      a => {
        const l = a.slice(-3);
        return l.every(b => b.grade === 'A') ? [1, grades(l)] : null;
      },
    ],
    [
      'Never Under ' + lim + '%',
      `Every batch tested ${lim}% THC or more`,
      (a, st) => {
        const t = batches.filter(b => b.strain === st && b.cycle >= FIRST_CYCLE && b.labThc);
        return t.length >= N0 && t.every(b => b.labThc >= lim)
          ? [1, `${t.length} tests, the lowest ${number(Math.min(...t.map(b => b.labThc)), 2)}%`]
          : null;
      },
    ],
    [
      'Room Service',
      'Graded A or B in all five flower rooms',
      a => {
        const g = a.filter(ab);
        const r = unique(g.map(b => b.room));
        return r.length > 4 ? [1, `${g.length} A and B batches across Flower 1 to 5`] : null;
      },
    ],
    [
      'Comeback Kid',
      'An A or B right after a D or F',
      a => {
        for (let i = a.length - 1; i; i--)
          if (ab(a[i]) && 'DF'.includes(a[i - 1].grade))
            return [
              1,
              `${a[i - 1].grade} in ${cycleName(a[i - 1])}, then ${a[i].grade} in ${cycleName(a[i])}`,
            ];
        return null;
      },
    ],
    [
      'Photo Finish',
      'A batch landed within half a percent of its target',
      a => {
        const b = a.filter(x => x.dev != null && Math.abs(x.dev) <= 0.005).at(-1);
        return b ? [1, `${cycleName(b)}: ${perSqFt(b.y)}, target ${number(b.tg, 1)}`] : null;
      },
    ],
    [
      'Heavyweight',
      'The most pounds of flower and popcorn in total',
      a => [sum(a.map(fp)), `${number(toPounds(sum(a.map(fp))))} lb from ${a.length} batches`],
      1,
    ],
    [
      'Frostbite',
      'The highest average THC',
      a => {
        const t = average(a.map(b => b.thc));
        return [t, `${number(t, 1)}% on average over ${a.length} batches`];
      },
      1,
    ],
    [
      'Overachiever',
      'Beat its target by more than any other batch',
      a => {
        const b = a.filter(x => x.dev != null).sort((x, y) => y.dev - x.dev)[0];
        return b && b.dev > 0
          ? [
              b.dev,
              `${percent(b.dev)} over target in ${cycleName(b)}: ${perSqFt(b.y)}, target ${number(b.tg, 1)}`,
            ]
          : null;
      },
      1,
    ],
    [
      'Most Improved',
      'The biggest rise in yield, the last three batches against the three before',
      a => {
        if (a.length < 6) return null;
        const z = mean(a.slice(-3));
        const y = mean(a.slice(-6, -3));
        const k = z / y - 1;
        return k > 0 ? [k, `${number(y, 1)} to ${perSqFt(z)}, up ${percent(k)}`] : null;
      },
      1,
    ],
    [
      'Steady Hand',
      'The most even yield from batch to batch',
      a => {
        const y = a.map(b => b.y);
        const m = average(y);
        const sd = Math.sqrt(average(y.map(v => (v - m) ** 2)));
        return [-sd / m, `Usually within ${number(sd, 1)} g/sq ft of its average of ${number(m, 1)}`];
      },
      1,
    ],
    [
      'Frequent Flyer',
      'Grown more often than any other strain',
      a => [a.length, `${a.length} finished batches since Cycle ${FIRST_CYCLE}`],
      1,
    ],
    [
      'Living on the Edge',
      `Passed the ${lim}% limit by less than one point`,
      a => {
        const b = a.filter(x => x.thc >= lim && x.thc < lim + 1).at(-1);
        return b ? [1, `${number(b.thc, 2)}% in ${cycleName(b)}`] : null;
      },
      0,
      1,
    ],
    [
      'One-Hit Wonder',
      'One A, and never again',
      a => {
        const i = a.findIndex(b => b.grade === 'A');
        return i >= 0 && a.filter(b => b.grade === 'A').length === 1 && a.length - 1 - i > 1
          ? [
              1,
              `A in ${cycleName(a[i])}, then ${a
                .slice(i + 1)
                .map(b => b.grade)
                .join(', ')}`,
            ]
          : null;
      },
      0,
      1,
    ],
    [
      'Middle Child',
      'Always a B or a C. Never the best, never the worst',
      a => (a.every(b => 'BC'.includes(b.grade)) ? [1, a.map(b => b.grade).join(', ')] : null),
      0,
      1,
    ],
    [
      'Jekyll and Hyde',
      'The widest swing between its best and worst batch',
      a => {
        const y = [...a].sort((p, q) => p.y - q.y);
        const lo = y[0];
        const hi = y.at(-1);
        return [
          (hi.y - lo.y) / average(a.map(b => b.y)),
          `${number(lo.y, 1)} in ${cycleName(lo)}, ${perSqFt(hi.y)} in ${cycleName(hi)}`,
        ];
      },
      1,
      1,
    ],
    [
      'Trim Reaper',
      'The most trim for its weight',
      a => {
        const k = sum(a.map(b => b.t)) / sum(a.map(b => fp(b) + b.t));
        return [k, `${percent(k)} of its packaged weight is trim`];
      },
      1,
      1,
    ],
    [
      'Popcorn Machine',
      'The most popcorn for its flower',
      a => {
        const k = sum(a.map(b => b.p)) / sum(a.map(fp));
        return [k, `${percent(k)} of its flower weight is popcorn`];
      },
      1,
      1,
    ],
  ];
  const by = unique(countedBatches.map(b => b.strain))
    .map(st => [st, countedBatches.filter(b => b.strain === st)])
    .filter(([, a]) => a.length >= N0);
  return rules.map(([t, why, test, one, tease]) => {
    const w = by
      .map(([st, a]) => {
        const x = test(a, st);
        return x && { st, n: x[0], say: x[1] };
      })
      .filter(Boolean)
      .sort((p, q) => q.n - p.n);
    return { t, why, one: !!one, tease: !!tease, won: one ? w.slice(0, 1) : w };
  });
});

export const trophiesOf = st =>
  trophies()
    .flatMap(t => t.won.filter(w => w.st === st).map(w => ({ ...t, say: w.say })))
    .sort((a, b) => b.one - a.one);
