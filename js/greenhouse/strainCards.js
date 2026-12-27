import { colorOf } from '../data/strains.js';
import { h } from '../lib/dom.js';
import { average, number, sum, unique } from '../lib/format.js';
import { averageYield, expectedGrams } from '../model/batches.js';
import { PLAN_RULES } from '../model/plans.js';
import { render, state } from '../router.js';
import { SETTINGS } from '../settings.js';
import { lively } from '../ui/look.js';
import { meter } from './instruments.js';
import { budPic } from './pictures.js';
import { pillsOf } from './trophyCase.js';

/* One card per strain on Batches and strains: averages of the finished batches picked by the filters */
export function strainCards(fin, picked) {
  const all = unique(fin.map(b => b.strain))
    .map(n => {
      const a = fin.filter(b => b.strain === n).sort((x, y) => (x.cut < y.cut ? 1 : -1));
      const g = a.filter(b => b.tg);
      return {
        n,
        a,
        y: averageYield(a),
        t: g.length ? sum(g.map(expectedGrams)) / sum(g.map(b => b.sqft)) : null,
        thc: average(a.map(b => b.thc)),
        few: a.length < PLAN_RULES.proven,
      };
    })
    .sort((x, y) => x.few - y.few || y.y - x.y);
  const top = Math.max(...all.flatMap(x => [x.y, x.t || 0])) * 1.06;
  const lim = SETTINGS.thcMin;
  return h(
    'div',
    { class: 'scards' },
    all.map(({ n, a, y, t, thc, few }) =>
      h(
        'button',
        {
          class: 'scard',
          'data-k': 'sc' + n,
          'aria-pressed': String(picked === n),
          title: picked === n ? 'Show all strains' : `Show only ${n}`,
          onclick: () => {
            state.strain = picked === n ? '' : n;
            render('sc' + n);
          },
        },
        h('img', { src: budPic(n), alt: '', width: 96, height: 132 }),
        h(
          'div',
          { class: 'scb' },
          h('div', { class: 'sct' }, h('h3', {}, n), h('span', { class: 'gb' }, a[0].grade)),
          h(
            'p',
            { class: 'sub' },
            `${a.length} batch${a.length > 1 ? 'es' : ''}${few ? ', too few to rank' : ''}. Grade is the latest, Cycle ${a[0].cycle}${a[0].gradeRaw !== a[0].grade ? ` (${a[0].gradeRaw} before THC penalty)` : ''}.`,
          ),
          meter(
            'Yield',
            `${number(y, 1)} g/sq ft`,
            y,
            top,
            t,
            t ? `Target ${number(t, 1)}` : 'No target',
            colorOf(n),
          ),
          meter(
            'THC',
            `${number(thc, 1)}%`,
            thc,
            35,
            lim,
            thc < lim ? `Under the ${lim}% store limit` : `Store limit ${lim}%`,
            colorOf(n),
          ),
          lively() && pillsOf(n),
        ),
      ),
    ),
  );
}
