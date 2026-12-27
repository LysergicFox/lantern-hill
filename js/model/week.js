import { realToday } from '../clock.js';
import { DATA } from '../data/index.js';
import {
  addDays,
  daysBetween,
  mondayOf,
  percent,
  showDate,
  unique,
  weekday,
  weekdayName,
} from '../lib/format.js';
import { SETTINGS } from '../settings.js';
import { sectionsOf, spotsOf } from './layout.js';
import { MOMS, isRoom } from './moms.js';
import { strainNames } from './plans.js';
import { WORK_TASKS, knownProgress, leftOver, marksOf, workDate } from './progress.js';
import { schedule } from './schedule.js';
import { editor, save, saved, say } from './store.js';

/* ===== weekly sheet: one printed page for assigning the team =====
   Lines are worked out from the schedule, Room progress, Mom Rotation and the IPM Calendar. Each has an id that stays the same,
   so a reworded or hidden line is remembered. Only the changes are saved, in "weeks" (by Monday) and "standing". */
const WEEK_RULES = SETTINGS.week;

export const drenches = DATA.drench || [];
export const openWeek = () => {
  const t = realToday();
  const m = mondayOf(t);
  return weekday(t) === 0 || weekday(t) >= 4 ? addDays(m, 7) : m;
};
export const roomCode = (r, c) => `F${r}:${c}`;
const momCode = m => (isRoom(m.g) ? roomCode(m.g, m.c) : m.g);

/* Rows with work left, in short: 3 = both sides, 3L or 3R = one side, * = partly done. Section numbers are on Room progress. */
const shortLeft = (r, m) =>
  [1, 2, 3, 4, 5]
    .map(i => {
      const n = sectionsOf(r, i);
      const [L, R] = ['L', 'R'].map(z => spotsOf(r, i, z).filter(x => !m[x]).length);
      return L || R ? `${i}${L && R ? '' : L ? 'L' : 'R'}${(L && L < n) || (R && R < n) ? '*' : ''}` : '';
    })
    .filter(Boolean)
    .join(' ');

function roomWeek(r, w) {
  const end = addDays(w, 6);
  const fri = addDays(w, 4);
  const inWk = d => d && d >= w && d <= end;
  const on = d => (inWk(d) ? weekdayName(d) : '');
  const segs = schedule
    .filter(s => s.r === r && s.start <= fri && s.cut >= w)
    .sort((a, b) => (a.start < b.start ? -1 : 1));
  const lines = [];
  segs.forEach(s => {
    const c = s.c;
    const wk = Math.max(1, Math.ceil(daysBetween(s.start, w) / 7));
    const cutting = inWk(s.cut);
    WORK_TASKS.forEach(q => {
      const d = workDate(r, c, q.k);
      if (!d || d > end) return;
      const p = knownProgress(r, c, q.k);
      const id = `${r}:${c}:${q.k}`;
      const nm = q.optional ? `${q.name}, if needed` : q.name;
      if (p) {
        // marked room: stays until done, and shows as done in the week it was finished
        if (p.st === 'skip' || (p.st === 'done' && p.last < w)) return;
        if (p.st === 'done')
          return lines.push({ id, t: q.name, day: on(d), done: true, tag: `done ${showDate(p.last)}` });
        if (q.optional && !p.n && !inWk(d)) return;
        lines.push({
          id,
          t: p.n ? q.name : nm,
          day: on(d),
          late: p.st === 'late',
          tag: p.n ? `${percent(p.p)}\u2002${shortLeft(r, marksOf(r, c, q.k))}` : '',
          rows: p.n > 0,
          tip: p.n
            ? `Left: ${leftOver(r, marksOf(r, c, q.k))
                .map(([a, b]) => `${a} ${b}`)
                .join('; ')}`
            : null,
        });
      } else if (addDays(d, q.max) >= w)
        lines.push({ id, t: nm, day: on(d), tag: inWk(d) ? '' : `by ${showDate(addDays(d, q.max))}` });
    });
    if (s.start < w && !cutting)
      WEEK_RULES.extras
        .filter(x => x.weeks.includes(wk))
        .forEach(x => x.items.forEach(t => lines.push({ id: `${r}:${c}:${t}`, t, day: x.day || '' })));
    if (inWk(s.start)) lines.unshift({ id: `${r}:${c}:load`, t: 'Load room', day: on(s.start) });
    if (cutting) {
      const days = {
        'Cut-day prep': on(addDays(s.cut, -1)),
        Cut: on(s.cut),
        'Wash and reset': on(s.reset),
      };
      WEEK_RULES.turnover.forEach(t => lines.push({ id: `${r}:${c}:${t}`, t, day: days[t] || '' }));
    }
  });
  const span = segs.map(s => {
    const a = Math.max(0, daysBetween(s.start, w));
    const z = daysBetween(s.start, s.cut < fri ? s.cut : fri);
    return { s, a: s.start > w ? 0 : a, z };
  });
  return {
    id: 'r' + r,
    head: `Flower ${r}`,
    info: span.length
      ? span
          .map(
            ({ s, a, z }) =>
              `C${s.c} day ${a === z ? a : `${a} to ${z}`}, wk ${Math.max(1, Math.ceil(a / 7))}`,
          )
          .join(', then ')
      : 'Empty',
    strains: unique(segs.map(s => strainNames(r, s.c)).filter(Boolean)).join(' / '),
    lines,
  };
}

