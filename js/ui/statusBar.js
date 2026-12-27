import { TODAY, realToday } from '../clock.js';
import { DATA } from '../data/index.js';
import { $, h } from '../lib/dom.js';
import { showDate } from '../lib/format.js';

/* "2026-03-05T14:07" as "2:07 PM", and with the day as "Mar 5, 2:07 PM" */
export const clockTime = x => {
  const [hour, minute] = x.slice(11, 16).split(':');
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`;
};
export const stamp = x => `${showDate(x.slice(0, 10), x.slice(0, 4) !== TODAY.slice(0, 4))}, ${clockTime(x)}`;
/* A saved time in UTC, as local time in the same form */
export const timeStampOf = utc => {
  const d = new Date(utc);
  return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
};

/* The dot beside Status in the menu */
export function statusDot() {
  const label = 'Everything connected (simulated)';
  $('nav a[href="#status"]').append(
    h('i', { class: 'sdot good', title: label, role: 'img', 'aria-label': label }),
  );
}

/* Under the menu: how fresh the numbers are. A page left open past midnight says that a new day is ready. */
export function startStatusBar() {
  $('.updated').replaceChildren(h('a', { href: '#status' }, `Updated ${stamp(DATA.built)}`));
  const check = () => {
    const bar = $('.banner');
    bar.hidden = document.hidden || realToday() === TODAY;
    if (!bar.hidden)
      bar.replaceChildren(
        'A new day has started at Lantern Hill. ',
        h('button', { class: 'barbtn', onclick: () => location.reload() }, 'Show today'),
      );
  };
  document.addEventListener('visibilitychange', check);
  setInterval(check, 60_000);
  check();
}
