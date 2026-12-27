import { TODAY } from '../clock.js';
import { DATA } from '../data/index.js';
import { average, isPositive, sum, unique } from '../lib/format.js';
import { SETTINGS } from '../settings.js';

/* Grade of a finished batch: THC points and yield points are averaged (halves round up), then the quality score moves it up or down a letter.
   Two grades are kept. "grade" has the THC penalty and is the one that counts for targets and alerts. "gradeRaw" is what it would be without it. */
const GRADE_RULES = SETTINGS.grade;

export const points = (v, cuts) => {
  const i = cuts.findIndex(c => v >= c);
  return i < 0 ? 0 : cuts.length - i;
};
const quality = b => (b.f + b.p * GRADE_RULES.popcorn) / (b.f + b.p + b.t);

export function gradeParts(b, penalty = true) {
  const thc = penalty && b.thc < SETTINGS.thcMin ? GRADE_RULES.lowThc : points(b.thc, GRADE_RULES.thc);
  const yld = points(b.y, GRADE_RULES.yield);
  const q = quality(b);
  const move = q >= GRADE_RULES.up ? 1 : q < GRADE_RULES.down ? -1 : 0;
  const base = Math.floor((thc + yld + 1) / 2);
  return {
    thc,
    yld,
    q,
    move,
    base,
    grade: b.thc < GRADE_RULES.floor ? 'F' : 'FDCBA'[Math.min(4, Math.max(0, base + move))],
  };
}

const gradeOf = (b, penalty) => gradeParts(b, penalty).grade;

export const batches = DATA.batches.map(x => {
  const b = {
    cycle: x.c,
    room: x.r,
    strain: x.s,
    hb: x.hb || '',
    pb: x.pb || '',
    plants: x.n,
    sqft: x.sq,
    clone: x.clone,
    start: x.start,
    cut: x.cut,
    harvest: x.hv,
    trimDone: x.td,
    wet: x.wet,
    sh: x.sh,
    log: x.log,
    rows: x.rows,
    gf: x.f,
    gp: x.p,
    gt: x.t,
    labThc: x.thc,
  };
  b.status =
    b.cut >= TODAY
      ? b.start <= TODAY
        ? 'Growing'
        : 'Planned'
      : b.trimDone
        ? 'Finished'
        : b.harvest > TODAY
          ? 'Drying'
          : 'Trimming';
  if (b.status === 'Finished' && isPositive(x.f) && isPositive(b.sqft) && isPositive(x.thc)) {
    b.f = x.f;
    b.p = x.p || 0;
    b.t = x.t || 0;
    b.thc = x.thc;
    b.y = (b.f + b.p) / b.sqft;
    b.grade = gradeOf(b);
    b.gradeRaw = gradeOf(b, false);
  }
  return b;
});

export const CYCLES = unique(batches.map(b => b.cycle)).sort((a, b) => a - b);
export const maxCycle = CYCLES.at(-1);
export const FIRST_CYCLE = CYCLES[0];
export const finished = batches.filter(b => b.y);
export const lastFull = Math.max(
  ...CYCLES.filter(c => batches.filter(b => b.cycle === c).every(b => b.status === 'Finished')),
);

/* Target for a strain in a cycle = average yield of its A and B batches in the 5 finished cycles before it.
   Test blocks under SETTINGS.targetMinArea sq ft do not count: a few plants say little about a full planting. */
const pastTargets = {};

export function pastResults(st, c) {
  const k = st + c;
  if (pastTargets[k]) return pastTargets[k];
  const z = Math.min(c - 1, lastFull);
  const g = finished.filter(
    b =>
      b.strain === st &&
      b.cycle <= z &&
      b.cycle > z - SETTINGS.targetCycles &&
      'AB'.includes(b.grade) &&
      b.sqft >= SETTINGS.targetMinArea,
  );
  return (pastTargets[k] = g.length
    ? {
        y: average(g.map(b => b.y)),
        trim: sum(g.map(b => b.t)) / sum(g.map(b => b.f + b.p + b.t)),
        n: g.length,
        from: g,
      }
    : { y: null, trim: 0, n: 0, from: [] });
}

export const targetFor = st => pastResults(st, lastFull + 1).y;

batches.forEach(b => {
  const p = pastResults(b.strain, b.cycle);
  b.tg = p.y;
  b.tgTrim = p.trim;
  b.dev = b.y && b.tg ? b.y / b.tg - 1 : null;
});

export const expectedGrams = b => (b.tg && b.sqft ? b.sqft * b.tg : 0);
export const worth = (dry, trim) => dry * SETTINGS.price.Flower + trim * SETTINGS.price.Trim;
export const expectedValue = b => {
  const g = expectedGrams(b);
  return worth(g, (g * b.tgTrim) / (1 - b.tgTrim));
};
export const actualValue = b => worth(b.f + b.p, b.t);
export const noTarget = a => unique(a.filter(b => !b.tg).map(b => b.strain));
export const averageYield = a => {
  a = a.filter(b => b.y);
  return a.length ? sum(a.map(b => b.y * b.sqft)) / sum(a.map(b => b.sqft)) : null;
};

export const againstTarget = a => {
  a = a.filter(b => b.dev != null);
  return a.length ? sum(a.map(b => b.y * b.sqft)) / sum(a.map(expectedGrams)) - 1 : null;
};

export const batchesIn = (r, c) => batches.filter(b => b.room === r && b.cycle === c);

export const lastFinishedIn = r => {
  const c = CYCLES.filter(c => {
    const a = batchesIn(r, c);
    return a.length && a.every(b => b.status === 'Finished');
  }).at(-1);
  return c ? batchesIn(r, c) : [];
};

export const maxDone = Math.max(...finished.map(b => b.cycle));

/* The grade, and beside it the grade before the THC penalty when that is different */
export const gradeText = b => b.grade + (b.gradeRaw !== b.grade ? ` (${b.gradeRaw} before THC penalty)` : '');

export const byRow = g => {
  const m = plantMapOf(g[0]);
  if (!m) return g;
  const k = b => {
    const i = m.findIndex(x => x.some(y => y[0] === b.strain));
    return i < 0 ? 9 : i;
  };
  return [...g].sort((a, b) => k(a) - k(b));
};

export const plantMapOf = b => b && DATA.maps[`${b.cycle}-${b.room}`];

export const rowsOf = b => {
  const m = plantMapOf(b);
  if (!m) return '';
  const o = [];
  m.forEach((seg, i) => {
    if (seg.some(x => x[0] === b.strain)) o.push(i + 1 + (seg.length > 1 ? ' (part)' : ''));
  });
  return o.join(', ');
};

export const withoutTarget = a => {
  const n = noTarget(a);
  return n.length
    ? `without ${n.join(' and ')}, which ${n.length > 1 ? 'have' : 'has'} no recent A or B batch to set a target`
    : '';
};
