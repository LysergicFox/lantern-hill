import { TODAY } from '../clock.js';
import { h } from '../lib/dom.js';
import { addDays, daysBetween, showDate, unique } from '../lib/format.js';
import { MOMS, MOM_TASKS, isRoom, momFor } from '../model/moms.js';
import { strainNames, strainsPlanned } from '../model/plans.js';
import { dryEnd, schedule, upcoming, when } from '../model/schedule.js';
import { render, state } from '../router.js';
import { chartCard } from '../ui/charts.js';
import { selectField } from '../ui/fields.js';
import { withHelp } from '../ui/help.js';
import { growing } from '../ui/look.js';
import { cycleColor, scheduleChart } from '../ui/scheduleChart.js';
import { table } from '../ui/table.js';

const momStrains = m => {
  if (!isRoom(m.g)) return '';
  const a = strainsPlanned(+m.g, m.c);
  const b = strainsPlanned(+m.g, m.c - 1);
  return a.length
    ? strainNames(+m.g, m.c)
    : h(
        'span',
        {},
        h('span', { class: m.cut < addDays(TODAY, 28) ? 'down' : 'sub' }, 'Not planned yet'),
        b.length ? h('span', { class: 'sub' }, ` (Cycle ${m.c - 1}: ${b.join(', ')})`) : null,
      );
};

