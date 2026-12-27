import { TODAY } from '../clock.js';
import { h, svg } from '../lib/dom.js';
import { dayCount, number, percent, showDate, sum, toPounds } from '../lib/format.js';
import { alertRules } from '../model/alerts.js';
import { againstTarget, expectedGrams, lastFinishedIn, noTarget } from '../model/batches.js';
import { openWork, tracked } from '../model/progress.js';
import { TASKS, roomNow } from '../model/schedule.js';
import { render } from '../router.js';
import { withHelp } from './help.js';
import { targetLabel } from './labels.js';
import { growing } from './look.js';
import { lamp } from './menu.js';

const openLists = new Set();

/* Parts of Overview that both looks use */
export function roomFacts(r) {
  const { g, b, empty } = roomNow(r);
  const nx = TASKS.find(t => t.r === r && t.c === b.cycle && t.d >= TODAY && t.d >= b.start);
  const last = lastFinishedIn(r);
  const miss = noTarget(g);
  const wt = sum(g.map(expectedGrams));
  return h(
    'dl',
    { class: 'kv', style: 'margin-top:auto' },
    nx && h('dt', {}, 'Next task'),
    nx && h('dd', {}, `${nx.t}, `, h('span', { style: 'white-space:nowrap' }, showDate(nx.d))),
    !empty && h('dt', {}, 'Room work'),
    !empty &&
      h(
        'dd',
        {},
        !tracked(r)
          ? h('span', { class: 'sub' }, 'None marked yet')
          : openWork(r).length
            ? openWork(r).map(x =>
                h(
                  'div',
                  { class: x.late ? 'down' : null },
                  `${x.t} ${percent(x.p)}${x.late ? `, ${dayCount(x.late)} late` : ''}`,
                ),
              )
            : 'Up to date',
      ),
    h('dt', {}, 'Expected'),
    h(
      'dd',
      {},
      wt ? number(toPounds(wt)) + ' lb' : 'No target yet',
      wt && miss.length ? h('div', { class: 'sub' }, `without ${miss.join(', ')}`) : null,
    ),
    last.length ? h('dt', {}, `Cycle ${last[0].cycle}`) : null,
    last.length ? h('dd', {}, targetLabel(againstTarget(last))) : null,
  );
}

export const alertPanel = al => [
  h('h1', { style: 'margin-top:8px' }, withHelp('Needs attention', 'alerts')),
  h(
    'div',
    { class: 'alerts' },
    al.map(([t, c, p, items, none], k) => {
      const all = openLists.has(k);
      const tasks = k === 3;
      return h(
        'section',
        { class: 'card' },
        h(
          'div',
          { class: 'ahead' },
          growing()
            ? lamp(items.length ? c : null, null, k === 0)
            : svg(
                'svg',
                { class: 'ico', viewBox: '0 0 16 16', 'aria-hidden': 'true' },
                svg('circle', { cx: 8, cy: 8, r: 7, fill: 'none', stroke: `var(${c})`, 'stroke-width': 1.6 }),
                svg('path', {
                  d: p,
                  fill: 'none',
                  stroke: `var(${c})`,
                  'stroke-width': 1.6,
                  'stroke-linecap': 'round',
                  'stroke-linejoin': 'round',
                }),
              ),
          h('h2', {}, t),
          h('span', { class: 'n' }, items.length),
        ),
        items.length
          ? h(
              'ul',
              { class: 'alist' },
              items
                .slice(0, all ? 999 : 5)
                .map(i => h('li', {}, h('button', { onclick: i.go }, h('b', {}, i.a), h('span', {}, i.b)))),
              items.length > 5 &&
                h(
                  'li',
                  {},
                  h(
                    'button',
                    {
                      'data-k': 'more' + k,
                      onclick: () => {
                        if (tasks) location.hash = 'schedule';
                        else {
                          all ? openLists.delete(k) : openLists.add(k);
                          render('more' + k);
                        }
                      },
                    },
                    h(
                      'span',
                      {},
                      tasks
                        ? `See all ${items.length} in the schedule`
                        : all
                          ? 'Show fewer'
                          : `Show all ${items.length}`,
                    ),
                  ),
                ),
            )
          : h('p', { class: 'sub' }, none),
      );
    }),
  ),
];

export const alertHelp = () =>
  h(
    'details',
    {},
    h('summary', {}, 'When alerts appear'),
    h(
      'ul',
      { class: 'sub' },
      alertRules().map(x => h('li', {}, x)),
    ),
  );
