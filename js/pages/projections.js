import { h } from '../lib/dom.js';
import {
  addDays,
  addMonths,
  dollars,
  dollarsShort,
  monthName,
  number,
  showDate,
  signedPercent,
  sum,
  toPounds,
} from '../lib/format.js';
import { batches, batchesIn, expectedGrams, expectedValue, noTarget } from '../model/batches.js';
import { chartCycles, currentCycle, cycleTotals, openCycles, partlyFinishedNote } from '../model/cycles.js';
import { estimateFor } from '../model/estimates.js';
import { forecastTest, salesForecast } from '../model/forecast.js';
import { PLAN_CYCLES, isDraft, planBatch, roomPlan, withSizes } from '../model/plans.js';
import { thisMonth } from '../model/sales.js';
import { state } from '../router.js';
import { ROOM_ORDER, SETTINGS } from '../settings.js';
import { chartCard, columns } from '../ui/charts.js';
import { batchDialog } from '../ui/details.js';
import { selectField } from '../ui/fields.js';
import { withHelp } from '../ui/help.js';
import { strainLabel } from '../ui/labels.js';
import { numeric, table } from '../ui/table.js';

export const leftOut = T => {
  const a = T.filter(x => x.x.length);
  return a.length
    ? h(
        'p',
        { class: 'sub' },
        `Left out of the bars because the strain had no recent A or B batch to set a target: ${a.map(x => `${x.x.join(' and ')} (Cycle ${x.c})`).join(', ')}.`,
      )
    : null;
};

export const projectionsPage = {
  title: 'Projections',
  draw: () => {
    const T = chartCycles.map(cycleTotals);
    const c = +(state.pc || currentCycle());
    const a = ROOM_ORDER.flatMap(r => batchesIn(r, c));
    const tc = cycleTotals(c);
    const F = salesForecast();
    const fm = [1, 2, 3, 4, 5].map(n => addMonths(thisMonth, n));
    const fx = noTarget(
      batches.filter(
        b => !estimateFor(b) && SETTINGS.sellDays.some(n => fm.includes(addDays(b.cut, n).slice(0, 7))),
      ),
    );
    return [
      h('h1', {}, withHelp('Projections', 'p-projections')),
      chartCard(
        withHelp('Projected and actual value by cycle', 'projected'),
        `Packaged product at internal prices. Projected uses the target each strain had going into that cycle. Estimated uses the weights of cut batches, once the whole cycle is weighed.${partlyFinishedNote(T)}`,
        columns(
          T.map(x => 'C' + x.c),
          [
            { name: 'Projected', v: T.map(x => x.p), color: 'var(--muted)' },
            { name: 'Estimated', v: T.map(x => x.e), color: 'var(--s3)' },
            { name: 'Actual', v: T.map(x => x.r), color: 'var(--s1)' },
          ],
          dollars,
          v => (v ? dollarsShort(v) : '$0'),
        ),
        {
          legend: [
            ['Projected', 'var(--muted)'],
            ['Estimated from weight', 'var(--s3)'],
            ['Actual', 'var(--s1)'],
          ],
          head: [
            'Cycle',
            numeric('Projected (lb)'),
            numeric('Actual (lb)'),
            numeric('Projected value'),
            numeric('Estimated value'),
            numeric('Actual value'),
            'Result',
            'Left out, no target',
          ],
          rows: T.map(x => [
            x.c,
            number(x.lbp),
            x.r ? number(x.lbr) : '',
            dollars(x.p),
            x.e ? dollars(x.e) : '',
            x.r ? dollars(x.r) : '',
            x.full
              ? signedPercent(x.r / x.p - 1) + ' against projection'
              : x.n
                ? `${x.n} of ${x.k} batches finished`
                : 'Not finished yet',
            x.x.join(', '),
          ]),
        },
      ),
      leftOut(T),
      h(
        'div',
        { class: 'filters' },
        selectField(
          'Cycle',
          'pc',
          openCycles.map(x => [x, 'Cycle ' + x]),
          String(c),
        ),
      ),
      h(
        'div',
        { class: 'grid2' },
        h(
          'section',
          { class: 'card' },
          h('h2', {}, `Cycle ${c} by batch`),
          h(
            'p',
            { class: 'sub', style: 'margin-bottom:8px' },
            `Expected ${number(tc.lbp)} lb of flower and popcorn, worth ${dollars(tc.p)} with trim${tc.x.length ? `, without ${tc.x.join(' and ')}` : ''}.`,
          ),
          table(
            ['Room', 'Strain', 'Cut date', 'Status', numeric('Expected (lb)'), numeric('Value')],
            a.map(b => ({
              go: () => batchDialog(b),
              cells: [
                `Flower ${b.room}`,
                strainLabel(b.strain),
                showDate(b.cut),
                b.status,
                b.tg ? number(toPounds(expectedGrams(b))) : 'No target',
                b.tg ? dollars(expectedValue(b)) : '',
              ],
            })),
          ),
        ),
        chartCard(
          withHelp('Monthly sales forecast', 'forecast'),
          `Uses the estimated weight of cut batches and the target for the rest. Assumes half of each batch is invoiced about ${SETTINGS.sellDays[0]} days after the cut and half about ${SETTINGS.sellDays[1]} days after. ${forecastTest()}${fx.length ? ` Leaves out ${fx.join(' and ')}, which ${fx.length > 1 ? 'have' : 'has'} no target.` : ''}`,
          columns(
            fm.map(m => monthName(m)),
            [{ name: 'Forecast', v: fm.map(m => F[m] || 0), color: 'var(--s1)' }],
            dollars,
            v => (v ? dollarsShort(v) : '$0'),
            300,
          ),
          {
            badge: 'Estimate',
            head: ['Month', numeric('Forecast')],
            rows: fm.map(m => [monthName(m), dollars(F[m] || 0)]),
          },
        ),
      ),
      ...PLAN_CYCLES.open
        .filter(k => ROOM_ORDER.some(r => isDraft(r, k)))
        .map(k => {
          const a = ROOM_ORDER.filter(r => isDraft(r, k)).flatMap(r =>
            withSizes(r, roomPlan(r, k).list).map(x => planBatch(x, r, k)),
          );
          return h(
            'section',
            { class: 'card' },
            h('h2', {}, `Cycle ${k} draft plan`),
            h(
              'p',
              { class: 'sub', style: 'margin-bottom:8px' },
              `Rooms saved on the Planner page, at internal prices with trim.${noTarget(a).length ? ` Totals are without ${noTarget(a).join(' and ')}, which had no recent A or B batch to set a target.` : ''}`,
            ),
            table(
              ['Room', 'Strain', numeric('Rows'), numeric('Expected (lb)'), numeric('Value')],
              [
                ...a.map(b => [
                  `Flower ${b.room}`,
                  strainLabel(b.strain),
                  b.rows,
                  b.tg ? number(toPounds(expectedGrams(b))) : 'No target',
                  b.tg ? dollars(expectedValue(b)) : '',
                ]),
                [
                  h('b', {}, 'Total'),
                  '',
                  h('b', {}, sum(a.map(b => b.rows))),
                  h('b', {}, number(toPounds(sum(a.map(expectedGrams))))),
                  h('b', {}, dollars(sum(a.map(expectedValue)))),
                ],
              ],
            ),
          );
        }),
    ];
  },
};
