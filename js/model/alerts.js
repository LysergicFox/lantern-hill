import { TODAY } from '../clock.js';
import { openRoom } from '../greenhouse/doors.js';
import { dayCount, daysBetween, isPositive, number, percent, showDate } from '../lib/format.js';
import { state } from '../router.js';
import { SETTINGS } from '../settings.js';
import { batchDialog } from '../ui/details.js';
import { batches, finished, gradeText, lastFull, maxDone } from './batches.js';
import { ESTIMATE_RULES, offShucked } from './estimates.js';
import { MOMS, isRoom, momFor } from './moms.js';
import { PLAN_RULES, goPlanner, roomPlan } from './plans.js';
import { WORK_TASKS, goProgress, openWork, tracked, workDate } from './progress.js';
import { roomNow, turnFor, upcoming, when } from './schedule.js';

/* ===== alerts ===== */
export function alerts() {
  const nm = b => `${b.strain}, Flower ${b.room}, Cycle ${b.cycle}`;
  const packed = b => b.gf > 1000 && isPositive(b.gp) && isPositive(b.gt);
  const since = b => daysBetween(b.cut, TODAY);
  const trimming = batches.filter(b => b.status === 'Trimming');
  const late = trimming
    .filter(b => !packed(b) && since(b) > SETTINGS.trimLimitDays)
    .map(b => ({
      a: nm(b),
      b: `Trim not finished ${since(b)} days after the cut (limit ${SETTINGS.trimLimitDays})`,
      go: () => batchDialog(b),
    }));
  batches
    .filter(b => b.status === 'Growing')
    .forEach(b => {
      const p = turnFor(b.room, b.cycle);
      if (p && p.cut < TODAY)
        late.push({
          a: nm(b),
          b: `Planned cut date ${showDate(p.cut)} has passed`,
          go: () => openRoom(b.room),
        });
    });
  [1, 2, 3, 4, 5].forEach(r =>
    openWork(r)
      .filter(x => x.st === 'late')
      .forEach(x =>
        late.push({
          a: `${x.t}, Flower ${r}, Cycle ${roomNow(r).b.cycle}`,
          b: `${percent(x.p)} done, ${dayCount(x.late)} past ${showDate(x.by)}`,
          at: 'progress',
          go: () => goProgress(r, x.k),
        }),
      ),
  );
  const miss = trimming.filter(packed).map(b => ({
    a: nm(b),
    b: `Weights are entered but there is no trim-finished date, ${since(b)} days after the cut`,
    go: () => batchDialog(b),
  }));
  batches
    .filter(b => b.status === 'Drying' || b.status === 'Trimming')
    .forEach(b => {
      if (!b.log) miss.push({ a: nm(b), b: 'No batch log found', go: () => batchDialog(b) });
      else if (!isPositive(b.wet))
        miss.push({ a: nm(b), b: `Cut ${showDate(b.cut)}, no wet weight entered`, go: () => batchDialog(b) });
    });
  MOMS.filter(
    m =>
      isRoom(m.g) &&
      m.use > TODAY &&
      daysBetween(TODAY, m.cut) <= PLAN_RULES.decideDays &&
      !roomPlan(+m.g, m.c),
  ).forEach(m =>
    (m.cut < TODAY ? late : miss).push({
      a: momFor(m),
      b: `No strains planned. Mom cuts ${m.cut < TODAY ? 'were' : 'are'} due ${showDate(m.cut)}`,
      at: 'planner',
      go: () => goPlanner(m.c),
    }),
  );
  [1, 2, 3, 4, 5].forEach(r => {
    const { b, empty } = roomNow(r);
    const d = b && !empty && workDate(r, b.cycle, 'clean1');
    if (d && d <= TODAY && !tracked(r))
      miss.push({
        a: `Flower ${r}, Cycle ${b.cycle}`,
        b: 'No room work has been marked yet',
        at: 'progress',
        go: () => goProgress(r),
      });
  });
  batches
    .filter(b => b.cycle >= lastFull && Math.abs(offShucked(b) || 0) > ESTIMATE_RULES.offBy)
    .forEach(b => {
      const o = offShucked(b);
      miss.push({
        a: nm(b),
        b: `Packaged ${number(Math.abs(o) * 100, 1)}% ${o < 0 ? 'less' : 'more'} than its shucked weight points to. Check for ${o < 0 ? 'missing packages' : 'a package entered twice'} or a typing error`,
        go: () => batchDialog(b),
      });
    });
  const poor = finished
    .filter(b => b.cycle >= lastFull)
    .map(b => {
      const w = [];
      if (b.dev != null && b.dev < -SETTINGS.yieldUnder)
        w.push(`Yield ${number(-b.dev * 100, 1)}% under target`);
      if (b.thc < SETTINGS.thcMin) w.push(`THC ${number(b.thc, 1)}%, below ${SETTINGS.thcMin}%`);
      if (SETTINGS.lowGrades.includes(b.grade)) w.push(`Grade ${gradeText(b)}`);
      return w.length ? { a: nm(b), b: w.join('. '), go: () => batchDialog(b) } : null;
    })
    .filter(Boolean);
  const momSoon = MOMS.filter(m => m.cut >= TODAY && daysBetween(TODAY, m.cut) <= SETTINGS.taskDays).map(
    m => ({
      d: m.cut,
      a: `${when(m.cut)}: Take mom cuts`,
      b: `To replace moms: ${momFor(m)}`,
      go: () => {
        state.sv = 'mom';
        location.hash = 'schedule';
      },
    }),
  );
  const soon = upcoming(SETTINGS.taskDays)
    .map(t => ({
      d: t.d,
      a: `${when(t.d)}: ${t.t}`,
      b: `Flower ${t.r}, Cycle ${t.c}`,
      go: () => {
        const n = roomNow(t.r).b;
        n && n.cycle === t.c ? openRoom(t.r) : (location.hash = 'schedule');
      },
    }))
    .concat(momSoon)
    .sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0));
  return [
    ['Work running late', '--crit', 'M8 4v5l3 2', late, 'Nothing is past its limit.'],
    ['Missing records', '--warn', 'M8 4v5M8 11.5v.5', miss, 'Nothing is missing.'],
    [
      'Poor batch results',
      '--serious',
      'M4.5 6l3.5 4 3.5-4',
      poor,
      `No Cycle ${lastFull} batch${maxDone > lastFull ? ' or later' : ''} was more than ${percent(SETTINGS.yieldUnder)} under target, under ${SETTINGS.thcMin}% THC, or graded ${SETTINGS.lowGrades.join(' or ')}.`,
    ],
    [`Next ${SETTINGS.taskDays} days`, '--accent', 'M4.5 8.5l2.5 2.5 4.5-5', soon, 'No tasks are due.'],
  ];
}

