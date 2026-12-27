import { TODAY } from '../clock.js';
import { colorOf } from '../data/strains.js';
import { h } from '../lib/dom.js';
import {
  average,
  daysBetween,
  isPositive,
  number,
  percent,
  poundRange,
  showDate,
  toPounds,
  unique,
} from '../lib/format.js';
import {
  CYCLES,
  againstTarget,
  averageYield,
  batches,
  batchesIn,
  byRow,
  expectedGrams,
  plantMapOf,
  rowsOf,
  withoutTarget,
} from '../model/batches.js';
import { ESTIMATE_RULES, estimateFor, offShucked } from '../model/estimates.js';
import { goProgress, progressText, taskProgress, tracked, workTask } from '../model/progress.js';
import { TASKS, roomNow } from '../model/schedule.js';
import { openDialog } from './dialog.js';
import { withHelp } from './help.js';
import { gradeBadge, strainLabel, targetLabel } from './labels.js';
import { numeric, table } from './table.js';

export function rowMap(g) {
  const m = plantMapOf(g[0]);
  if (m)
    return h(
      'div',
      {
        class: 'rows',
        role: 'img',
        'aria-label': 'Rows 1 to 5: ' + m.map(x => x.map(y => y[0]).join(' and ')).join(', '),
      },
      m.map((seg, i) =>
        h(
          'span',
          { style: 'display:flex;gap:2px;background:none' },
          seg.map(x =>
            h('span', {
              style: `flex:${x[1]};background:${colorOf(x[0])}`,
              title: `Row ${i + 1}: ${x[0]}, ${x[1]} plants`,
            }),
          ),
        ),
      ),
    );
  return h(
    'div',
    { title: 'No plant map for this cycle yet, so row positions are not known' },
    h(
      'div',
      { style: 'display:flex;gap:2px;height:26px' },
      g.map(b =>
        h('span', { style: `flex:${b.sqft || 1};border-radius:3px;background:${colorOf(b.strain)}` }),
      ),
    ),
    h('div', { class: 'sub', style: 'margin-top:4px' }, 'Share of canopy, no plant map yet'),
  );
}

/* The facts about a room, for the room window and for the panel in the greenhouse enhanced look */
export function roomParts(r) {
  const { g, b, empty } = roomNow(r);
  if (!b) return null;
  const cs = CYCLES.filter(c => {
    const a = batchesIn(r, c);
    return a.length && a.every(x => x.y);
  })
    .slice(-5)
    .reverse();
  return {
    g,
    b,
    empty,
    w: withoutTarget(g),
    after: batches.filter(x => x.room === r && (x.status === 'Drying' || x.status === 'Trimming')),
    sub: empty
      ? `Empty. Cycle ${b.cycle} loads ${showDate(b.start, 1)} and is cut ${showDate(b.cut, 1)}.`
      : `Cycle ${b.cycle}, day ${daysBetween(b.start, TODAY)} of ${daysBetween(b.start, b.cut)}. Cut date ${showDate(b.cut, 1)}.`,
    tasks: TASKS.filter(t => t.r === r && t.c === b.cycle && t.d >= b.start).map(t => [
      t.t,
      showDate(t.d),
      workTask(t.k) && tracked(r) && (t.d <= TODAY || taskProgress(r, t.c, t.k).n)
        ? (x =>
            ((x.n && x.st !== 'done' && x.st !== 'skip') || x.st === 'late' || x.st === 'open'
              ? `${percent(x.p)} done. `
              : '') + progressText(x))(taskProgress(r, t.c, t.k))
        : t.d < TODAY
          ? 'Date passed'
          : t.d === TODAY
            ? 'Today'
            : `In ${daysBetween(TODAY, t.d)} day${daysBetween(TODAY, t.d) === 1 ? '' : 's'}`,
    ]),
    past: cs.map(c => {
      const x = batchesIn(r, c);
      return [
        c,
        unique(x.map(y => y.strain)).join(', '),
        number(averageYield(x), 1),
        targetLabel(againstTarget(x)),
        number(average(x.map(y => y.thc)), 1) + '%',
      ];
    }),
  };
}

export function roomDialog(r) {
  const x = roomParts(r);
  if (!x) return;
  const { g, empty, w, after } = x;
  openDialog(
    `Flower ${r}`,
    x.sub,
    h(
      'section',
      {},
      h('h2', {}, empty ? 'Coming next' : 'Growing now'),
      table(
        [
          'Strain',
          'Rows',
          numeric('Plants'),
          numeric('Canopy (sq ft)'),
          numeric(withHelp('Target (g/sq ft)', 'target')),
          numeric(withHelp('Expected (lb)', 'expected')),
        ],
        byRow(g).map(x => [
          strainLabel(x.strain),
          rowsOf(x) || 'Not mapped',
          x.plants ? number(x.plants) : 'Not set',
          number(x.sqft, 1),
          x.tg ? number(x.tg, 1) : 'None',
          x.tg ? number(toPounds(expectedGrams(x))) : '',
        ]),
      ),
      w && h('p', { class: 'sub', style: 'margin-top:8px' }, `Expected figures are ${w}.`),
    ),
    h(
      'section',
      {},
      h(
        'div',
        { class: 'head', style: 'align-items:center' },
        h('h2', {}, withHelp('Tasks this cycle', 'work')),
        h('button', { class: 'btn', onclick: () => goProgress(r) }, 'Open room progress'),
      ),
      table(['Task', 'Planned date', 'Status'], x.tasks),
    ),
    after.length &&
      h(
        'section',
        {},
        h('h2', {}, 'Cut and still being processed'),
        table(
          ['Strain', 'Cycle', 'Cut', 'Stage', numeric('Days since cut')],
          after.map(x => ({
            go: () => batchDialog(x),
            cells: [strainLabel(x.strain), x.cycle, showDate(x.cut), x.status, daysBetween(x.cut, TODAY)],
          })),
        ),
      ),
    h(
      'section',
      {},
      h('h2', {}, 'Past results in this room'),
      table(
        [
          'Cycle',
          'Strains',
          numeric(withHelp('Yield (g/sq ft)', 'yield')),
          withHelp('Against target', 'against'),
          numeric('Average THC'),
        ],
        x.past,
      ),
    ),
  );
}

