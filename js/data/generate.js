import { addDays, addMonths, average, daysBetween, sum, unique, weekday } from '../lib/format.js';
import { dice, seedOf } from '../lib/random.js';
import { sectionsOf } from '../model/layout.js';
import { SETTINGS } from '../settings.js';
import { holidays, latestTurn, turnDates } from './calendar.js';
import { EVENTS, OLDER, PLANTED, slippingThc } from './story.js';
import { STRAINS } from './strains.js';

/* Makes the whole data set for one date. The real tool builds an object of this shape from spreadsheets, so everything
   after this file works the same as it does there. The same date always gives the same data. */

const SECTION_PLANTS = SETTINGS.plan.perRow / SETTINGS.work.sections;
const SECTION_AREA = SETTINGS.plan.rowArea / SETTINGS.work.sections;
const HISTORY_CYCLES = 8;
const TURNS_AHEAD = 28; // a little over a year

/* Which strains stand in a turn: [[strain, rows, test block], ...] */
function plantedIn(age) {
  if (PLANTED[age]) return PLANTED[age];
  const roll = dice(500 + age);
  const pool = OLDER.filter(([, oldest, newest]) => age <= oldest && age >= newest).map(x => x[0]);
  const pick = () => pool.splice(Math.floor(roll() * pool.length), 1)[0];
  const split = [
    [3, 2],
    [2, 3],
    [2, 2, 1],
  ][Math.floor(roll() * 3)];
  return split.map(rows => [pick(), rows]);
}

/* The plant map: for each of the 5 rows, the strains in it and their plants */
function plantMap(room, planted) {
  const rows = planted.flatMap(([strain, n, test]) =>
    Array.from({ length: n }, (_, i) => ({ strain, test: i === n - 1 ? test : null })),
  );
  return rows.map(({ strain, test }, i) => {
    const all = sectionsOf(room, i + 1);
    if (!test) return [[strain, all * SECTION_PLANTS]];
    return [
      [strain, (all - test[1]) * SECTION_PLANTS],
      [test[0], test[1] * SECTION_PLANTS],
    ];
  });
}

/* How a batch turns out, whether or not that is known yet */
function outcome(strain, age, area) {
  const s = STRAINS[strain];
  const event = EVENTS[`${age} ${strain}`] || {};
  const roll = dice(seedOf(strain) + age * 101);
  const wobble = size => (roll() + roll() + roll() - 1.5) * (size / 1.5) * 1.6;
  const dry = area * (event.yield || s.yield * (1 + wobble(0.11)));
  const trimShare = event.trim || s.trim + wobble(0.03);
  const thc = event.thc || slippingThc(strain, age) || s.thc + wobble(1.5);
  const total = dry / (1 - trimShare);
  const popcorn = dry * (s.popcorn + wobble(0.025));
  const shucked = total / (0.968 + wobble(0.012));
  const written = 1 - (event.missing || 0);
  const gram = x => Math.round(x * 10) / 10;
  return {
    event,
    wet: Math.round(total / (0.205 + wobble(0.009)) / 10) * 10,
    shucked: gram(shucked),
    flower: gram((dry - popcorn) * written),
    popcorn: gram(popcorn * written),
    trim: gram((total - dry) * written),
    thc: Math.round(thc * 100) / 100,
    trimDays: 35 + Math.floor(roll() * 6), // from the cut until everything is packaged
  };
}

/* One line of the batch history, holding only what would have been entered by today */
function batchRow(turn, age, strain, map, today) {
  const plants = sum(
    map
      .flat()
      .filter(x => x[0] === strain)
      .map(x => x[1]),
  );
  const area = (plants / SECTION_PLANTS) * SECTION_AREA;
  const code = STRAINS[strain].code;
  const number = String(turn.c).padStart(2, '0') + turn.r;
  const row = {
    c: turn.c,
    r: turn.r,
    s: strain,
    pb: `PL-${number}-${code}`,
    n: plants,
    sq: area,
    clone: turn.clone,
    start: turn.start,
    cut: turn.cut,
    hv: turn.takedown,
    rows: map.filter(x => x.some(y => y[0] === strain)).length,
  };
  const since = daysBetween(turn.cut, today);
  if (since < 1) return row;
  const o = outcome(strain, age, area);
  const packed = since >= o.trimDays && !o.event.stuckInTrim;
  const packing = Math.min(0.75, Math.max(0, (since - 19) / o.trimDays));
  return {
    ...row,
    hb: `LH-${number}-${code}`,
    log: true,
    wet: o.wet,
    sh: since >= 14 ? o.shucked : null,
    f: packed ? o.flower : packing ? Math.round(o.flower * packing) : null,
    p: packed ? o.popcorn : null,
    t: packed ? o.trim : null,
    thc: since >= 24 ? o.thc : null,
    td: packed && !o.event.noFinishDate ? addDays(turn.cut, o.trimDays) : null,
  };
}

/* Invoices: about half of a batch 45 days after the cut and the rest 60 days after, give or take.
   [month, strain, product, grams, revenue, room, cycle, lines]. A few lines have no batch number, as in real life. */
