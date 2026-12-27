import { h, svg } from '../lib/dom.js';
import { dollars } from '../lib/format.js';
import {
  LAST_YEAR,
  YEAR,
  revenueIn,
  revenueOver,
  thisMonth,
  yearBefore,
  yearMonths,
} from '../model/sales.js';
import { hoverable } from '../ui/tooltip.js';

/* Instruments. dial: one figure against a mark on its scale. meter: the same as a straight scale. minis: a row of small columns */
const dial = (name, v, mark, rows) => {
  const max = Math.max(v, mark || 0) * 1.12 || 1;
  const P = (x, r) => {
    const a = Math.PI * (1 - Math.min(1, x / max));
    return [60 + r * Math.cos(a), 62 - r * Math.sin(a)];
  };
  const arc = (a, z) => `M${P(a, 48).join(' ')}A48 48 0 0 1 ${P(z, 48).join(' ')}`;
  return svg(
    'svg',
    { class: 'dial', viewBox: '0 0 120 68', ...hoverable(name, rows) },
    svg('path', { d: arc(0, max), class: 't' }),
    svg('path', { d: arc(0, v), class: 'v' }),
    Array.from({ length: 11 }, (_, i) =>
      svg('path', {
        class: 'k',
        d: `M${P((max * i) / 10, 38).join(' ')}L${P((max * i) / 10, i % 5 ? 35 : 32).join(' ')}`,
      }),
    ),
    mark ? svg('path', { class: 'm2', d: `M${P(mark, 38).join(' ')}L${P(mark, 57).join(' ')}` }) : null,
  );
};

export const meter = (label, value, v, max, mark, note, color) =>
  h(
    'div',
    { class: 'meter' },
    h('div', {}, h('span', {}, label), h('b', {}, value)),
    h(
      'div',
      { class: 'mt' },
      h('i', { style: `width:${Math.min(100, (v / max) * 100)}%;--g:${color}` }),
      mark ? h('u', { style: `left:${Math.min(100, (mark / max) * 100)}%` }) : null,
    ),
    h('small', {}, note),
  );

export const minis = (items, fmt) => {
  const top = Math.max(...items.map(x => x[1])) || 1;
  return h(
    'div',
    { class: 'minis' },
    items.map(([n, v]) =>
      h('i', { style: `height:${Math.max(3, (v / top) * 100)}%`, ...hoverable(n, [['', fmt(v)]]) }),
    ),
  );
};

/* ===== pages =====
   Work pages come first. Pages named in FIN_PAGES sit under the Financials tab.
   Keep anything about money on those pages: no dollar figures on work pages or in the room and batch windows. */
export const yearDial = () => {
  const a = revenueOver(yearMonths);
  const z = revenueOver(yearBefore(yearMonths));
  return dial('Revenue so far this year', a, z, [
    [YEAR, dollars(a)],
    ...(z ? [[`Same months of ${LAST_YEAR}`, dollars(z)]] : []),
  ]);
};

export const monthDial = () => {
  const a = revenueIn(thisMonth) || 0;
  const z = revenueOver(yearMonths) / yearMonths.length;
  return dial('This month so far', a, z, [
    ['So far', dollars(a)],
    ['Average full month', dollars(z)],
  ]);
};
