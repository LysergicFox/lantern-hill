import { toIso } from './lib/format.js';

/* The demo always runs on the visitor's own date. Add ?today=2027-03-15 to the address to see another day. */
const asked = new URLSearchParams(location.search).get('today');
const fixed = /^\d{4}-\d{2}-\d{2}$/.test(asked || '') && !Number.isNaN(Date.parse(asked)) ? asked : null;

/* The date right now. It differs from TODAY only when the page has been open past midnight. */
export const realToday = () => {
  const d = new Date();
  return fixed || toIso(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};

/* The date this page was drawn for */
export const TODAY = realToday();
