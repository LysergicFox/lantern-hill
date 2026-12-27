import { DATA } from '../data/index.js';
import { REFRESH } from '../data/refresh.js';
import { pipesScene } from '../greenhouse/pipes.js';
import { h } from '../lib/dom.js';
import { sum } from '../lib/format.js';
import { saved } from '../model/store.js';
import { withHelp } from '../ui/help.js';
import { lively } from '../ui/look.js';
import { stamp, timeStampOf } from '../ui/statusBar.js';
import { table } from '../ui/table.js';

export const statusPage = {
  title: 'Status',
  draw: () => {
    const { sources, ran, next } = REFRESH;
    const notes = sum(sources.map(x => x.notes.length));
    const tile = (name, value, note, cls) =>
      h(
        'div',
        {},
        h('div', { class: 'sub' }, name),
        h('div', { class: `v ${cls || ''}` }, value),
        h('div', { class: 'sub' }, note),
      );
    const yours = {
      name: 'Your changes',
      saved: saved.at && timeStampOf(saved.at),
      read: saved.at ? 'Laid over the demo data' : 'Nothing changed yet',
      feeds: 'Room progress, Planner, Weekly sheet',
    };
    const row = (x, state) => [
      x.name,
      state,
      x.saved ? stamp(x.saved) : '',
      x.files > 1 ? `${x.files} files` : x.file || '',
      x.read,
      x.feeds,
    ];
    const ok = text => h('span', { class: 'up' }, text);
    return [
      h(
        'div',
        {},
        h('h1', {}, withHelp('Status', 'p-status'), h('span', { class: 'badge' }, 'Simulated')),
        h(
          'p',
          { class: 'sub' },
          'What the nightly refresh reports in the real tool: whether each spreadsheet could be read, and what to fix in it. This demo reads no files.',
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h(
          'div',
          { class: 'pstats' },
          tile('Last refresh', 'Worked', `${stamp(ran)}, automatic`, 'up'),
          tile('Numbers on this page', stamp(DATA.built), 'The latest there are'),
          tile('Next automatic refresh', stamp(next), 'Every night, just after midnight'),
          tile('To check', notes ? `${notes} notes` : 'Nothing', 'Listed below', notes ? 'warn' : 'up'),
        ),
      ),
      lively() && pipesScene(REFRESH),
      h(
        'section',
        { class: 'card' },
        h('h2', { style: 'margin-bottom:8px' }, withHelp('Your spreadsheets', 'sources')),
        table(
          ['Source', 'Status', 'Last saved', 'File', 'What was read', 'Used for'],
          [...sources.map(x => row(x, ok('Connected'))), row(yours, ok('In this browser'))],
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', {}, `Things to check in your files (${notes})`),
        h(
          'p',
          { class: 'sub' },
          'None of these stopped the refresh. Each says what the dashboard did instead.',
        ),
        sources
          .filter(x => x.notes.length)
          .map(x =>
            h(
              'div',
              { style: 'margin-top:14px' },
              h('h3', {}, x.name),
              h(
                'ul',
                { class: 'snotes' },
                x.notes.map(t => h('li', {}, t)),
              ),
            ),
          ),
      ),
      h(
        'details',
        {},
        h('summary', {}, 'What happens when a spreadsheet cannot be read'),
        h(
          'ul',
          { class: 'sub' },
          h(
            'li',
            {},
            'A source that only some pages need is skipped, and a note says so. The other pages stay up to date.',
          ),
          h(
            'li',
            {},
            'If a source that every page needs is missing or a column has moved, nothing is replaced: the last good version stays, with a red bar that says why.',
          ),
          h('li', {}, 'The spreadsheets are only read, never changed.'),
        ),
      ),
    ];
  },
};
