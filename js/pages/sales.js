import { TODAY } from '../clock.js';
import { colorOf } from '../data/strains.js';
import { minis, monthDial, yearDial } from '../greenhouse/instruments.js';
import { h } from '../lib/dom.js';
import {
  MONTHS,
  MONTH_NAMES,
  dollars,
  dollarsShort,
  monthName,
  number,
  percent,
  showDate,
  signedPercent,
  sum,
  toPounds,
  unique,
} from '../lib/format.js';
import {
  LAST_YEAR,
  TYPES,
  YEAR,
  fullMonths,
  linesWithoutBatch,
  monthSpan,
  revenueIn,
  revenueOver,
  salesIn,
  thisMonth,
  yearBefore,
  yearMonths,
} from '../model/sales.js';
import { state } from '../router.js';
import { SETTINGS } from '../settings.js';
import { bars, chartCard, columns } from '../ui/charts.js';
import { selectField } from '../ui/fields.js';
import { withHelp } from '../ui/help.js';
import { changeLabel } from '../ui/labels.js';
import { growing } from '../ui/look.js';
import { numeric, table } from '../ui/table.js';
import { hoverable } from '../ui/tooltip.js';

export const salesPage = {
  title: 'Sales',
  draw: () => {
    const per = state.period || 'ytd';
    const ms = per === 'ytd' ? yearMonths : per === 'q' ? fullMonths.slice(-3) : fullMonths.slice(-1);
    const by = state.by || 'strain';
    const L = salesIn(ms);
    const tot = sum(L.map(x => x.rev));
    const By = { strain: 'Strain', room: 'Room', cycle: 'Cycle' }[by];
    const ytd = revenueOver(yearMonths);
    const ly = revenueOver(yearBefore(yearMonths));
    const cur = revenueIn(thisMonth);
    const g = TYPES.map(k => {
      const a = L.filter(x => x.type === k);
      return { k, g: sum(a.map(x => x.g)), v: sum(a.map(x => x.rev)) };
    });
    const retail = sum(g.map(x => (x.g / SETTINGS.retail[x.k][1]) * SETTINGS.retail[x.k][0]));
    const cl = growing() ? ['#3b9a68', '#c9591f', '#7a6be0'] : ['var(--s1)', '#c04f12', '#00806a'];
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
    const key = x =>
      by === 'strain' ? x.strain : x[by] ? (by === 'room' ? 'Flower ' : 'Cycle ') + x[by] : 'No batch number';
    const rows = unique(L.map(key))
      .map(n => ({
        n,
        vn: 'Revenue',
        color: by === 'strain' ? colorOf(n) : null,
        v: sum(L.filter(x => key(x) === n).map(x => x.rev)),
      }))
      .sort(
        by === 'strain' ? (a, b) => b.v - a.v : (a, b) => a.n.localeCompare(b.n, 'en', { numeric: true }),
      );
    const name = monthSpan(ms);
    const miss = linesWithoutBatch(L);
    const none = by !== 'strain' && miss === sum(L.map(x => x.n));
    const yr = [...Array(12).keys()].map(i => String(i + 1).padStart(2, '0'));
    const short =
      yearMonths.length > 1
        ? `${MONTHS[+yearMonths[0].slice(5) - 1]} to ${MONTHS[+yearMonths.at(-1).slice(5) - 1]}`
        : MONTHS[+yearMonths[0].slice(5) - 1];
    return [
      h('h1', {}, withHelp('Sales and revenue', 'p-sales')),
      h(
        'div',
        { class: 'tiles' },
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
        tile(
          'Average month',
          dollars(ytd / yearMonths.length),
          `${yearMonths.length} month${yearMonths.length > 1 ? 's' : ''} with sales`,
          () =>
            minis(
              yearMonths.map(m => [monthName(m), revenueIn(m) || 0]),
              dollars,
            ),
        ),
        tile(
          `Weight sold, ${short}`,
          number(toPounds(sum(salesIn(yearMonths).map(x => x.g)))) + ' lb',
          'Flower, popcorn and trim',
          () =>
            minis(
              yearMonths.map(m => [monthName(m), toPounds(sum(salesIn([m]).map(x => x.g)))]),
              v => number(v) + ' lb',
            ),
        ),
      ),
      chartCard(
        withHelp('Revenue by month', 'revenue'),
        'Internal prices.',
        columns(
          MONTHS,
          [
            { name: LAST_YEAR, v: yr.map(m => revenueIn(`${LAST_YEAR}-${m}`)), color: 'var(--muted)' },
            { name: YEAR, v: yr.map(m => revenueIn(`${YEAR}-${m}`)), color: 'var(--s1)' },
          ],
          dollars,
          v => (v ? dollarsShort(v) : '$0'),
        ),
        {
          legend: [
            [LAST_YEAR, 'var(--muted)'],
            [YEAR, 'var(--s1)'],
          ],
          head: ['Month', numeric(LAST_YEAR), numeric(YEAR), numeric('Change')],
          rows: yr.map((m, i) => {
            const a = revenueIn(`${LAST_YEAR}-${m}`);
            const b = revenueIn(`${YEAR}-${m}`);
            return [
              MONTHS[i],
              a == null ? '' : dollars(a),
              b == null ? '' : dollars(b),
              `${YEAR}-${m}` >= thisMonth
                ? b == null
                  ? ''
                  : 'In progress'
                : a && b
                  ? signedPercent(b / a - 1)
                  : '',
            ];
          }),
        },
      ),
      h(
        'div',
        { class: 'filters' },
        selectField(
          'Period',
          'period',
          [
            ['ytd', 'Year to date'],
            ['q', 'Last 3 full months'],
            ['m', 'Last full month'],
          ],
          'ytd',
        ),
        selectField(
          'Break down by',
          'by',
          [
            ['strain', 'Strain'],
            ['room', 'Room'],
            ['cycle', 'Cycle'],
          ],
          'strain',
        ),
      ),
      h(
        'div',
        { class: 'grid2' },
        none
          ? h(
              'section',
              { class: 'card' },
              h('h2', {}, withHelp(`Revenue by ${by}`, 'bybatch')),
              h(
                'p',
                { class: 'sub', style: 'margin-top:8px' },
                `None of the ${number(miss)} sales lines for ${name} has a batch number yet. This chart fills in as harvest and plant batch numbers are added to the Sales Report.`,
              ),
            )
          : chartCard(
              withHelp(`Revenue by ${by}`, 'bybatch'),
              name + (by !== 'strain' && miss ? `. ${number(miss)} sales lines have no batch number.` : ''),
              bars(rows, dollars),
              {
                head: [By, numeric('Revenue'), numeric('Share')],
                rows: rows.map(r => [r.n, dollars(r.v), percent(r.v / tot, 1)]),
              },
            ),
        h(
          'div',
          { style: 'display:flex;flex-direction:column;gap:20px' },
          h(
            'section',
            { class: 'card' },
            h('h2', {}, 'Revenue by product'),
            h('p', { class: 'sub' }, name),
            h(
              'div',
              { class: 'seg' },
              g.map((x, i) => {
                const p = x.v / tot;
                return h(
                  'div',
                  {
                    style: `flex:${p} 0 0;background:${cl[i]}`,
                    ...hoverable(x.k, [
                      ['Revenue', dollars(x.v), cl[i]],
                      ['Share', percent(p)],
                    ]),
                  },
                  p > 0.09 ? percent(p) : '\u00A0',
                );
              }),
            ),
            h(
              'div',
              { class: 'legend' },
              g.map((x, i) => h('span', {}, h('i', { class: 'sw', style: `background:${cl[i]}` }), x.k)),
            ),
            h(
              'div',
              { style: 'margin-top:12px' },
              table(
                ['Product', numeric('Weight (lb)'), numeric('Average price per g'), numeric('Revenue')],
                [
                  ...g.map(x => [
                    x.k,
                    number(toPounds(x.g)),
                    x.g ? '$' + number(x.v / x.g, 2) : '',
                    dollars(x.v),
                  ]),
                  ['Total', number(toPounds(sum(g.map(x => x.g)))), '', dollars(tot)],
                ],
              ),
            ),
          ),
          h(
            'section',
            { class: 'card' },
            h('h2', {}, withHelp('Estimated retail value', 'retail')),
            h('div', { style: 'font-size:24px;font-weight:600;margin:4px 0' }, dollars(retail)),
            h(
              'p',
              { class: 'sub' },
              `What this product might sell for in stores, ${name}. This is not revenue.`,
            ),
          ),
        ),
      ),
    ];
  },
};
