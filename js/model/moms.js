import { DATA } from '../data/index.js';
import { addDays } from '../lib/format.js';
import { ROOM_ORDER, SETTINGS } from '../settings.js';

/* Mom room rotation: when cuts are taken to replace the moms. Not the same as "Take clones", which fills the flower rooms.
   end: when these moms give way to the next ones. Flower moms finish with the flower clones; the others are recut. */
export const MOM_ROWS = [...ROOM_ORDER.map(String), 'Archive', 'Trial bench'];

export const isRoom = g => /^\d$/.test(g);
export const momName = g => (isRoom(g) ? `Flower ${g}` : g);

export const MOMS = (DATA.moms || [])
  .map(m => ({ ...m, tp: m.tp || addDays(m.cut, SETTINGS.momTransplantDays) }))
  .sort((a, b) => (a.cut < b.cut ? -1 : a.cut > b.cut ? 1 : MOM_ROWS.indexOf(a.g) - MOM_ROWS.indexOf(b.g)));

MOMS.forEach(m => {
  const nx = MOMS.find(x => x.g === m.g && x.cut > m.cut);
  m.end = m.use || (nx ? nx.cut : addDays(m.cut, 70));
});
export const momFor = m => (isRoom(m.g) ? `Flower ${m.g}, Cycle ${m.c}` : m.g);

export const MOM_TASKS = MOMS.flatMap(m =>
  [
    [m.cut, 'Take mom cuts'],
    [m.tp, 'Transplant moms'],
    ...m.tops.map((d, i) => [d, `Topping ${i + 1}`]),
    ...(isRoom(m.g)
      ? [
          [m.fin, 'Final topping'],
          [m.use, 'Take flower clones from these moms'],
        ]
      : [[m.fin, 'Final topping before the recut']]),
  ]
    .filter(x => x[0])
    .map(([d, t]) => ({ d, t, m })),
).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