export function batchDialog(b) {
  const kv = a =>
    h(
      'dl',
      { class: 'kv', style: 'max-width:380px' },
      a.filter(x => x[1] != null && x[1] !== '').flatMap(x => [h('dt', {}, x[0]), h('dd', {}, x[1])]),
    );
  const isCut = b.status !== 'Growing' && b.status !== 'Planned';
  const g = x => (isPositive(x) ? number(x) + ' g' : 'None yet');
  openDialog(
    b.strain,
    `Flower ${b.room}, Cycle ${b.cycle}. ${b.status}.`,
    h(
      'div',
      { class: 'grid2' },
      h(
        'section',
        {},
        h('h2', { style: 'margin-bottom:8px' }, 'Batch'),
        kv([
          ['Harvest batch', b.hb],
          ['Plant batch', b.pb],
          ['Plants', b.plants ? number(b.plants) : 'Not set'],
          ['Rows', rowsOf(b)],
          ['Canopy', b.sqft && number(b.sqft, 1) + ' sq ft'],
          ['Clone date', showDate(b.clone, 1)],
          ['Flower start', showDate(b.start, 1)],
          ['Cut date', showDate(b.cut, 1)],
          ['Harvest date', showDate(b.harvest, 1)],
          ['Trim finished', !isCut ? null : b.trimDone ? showDate(b.trimDone, 1) : 'No date entered'],
        ]),
      ),
      h(
        'section',
        {},
        h('h2', { style: 'margin-bottom:8px' }, 'Results'),
        b.y
          ? kv([
              [withHelp('Grade', 'grade'), gradeBadge(b)],
              ['THC', number(b.thc, 1) + '%'],
              [withHelp('Yield', 'yield'), number(b.y, 1) + ' g/sq ft'],
              [withHelp('Target', 'target'), b.tg && number(b.tg, 1) + ' g/sq ft'],
              [withHelp('Against target', 'against'), targetLabel(b.dev)],
              ['Flower', number(b.f) + ' g'],
              ['Popcorn', number(b.p) + ' g'],
              ['Trim', number(b.t) + ' g'],
              [
                withHelp('Against shucked weight', 'estimate'),
                (o =>
                  o == null
                    ? null
                    : h(
                        'span',
                        { class: Math.abs(o) > ESTIMATE_RULES.offBy ? 'down' : null },
                        Math.abs(o) < 0.0005
                          ? 'As expected'
                          : `${number(Math.abs(o) * 100, 1)}% ${o < 0 ? 'less' : 'more'} than expected`,
                      ))(offShucked(b)),
              ],
            ])
          : isCut
            ? h(
                'div',
                {},
                kv([
                  ['Wet weight', g(b.wet)],
                  ['Flower packaged', g(b.gf)],
                  ['Popcorn packaged', g(b.gp)],
                  ['Trim packaged', g(b.gt)],
                  ['THC', b.labThc && number(b.labThc, 1) + '%'],
                  ['Shucked weight', isPositive(b.sh) && number(b.sh) + ' g'],
                  ['Original target', b.tg && number(expectedGrams(b)) + ' g flower and popcorn'],
                ]),
                (e =>
                  e
                    ? h(
                        'div',
                        { style: 'margin-top:12px' },
                        h(
                          'h3',
                          { style: 'margin-bottom:6px' },
                          withHelp('Estimated final weight', 'estimate'),
                        ),
                        kv([
                          [
                            'Total',
                            `${number(toPounds(e.total))} lb, give or take ${percent(e.off, e.off < 0.02 ? 1 : 0)}`,
                          ],
                          ['Flower and popcorn', poundRange(e.fLo, e.fHi)],
                          ['Trim', poundRange(e.tLo, e.tHi)],
                          ['Based on', e.from === 'shucked' ? 'Shucked weight' : 'Wet weight'],
                          [
                            'Packaged so far',
                            e.packed ? percent(Math.min(1, e.packed / e.total)) : 'Nothing yet',
                          ],
                        ]),
                        e.odd &&
                          h(
                            'p',
                            { class: 'warn', style: 'margin-top:8px;font-size:13px' },
                            'The shucked weight does not fit the wet weight, so it may not be complete. The wet weight is used.',
                          ),
                      )
                    : null)(estimateFor(b)),
                h(
                  'p',
                  { class: 'sub', style: 'margin-top:10px' },
                  'The yield and grade appear once the trim-finished date is entered. Until then this batch is left out of averages.',
                ),
              )
            : kv([
                [withHelp('Target', 'target'), b.tg ? number(b.tg, 1) + ' g/sq ft' : 'None yet'],
                [withHelp('Expected weight', 'expected'), b.tg && number(toPounds(expectedGrams(b))) + ' lb'],
              ]),
      ),
    ),
  );
}
