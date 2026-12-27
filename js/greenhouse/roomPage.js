import { TODAY } from '../clock.js';
import { colorOf } from '../data/strains.js';
import { h } from '../lib/dom.js';
import { dayCount, daysBetween, number, percent, showDate, toPounds } from '../lib/format.js';
import { byRow, expectedGrams, plantMapOf, rowsOf } from '../model/batches.js';
import {
  WORK_TASKS,
  goProgress,
  marksOf,
  progressText,
  taskProgress,
  tracked,
  workTask,
} from '../model/progress.js';
import { render } from '../router.js';
import { redraws } from '../ui/charts.js';
import { batchDialog, roomParts } from '../ui/details.js';
import { withHelp } from '../ui/help.js';
import { strainLabel, swatch } from '../ui/labels.js';
import { calm } from '../ui/look.js';
import { hideTip, showTip } from '../ui/tooltip.js';
import { fitRoom, paintRoom, roomHit, strainAt } from './room.js';
import { drenchIn, drenchTag, roomPhase } from './rooms.js';
import { runScene } from './run.js';
import { roomScene } from './state.js';

/* The page around the view: everything the room window has, in a panel beside it */
export function roomPage(r) {
  const S = roomScene;
  const x = roomParts(r);
  const tabs = h(
    'div',
    { class: 'wtabs', role: 'group', 'aria-label': 'Room' },
    [1, 2, 3, 4, 5].map(q =>
      h(
        'button',
        {
          class: 'btn',
          'data-k': 'in' + q,
          'aria-pressed': String(q === r),
          onclick: () => {
            location.hash = 'overview/' + q;
          },
        },
        `Flower ${q}`,
      ),
    ),
  );
  const bar = h(
    'div',
    { class: 'inbar' },
    h(
      'button',
      {
        class: 'btn',
        'data-k': 'inout',
        onclick: () => {
          location.hash = 'overview';
        },
      },
      '\u2190 Overview',
    ),
    tabs,
  );
  if (!x)
    return [
      h('h1', {}, withHelp(`Flower ${r}`, 'p-overview')),
      bar,
      h('section', { class: 'card' }, 'Nothing is planned for this room.'),
    ];
  const { b, g, empty } = x;
  const c = b.cycle;
  const mapped = plantMapOf(b);
  const day = daysBetween(b.start, TODAY);
  const len = daysBetween(b.start, b.cut);
  const marked = tracked(r) && !empty;
  const wet = !empty && drenchIn(r);
  const phase = roomPhase(r);
  const key = r + '-' + c;
  if (S.at !== key) {
    S.at = key;
    S.pick = null;
    S.key = '';
  }
  if (!S.canvas?.isConnected && S.left !== r) S.key = ''; // coming in again opens the doors again
  if (!marked) S.pick = null;
  if (S.task !== S.pick) {
    S.task = S.pick;
    S.taskAt = performance.now();
  }
  S.canvas ||= h('canvas', { class: 'incanvas' });
  S.canvas.setAttribute('role', 'img');
  S.canvas.setAttribute(
    'aria-label',
    `Flower ${r} seen from the door. ` +
      (empty
        ? 'The benches are empty.'
        : mapped
          ? mapped.map((q, i) => `Row ${i + 1}: ${q.map(y => y[0]).join(' and ')}`).join('. ') + '.'
          : `${g.map(y => y.strain).join(' and ')}. No plant map yet.`),
  );
  const box = h(
    'div',
    { class: 'inbox' },
    S.canvas,
    wet && drenchTag(wet),
    phase !== 'grow' &&
      h(
        'span',
        { class: 'intag' },
        {
          load: 'Loading day',
          harvest: 'Cut day',
          reset: 'Cleaning and reset',
          empty: `Empty until ${showDate(b.start)}`,
        }[phase],
      ),
  );
  const light = hot => {
    S.hot = hot;
    panel
      .querySelectorAll('.inst')
      .forEach(q =>
        q.classList.toggle(
          'hot',
          !!hot &&
            (hot.st ? q.dataset.s === hot.st : !!mapped && mapped[hot.row].some(y => y[0] === q.dataset.s)),
        ),
      );
    if (calm.matches) paintRoom(performance.now());
  };
  S.canvas.onpointermove = e => {
    const q = S.canvas.getBoundingClientRect();
    const px = e.clientX - q.left;
    const py = e.clientY - q.top;
    S.gust = Math.max(-0.2, Math.min(0.2, (S.gust || 0) + (px - (S.brush?.x ?? px)) * 0.0022));
    S.brush = { x: px };
    S.eyeX = (px / q.width) * 2 - 1;
    S.eyeY = 1 - (py / q.height) * 2;
    const o = roomHit(px, py);
    if (!o) {
      hideTip();
      return S.hot && light(null);
    }
    if (S.hot?.row !== o.j) light({ row: o.j });
    const st = !empty && mapped ? strainAt(mapped[o.j], S.slots[o.j], o.q) : null;
    const n = st && mapped[o.j].find(y => y[0] === st)[1];
    const d = S.task && marksOf(r, c, S.task)[`${o.j + 1}-${o.n}${o.sd}`];
    showTip(e, `Row ${o.j + 1}, section ${o.n}${S.task ? (o.sd === 'L' ? ', left' : ', right') : ''}`, [
      ...(st ? [[`${n} plants in this row`, st, colorOf(st)]] : [['', empty ? 'Empty' : 'No plant map yet']]),
      ...(S.task ? [[workTask(S.task).name, d ? `Done ${showDate(d, 1)}` : 'Not marked']] : []),
    ]);
  };
  S.canvas.onpointerleave = () => {
    hideTip();
    S.eyeX = S.eyeY = 0;
    S.brush = null;
    light(null);
  };
  const all = marked ? WORK_TASKS.map(w => taskProgress(r, c, w.k)) : [];
  const p = all.find(y => y.k === S.pick);
  const picker = h(
    'div',
    { class: 'intask' },
    h('b', {}, 'Show finished work'),
    marked
      ? all.map(y =>
          h(
            'button',
            {
              class: 'btn',
              'data-k': 'it' + y.k,
              'aria-pressed': String(y.k === S.pick),
              onclick: () => {
                S.pick = S.pick === y.k ? null : y.k;
                render('it' + y.k);
              },
            },
            y.t,
            h('span', {}, y.st === 'skip' ? '\u2013' : percent(y.p)),
          ),
        )
      : h(
          'span',
          { class: 'sub' },
          empty ? 'The room is empty.' : 'No work has been marked in this room yet.',
        ),
    marked &&
      h(
        'p',
        { class: 'sub', role: 'status' },
        p
          ? `${p.t}: ${p.st === 'skip' ? 'marked as not needed.' : `${p.n} of ${p.all} section sides done. ${progressText(p)}.`} Click it again to turn it off.`
          : 'Pick a task to light up its finished sections. To mark work, use Room progress.',
      ),
  );
  const kv = a =>
    h(
      'dl',
      { class: 'kv' },
      a.filter(y => y[1] != null && y[1] !== '').flatMap(y => [h('dt', {}, y[0]), h('dd', {}, y[1])]),
    );
  const rel = d => {
    const n = daysBetween(TODAY, d);
    return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 0 ? `${dayCount(-n)} ago` : `in ${dayCount(n)}`;
  };
  const panel = h(
    'aside',
    { class: 'inpanel', 'aria-label': `Facts about Flower ${r}` },
    h(
      'section',
      {},
      h(
        'div',
        { class: 'rdtop' },
        h('h2', {}, empty ? 'Coming next' : 'Growing now'),
        h('span', {}, `Cycle ${c}`),
      ),
      empty
        ? h(
            'div',
            { class: 'rdday' },
            h('div', { class: 'n', style: 'font-size:34px;line-height:1.06' }, 'Empty'),
            h('div', { class: 'c' }, `Loads ${showDate(b.start, 1)}`, h('span', {}, rel(b.start))),
          )
        : h(
            'div',
            { class: 'rdday' },
            h(
              'div',
              { class: 'n' },
              h('small', { style: 'margin:0 6px 0 0' }, 'Day'),
              day,
              h('small', {}, `of ${len}`),
            ),
            h('div', { class: 'c' }, `Cut ${showDate(b.cut, 1)}`, h('span', {}, rel(b.cut))),
          ),
    ),
    h(
      'section',
      {},
      byRow(g).map(y =>
        h(
          'div',
          {
            class: 'inst',
            'data-s': y.strain,
            onpointerenter: () => light({ st: y.strain }),
            onpointerleave: () => light(null),
          },
          h('h3', {}, strainLabel(y.strain)),
          kv([
            ['Rows', rowsOf(y) || 'Not mapped'],
            ['Plants', y.plants ? number(y.plants) : 'Not set'],
            ['Canopy', y.sqft && number(y.sqft, 1) + ' sq ft'],
            [withHelp('Target', 'target'), y.tg ? number(y.tg, 1) + ' g/sq ft' : 'None'],
            [
              withHelp('Expected', 'expected'),
              y.tg ? number(toPounds(expectedGrams(y))) + ' lb' : 'No target yet',
            ],
          ]),
        ),
      ),
      x.w && h('p', { class: 'sub' }, `Expected figures are ${x.w}.`),
    ),
    h(
      'section',
      {},
      h(
        'div',
        { class: 'rdtop' },
        h('h2', {}, withHelp('Tasks this cycle', 'work')),
        h('button', { class: 'btn', onclick: () => goProgress(r, S.pick) }, 'Room progress'),
      ),
      h(
        'ul',
        { class: 'inlist' },
        x.tasks.map(([n, d, st]) =>
          h(
            'li',
            {},
            h('span', {}, n),
            h('span', {}, d),
            h('span', { class: /late/.test(st) ? 'down' : 'sub' }, st),
          ),
        ),
      ),
    ),
  );
  const more = h(
    'div',
    { class: 'inmore' },
    x.after.length > 0 &&
      h(
        'section',
        { class: 'card' },
        h('h2', {}, 'Cut and still being processed'),
        h(
          'ul',
          { class: 'alist' },
          x.after.map(y =>
            h(
              'li',
              {},
              h(
                'button',
                { onclick: () => batchDialog(y) },
                h('b', {}, swatch(y.strain), ' ', y.strain),
                h(
                  'span',
                  {},
                  `Cycle ${y.cycle}, cut ${showDate(y.cut)}, ${dayCount(daysBetween(y.cut, TODAY))} ago. ${y.status}.`,
                ),
              ),
            ),
          ),
        ),
      ),
    h(
      'section',
      { class: 'card' },
      h('h2', {}, 'Past results in this room'),
      h(
        'ul',
        { class: 'alist inpast' },
        x.past.map(([n, st, y, dev, thc]) =>
          h('li', {}, h('b', {}, `Cycle ${n}: ${st}`), h('span', {}, `${y} g/sq ft, `, dev, `, ${thc} THC`)),
        ),
      ),
    ),
  );
  redraws.push(() => {
    const w = box.clientWidth;
    if (w) fitRoom(r, w);
  });
  S.left = r;
  runScene(S, paintRoom, 32);
  return [
    h(
      'div',
      { class: 'head' },
      h(
        'div',
        {},
        h('h1', {}, withHelp(`Flower ${r}`, 'p-overview')),
        h(
          'p',
          { class: 'sub' },
          `${x.sub} Seen from the door, section 1 at the far end.${mapped || empty ? '' : ' There is no plant map yet, so strains are placed by their share of the canopy.'}`,
        ),
      ),
      bar,
    ),
    h('div', { class: 'inside' }, h('div', { class: 'inmain' }, box, picker, more), panel),
  ];
}
