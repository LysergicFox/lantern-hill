import { GUIDES } from '../guide/guides.js';
import { h } from '../lib/dom.js';
import { unique } from '../lib/format.js';
import { FINANCE_PAGES, pageTitle, state } from '../router.js';

/* Both guides look the same: a list of topics on the left, the entries on the right */
export function guideLayout(k, title, sub) {
  const all = GUIDES[k];
  const back = state.from;
  const name = back && pageTitle(back.h.slice(1).split('/')[0]);
  const groups = unique(all.map(x => x.g));
  return [
    h(
      'div',
      { class: 'head' },
      h('div', {}, h('h1', {}, title), h('p', { class: 'sub' }, sub)),
      h('button', { class: 'btn noprint', onclick: () => print() }, 'Print'),
    ),
    h(
      'div',
      { class: 'guide' },
      h(
        'div',
        { class: 'gtoc noprint', role: 'navigation', 'aria-label': 'Contents' },
        back &&
          name &&
          h(
            'button',
            {
              class: 'btn main',
              'data-k': 'gback',
              onclick: () => {
                location.hash = back.h;
              },
            },
            `Back to ${FINANCE_PAGES.includes(back.h.slice(1).split('/')[0]) && name === 'Overview' ? 'Financials' : name}`,
          ),
        groups.map(g => [
          h('h3', {}, g),
          all.filter(x => x.g === g).map(x => h('a', { href: `#${k}/${x.id}` }, x.t)),
        ]),
      ),
      h(
        'div',
        { class: 'gbody' },
        groups.map(g => [
          h('h2', { class: 'ggroup' }, g),
          all
            .filter(x => x.g === g)
            .map(x => h('section', { class: 'gentry', id: `${k}/${x.id}` }, h('h3', {}, x.t), x.b())),
        ]),
      ),
    ),
  ];
}
