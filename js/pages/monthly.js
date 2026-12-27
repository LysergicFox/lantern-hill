import { TODAY } from '../clock.js';
import { h } from '../lib/dom.js';
import {
  MONTH_NAMES,
  addMonths,
  dollars,
  monthName,
  number,
  percent,
  showDate,
  sum,
  toPounds,
  unique,
} from '../lib/format.js';
import { batches, expectedGrams, expectedValue, finished, gradeText, noTarget } from '../model/batches.js';
import { TYPES, fullMonths, revenueIn, revenueOver, salesIn, yearBefore } from '../model/sales.js';
import { state } from '../router.js';
import { selectField } from '../ui/fields.js';
import { withHelp } from '../ui/help.js';
import { changeLabel, targetLabel } from '../ui/labels.js';
import { numeric, table } from '../ui/table.js';

export const monthlyPage = {
  title: 'Monthly report',
  draw: () => {
    const m = state.month || fullMonths.at(-1);
    const L = salesIn([m]);
    const r = revenueIn(m);
    const pm = addMonths(m, -1);
    const prev = revenueIn(pm);
    const ys = fullMonths.filter(x => x <= m && x.slice(0, 4) === m.slice(0, 4));
    const ytd = revenueOver(ys);
    const ly = revenueOver(yearBefore(ys));
    const g = TYPES.map(k => {
      const a = L.filter(x => x.type === k);
      return [k, sum(a.map(x => x.g)), sum(a.map(x => x.rev))];
    });
    const nm = addMonths(m, 1);
    const cut = batches.filter(b => b.cut.startsWith(m) && b.cut < TODAY);
    const fin = finished.filter(b => b.trimDone?.startsWith(m));
    const next = batches.filter(b => b.cut.startsWith(nm));
    const tile = (a, v, c) =>
      h(
        'div',
        { class: 'tile' },
        h('div', { class: 'sub' }, a),
        h('div', { class: 'v' }, v),
        h('div', { class: 'sub' }, c),
      );
    const byRoom = a =>
      unique(a.map(b => b.room + '|' + b.cycle))
        .map(k => {
          const [x, c] = k.split('|');
          return a.filter(b => b.room === +x && b.cycle === +c);
        })
        .sort((a, b) => (a[0].cut < b[0].cut ? -1 : 1));
    const nt = noTarget(next);
    return [
      h(
        'div',
        { class: 'head noprint' },
        h(
          'div',
          {},
          h('h1', {}, withHelp('Monthly report', 'p-monthly')),
          h(
            'p',
            { class: 'sub' },
            'Check the numbers, add comments, then print or save as PDF. Comments are lost when the page closes.',
          ),
        ),
        h(
          'div',
          { class: 'filters' },
          selectField(
            'Month',
            'month',
            fullMonths
              .slice(-12)
              .reverse()
              .map(x => [x, monthName(x, 1)]),
            fullMonths.at(-1),
          ),
          h('button', { class: 'btn main', onclick: () => print() }, 'Print or save PDF'),
        ),
      ),
      h(
        'article',
        { class: 'sheet' },
        h(
          'div',
          {},
          h('h1', {}, `Lantern Hill monthly report: ${monthName(m, 1)}`),
          h(
            'p',
            { class: 'sub' },
            `Fictional demo data. Prepared ${MONTH_NAMES[+TODAY.slice(5, 7) - 1]} ${+TODAY.slice(8)}, ${TODAY.slice(0, 4)}`,
          ),
        ),
        h(
          'div',
          { class: 'tiles' },
          tile(
            'Revenue',
            dollars(r),
            prev ? h('span', {}, changeLabel(r / prev - 1), ` on ${MONTH_NAMES[+pm.slice(5) - 1]}`) : '',
          ),
          tile(
            'Year to date',
            dollars(ytd),
            ly ? h('span', {}, changeLabel(ytd / ly - 1), ` on ${m.slice(0, 4) - 1}`) : '',
          ),
          tile('Weight sold', number(toPounds(sum(g.map(x => x[1])))) + ' lb', 'All products'),
          tile('Batches finished', fin.length, 'Trimmed and packaged'),
        ),
        h(
          'section',
          {},
          h('h2', {}, 'Sales'),
          table(
            ['Product', numeric('Weight (lb)'), numeric('Revenue'), numeric('Share')],
            g.map(([k, w, v]) => [k, number(toPounds(w)), dollars(v), percent(v / r)]),
          ),
        ),
        h(
          'section',
          {},
          h('h2', {}, 'Batches finished'),
          fin.length
            ? table(
                [
                  'Strain',
                  'Room',
                  'Cycle',
                  numeric('Yield (g/sq ft)'),
                  'Against target',
                  numeric('THC'),
                  'Grade',
                ],
                fin.map(b => [
                  b.strain,
                  `Flower ${b.room}`,
                  b.cycle,
                  number(b.y, 1),
                  targetLabel(b.dev),
                  number(b.thc, 1) + '%',
                  gradeText(b),
                ]),
              )
            : h('p', { class: 'sub' }, 'No batches were finished this month.'),
        ),
        h(
          'section',
          {},
          h('h2', {}, 'Rooms cut'),
          cut.length
            ? table(
                ['Room', 'Cycle', 'Cut date', 'Strains', numeric('Plants')],
                byRoom(cut).map(a => [
                  `Flower ${a[0].room}`,
                  a[0].cycle,
                  showDate(a[0].cut),
                  a.map(b => b.strain).join(', '),
                  number(sum(a.map(b => b.plants || 0))),
                ]),
              )
            : h('p', { class: 'sub' }, 'No rooms were cut this month.'),
        ),
        h(
          'section',
          {},
          h('h2', {}, 'Coming next month'),
          next.length
            ? table(
                ['Room', 'Cycle', 'Cut date', numeric('Expected (lb)'), numeric('Expected value')],
                byRoom(next).map(a => [
                  `Flower ${a[0].room}`,
                  a[0].cycle,
                  showDate(a[0].cut),
                  number(toPounds(sum(a.map(expectedGrams)))),
                  dollars(sum(a.map(expectedValue))),
                ]),
              )
            : h('p', { class: 'sub' }, 'No rooms are planned to be cut.'),
          nt.length
            ? h(
                'p',
                { class: 'sub', style: 'margin-top:6px' },
                `Expected figures leave out ${nt.join(' and ')}, which had no target.`,
              )
            : null,
        ),
        h(
          'section',
          {},
          h('h2', { style: 'margin-bottom:8px' }, 'Comments'),
          h(
            'textarea',
            {
              'aria-label': 'Comments',
              placeholder: 'Add comments here',
              oninput: e => {
                state.note = e.target.value;
                e.target.style.height = 'auto';
                e.target.style.height = e.target.scrollHeight + 'px';
              },
            },
            state.note || '',
          ),
        ),
      ),
    ];
  },
};
