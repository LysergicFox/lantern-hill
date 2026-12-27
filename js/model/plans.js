import { DATA } from '../data/index.js';
import { $ } from '../lib/dom.js';
import { average, isPositive, number, sum, unique } from '../lib/format.js';
import { render, state } from '../router.js';
import { SETTINGS } from '../settings.js';
import { FIRST_CYCLE, batches, batchesIn, finished, lastFull, maxCycle, pastResults } from './batches.js';
import { MOMS } from './moms.js';
import { schedule, turnFor } from './schedule.js';
import { editor, save, saved, say } from './store.js';

/* ===== strain scorecard and cycle plans =====
   A room's strains come from Batch History, then Cycle Plan, then a draft saved on the Planner page ("plans" in the saved edits). */
export const PLAN_RULES = SETTINGS.plan;

const allocations = DATA.alloc || [];
export const strainList = Object.fromEntries((DATA.strains || []).map(x => [x.s, x]));

export function roomPlan(r, c) {
  const b = batchesIn(r, c);
  if (b.length)
    return {
      src: 'book',
      list: unique(b.map(x => x.strain)).map(s => {
        const a = b.filter(x => x.strain === s);
        const sq = sum(a.map(x => x.sqft || 0));
        return { s, rows: a[0].rows || Math.max(1, Math.round(sq / PLAN_RULES.rowArea)), sq };
      }),
    };
  const a = allocations.filter(x => x.r === r && x.c === c);
  if (a.length) return { src: 'book', list: a.map(x => ({ s: x.s, rows: x.rows })) };
  const d = saved.plans?.[c]?.rooms?.[r];
  return d && d.length ? { src: 'draft', list: d } : null;
}

export const strainsPlanned = (r, c) => unique((roomPlan(r, c)?.list || []).map(x => x.s));
export const isDraft = (r, c) => roomPlan(r, c)?.src === 'draft';
export const strainNames = (r, c) => strainsPlanned(r, c).join(', ') + (isDraft(r, c) ? ' (draft)' : '');

/* Plants and canopy for a draft. Rows with a gap hold less (SETTINGS.plan.shortRows). They go to the strain with the most rows. */
export function withSizes(r, list) {
  const n = PLAN_RULES.shortRows[r] || 0;
  const lost = PLAN_RULES.shortPlants[r] || 0;
  const short = list.map(() => 0);
  let left = n;
  if (n && list.length) {
    const big = list.reduce((m, x, i) => (x.rows > list[m].rows ? i : m), 0);
    const order = [...new Set([big, ...list.keys()])];
    order.forEach(i => {
      const k = Math.min(left, list[i].rows);
      short[i] = k;
      left -= k;
    });
  }
  return list.map((x, i) => ({
    ...x,
    plants: x.rows * PLAN_RULES.perRow - short[i] * lost,
    sq: x.sq || x.rows * PLAN_RULES.rowArea - short[i] * PLAN_RULES.shortArea,
  }));
}

export const planBatch = (x, r, c) => {
  const p = pastResults(x.s, c);
  return {
    strain: x.s,
    room: r,
    cycle: c,
    sqft: x.sq,
    tg: p.y,
    tgTrim: p.trim,
    rows: x.rows,
    plants: x.plants,
  };
};

export const trays = rows => Math.ceil((rows * PLAN_RULES.cutsPerRow) / PLAN_RULES.perTray);

/* THC comes first: under SETTINGS.thcMin cannot be sold in stores */
export function thcRecord(st) {
  const a = batches.filter(b => b.strain === st && isPositive(b.labThc));
  const lo = [...a].sort((x, y) => x.labThc - y.labThc)[0];
  if (!lo) return { label: 'No tests', rank: 3, n: 0 };
  const mean = average(a.map(b => b.labThc));
  const low = a.filter(b => b.labThc < SETTINGS.thcMin);
  const recent = low.filter(b => b.cycle > lastFull - PLAN_RULES.thcCycles);
  const label = recent.length
    ? 'Risky'
    : low.length || lo.labThc < PLAN_RULES.thcWatch || mean < PLAN_RULES.thcAverage
      ? 'Watch'
      : a.length < PLAN_RULES.proven
        ? 'Few tests'
        : 'Safe';
  return {
    label,
    rank: { Safe: 0, 'Few tests': 0, Watch: 1, Risky: 2 }[label],
    n: a.length,
    mean,
    lo,
    why:
      lo.labThc < PLAN_RULES.thcWatch
        ? `lowest test ${number(lo.labThc, 2)}% (Cycle ${lo.cycle})`
        : `average ${number(mean, 1)}%`,
  };
}

