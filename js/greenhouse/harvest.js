import { TODAY } from '../clock.js';
import { h } from '../lib/dom.js';
import { daysBetween, percent, showDate, weekdayName } from '../lib/format.js';
import { goProgress, openWork } from '../model/progress.js';
import { roomNow, schedule, turnDays } from '../model/schedule.js';

/* ----- Greenhouse enhanced: the harvest countdown and harvest week ----- */
export const HARVEST_DAYS = 7;

const nextLoad = s0 =>
  schedule.filter(x => x.r === s0.r && x.start > s0.cut).sort((a, b) => (a.start < b.start ? -1 : 1))[0];

/* Rooms from a week before the cut until they are loaded again */
export const inHarvestWeek = () =>
  schedule
    .filter(x => {
      const n = daysBetween(TODAY, x.cut);
      const nx = nextLoad(x);
      return n <= HARVEST_DAYS && (n >= 0 || TODAY <= (nx ? nx.start : x.reset || x.cut)) && n > -14;
    })
    .sort((a, b) => (a.cut < b.cut ? -1 : 1));

export function countdown(nx) {
  const n = daysBetween(TODAY, nx.d);
  return h(
    'div',
    { class: 'count' + (n <= HARVEST_DAYS ? ' soon' : '') },
    h('b', {}, n || 'Cut day'),
    h(
      'span',
      {},
      h('span', {}, n ? `day${n === 1 ? '' : 's'} until` : 'Today is the day for'),
      h('span', {}, `Flower ${nx.r}${n ? ' is cut' : ''}, ${showDate(nx.d)}`),
    ),
  );
}

export function harvestWeek(x) {
  const d = turnDays(x, nextLoad(x));
  const b = roomNow(x.r).b;
  const left = b && b.cycle === x.c ? openWork(x.r) : [];
  const n = daysBetween(TODAY, x.cut);
  return h(
    'section',
    { class: 'card hweek' },
    h(
      'div',
      { class: 'head', style: 'align-items:baseline' },
      h('h2', {}, `Harvest week: Flower ${x.r}, Cycle ${x.c}`),
      h(
        'span',
        { class: 'sub' },
        n > 1
          ? `Cut in ${n} days`
          : n === 1
            ? 'Cut tomorrow'
            : n === 0
              ? 'Cut today'
              : `Cut ${showDate(x.cut)}`,
      ),
    ),
    h(
      'ol',
      { class: 'hsteps' },
      Object.keys(d).map(t => {
        const y = d[t];
        return h(
          'li',
          { class: !y ? null : y < TODAY ? 'past' : y === TODAY ? 'now' : null },
          h('b', {}, t),
          h('span', {}, !y ? 'That week' : y === TODAY ? 'Today' : `${weekdayName(y)}, ${showDate(y)}`),
        );
      }),
    ),
    h(
      'p',
      { class: 'sub' },
      'Planned days from the schedule. Steps are not marked as done here.',
      left.length > 0 &&
        h(
          'span',
          {},
          ' Room work still open: ',
          left.map((w, i) => [
            i ? ', ' : '',
            h(
              'button',
              { class: 'lnk' + (w.st === 'late' ? ' down' : ''), onclick: () => goProgress(x.r, w.k) },
              `${w.t} ${percent(w.p)}`,
            ),
          ]),
          '.',
        ),
    ),
  );
}
