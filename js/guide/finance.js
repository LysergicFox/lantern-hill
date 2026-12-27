import { dollars, number, percent, sum } from '../lib/format.js';
import { actualValue, batches, expectedGrams, expectedValue } from '../model/batches.js';
import { forecastTest } from '../model/forecast.js';
import { LAST_YEAR, SALES, linesWithoutBatch } from '../model/sales.js';
import { SETTINGS } from '../settings.js';
import { E, b, calc, ex, go, n1, newest, nm, ol, p, trust, ul } from './parts.js';

/* "How it's calculated" under Financials: everything about money */
const P2 = SETTINGS.price;
const RT = SETTINGS.retail;
const m2 = x => '$' + number(x, 2);
export const finguide = [
  {
    g: 'What the numbers mean',
    id: 'value',
    t: 'Value at internal prices',
    b: () => {
      const x = E();
      return [
        p(
          'What packaged product is worth at the prices used inside the company. It is not what stores charge, and not what has been sold.',
        ),
        calc(`Value = flower and popcorn × ${m2(P2.Flower)} per gram + trim × ${m2(P2.Trim)} per gram`),
        ex(
          `Example: ${nm(x)}`,
          p(
            `${number(x.f + x.p)} g × ${m2(P2.Flower)} + ${number(x.t)} g × ${m2(P2.Trim)} = `,
            b(dollars(actualValue(x))),
            '.',
          ),
        ),
        trust(
          p(
            'The weights are the packaged totals. The prices are fixed numbers in the dashboard: if the internal prices change, they have to be changed here too. Every cycle is valued at today’s prices, also older ones.',
          ),
        ),
      ];
    },
  },
  {
    g: 'What the numbers mean',
    id: 'projected',
    t: 'Projected, estimated and actual value',
    b: () => {
      const x = newest(batches.filter(y => y.tg && y.sqft && y.status === 'Growing')) || E();
      const g = expectedGrams(x);
      const t = (g * x.tgTrim) / (1 - x.tgTrim);
      return [
        ul([
          [
            b('Projected'),
            ': what a batch is worth if it hits its target. It uses the target the strain had going into that cycle, plus the trim such batches usually give.',
          ],
          [
            b('Estimated'),
            ': from the real weight of cut batches. It appears once every batch in the cycle is weighed.',
          ],
          [b('Actual'), ': from the packaged weight of finished batches.'],
        ]),
        ex(
          `Example: ${nm(x)}, projected`,
          p(
            `${n1(x.sqft)} sq ft × ${n1(x.tg)} g = ${number(g)} g of flower and popcorn. Trim is usually ${percent(x.tgTrim)} of the total, which adds ${number(t)} g. At internal prices that is `,
            b(dollars(expectedValue(x))),
            '.',
          ),
        ),
        trust(
          p(
            'A projection is only as good as the target behind it. See ',
            go('guide/target', 'Target yield'),
            ' and ',
            go('guide/expected', 'Expected yield'),
            '. Batches with no target are left out, and the page names them.',
          ),
        ),
      ];
    },
  },
  {
    g: 'What the numbers mean',
    id: 'processing',
    t: 'Likely value in processing',
    b: () => [
      p(
        'Cut batches that are not finished, valued from their estimated weight. The low end assumes more trim, the high end more flower. The total range is what it would be if every batch came in low, or every batch high, so the real figure is usually nearer the middle.',
      ),
      p('How the weights are estimated: ', go('guide/estimate', 'Estimated weight after the cut'), '.'),
    ],
  },
  {
    g: 'What the numbers mean',
    id: 'revenue',
    t: 'Revenue',
    b: () => [
      p('What was invoiced, from the Sales Report.'),
      calc('Revenue = grams × price, added up over every sales line'),
      ul([
        'Samples given away are left out.',
        'If a line’s own revenue figure differs from grams × price, grams × price is used and the line is listed under Status.',
        `Comparisons with ${LAST_YEAR} use the same full months. The month in progress is shown apart.`,
      ]),
      trust(
        p(
          `It is as complete as the Sales Report. If that file cannot be read, the last good numbers stay and a note gives their date.`,
        ),
      ),
    ],
  },
  {
    g: 'What the numbers mean',
    id: 'bybatch',
    t: 'Revenue by strain, room and cycle',
    b: () => {
      const n = sum(SALES.map(x => x.n));
      const miss = linesWithoutBatch(SALES);
      return [
        p(
          'Strain comes from the sales line itself. Room and cycle need a batch number on the line, which is matched to the batch list.',
        ),
        trust(
          p(
            miss
              ? `${number(miss)} of ${number(n)} sales lines (${percent(miss / n, 1)}) have no matching batch, so they show as “No batch number” by room and by cycle.`
              : 'Every sales line is matched to a batch.',
          ),
        ),
      ];
    },
  },
  {
    g: 'What the numbers mean',
    id: 'forecast',
    t: 'Monthly sales forecast',
    b: () => [
      p('When the product now growing and in processing is likely to be invoiced.'),
      ul([
        `Half of each batch is counted about ${SETTINGS.sellDays[0]} days after the cut, and half about ${SETTINGS.sellDays[1]} days after.`,
        'Finished batches use their real value, cut batches their estimated weight, and the rest their target.',
      ]),
      trust(
        p(forecastTest()),
        p('Good for the total over several months. Do not promise a single month from it.'),
      ),
    ],
  },
  {
    g: 'What the numbers mean',
    id: 'retail',
    t: 'Estimated retail value',
    b: () => [
      p('A rough idea of what sold product might bring in stores. It is not Lantern Hill’s revenue.'),
      calc(
        `Flower ${dollars(RT.Flower[0])} per ${RT.Flower[1]} g + popcorn ${dollars(RT.Popcorn[0])} per ${RT.Popcorn[1]} g + trim ${dollars(RT.Trim[0])} per ${Math.abs(RT.Trim[1] - 453.592) < 0.1 ? 'pound' : RT.Trim[1] + ' g'}`,
      ),
      trust(
        p(
          'These store prices are assumptions, not data. Taxes, discounts and unsold product are not considered.',
        ),
      ),
    ],
  },
  {
    g: 'Using each page',
    id: 'p-financials',
    t: 'Overview',
    b: () => [
      p(
        'The short version: revenue this year, the value of what is growing, what is in processing, and what finished batches were worth against their projection.',
      ),
    ],
  },
  {
    g: 'Using each page',
    id: 'p-sales',
    t: 'Sales',
    b: () => [p('What has been sold. Pick a period, and break it down by strain, room or cycle.')],
  },
  {
    g: 'Using each page',
    id: 'p-projections',
    t: 'Projections',
    b: () => [
      p(
        'What each cycle should be worth, against what it turned out to be, and the sales forecast. Draft plans from the Planner are valued at the bottom.',
      ),
    ],
  },
  {
    g: 'Using each page',
    id: 'p-monthly',
    t: 'Monthly report',
    b: () => [
      p('A one-page report for a full month.'),
      ol([
        'Pick the month and check the numbers.',
        'Type your comments. They are lost when the page closes.',
        'Click “Print or save PDF”.',
      ]),
    ],
  },
];
