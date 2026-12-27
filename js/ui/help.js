import { h } from '../lib/dom.js';
import { state } from '../router.js';

/* The small ? links beside headings and numbers. Each opens one entry of a guide. */

/* Topics explained under Financials. Everything else is in the Guide. */
const MONEY_TOPICS = [
  'value',
  'projected',
  'processing',
  'revenue',
  'bybatch',
  'forecast',
  'retail',
  'p-sales',
  'p-projections',
  'p-monthly',
];

export const helpLink = (id, what = 'this') =>
  h(
    'a',
    {
      class: 'q',
      href: `#${MONEY_TOPICS.includes(id) ? 'finguide' : 'guide'}/${id}`,
      'aria-label': `Explain ${what}`,
      title: `Explain ${what}`,
      onclick: e => {
        e.stopPropagation();
        state.from = { h: location.hash || '#overview', y: scrollY };
      },
    },
    '?',
  );

export const withHelp = (text, id) => h('span', { class: 'qh' }, text, helpLink(id, text));