function autoWeek(w) {
  const end = addDays(w, 6);
  const inWk = d => d && d >= w && d <= end;
  const by = a => a.sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0));
  const veg = [];
  const mom = [];
  const names = (r, c) => strainNames(r, c);
  schedule
    .filter(s => inWk(s.transplant))
    .forEach(s =>
      veg.push({
        id: `v:${s.r}:${s.c}`,
        d: s.transplant,
        t: `Transplant ${roomCode(s.r, s.c)}`,
        sub: names(s.r, s.c),
      }),
    );
  MOMS.filter(m => inWk(m.tp)).forEach(m =>
    veg.push({
      id: `vm:${m.g}:${m.c}`,
      d: m.tp,
      t: `Transplant moms ${momCode(m)}`,
      sub: isRoom(m.g) ? names(+m.g, m.c) : '',
    }),
  );
  schedule
    .filter(s => inWk(s.clone))
    .forEach(s =>
      mom.push({ id: `c:${s.r}:${s.c}`, d: s.clone, t: `Clone ${roomCode(s.r, s.c)}`, sub: names(s.r, s.c) }),
    );
  MOMS.filter(m => inWk(m.cut)).forEach(m =>
    mom.push({
      id: `m:${m.g}:${m.c}`,
      d: m.cut,
      t: `Mom cuts ${momCode(m)}`,
      sub: isRoom(m.g) ? names(+m.g, m.c) || 'Strains not planned yet' : '',
    }),
  );
  /* Final topping is 14 days before the moms are cut for clones, or recut. After it, they are left alone. */
  const lastTop = m => addDays(m.end, -WEEK_RULES.finalTop);
  const live = MOMS.filter(m => m.tp <= end && m.end >= w);
  const fin = live.filter(m => inWk(lastTop(m)));
  const no = live.filter(m => lastTop(m) < w);
  const top = live.filter(m => !fin.includes(m) && !no.includes(m) && m.tops.some(inWk));
  const li = a => a.map(momCode).join(', ');
  const parts = [
    ['Top', top],
    ['Final top', fin],
    ['Do not top', no],
  ]
    .filter(x => x[1].length)
    .map(([a, b]) => `${a}: ${li(b)}`);
  const lines = a => by(a).map(x => ({ ...x, day: weekdayName(x.d) }));
  return [
    ...[1, 2, 3, 4, 5].map(r => roomWeek(r, w)),
    { id: 'veg', head: 'Veg', lines: lines(veg) },
    {
      id: 'mom',
      head: 'Mom',
      lines: [...lines(mom), { id: 'top', t: 'Top and tidy moms', day: 'Wed', sub: parts.join('. ') }],
    },
    {
      id: 'drench',
      head: 'Drench',
      lines: drenches
        .filter(x => inWk(x.d))
        .map(x => ({ id: `d:${x.d}`, t: x.l[0], day: weekdayName(x.d), sub: x.l.slice(1).join('; ') })),
      none: drenches.some(x => inWk(x.d)) ? '' : 'Nothing in the IPM Calendar for this week.',
    },
  ];
}

export const standingFor = w =>
  [...(saved.standing || [])].filter(x => x.from <= w).sort((a, b) => (a.from < b.from ? 1 : -1))[0]?.lists ||
  WEEK_RULES.standing;

/* The automatic lines with this week's saved changes laid over them */
export function sheetWeek(w) {
  const z = saved.weeks?.[w] || {};
  const hid = z.hide || [];
  const txt = z.text || {};
  const all = [];
  const secs = autoWeek(w).map(s => ({
    ...s,
    lines: [
      ...s.lines.map(l => ({ ...l, auto: l.t, t: txt[l.id] ?? l.t })),
      ...(z.add?.[s.id] || []).map((t, i) => ({ id: `+${s.id}:${i}`, t, own: [s.id, i] })),
    ],
  }));
  secs.forEach(s => {
    s.hidden = s.lines.filter(l => hid.includes(l.id));
    s.lines = s.lines.filter(l => !hid.includes(l.id));
    all.push(...s.hidden.map(l => ({ ...l, head: s.head })));
  });
  const st = standingFor(w).map(([h1, a]) => [h1, a.filter(t => !hid.includes('s:' + t))]);
  standingFor(w).forEach(([h1, a]) =>
    a.forEach(t => hid.includes('s:' + t) && all.push({ id: 's:' + t, t, head: h1 })),
  );
  return { secs, standing: st, hidden: all, note: z.note || '' };
}

export function editWeek(w, fn) {
  const s = JSON.stringify([saved.weeks || null, saved.standing || null]);
  editor.undoW.push(s);
  if (editor.undoW.length > 50) editor.undoW.shift();
  saved.weeks ||= {};
  const z = (saved.weeks[w] ||= { hide: [], text: {}, add: {}, note: '' });
  fn(z);
  save();
  say('');
}

export const undoWeek = () => {
  const u = editor.undoW.pop();
  if (!u) return;
  const [a, b] = JSON.parse(u);
  if (a) saved.weeks = a;
  else delete saved.weeks;
  if (b) saved.standing = b;
  else delete saved.standing;
  save();
  say('');
};
