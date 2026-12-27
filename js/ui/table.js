import { h } from '../lib/dom.js';

export function table(head, rows, o = {}) {
  return h(
    'div',
    { class: 'scroll' },
    h(
      'table',
      {},
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          head.map(x =>
            Array.isArray(x) ? h('th', { class: 'num', scope: 'col' }, x[0]) : h('th', { scope: 'col' }, x),
          ),
        ),
      ),
      h(
        'tbody',
        {},
        rows.map(r =>
          h(
            'tr',
            { class: r.go ? 'click' : null, onclick: r.go },
            (r.cells || r).map((c, i) =>
              h('td', { class: Array.isArray(head[i]) && head[i][1] ? 'num' : null }, c),
            ),
          ),
        ),
      ),
    ),
  );
}

export const numeric = x => [x, 1];