export const schedulePage = {
  title: 'Schedule',
  draw: () => {
    const view = state.sv || 'room';
    const from = addDays(TODAY, -14);
    const to = addDays(TODAY, +(state.span || 91));
    const shown = schedule
      .filter(x => dryEnd(x) > from && (x.clone || x.start) < to)
      .sort((a, b) => (a.start < b.start ? -1 : 1));
    const moms = MOMS.filter(m => m.end > from && m.cut < to);
    const cuts = MOMS.filter(m => m.cut >= TODAY && m.cut < to);
    const mom = view === 'mom';
    const nextCut = cuts[0];
    const late = MOMS.filter(
      m => isRoom(m.g) && m.cut < addDays(TODAY, 28) && m.use > TODAY && !strainsPlanned(+m.g, m.c).length,
    );
    const cyc = mom
      ? unique(moms.filter(m => isRoom(m.g)).map(m => m.c)).sort((a, b) => a - b)
      : unique(shown.filter(x => view === 'stage' || (x.cut > from && x.start < to)).map(x => x.c)).sort(
          (a, b) => a - b,
        );
    const soon = upcoming(21);
    const tag = (txt, fill, line) =>
      h(
        'span',
        {
          style: `background:${fill};border:1px solid ${line};color:#fff;border-radius:4px;padding:0 6px;font-size:11px`,
        },
        txt,
      );
    const chart = mom
      ? chartCard(
          'Mom room rotation',
          `When to take cuts that replace the moms. Each bar runs from those cuts until the moms are used for flower clones or recut.${
            nextCut
              ? ` Next: ${showDate(nextCut.cut)}, ${cuts
                  .filter(m => m.cut === nextCut.cut)
                  .map(momFor)
                  .join(' and ')}.`
              : ''
          }`,
          scheduleChart(view, from, to, shown),
          {
            legend: [...cyc.map(c => [`For Cycle ${c}`, cycleColor(c)]), ['Archive and Trial bench', '#666']],
            head: [
              'Moms for',
              'Strains',
              'Mom cuts',
              'Transplant',
              'Toppings',
              'Final topping',
              'Flower clones',
            ],
            rows: moms.map(m => [
              momFor(m),
              momStrains(m),
              showDate(m.cut, 1),
              showDate(m.tp, 1),
              m.tops.map(d => showDate(d)).join(', '),
              showDate(m.fin, 1),
              showDate(m.use, 1),
            ]),
          },
        )
      : chartCard(
          view === 'room' ? 'By room' : 'By stage',
          view === 'room'
            ? 'Time in flower for each room. Bright bars are growing today, faded bars are past or planned.'
            : 'What is in veg, in flower and drying at the same time. Bright bars are happening today, faded bars are past or planned.',
          scheduleChart(view, from, to, shown),
          {
            legend: cyc.map(c => [`Cycle ${c}`, cycleColor(c)]),
            head: [
              'Room',
              'Cycle',
              'Strains',
              'Clones',
              'Transplant',
              'Flower start',
              'Cut date',
              'Takedown',
            ],
            rows: shown.map(b => [
              `Flower ${b.r}`,
              b.c,
              strainNames(b.r, b.c),
              showDate(b.clone, 1),
              showDate(b.transplant, 1),
              showDate(b.start, 1),
              showDate(b.cut, 1),
              showDate(b.takedown, 1),
            ]),
          },
        );
    if (mom && growing() && (state.span || 91) <= 182)
      chart
        .querySelector('.chart')
        .after(
          h(
            'div',
            { class: 'legend' },
            h('span', {}, 'T: transplant'),
            h('span', {}, '1 to 4: toppings'),
            h('span', {}, 'F: final topping'),
            h('span', {}, 'Under the dome: cuttings that are not transplanted yet'),
          ),
        );
    if (view === 'room')
      chart
        .querySelector('.chart')
        .after(
          (state.span || 91) <= 182
            ? h(
                'div',
                { class: 'legend' },
                h('span', {}, 'U1, U2: under-clean'),
                h('span', {}, 'D1, D2: defoliation'),
                h('span', {}, 'T: upper trellis'),
                h('span', {}, 'FC: final clean-up'),
                h('span', {}, tag('\u2713', '#0b7a1c', '#0b7a1c'), 'done'),
                h('span', {}, tag('!', '#b42b2c', '#b42b2c'), 'late'),
                h('span', {}, tag('46%', 'var(--card)', 'var(--accent)'), 'under way'),
                h('span', {}, 'Faded: date passed with nothing marked, or not needed'),
              )
            : h('p', { class: 'sub', style: 'margin-top:8px' }, 'Work tags are shown at 6 months or less.'),
        );
    return [
      h(
        'div',
        { class: 'head' },
        h(
          'div',
          {},
          h('h1', {}, withHelp('Cultivation schedule', 'p-schedule')),
          h(
            'p',
            { class: 'sub' },
            mom
              ? 'Planned dates from Mom Rotation.'
              : 'Planned dates from Room Schedule. Rooms are listed in the order they are loaded.',
          ),
        ),
        h(
          'div',
          { class: 'filters' },
          h(
            'div',
            { class: 'wtabs', role: 'group', 'aria-label': 'View' },
            [
              ['room', 'By room'],
              ['stage', 'By stage'],
              ['mom', 'Mom room'],
            ].map(([k, t]) =>
              h(
                'button',
                {
                  class: 'btn',
                  'data-k': 'sv' + k,
                  'aria-pressed': String(k === view),
                  onclick: () => {
                    state.sv = k;
                    render('sv' + k);
                  },
                },
                t,
              ),
            ),
          ),
          selectField(
            'Show ahead',
            'span',
            [
              ['91', '3 months'],
              ['182', '6 months'],
              ['365', '12 months'],
            ],
            '91',
          ),
        ),
      ),
      mom && !MOMS.length
        ? h(
            'section',
            { class: 'card' },
            h('p', { class: 'sub' }, 'No dates could be read from the Mom Rotation workbook. See Status.'),
          )
        : chart,
      ...(mom
        ? [
            h(
              'section',
              { class: 'card' },
              h('h2', {}, 'Mom cuts coming up'),
              late.length
                ? h(
                    'p',
                    { class: 'down', style: 'font-size:13px;margin-top:4px' },
                    `Strains are not planned yet, and mom cuts are due within 4 weeks or already past: ${late.map(m => `${momFor(m)} (${showDate(m.cut)})`).join('; ')}.`,
                  )
                : null,
              cuts.length
                ? table(
                    ['Mom cuts', 'Moms for', 'Strains', 'Transplant', 'Flower clones'],
                    cuts
                      .slice(0, 10)
                      .map(m => [
                        when(m.cut) === showDate(m.cut)
                          ? showDate(m.cut, 1)
                          : `${showDate(m.cut, 1)} (${when(m.cut).toLowerCase()})`,
                        momFor(m),
                        momStrains(m),
                        showDate(m.tp),
                        m.use ? showDate(m.use) : '',
                      ]),
                  )
                : h('p', { class: 'sub' }, 'No cuts are planned in this period.'),
            ),
            (w =>
              h(
                'section',
                { class: 'card' },
                h('h2', {}, 'Mom room work, next 3 weeks'),
                w.length
                  ? table(
                      ['Date', 'Task', 'Moms for'],
                      w.map(x => [
                        when(x.d) === showDate(x.d)
                          ? showDate(x.d)
                          : `${showDate(x.d)} (${when(x.d).toLowerCase()})`,
                        x.t,
                        momFor(x.m),
                      ]),
                    )
                  : h('p', { class: 'sub' }, 'No mom room work is planned.'),
              ))(MOM_TASKS.filter(x => x.d >= TODAY && daysBetween(TODAY, x.d) <= 21)),
          ]
        : []),
      mom
        ? null
        : h(
            'section',
            { class: 'card' },
            h('h2', {}, 'Next 3 weeks'),
            soon.length
              ? table(
                  ['Date', 'Task', 'Room', 'Cycle'],
                  soon.map(t => [
                    when(t.d) === showDate(t.d)
                      ? showDate(t.d)
                      : `${showDate(t.d)} (${when(t.d).toLowerCase()})`,
                    t.t,
                    `Flower ${t.r}`,
                    t.c,
                  ]),
                )
              : h('p', { class: 'sub' }, 'No tasks are planned.'),
          ),
    ];
  },
};
