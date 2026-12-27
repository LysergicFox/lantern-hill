import { TODAY, realToday } from '../clock.js';
import { $ } from '../lib/dom.js';
import { addDays, dayCount, daysBetween, ranges, showDate } from '../lib/format.js';
import { render, state } from '../router.js';
import { SETTINGS } from '../settings.js';
import { lively } from '../ui/look.js';
import { roomSpots, sectionsOf, spotsOf } from './layout.js';
import { roomNow, turnFor } from './schedule.js';
import { editor, save, saved, say } from './store.js';

/* ===== room progress: canopy work marked by row, section and side =====
   A mark is one side of one section, for example "3-4L" = row 3, section 4, left. Its value is the date the work was done. */
export const WORK_RULES = SETTINGS.work;

export const WORK_TASKS = Object.entries(WORK_RULES.tasks).map(([k, t]) => ({ k, ...t }));
export const workTask = k => WORK_TASKS.find(w => w.k === k);
export const workDate = (r, c, k) => turnFor(r, c)?.[k] || null;
const recordFor = (r, c) => saved.cycles[`${c}-${r}`];
export const marksOf = (r, c, k) => recordFor(r, c)?.marks[k] || {};
export const anyMarks = z =>
  Object.values(z.marks).some(m => Object.keys(m).length) || Object.keys(z.skip).length > 0;
export const tracked = r => Object.entries(saved.cycles).some(([k, z]) => k.endsWith('-' + r) && anyMarks(z));

/* Where one task stands: done, skip (not needed), late, open (should be under way), ifneeded, or soon */
export function taskProgress(r, c, k) {
  const w = workTask(k);
  const m = marksOf(r, c, k);
  const all = roomSpots(r);
  const ds = all
    .map(x => m[x])
    .filter(Boolean)
    .sort();
  const n = ds.length;
  const d = workDate(r, c, k);
  const by = d && addDays(d, w.max);
  const cut = turnFor(r, c)?.cut;
  const st =
    n === all.length
      ? 'done'
      : recordFor(r, c)?.skip[k]
        ? 'skip'
        : w.optional && !n
          ? d && d <= TODAY
            ? 'ifneeded'
            : 'soon'
          : by && by < TODAY
            ? cut && cut < TODAY
              ? 'unfinished'
              : 'late'
            : n || (d && d <= TODAY)
              ? 'open'
              : 'soon';
  return {
    k,
    t: w.name,
    n,
    all: all.length,
    p: n / all.length,
    d,
    by,
    st,
    late: st === 'late' ? daysBetween(by, TODAY) : 0,
    first: ds[0],
    last: ds.at(-1),
  };
}

export const progressText = x =>
  ({
    done: () => `Done ${showDate(x.last)}`,
    skip: () => 'Not needed',
    late: () => `${dayCount(x.late)} late`,
    unfinished: () => 'Not finished',
    open: () => (x.by ? `Due by ${showDate(x.by)}` : 'Under way'),
    ifneeded: () => 'If needed',
    soon: () => (x.d ? `Planned ${showDate(x.d)}` : 'No planned date'),
  })[x.st]();

export const openWork = r => {
  const { b, empty } = roomNow(r);
  return !b || empty || !tracked(r)
    ? []
    : WORK_TASKS.map(w => taskProgress(r, b.cycle, w.k)).filter(x => x.st === 'late' || x.st === 'open');
};

export const goProgress = (r, k) => {
  state.wr = r;
  state.wc = null;
  state.wk = k || null;
  editor.date = null;
  if ($('#dlg').open) $('#dlg').close();
  if (location.hash === '#progress') render();
  else location.hash = 'progress';
};

export function leftOver(r, m) {
  const whole = [];
  const out = [];
  [1, 2, 3, 4, 5].forEach(i => {
    const g = z =>
      spotsOf(r, i, z)
        .map((x, n) => (m[x] ? 0 : n + 1))
        .filter(Boolean);
    const L = g('L');
    const R = g('R');
    const n = sectionsOf(r, i);
    if (L.length === n && R.length === n) {
      whole.push(i);
      return;
    }
    [
      ['left', L],
      ['right', R],
    ].forEach(([nm, a]) => {
      if (a.length)
        out.push([
          `Row ${i}, ${nm}`,
          a.length === n ? 'all' : `section${a.length > 1 ? 's' : ''} ${ranges(a)}`,
        ]);
    });
  });
  if (whole.length) out.push([`Row${whole.length > 1 ? 's' : ''} ${ranges(whole)}`, 'all, both sides']);
  return out;
}

export function change(r, c, fn) {
  const key = `${c}-${r}`;
  const z = (saved.cycles[key] ||= { marks: {}, skip: {} });
  editor.undo.push([key, JSON.stringify(z)]);
  if (editor.undo.length > 50) editor.undo.shift();
  fn(z);
  save();
  say('');
}

/* Work in a cycle that is already cut cannot be dated after the cut */
export const lastDate = (r, c) => {
  const p = turnFor(r, c);
  const t = realToday();
  return p && p.cut < t ? p.cut : t;
};

export const markDate = (r, c) => editor.date || lastDate(r, c);

export const toggleSpots = (r, c, k, keys) =>
  change(r, c, z => {
    const m = (z.marks[k] ||= {});
    if (keys.every(x => m[x])) keys.forEach(x => delete m[x]);
    else {
      const all = () => roomSpots(r).every(x => m[x]);
      const was = all();
      const d = markDate(r, c);
      keys.forEach(x => (m[x] ||= d));
      delete z.skip[k];
      if (lively() && !was && all()) {
        Object.assign(lastWave, { r, c, k, at: performance.now() });
      }
    }
  });

export const undoMark = () => {
  const u = editor.undo.pop();
  if (u) {
    saved.cycles[u[0]] = JSON.parse(u[1]);
    save();
    say('');
  }
};

/* ----- Greenhouse enhanced: a wave of light when a task reaches 100% ----- */
const lastWave = { at: -1e9 };

export const waveFor = (r, c, k) =>
  lastWave.r === r && lastWave.c === c && lastWave.k === k && performance.now() - lastWave.at < 2000
    ? Math.round(performance.now() - lastWave.at)
    : null;

/* Room progress for a tag, or null when nobody has marked that room and cycle */
export const knownProgress = (r, c, k) => {
  const { b, empty } = roomNow(r);
  const z = recordFor(r, c);
  return (z && anyMarks(z)) || (tracked(r) && b && !empty && b.cycle === c) ? taskProgress(r, c, k) : null;
};
