import { TODAY } from '../clock.js';
import { minis, monthDial, yearDial } from '../greenhouse/instruments.js';
import { h } from '../lib/dom.js';
import {
  MONTHS,
  MONTH_NAMES,
  dollarRange,
  dollars,
  number,
  showDate,
  sum,
  toPounds,
  unique,
} from '../lib/format.js';
import {
  actualValue,
  batches,
  batchesIn,
  byRow,
  expectedGrams,
  expectedValue,
  finished,
  lastFull,
  withoutTarget,
  worth,
} from '../model/batches.js';
import { IN_PROCESS, estimateFor } from '../model/estimates.js';
import {
  LAST_YEAR,
  SALES,
  YEAR,
  linesWithoutBatch,
  revenueIn,
  revenueOver,
  thisMonth,
  yearBefore,
  yearMonths,
} from '../model/sales.js';
import { roomNow } from '../model/schedule.js';
import { state } from '../router.js';
import { ROOM_ORDER } from '../settings.js';
import { batchDialog } from '../ui/details.js';
import { selectField } from '../ui/fields.js';
import { withHelp } from '../ui/help.js';
import { changeLabel, strainLabel } from '../ui/labels.js';
import { growing } from '../ui/look.js';
import { numeric, table } from '../ui/table.js';

export const financialsPage = {
  title: 'Overview',
  draw: () => {
    const ytd = revenueOver(yearMonths);
    const ly = revenueOver(yearBefore(yearMonths));
    const cur = revenueIn(thisMonth);
    const short =
      yearMonths.length > 1
        ? `${MONTHS[+yearMonths[0].slice(5) - 1]} to ${MONTHS[+yearMonths.at(-1).slice(5) - 1]}`
        : MONTHS[+yearMonths[0].slice(5) - 1];
    const nb = linesWithoutBatch(SALES);
    const rooms = ROOM_ORDER.map(r => ({ r, ...roomNow(r) }))
      .filter(x => x.b)
      .sort((x, y) => (x.b.cut < y.b.cut ? -1 : 1));
    const grow = rooms.flatMap(x => byRow(x.g).map(b => ({ b, empty: x.empty })));
    const gl = grow.filter(x => !x.empty).map(x => x.b);
    const no = withoutTarget(grow.map(x => x.b));
    const wt = a => toPounds(sum(a.map(expectedGrams)));
    const val = a => sum(a.map(expectedValue));
    const fcs = unique(finished.map(b => b.cycle)).sort((x, y) => y - x);
    const fc = +(state.fc || lastFull);
    const fin = ROOM_ORDER.flatMap(r => byRow(batchesIn(r, fc)).filter(b => b.y));
    const pend = batches.filter(b => b.cycle === fc && !b.y).length;
    const cmp = fin.filter(b => b.tg);
    const fv = sum(fin.map(actualValue));
    const B1 = x => h('b', {}, x);
    const tile = (a, v, c, g) =>
      h(
        'div',
        { class: 'card tile' },
        h(
          'div',
          {},
          h('div', { class: 'sub' }, a),
          h('div', { class: 'v' }, v),
          h('div', { class: 'sub' }, c),
        ),
        growing() && g ? g() : null,
      );
    return [
      h(
        'div',
        {},
        h('h1', {}, withHelp('Financial overview', 'p-financials')),
        h('p', { class: 'sub' }, 'Expected and finished values are at internal prices.'),
      ),
      h(
        'div',
        { class: 'tiles', style: 'grid-template-columns:repeat(auto-fit,minmax(220px,1fr))' },
        tile(
          `Revenue, ${short} ${YEAR}`,
          dollars(ytd),
          ly ? h('span', {}, changeLabel(ytd / ly - 1), ` on the same months of ${LAST_YEAR}`) : '',
          yearDial,
        ),
        tile(
          `${MONTH_NAMES[+thisMonth.slice(5) - 1]} so far`,
          cur ? dollars(cur) : 'None yet',
          cur ? `Through ${showDate(TODAY)}` : 'No sales lines entered',
          monthDial,
        ),
        tile('Growing now', dollars(val(gl)), `${number(wt(gl))} lb expected, flower and popcorn`, () =>
          minis(
            rooms.filter(x => !x.empty).map(x => [`Flower ${x.r}`, val(x.g)]),
            dollars,
          ),
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', {}, withHelp('What\u2019s growing now', 'projected')),
        h(
          'p',
          { class: 'sub', style: 'margin-bottom:8px' },
          `Rooms in the order they are cut. Value includes trim.${no ? ` Totals are ${no}.` : ''}`,
        ),
        table(
          ['Room', 'Cycle', 'Strain', 'Cut date', numeric('Expected (lb)'), numeric('Expected value')],
          [
            ...grow.map(({ b, empty }) => ({
              go: () => batchDialog(b),
              cells: [
                `Flower ${b.room}`,
                `${b.cycle}${empty ? `, loads ${showDate(b.start)}` : ''}`,
                strainLabel(b.strain),
                showDate(b.cut),
                b.tg ? number(toPounds(expectedGrams(b))) : 'No target',
                b.tg ? dollars(expectedValue(b)) : '',
              ],
            })),
            [
              B1(gl.length < grow.length ? 'Total, loaded rooms' : 'Total'),
              '',
              '',
              '',
              B1(number(wt(gl))),
              B1(dollars(val(gl))),
            ],
          ],
        ),
      ),
      (a =>
        h(
          'section',
          { class: 'card' },
          h('h2', {}, withHelp('In processing', 'processing')),
          h(
            'p',
            { class: 'sub', style: 'margin-bottom:8px' },
            `Likely value of cut batches, from their weights. The range is there because the split between flower and trim is not known until trimming is done.${a.some(x => !x.e) ? ` ${a.filter(x => !x.e).length} of ${a.length} batches are not weighed yet and are left out of the total.` : ''}`,
          ),
          a.length
            ? table(
                ['Room', 'Cycle', 'Strain', 'Stage', numeric('Total (lb)'), numeric('Likely value')],
                [
                  ...a.map(({ b, e }) => ({
                    go: () => batchDialog(b),
                    cells: [
                      `Flower ${b.room}`,
                      b.cycle,
                      strainLabel(b.strain),
                      b.status,
                      e ? number(toPounds(e.total)) : '',
                      e
                        ? dollarRange(worth(e.fLo, e.total - e.fLo), worth(e.fHi, e.total - e.fHi))
                        : h('span', { class: 'sub' }, 'Not weighed yet'),
                    ],
                  })),
                  ...(a.some(x => x.e)
                    ? [
                        [
                          B1('Total'),
                          '',
                          '',
                          '',
                          B1(number(toPounds(sum(a.filter(x => x.e).map(x => x.e.total))))),
                          B1(
                            dollarRange(
                              sum(a.filter(x => x.e).map(({ e }) => worth(e.fLo, e.total - e.fLo))),
                              sum(a.filter(x => x.e).map(({ e }) => worth(e.fHi, e.total - e.fHi))),
                            ),
                          ),
                        ],
                      ]
                    : []),
                ],
              )
            : h('p', { class: 'sub' }, 'Nothing is being processed.'),
          a.some(x => x.e)
            ? h(
                'p',
                { class: 'sub', style: 'margin-top:8px' },
                'The total range is what it would be if every batch came in low, or every batch high. The real figure is usually nearer the middle.',
              )
            : null,
        ))(IN_PROCESS.map(b => ({ b, e: estimateFor(b) }))),
      h(
        'section',
        { class: 'card' },
        h(
          'div',
          { class: 'head', style: 'margin-bottom:8px' },
          h(
            'div',
            {},
            h('h2', {}, withHelp('Finished batches', 'value')),
            h(
              'p',
              { class: 'sub' },
              `What each packaged batch was worth, against its projection.${pend ? ` ${pend} batch${pend > 1 ? 'es are' : ' is'} not finished yet.` : ''}`,
            ),
          ),
          h(
            'div',
            { class: 'filters' },
            selectField(
              'Cycle',
              'fc',
              fcs.map(x => [x, 'Cycle ' + x]),
              String(lastFull),
            ),
          ),
        ),
        table(
          [
            'Room',
            'Strain',
            numeric('Flower and popcorn (lb)'),
            numeric('Trim (lb)'),
            numeric('Value'),
            numeric('Projected value'),
            numeric('Against projection'),
          ],
          [
            ...fin.map(b => ({
              go: () => batchDialog(b),
              cells: [
                `Flower ${b.room}`,
                strainLabel(b.strain),
                number(toPounds(b.f + b.p)),
                number(toPounds(b.t)),
                dollars(actualValue(b)),
                b.tg ? dollars(expectedValue(b)) : 'No target',
                b.tg ? changeLabel(actualValue(b) / expectedValue(b) - 1) : '',
              ],
            })),
            [
              B1('Total'),
              '',
              B1(number(toPounds(sum(fin.map(b => b.f + b.p))))),
              B1(number(toPounds(sum(fin.map(b => b.t))))),
              B1(dollars(fv)),
              cmp.length ? B1(dollars(val(cmp))) : '',
              cmp.length ? changeLabel(sum(cmp.map(actualValue)) / val(cmp) - 1) : '',
            ],
          ],
        ),
        cmp.length && cmp.length < fin.length
          ? h(
              'p',
              { class: 'sub', style: 'margin-top:8px' },
              'The projected total and its comparison leave out batches with no target, as Projections does.',
            )
          : null,
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', {}, withHelp('Records to fix', 'bybatch')),
        h(
          'p',
          { class: 'sub', style: 'margin-top:4px' },
          nb
            ? `${number(nb)} of ${number(sum(SALES.map(x => x.n)))} sales lines in the Sales Report have no batch number.`
            : 'Every sales line has a batch number.',
        ),
      ),
    ];
  },
};