function salesRows(batches, today) {
  const lines = batches
    .filter(b => b.td)
    .flatMap(b => {
      const roll = dice(seedOf(b.hb));
      const first = 0.42 + roll() * 0.16;
      return SETTINGS.sellDays.flatMap((days, i) => {
        const date = addDays(b.cut, days + Math.round(roll() * 16 - 8));
        const unnumbered = roll() < 0.05;
        if (date > today) return [];
        return [
          ['Flower', b.f],
          ['Popcorn', b.p],
          ['Trim', b.t],
        ].map(([type, grams]) => {
          const g = Math.round(grams * (i ? 1 - first : first) * 10) / 10;
          const at = unnumbered && type === 'Trim' ? [null, null] : [b.r, b.c];
          return [
            date.slice(0, 7),
            b.s,
            type,
            g,
            Math.round(g * SETTINGS.price[type] * 100) / 100,
            ...at,
            1 + Math.floor(roll() * 4),
          ];
        });
      });
    });
  /* the first months would only hold part of what was sold, so they are left out */
  const from = addMonths(addDays(batches[0].cut, SETTINGS.sellDays[1] + 8).slice(0, 7), 1);
  return lines.filter(x => x[0] >= from).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

/* Monthly totals from before the sales lines start, only used to compare years */
function earlierRevenue(sales, today) {
  const months = unique(sales.map(x => x[0]));
  const full = months.filter(m => m < today.slice(0, 7));
  const typical = average(full.map(m => sum(sales.filter(x => x[0] === m).map(x => x[4]))));
  const out = {};
  for (let i = 1; i <= 26; i++) {
    const m = addMonths(months[0], -i);
    out[m] = Math.round(typical * (0.76 + dice(seedOf(m))() * 0.26));
  }
  return out;
}

/* When cuts are taken to replace the moms. Rooms have their own moms; two groups are kept apart from the rooms. */
function momRows(turns, today) {
  const rooms = turns.map(t => {
    const cut = addDays(t.clone, -63);
    const tp = addDays(cut, 14);
    const tops = [14, 21, 28, 35].map(n => addDays(tp, n));
    return {
      c: t.c,
      g: String(t.r),
      cut,
      tp,
      tops,
      fin: addDays(t.clone, -SETTINGS.week.finalTop),
      use: t.clone,
    };
  });
  const groups = [
    ['Archive', 9],
    ['Trial bench', 44],
  ].flatMap(([g, shift]) =>
    Array.from({ length: 9 }, (_, i) => {
      const n = Math.floor(daysBetween('2024-01-01', today) / 84) - 2 + i;
      const cut = addDays('2024-01-01', n * 84 + shift);
      return {
        c: n,
        g,
        cut,
        tops: [35, 49].map(d => addDays(cut, d)),
        fin: addDays(cut, 84 - SETTINGS.week.finalTop),
      };
    }),
  );
  return [...rooms, ...groups];
}

/* One drench a week, on Wednesdays. The products are invented and take turns. */
const DRENCHES = [
  'Canopy Shield (2 mL/gal)',
  'Larva Stop (0.5 g/gal)',
  'Root Tonic (1.5 mL/gal)',
  'Biofilm Rinse (3 mL/gal)',
];
const MOM_EXTRAS = ['Kelp Booster (1 g/gal)', 'Silica (0.5 mL/gal)'];
function drenchRows(turns, today) {
  const month = today.slice(0, 7);
  const from = `${addMonths(month, -2)}-01`;
  const to = `${addMonths(month, 7)}-01`;
  const out = [];
  for (let d = addDays(from, (3 - weekday(from) + 7) % 7); d < to; d = addDays(d, 7)) {
    const week = Math.round(daysBetween('2024-01-03', d) / 7);
    const rooms = turns
      .map(t => ({ r: t.r, day: daysBetween(t.start, d) }))
      .filter(x => x.day >= 0 && x.day <= 45)
      .sort((a, b) => a.r - b.r);
    const names = list => list.map(x => `F${x.r}`).join(', ');
    const fresh = rooms.filter(x => x.day < 7);
    const older = rooms.filter(x => x.day >= 7);
    const lines = [DRENCHES[week % 4]];
    /* a room loaded this week gets Root Tonic as well, unless that is what everyone gets */
    const everyone = DRENCHES[week % 4].startsWith('Root Tonic');
    if (everyone || older.length) lines.push(names(everyone ? rooms : older));
    if (fresh.length && !everyone) lines.push(`${names(fresh)} - Root Tonic`);
    lines.push('Veg, Mom');
    out.push({ d, l: lines, n: week % 2 ? [] : MOM_EXTRAS });
  }
  return out;
}

export function generate(today) {
  const latest = latestTurn(today);
  const oldest = Math.floor(latest / 5) * 5 - HISTORY_CYCLES * 5;
  const turns = [];
  for (let n = oldest; n <= latest + TURNS_AHEAD; n++) turns.push({ age: latest - n, ...turnDates(n) });

  const batches = [];
  const alloc = [];
  const maps = {};
  for (const turn of turns) {
    if (turn.age < -7) continue; // not decided yet
    const planted = plantedIn(turn.age);
    if (turn.age < -1) {
      planted.forEach(([s, rows]) => alloc.push({ r: turn.r, c: turn.c, s, rows }));
      continue;
    }
    const map = plantMap(turn.r, planted);
    if (turn.age >= 0) maps[`${turn.c}-${turn.r}`] = map;
    unique(map.flat().map(x => x[0])).forEach(s => batches.push(batchRow(turn, turn.age, s, map, today)));
  }

  const sales = salesRows(batches, today);
  const years = [-1, 0, 1].map(n => +today.slice(0, 4) + n);
  return {
    today,
    built: `${today}T00:01`,
    batches,
    alloc,
    strains: Object.entries(STRAINS).map(([s, x]) => ({ s, rot: x.rotation, reserve: x.reserve })),
    sched: turns.map(({ age, ...dates }) => dates),
    moms: momRows(
      turns.filter(t => t.age <= 4),
      today,
    ),
    drench: drenchRows(turns, today),
    ipmDays: Object.assign({}, ...years.map(holidays)),
    maps,
    sales,
    prev: earlierRevenue(sales, today),
  };
}
