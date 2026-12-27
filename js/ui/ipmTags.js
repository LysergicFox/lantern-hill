import { h } from '../lib/dom.js';

/* IPM products and their colors on the IPM page. The names are invented, and are found in the calendar's text.
   White text has to stay readable on them. Red, amber and green mean late, missing and done, so they are not used. */
export const IPM_PRODUCTS = [
  ['Canopy Shield', '#1f6fd1'],
  ['Root Tonic', '#b45309'],
  ['Larva Stop', '#b8327f'],
  ['Biofilm Rinse', '#75660a'],
];

export const tagged = t =>
  t
    .split(new RegExp(`(${IPM_PRODUCTS.map(x => x[0]).join('|')})`, 'i'))
    .filter(Boolean)
    .map(x => {
      const p = IPM_PRODUCTS.find(q => q[0].toLowerCase() === x.toLowerCase());
      return p ? h('span', { class: 'ipc', style: `--k:${p[1]}` }, x) : x;
    });
