import { realToday } from '../clock.js';
import { DATA } from '../data/index.js';
import { h } from '../lib/dom.js';
import { WEEKDAYS, addDays, showDate, sum, toTime, unique, weekday, weekdayName } from '../lib/format.js';
import { schedule } from '../model/schedule.js';
import { drenches, roomCode } from '../model/week.js';
import { render, state } from '../router.js';
import { withHelp } from '../ui/help.js';

/* IPM products and their colors on the IPM page. The names are invented, and are found in the calendar's text.
   White text has to stay readable on them. Red, amber and green mean late, missing and done, so they are not used. */
const IPM_PRODUCTS = [
  ['Canopy Shield', '#1f6fd1'],
  ['Root Tonic', '#b45309'],
  ['Larva Stop', '#b8327f'],
  ['Biofilm Rinse', '#75660a'],
];

const tagged = t =>
  t
    .split(new RegExp(`(${IPM_PRODUCTS.map(x => x[0]).join('|')})`, 'i'))
    .filter(Boolean)
    .map(x => {
      const p = IPM_PRODUCTS.find(q => q[0].toLowerCase() === x.toLowerCase());
      return p ? h('span', { class: 'ipc', style: `--k:${p[1]}` }, x) : x;
    });

/* The IPM Calendar workbook as a month. DRENCH: d day, l lines (the product first), n what goes into the Mom feed (never Veg) */
export const ipmPage = {
  title: 'IPM',
  draw: () => {
    const day = realToday();
    const months = unique(drenches.map(x => x.d.slice(0, 7))).filter(
      (m, i) => i || drenches[0].d.slice(8) <= '08',
    ); // a first month that starts late is left out
    const title = h(
      'div',
      {},
      h('h1', {}, withHelp('IPM calendar', 'p-ipm')),
      h('p', { class: 'sub' }, 'Drenches from the IPM Calendar workbook, cut days from the schedule.'),
    );
    if (!months.length)
      return [
        h('div', { class: 'head' }, title),
        h(
          'section',
          { class: 'card' },
          'No drenches could be read from the IPM Calendar workbook. See ',
          h('a', { href: '#status', style: 'color:inherit' }, 'Status'),
          '.',
        ),
      ];
    const now = months.find(m => m >= day.slice(0, 7)) || months.at(-1);
    const m = months.includes(state.im) ? state.im : now;
    const at = months.indexOf(m);
    const name = x =>
      new Date(toTime(x + '-01')).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      });
    const go = (x, k) => () => {
      state.im = x;
      render(k);
    };
    const days = [];
    for (let d = addDays(m + '-01', -weekday(m + '-01')); d.slice(0, 7) <= m || weekday(d); d = addDays(d, 1))
      days.push(d);
    const on = Object.fromEntries(drenches.map(x => [x.d, x]));
    const wide = WEEKDAYS.map((_, i) => days.some(d => weekday(d) === i && on[d]));
    const unit = 100 / sum(wide.map(x => (x ? 2.3 : 1)));
    const next = drenches.find(x => x.d >= day);
    const line = t => {
      const i = t.indexOf(' - ');
      return h(
        'div',
        { class: 'ipl' },
        h('b', {}, i < 0 ? t : t.slice(0, i)),
        i < 0 ? null : tagged(t.slice(i)),
      );
    };
    const kind = t => (/^F\d/.test(t) ? 'ipf' : /^(Veg|Mom)/.test(t) ? 'ipv' : '');
    const groups = a =>
      a
        .reduce((g, t) => {
          const k = kind(t);
          if (g.at(-1)?.k === k) g.at(-1).a.push(t);
          else g.push({ k, a: [t] });
          return g;
        }, [])
        .map(g => h('div', { class: 'ipg ' + g.k }, g.a.map(line)));
    const product = t => {
      const i = t.indexOf(' (');
      return h(
        'div',
        { class: 'ipp' },
        tagged(i < 0 ? t : t.slice(0, i)),
        i < 0 ? null : h('span', { class: 'ipdose' }, t.slice(i)),
      );
    };
    const cell = d => {
      const x = on[d];
      const w = weekday(d);
      return h(
        'td',
        {
          class:
            [x ? 'dr' : w % 6 ? '' : 'we', d.slice(0, 7) !== m && 'out', d === day && 'now']
              .filter(Boolean)
              .join(' ') || null,
          'data-d': d,
        },
        h(
          'div',
          { class: 'ipd' },
          h('b', {}, +d.slice(8)),
          DATA.ipmDays?.[d] && h('span', {}, DATA.ipmDays[d]),
        ),
        x && product(x.l[0]),
        x && groups(x.l.slice(1)),
        schedule.filter(s => s.cut === d).map(s => h('div', {}, `${roomCode(s.r, s.c)} Cut`)),
      );
    };
    const mixes = unique(
      days
        .filter(d => d.slice(0, 7) === m)
        .map(d => on[d]?.n?.join('. '))
        .filter(Boolean),
    );
    return [
      h(
        'div',
        { class: 'head noprint' },
        title,
        h(
          'div',
          { class: 'filters' },
          h(
            'button',
            { class: 'btn', 'data-k': 'im-', disabled: at < 1, onclick: go(months[at - 1], 'im-') },
            'Earlier',
          ),
          h(
            'button',
            {
              class: 'btn',
              'data-k': 'im+',
              disabled: at === months.length - 1,
              onclick: go(months[at + 1], 'im+'),
            },
            'Later',
          ),
          h(
            'select',
            { 'data-k': 'im', 'aria-label': 'Month', onchange: e => go(e.target.value, 'im')() },
            months.map(x => h('option', { value: x, selected: x === m }, name(x))),
          ),
          m !== now && h('button', { class: 'btn', 'data-k': 'imnow', onclick: go(now, 'im') }, 'This month'),
          h('button', { class: 'btn main', onclick: () => print() }, 'Print'),
        ),
      ),
      next &&
        h(
          'p',
          { class: 'noprint' },
          h('b', {}, 'Next drench: '),
          `${weekdayName(next.d)}, ${showDate(next.d)}. ${next.l[0]}${next.l[1] ? `, ${next.l[1]}` : ''}`,
        ),
      h(
        'section',
        { class: 'card ipm' + (days.length > 35 || wide.filter(Boolean).length > 2 ? ' iptight' : '') },
        h(
          'div',
          { class: 'iphead' },
          h('h2', {}, name(m)),
          h(
            'div',
            { class: 'ipkey' },
            [
              ['ipf', 'Flower rooms'],
              ['ipv', 'Veg and Mom'],
            ].map(([k, t]) => h('span', { class: 'ipr ' + k }, h('i', {}), t)),
            IPM_PRODUCTS.map(([n]) => tagged(n)),
          ),
        ),
        h(
          'div',
          { class: 'scroll' },
          h(
            'table',
            { class: 'ipmcal' },
            h(
              'colgroup',
              {},
              wide.map(x => h('col', { style: `width:${(unit * (x ? 2.3 : 1)).toFixed(2)}%` })),
            ),
            h(
              'thead',
              {},
              h(
                'tr',
                {},
                ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(x =>
                  h('th', { scope: 'col' }, x),
                ),
              ),
            ),
            h(
              'tbody',
              {},
              days
                .filter((_, i) => i % 7 === 0)
                .map(d =>
                  h(
                    'tr',
                    {},
                    [0, 1, 2, 3, 4, 5, 6].map(i => cell(addDays(d, i))),
                  ),
                ),
            ),
          ),
        ),
        mixes.map(x => h('p', { class: 'sub ipmix' }, h('b', {}, 'Moms only: '), x + '.')),
      ),
    ];
  },
};
