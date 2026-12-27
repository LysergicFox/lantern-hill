import { TODAY, realToday } from '../clock.js';
import { colorOf } from '../data/strains.js';
import { lampAt, rgba } from '../greenhouse/color.js';
import { canopy } from '../greenhouse/pictures.js';
import { h } from '../lib/dom.js';
import { dayCount, daysBetween, percent, showDate, unique } from '../lib/format.js';
import { plantMapOf } from '../model/batches.js';
import { blocksOf, roomSpots, spotsOf } from '../model/layout.js';
import {
  WORK_RULES,
  WORK_TASKS,
  anyMarks,
  change,
  lastDate,
  leftOver,
  markDate,
  marksOf,
  openWork,
  progressText,
  taskProgress,
  toggleSpots,
  undoMark,
  waveFor,
  workTask,
} from '../model/progress.js';
import { roomNow, schedule, turnFor } from '../model/schedule.js';
import { editor, saved, say } from '../model/store.js';
import { render, state } from '../router.js';
import { editBar } from '../ui/editBar.js';
import { withHelp } from '../ui/help.js';
import { strainLabel } from '../ui/labels.js';
import { growing, lively } from '../ui/look.js';
import { numeric, table } from '../ui/table.js';
import { hideTip, showTip } from '../ui/tooltip.js';