export function scoreFor(st) {
  const a = finished
    .filter(b => b.strain === st)
    .sort((x, y) => y.cycle - x.cycle || (x.cut < y.cut ? 1 : -1));
  const y = a.map(b => b.y);
  const m = average(y);
  return {
    st,
    n: a.length,
    y: a.length ? average(y.slice(0, PLAN_RULES.recent)) : null,
    sd: a.length > 1 ? Math.sqrt(average(y.map(v => (v - m) ** 2))) : null,
    last: a[0]?.cycle,
    trim: a.length ? sum(a.map(b => b.t)) / sum(a.map(b => b.f + b.p + b.t)) : null,
    thc: thcRecord(st),
  };
}

export const scores = unique(finished.map(b => b.strain))
  .map(scoreFor)
  .sort((a, b) => a.thc.rank - b.thc.rank || b.y - a.y);
export const hasLittleData = x => x.n < PLAN_RULES.proven;

export const lastPlan = (r, c) => {
  for (let k = c - 1; k >= FIRST_CYCLE; k--) {
    const p = roomPlan(r, k);
    if (p) return { c: k, list: p.list };
  }
  return { c: null, list: [] };
};

/* What the Planner shows for a room: the workbook, a saved draft (even an empty one), or a copy of the last cycle */
export function shownPlan(r, c) {
  const p = roomPlan(r, c);
  if (p) return p;
  const d = saved.plans?.[c]?.rooms?.[r];
  if (d) return { src: 'draft', list: d };
  const l = lastPlan(r, c);
  return { src: 'copy', from: l.c, list: l.list.map(({ s, rows }) => ({ s, rows })) };
}

export const decideBy = (r, c) => MOMS.find(m => m.g === String(r) && m.c === c)?.cut;

export const PLAN_CYCLES = (() => {
  const cs = unique(schedule.map(x => x.c)).sort((a, b) => a - b);
  const open = cs.filter(
    c =>
      c > lastFull &&
      [1, 2, 3, 4, 5].some(
        r => turnFor(r, c) && !batchesIn(r, c).length && !allocations.some(x => x.r === r && x.c === c),
      ),
  );
  return { open: open.slice(0, 3), all: unique([open.length ? open[0] - 1 : maxCycle, ...open.slice(0, 3)]) };
})();

export const goPlanner = c => {
  state.pn = c;
  if ($('#dlg').open) $('#dlg').close();
  if (location.hash === '#planner') render();
  else location.hash = 'planner';
};

export function editPlan(c, fn) {
  saved.plans ||= {};
  editor.undoP.push([c, saved.plans[c] ? JSON.stringify(saved.plans[c]) : null]);
  if (editor.undoP.length > 50) editor.undoP.shift();
  const z = (saved.plans[c] ||= { rooms: {}, needs: [], note: '' });
  fn(z);
  save();
  say('');
}

/* Editing one room saves that room only. The others stay marked as copies until they are looked at. */
export const editRoom = (c, r, fn) => {
  const now = shownPlan(r, c).list.map(({ s, rows }) => ({ s, rows }));
  editPlan(c, z => {
    z.rooms[r] = z.rooms[r] || now;
    fn(z.rooms[r], z);
  });
};

export const undoPlan = () => {
  const u = editor.undoP.pop();
  if (!u) return;
  if (u[1]) saved.plans[u[0]] = JSON.parse(u[1]);
  else delete saved.plans[u[0]];
  save();
  say('');
};

/* Strain names that can be planned: those in rotation first */
export const CHOICES = (() => {
  const all = unique([...batches.map(b => b.strain), ...Object.keys(strainList)]).sort((a, b) =>
    a.localeCompare(b),
  );
  return [
    ['In rotation', all.filter(s => strainList[s]?.rot)],
    ['Not in rotation', all.filter(s => !strainList[s]?.rot)],
  ];
})();
