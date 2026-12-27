import { TODAY } from '../clock.js';
import { greenhouseOverview } from '../greenhouse/overview.js';
import { h } from '../lib/dom.js';
import { daysBetween, showDate } from '../lib/format.js';
import { alerts } from '../model/alerts.js';
import { byRow } from '../model/batches.js';
import { roomNow, when } from '../model/schedule.js';
import { roomDialog, rowMap } from '../ui/details.js';
import { withHelp } from '../ui/help.js';
import { strainLabel } from '../ui/labels.js';
import { growing } from '../ui/look.js';
import { alertHelp, alertPanel, roomFacts } from '../ui/overviewParts.js';

export const overviewPage = {
  title: 'Overview',
  draw: () => {
    if (growing()) return greenhouseOverview();
    const al = alerts();
    return [
      h(
        'div',
        { class: 'head' },
        h(
          'div',
          {},
          h('h1', {}, withHelp('Flower rooms', 'p-overview')),
          h('p', { class: 'sub' }, 'Click a room for its tasks, strains and past results.'),
        ),
      ),
      h(
        'div',
        { class: 'rooms' },
        [1, 2, 3, 4, 5].map(r => {
          const { g, b, empty } = roomNow(r);
          if (!b)
            return h(
              'div',
              { class: 'room', style: 'cursor:default' },
              h('h2', {}, `Flower ${r}`),
              h('p', { class: 'sub' }, 'Nothing planned.'),
            );
          const len = daysBetween(b.start, b.cut);
          const d = daysBetween(b.start, TODAY);
          return h(
            'button',
            { class: 'room', onclick: () => roomDialog(r) },
            h(
              'div',
              { class: 'top' },
              h('h2', {}, `Flower ${r}`),
              h('span', { class: 'sub' }, `Cycle ${b.cycle}`),
            ),
            empty
              ? h(
                  'div',
                  {},
                  h('div', { class: 'day' }, 'Empty'),
                  h('div', { class: 'bar', style: 'margin:8px 0' }),
                  h(
                    'div',
                    {},
                    'Loads ',
                    h(
                      'b',
                      {},
                      when(b.start) === showDate(b.start)
                        ? showDate(b.start)
                        : `${showDate(b.start)} (${when(b.start).toLowerCase()})`,
                    ),
                  ),
                )
              : h(
                  'div',
                  {},
                  h('div', { class: 'day' }, `Day ${d} `, h('small', {}, `of ${len}`)),
                  h(
                    'div',
                    { class: 'bar', style: 'margin:8px 0' },
                    h('i', { style: `width:${Math.min(100, (d / len) * 100)}%` }),
                  ),
                  h(
                    'div',
                    {},
                    'Cut date ',
                    h(
                      'b',
                      {},
                      when(b.cut) === showDate(b.cut)
                        ? showDate(b.cut)
                        : `${showDate(b.cut)} (${when(b.cut).toLowerCase()})`,
                    ),
                  ),
                ),
            h(
              'div',
              { style: 'display:flex;flex-direction:column;gap:6px' },
              rowMap(g),
              byRow(g).map(x => strainLabel(x.strain)),
            ),
            roomFacts(r),
          );
        }),
      ),
      ...alertPanel(al),
      alertHelp(),
    ];
  },
};