export const progressPage = {
  title: 'Room progress',
  draw: () => {
    const busy = [1, 2, 3, 4, 5].find(r => openWork(r).length) || 1;
    const r = +(state.wr || busy);
    const { b, empty } = roomNow(r);
    const cutC = schedule
      .filter(x => x.r === r && x.cut < TODAY)
      .map(x => x.c)
      .sort((x, y) => y - x)[0];
    const cs = unique(
      [
        b && b.cycle,
        cutC,
        ...Object.keys(saved.cycles)
          .filter(k => k.endsWith('-' + r) && anyMarks(saved.cycles[k]))
          .map(k => +k.split('-')[0]),
      ].filter(Boolean),
    ).sort((x, y) => y - x);
    const c = +(state.wc || (b && b.cycle) || cs[0]);
    const pl = turnFor(r, c);
    const tabs = h(
      'div',
      { class: 'wtabs', role: 'group', 'aria-label': 'Room' },
      [1, 2, 3, 4, 5].map(x => {
        const o = openWork(x);
        const l = o.some(y => y.st === 'late');
        return h(
          'button',
          {
            class: 'btn',
            'data-k': 'wr' + x,
            'aria-pressed': String(x === r),
            onclick: () => {
              state.wr = x;
              state.wc = state.wk = editor.date = null;
              render('wr' + x);
            },
          },
          `Flower ${x}`,
          l && h('span', { class: 'down' }, ' (late)'),
        );
      }),
    );
    const title = h(
      'div',
      {},
      h('h1', {}, withHelp('Room progress', 'p-progress')),
      h(
        'p',
        { class: 'sub' },
        'Cleaning, defoliation and trellis work, by row, section and side. Click a square to mark it.',
      ),
    );
    if (!c)
      return [
        title,
        tabs,
        h('section', { class: 'card' }, h('p', { class: 'sub' }, 'Nothing is planned for this room.')),
      ];
    const all = WORK_TASKS.map(w => taskProgress(r, c, w.k));
    const x =
      all.find(y => y.k === state.wk) ||
      all.find(y => y.st === 'late' || y.st === 'open') ||
      all.find(y => y.st === 'soon') ||
      all.at(-1);
    const k = x.k;
    const w = workTask(k);
    const m = marksOf(r, c, k);
    const loaded = pl && pl.start <= realToday();
    const can = loaded;
    const map = plantMapOf({ cycle: c, room: r });
    const skip = x.st === 'skip';
    const wave = lively() ? waveFor(r, c, k) : null;
    const click = keys => () => {
      if (!can) return say(`Cycle ${c} has not been loaded yet, so there is nothing to mark.`);
      Object.assign(state, { wr: r, wk: k }); // stay on this task, also when the click finishes it
      toggleSpots(r, c, k, keys);
    };
    const group = (keys, txt, label, dk) =>
      h(
        'button',
        {
          class: 'wbtn',
          'data-k': dk,
          'aria-disabled': can ? null : 'true',
          'aria-label': `${label}: ${keys.every(y => m[y]) ? 'clear' : 'mark as done'}`,
          onclick: click(keys),
        },
        txt,
      );
    const spot = (i, n, z) => {
      const key = `${i}-${n}${z}`;
      const d = m[key];
      const nm = `Row ${i}, section ${n}, ${z === 'L' ? 'left' : 'right'}`;
      const t = e => showTip(e, nm, [['', d ? `Done ${showDate(d, 1)}` : 'Not done']]);
      return h(
        'button',
        {
          class: 'spot' + (d ? ' on' : ''),
          style: growing()
            ? `background-image:${canopy(map && map[i - 1].length === 1 ? colorOf(map[i - 1][0][0]) : null, !!d)};background-position:${-(i * 61 + n * 83 + (z === 'R' ? 31 : 0)) % 240}px ${-(n * 37 + i * 13) % 96}px;--n:${n}`
            : null,
          'data-k': 's' + key,
          'aria-pressed': String(!!d),
          'aria-disabled': can ? null : 'true',
          'aria-label': d ? `${nm}, done ${showDate(d)}` : nm,
          onclick: click([key]),
          onpointermove: t,
          onpointerleave: hideTip,
        },
        d ? '\u2713' : '',
      );
    };
    const heads = [1, 2, 3, 4, 5].map(i =>
      h(
        'div',
        { class: 'whead' },
        group(spotsOf(r, i), `Row ${i}`, `All of row ${i}`, 'row' + i),
        map && [...map[i - 1]].reverse().map(y => strainLabel(y[0])),
      ),
    );
    const bodies = [1, 2, 3, 4, 5].map(i => {
      let n = 0;
      const bl = blocksOf(r, i);
      return h(
        'div',
        { class: 'wbody' },
        h(
          'div',
          { class: 'wsec side' },
          group(spotsOf(r, i, 'L'), 'L', `Row ${i}, left side`, `sl${i}`),
          h('span', {}),
          group(spotsOf(r, i, 'R'), 'R', `Row ${i}, right side`, `sr${i}`),
        ),
        bl.map(([nm, len], j) => [
          j ? h('div', { class: 'wgap' }, nm && `${bl[j - 1][0]} above, ${nm} below`) : null,
          Array.from({ length: len }, () => {
            n++;
            return h('div', { class: 'wsec' }, spot(i, n, 'L'), h('span', {}, n), spot(i, n, 'R'));
          }),
        ]),
      );
    });
    const top = can ? lastDate(r, c) : null;
    const note = h('p', { class: 'sub', style: 'color:var(--warn);margin-top:8px' });
    const noteText = bad => {
      note.textContent = bad
        ? `That date is outside this cycle or in the future, so ${showDate(top, 1)} is used.`
        : editor.date
          ? `New marks will be dated ${showDate(editor.date, 1)}.`
          : '';
      note.hidden = !note.textContent;
    };
    noteText();
    const left = leftOver(r, m);
    const room = roomSpots(r);
    return [
      h('div', { class: 'head' }, title, h('div', { class: 'wbar' }, editBar())),
      h(
        'div',
        { class: 'head' },
        tabs,
        h(
          'div',
          { class: 'filters' },
          cs.length > 1 &&
            h(
              'label',
              {},
              'Cycle',
              h(
                'select',
                {
                  'data-k': 'wc',
                  onchange: e => {
                    state.wc = e.target.value;
                    state.wk = editor.date = null;
                    render('wc');
                  },
                },
                cs.map(y =>
                  h(
                    'option',
                    { value: y, selected: y === c },
                    `Cycle ${y}${b && y === b.cycle ? (empty ? ' (next)' : ' (now)') : ''}`,
                  ),
                ),
              ),
            ),
        ),
      ),
      h(
        'p',
        { class: 'sub' },
        !pl
          ? `Flower ${r}, Cycle ${c}.`
          : pl.start > TODAY
            ? `Flower ${r} is empty. Cycle ${c} loads ${showDate(pl.start, 1)}.`
            : pl.cut < TODAY
              ? `Flower ${r}, Cycle ${c}. Cut ${showDate(pl.cut, 1)}.`
              : `Flower ${r}, Cycle ${c}, day ${daysBetween(pl.start, TODAY)}. Cut date ${showDate(pl.cut, 1)}.`,
      ),
      h(
        'div',
        { class: 'wtasks', role: 'group', 'aria-label': 'Task' },
        all.map(y =>
          h(
            'button',
            {
              class: 'wtask' + (wave != null && y.k === k ? ' won' : ''),
              'data-st': y.st,
              style: `--p:${y.st === 'skip' ? 0 : y.p * 100}`,
              'data-k': 'wt' + y.k,
              'aria-pressed': String(y.k === k),
              onclick: () => {
                state.wk = y.k;
                render('wt' + y.k);
              },
            },
            h('b', {}, y.t),
            h('span', { class: 'v' }, y.st === 'skip' ? '\u2013' : percent(y.p)),
            h(
              'div',
              { class: 'bar' },
              h('i', { class: y.st === 'done' ? 'full' : null, style: `width:${y.p * 100}%` }),
            ),
            h('span', { class: y.st === 'late' || y.st === 'unfinished' ? 'down' : 'sub' }, progressText(y)),
          ),
        ),
      ),
      h(
        'div',
        { class: 'wsplit' },
        h(
          'section',
          { class: 'card' + (can ? ' canmark' : '') },
          h(
            'div',
            { class: 'head' },
            h(
              'div',
              {},
              h('h2', {}, w.name),
              h(
                'p',
                { class: 'sub' },
                skip
                  ? 'Marked as not needed this cycle.'
                  : `${x.n} of ${x.all} done.${x.d ? ` Planned for ${showDate(x.d)}, up to ${dayCount(w.max)}.` : ''}`,
              ),
            ),
            can &&
              h(
                'div',
                { class: 'wbar' },
                h(
                  'label',
                  { class: 'sub' },
                  'Date done ',
                  h('input', {
                    type: 'date',
                    'data-k': 'wdate',
                    value: markDate(r, c),
                    max: top,
                    min: pl.start,
                    onchange: e => {
                      const v = e.target.value;
                      const ok = v >= pl.start && v <= top;
                      editor.date = ok && v !== top ? v : null;
                      noteText(v && !ok);
                    },
                  }),
                ),
                h(
                  'button',
                  { class: 'btn', 'data-k': 'wall', onclick: click(room) },
                  x.n === x.all ? 'Clear whole room' : 'Mark whole room',
                ),
                w.optional &&
                  h(
                    'button',
                    {
                      class: 'btn',
                      'data-k': 'wskip',
                      onclick: () =>
                        change(r, c, z => {
                          if (z.skip[k]) delete z.skip[k];
                          else z.skip[k] = markDate(r, c);
                        }),
                    },
                    skip ? 'Needed after all' : 'Not needed',
                  ),
                editor.undo.length > 0 &&
                  h('button', { class: 'btn', 'data-k': 'wundo', onclick: undoMark }, 'Undo'),
              ),
          ),
          note,
          h(
            'div',
            {
              class: 'wmap' + (wave != null ? ' wave' : ''),
              style:
                pl && growing()
                  ? `--lampc:${rgba(lampAt(daysBetween(pl.start, TODAY) / daysBetween(pl.start, pl.cut)))}${wave != null ? `;--e:${wave}` : ''}`
                  : null,
            },
            heads,
            bodies,
            h(
              'div',
              { class: 'wdoor' },
              h('span', { style: `left:${(WORK_RULES.door[r] - 0.5) * 20}%` }, 'Door'),
            ),
          ),
          h(
            'p',
            { class: 'sub', style: 'margin-top:12px' },
            `Shown as you see the room from the door: section 1 is at the far end, and L and R are your left and right.${can ? ' Click a row name, L or R to mark all of it at once.' : ''}${map ? '' : ' There is no plant map for this cycle yet, so strains are not shown.'}`,
          ),
        ),
        h(
          'div',
          { style: 'display:flex;flex-direction:column;gap:20px;min-width:0' },
          h(
            'section',
            { class: 'card' },
            h('h2', {}, 'What\u2019s left'),
            skip || !left.length
              ? h(
                  'p',
                  { class: 'sub', style: 'margin-top:8px' },
                  skip ? 'Nothing. This task is not needed.' : 'Nothing. This task is done.',
                )
              : h(
                  'ul',
                  { class: 'wleft' },
                  left.map(([a, z]) => h('li', {}, h('b', {}, a), ': ', z)),
                ),
          ),
          h(
            'section',
            { class: 'card' },
            h('h2', { style: 'margin-bottom:4px' }, withHelp(`Cycle ${c} dates`, 'work')),
            table(
              ['Task', 'Planned', 'Started', 'Finished', numeric('Days')],
              all.map(y => [
                y.t,
                showDate(y.d),
                showDate(y.first),
                y.st === 'done' ? showDate(y.last) : y.st === 'skip' ? 'Not needed' : '',
                y.st === 'done' ? daysBetween(y.first, y.last) + 1 : '',
              ]),
            ),
          ),
        ),
      ),
    ];
  },
};
