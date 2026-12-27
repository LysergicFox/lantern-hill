import { $, h, svg } from '../lib/dom.js';
import { alerts } from '../model/alerts.js';

/* Side menu, in both looks: an icon per page, and a light on pages where something is late (red) or missing (amber) */
const ICONS = {
  overview:
    'M2 16V8l7-5 7 5v8zM9 16v-6M9 12c0-2 1.5-3 3.5-3 0 2-1.5 3-3.5 3zM9 11c0-1.7-1.2-2.7-3-2.7 0 1.7 1.2 2.7 3 2.7z',
  progress: 'M2.5 2.5h13v13h-13zM7 2.5v13M11.5 2.5v13M2.5 9h13',
  week: 'M4 3.5h10v12H4zM7 2h4v3H7zM6.5 8.5h5M6.5 11.5h5',
  ipm: 'M9 2.5c3 3.7 4.8 6 4.800 8.300a4.800 4.800 0 0 1-9.600 0C4.200 8.500 6 6.200 9 2.500zM6.800 11.200a2.300 2.300 0 0 0 2 2.200',
  schedule: 'M2 4.5h7M5 9h8M9 13.5h7',
  planner: 'M3 15l1-4 8-8 3 3-8 8zM10.500 4.5l3 3',
  batches: 'M9 16V9M9 9C5 9 3 6.5 3 3c4 0 6 2.5 6 6zM9 11c0-3 2-5 6-5 0 3.5-2.5 5-6 5z',
  financials: 'M3 15.5V10M7 15.5V6M11 15.5V8.5M15 15.5V3',
  status: 'M1.5 9h4l2-5 3 10 2-5h4',
  guide: 'M9 4.5C7 3 4.5 3 2.5 3.5v11C4.5 14 7 14 9 15.5c2-1.5 4.5-1.5 6.5-1v-11C13.5 3 11 3 9 4.5zM9 4.5v11',
};

const icon = k =>
  svg('svg', { viewBox: '0 0 18 18', 'aria-hidden': 'true' }, svg('path', { d: ICONS[k] || '' }));

export const lamp = (c, label, pulse) =>
  h('i', {
    class: 'lamp' + (c ? '' : ' off') + (pulse ? ' pulse' : ''),
    style: c ? `--c:var(${c})` : null,
    title: label,
    role: label ? 'img' : null,
    'aria-label': label,
  });

function pageLights() {
  const [late, miss] = alerts();
  const o = {};
  for (const [list, c, word] of [
    [late[3], '--crit', 'late'],
    [miss[3], '--warn', 'missing or to check'],
  ])
    list.forEach(i => {
      const p = i.at || 'batches';
      (o[p] ||= { c, word, n: 0 }).c === c && o[p].n++;
    });
  return Object.fromEntries(
    Object.entries(o).map(([p, x]) => [p, lamp(x.c, `${x.n} ${x.word}`, x.c === '--crit')]),
  );
}

export function sideMenu() {
  const li = pageLights();
  $('nav')
    .querySelectorAll(':scope>a')
    .forEach(a => {
      const k = a.getAttribute('href').slice(1);
      a.prepend(icon(k));
      if (li[k]) a.append(li[k]);
    });
}