/* What the alerts mean, shown on Overview and in the Guide */
export const alertRules = () => [
  `Late: trim not finished ${SETTINGS.trimLimitDays} days after the cut, a room past its planned cut date, mom cuts due with no strains planned, or room work not finished within its allowed days: ${WORK_TASKS.map(w => `${w.name} (${dayCount(w.max)})`).join(', ')}.`,
  `Missing: a cut room with no batch log or wet weight, a batch with all its weights but no trim-finished date, a finished batch packaged more than ${percent(ESTIMATE_RULES.offBy)} off its shucked weight, a room with no strains planned ${PLAN_RULES.decideDays} days before its mom cuts, or a room with no work marked on the Room progress page.`,
  `Poor results: yield more than ${percent(SETTINGS.yieldUnder)} under target, THC under ${SETTINGS.thcMin}%, or a grade of ${SETTINGS.lowGrades.join(' or ')}. Only the latest finished cycle and newer batches are checked.`,
  `Tasks: flower room work and mom cuts due within ${SETTINGS.taskDays} days.`,
];

export const thcRules = () => [
  `Risky: a test under ${SETTINGS.thcMin}% in the last ${PLAN_RULES.thcCycles} finished cycles.`,
  `Watch: an older test under ${SETTINGS.thcMin}%, any test under ${PLAN_RULES.thcWatch}%, or an average under ${PLAN_RULES.thcAverage}%.`,
  `Safe: none of these, with at least ${PLAN_RULES.proven} tests. With fewer tests it says Few tests.`,
];
