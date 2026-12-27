import { h, svg } from '../lib/dom.js';
import { FIRST_CYCLE } from '../model/batches.js';
import { SETTINGS } from '../settings.js';
import { helpLink, withHelp } from '../ui/help.js';
import { table } from '../ui/table.js';
import { hideTip, showTip } from '../ui/tooltip.js';
import { budPic } from './pictures.js';
import { records, trophies, trophiesOf } from './records.js';

/* The record board on Batches and strains */
export const recordBoard = () =>
  h(
    'section',
    {},
    h('h2', { style: 'margin-bottom:10px' }, withHelp('Records', 'records')),
    h(
      'div',
      { class: 'recs' },
      records().map(x =>
        h(
          'button',
          { class: 'rec' + (x.fresh ? ' fresh' : ''), 'data-k': 'rec' + x.k, onclick: x.go },
          h('img', { src: budPic(x.st), alt: '', width: 66, height: 91 }),
          h(
            'span',
            {},
            h('span', { class: 'rt' }, x.t, x.fresh && h('b', { class: 'newchip' }, 'New')),
            h('b', { class: 'rv' }, x.v),
            h('span', { class: 'sub' }, x.who),
            x.before && h('span', { class: 'sub' }, `Next best: ${x.before}`),
          ),
        ),
      ),
    ),
  );

/* Trophies on a strain card: the rarest first. The rest are in the trophy case below the cards */
const cup = t =>
  svg(
    'svg',
    { viewBox: '0 0 14 14', 'aria-hidden': 'true' },
    svg('path', {
      d: t.tease
        ? 'M7 1.5a5.500 5.500 0 1 0 0 11a5.500 5.500 0 0 0 0-11M4.500 8.500q2.500 2.500 5 0M5 5.200v.6M9 5.200v.6'
        : 'M4 1.500h6v4a3 3 0 0 1-6 0zM4 2.800H1.800q0 3 2.600 3M10 2.800h2.200q0 3-2.600 3M7 8.500v2.500M4.500 12.300h5',
    }),
  );

const pill = (t, o = {}) =>
  h(
    'span',
    {
      class: 'troph' + (t.one ? ' one' : '') + (t.tease ? ' tease' : ''),
      onpointermove: e =>
        showTip(e, t.t, [
          ['', t.say],
          ['', t.why],
        ]),
      onpointerleave: hideTip,
      ...o,
    },
    cup(t),
    t.t,
  );

export const pillsOf = st => {
  const a = trophiesOf(st);
  return a.length
    ? h(
        'div',
        { class: 'trophs' },
        a.slice(0, 3).map(t => pill(t)),
        a.length > 3 &&
          h(
            'span',
            {
              class: 'sub',
              title: a
                .slice(3)
                .map(t => t.t)
                .join(', '),
            },
            `+${a.length - 3}`,
          ),
      )
    : null;
};

export const trophyCase = () =>
  h(
    'details',
    { class: 'tcase' },
    h('summary', {}, 'Trophy case: every trophy, who holds it and why'),
    h(
      'p',
      { class: 'sub' },
      `From all finished batches of ${SETTINGS.targetMinArea} sq ft or more since Cycle ${FIRST_CYCLE}, for strains with ${SETTINGS.plan.proven} or more. The filters above do not change them. `,
      helpLink('trophies', 'Trophies'),
    ),
    table(
      ['Trophy', 'What it takes', 'Held by'],
      trophies().map(t => [
        h('span', { class: 'troph' + (t.one ? ' one' : '') + (t.tease ? ' tease' : '') }, cup(t), t.t),
        t.why,
        t.won.length
          ? h(
              'div',
              {},
              t.won.map(w => h('div', {}, h('b', {}, w.st), h('span', { class: 'sub' }, `: ${w.say}`))),
            )
          : h('span', { class: 'sub' }, 'Nobody yet'),
      ]),
    ),
  );

export const freshNotes = () =>
  records()
    .filter(x => x.fresh)
    .map(x =>
      h(
        'section',
        { class: 'card recnote' },
        h('b', { class: 'newchip' }, 'New record'),
        h('span', {}, h('b', {}, `${x.t}: ${x.v}. `), `${x.who}. It beat ${x.before}.`),
        h(
          'button',
          {
            class: 'btn',
            onclick: () => {
              location.hash = 'batches';
            },
          },
          'Record board',
        ),
      ),
    );
