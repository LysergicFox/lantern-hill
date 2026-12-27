import { TODAY } from '../clock.js';
import { colorOf } from '../data/strains.js';
import { h } from '../lib/dom.js';
import { dayCount, daysBetween, showDate } from '../lib/format.js';
import { alerts } from '../model/alerts.js';
import { byRow, plantMapOf, rowsOf } from '../model/batches.js';
import { knownProgress, workTask } from '../model/progress.js';
import { TASKS } from '../model/schedule.js';
import { redraws } from '../ui/charts.js';
import { withHelp } from '../ui/help.js';
import { swatch } from '../ui/labels.js';
import { lively } from '../ui/look.js';
import { alertHelp, alertPanel, roomFacts } from '../ui/overviewParts.js';
import { hideTip, showTip } from '../ui/tooltip.js';
import { SCALE, rowX } from './building.js';
import { rgba } from './color.js';
import { insideRoom, openRoom } from './doors.js';
import { countdown, harvestWeek, inHarvestWeek } from './harvest.js';
import { roomPage } from './roomPage.js';
import { drenchIn, drenchTag, facilityRooms } from './rooms.js';
import { runScene } from './run.js';
import { fitScene, paintScene } from './scene.js';
import { roomScene, scene } from './state.js';
import { freshNotes } from './trophyCase.js';

/* Overview in the greenhouse view: the same facts as the cards */
export const greenhouseOverview = () => {
  if (insideRoom()) return roomPage(insideRoom());
  roomScene.left = 0;
  const nextCut = TASKS.find(t => t.k === 'cut' && t.d >= TODAY);
  const rel = d => {
    const n = daysBetween(TODAY, d);
    return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 0 ? `${dayCount(-n)} ago` : `in ${dayCount(n)}`;
  };
  const view = h('div', { class: 'facin' });
  if (!scene.canvas) scene.canvas = h('canvas', { 'aria-hidden': 'true' });
  if (!scene.canvas.isConnected) scene.from = performance.now();
  if (lively())
    view.onpointermove = e => {
      const q = view.getBoundingClientRect();
      const x = (e.clientX - q.left) / q.width;
      scene.gust = Math.max(
        -0.16,
        Math.min(0.16, scene.gust + (x * SCALE.W - (scene.px < 0 ? x * SCALE.W : scene.px)) * 0.0016),
      );
      scene.px = x * SCALE.W;
      scene.eyeX = 0.5 - x;
    }; // plants bend as the pointer brushes past
  view.append(
    scene.canvas,
    h(
      'div',
      { class: 'fachead' },
      h('h1', {}, withHelp('Flower rooms', 'p-overview')),
      nextCut &&
        (lively()
          ? countdown(nextCut)
          : h('p', {}, `Next cut: Flower ${nextCut.r}, ${showDate(nextCut.d)} (${rel(nextCut.d)})`)),
    ),
    h(
      'div',
      { class: 'facrooms' },
      facilityRooms().map((m, i) => {
        const { r, b, g, on, len, d } = m;
        const box = h('span', { class: 'rmview' });
        if (!b)
          return h(
            'div',
            { class: 'rm', style: 'cursor:default' },
            box,
            h(
              'div',
              { class: 'rd' },
              h('h2', {}, `Flower ${r}`),
              h('p', { class: 'sub' }, 'Nothing planned.'),
            ),
          );
        const f = roomFacts(r);
        const c = b.cycle;
        const mapped = plantMapOf(b);
        const wet = lively() && on && drenchIn(r);
        const pips = !on
          ? []
          : TASKS.filter(t => t.r === r && t.c === c && t.d >= b.start && t.d <= b.cut).map(t => {
              const w = workTask(t.k) && knownProgress(r, c, t.k);
              const st =
                w && w.st === 'late'
                  ? 'late'
                  : w && (w.st === 'done' || w.st === 'skip')
                    ? 'done'
                    : t.d < TODAY
                      ? 'past'
                      : '';
              return h('i', {
                class: 'p ' + st,
                style: `left:${Math.min(100, (daysBetween(b.start, t.d) / len) * 100)}%`,
              });
            });
        const over = e => {
          const q = view.getBoundingClientRect();
          const z = SCALE.W / q.width;
          const x = (e.clientX - q.left) * z;
          const y = (e.clientY - q.top) * z - scene.up;
          const j = Math.round((x - rowX(i, 0)) / 57);
          const seg = m.rows[j];
          if (!on || y < SCALE.top || y > SCALE.floor || !seg?.length) return hideTip();
          showTip(
            e,
            mapped ? `Flower ${r}, row ${j + 1}` : `Flower ${r}, no plant map yet`,
            seg.map(([st, n]) => [n ? `${n} plants` : '', st, colorOf(st)]),
          );
        };
        return h(
          'button',
          {
            class: 'rm',
            style: on ? `--lampc:${rgba(m.light)}` : null,
            onclick: () => openRoom(r),
            onpointermove: over,
            onpointerleave: hideTip,
          },
          wet ? h('span', { class: 'rmview' }, drenchTag(wet, true)) : box,
          h(
            'div',
            { class: 'rd' },
            h('div', { class: 'rdtop' }, h('h2', {}, `Flower ${r}`), h('span', {}, `Cycle ${c}`)),
            on
              ? h(
                  'div',
                  { class: 'rdday' },
                  h(
                    'div',
                    { class: 'n' },
                    h('small', { style: 'margin:0 6px 0 0' }, 'Day'),
                    d,
                    h('small', {}, `of ${len}`),
                  ),
                  h('div', { class: 'c' }, `Cut ${showDate(b.cut)}`, h('span', {}, rel(b.cut))),
                )
              : h(
                  'div',
                  { class: 'rdday' },
                  h('div', { class: 'n', style: 'font-size:34px;line-height:1.06' }, 'Empty'),
                  h('div', { class: 'c' }, `Loads ${showDate(b.start)}`, h('span', {}, rel(b.start))),
                ),
            h(
              'div',
              { class: 'trk', 'aria-hidden': 'true' },
              on && h('i', { class: 'f', style: `width:${Math.min(100, m.p * 100)}%` }),
              pips,
            ),
            h(
              'div',
              { class: 'rdst' },
              byRow(g).map(x =>
                h(
                  'span',
                  { class: 'strain' },
                  swatch(x.strain),
                  x.strain,
                  mapped &&
                    h(
                      'span',
                      {},
                      `Row ${rowsOf(x).replace(/ \(part\)/g, '')}`.replace(/^Row (?=.*,)/, 'Rows '),
                    ),
                ),
              ),
              !mapped && h('span', { class: 'sub' }, 'No plant map yet'),
            ),
            f,
          ),
        );
      }),
    ),
  );
  redraws.push(() => {
    const w = view.clientWidth;
    if (w) fitScene(w);
  });
  runScene(scene, paintScene);
  return [
    h('section', { class: 'fac', 'aria-label': 'Flower rooms' }, h('div', { class: 'facscroll' }, view)),
    ...(lively() ? [...inHarvestWeek().map(harvestWeek), ...freshNotes()] : []),
    ...alertPanel(alerts()),
    alertHelp(),
  ];
};
