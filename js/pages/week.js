import { realToday } from '../clock.js';
import { $, h } from '../lib/dom.js';
import { addDays, mondayOf, showDate, unique } from '../lib/format.js';
import { editor, redraw, saved } from '../model/store.js';
import { editWeek, openWeek, sheetWeek, standingFor, undoWeek } from '../model/week.js';
import { render, state } from '../router.js';
import { openDialog } from '../ui/dialog.js';
import { editBar } from '../ui/editBar.js';
import { withHelp } from '../ui/help.js';

function standingDialog(w) {
  const cur = standingFor(w);
  const boxes = cur.map(([t, a]) => [
    t,
    h(
      'textarea',
      {
        rows: Math.max(4, a.length + 1),
        'aria-label': t,
        style:
          'width:100%;background:var(--raised);border:1px solid var(--axis);border-radius:6px;padding:8px 10px',
      },
      a.join('\n'),
    ),
  ]);
  openDialog(
    'Standing list',
    `One item per line. Changes apply from the week of ${showDate(w)} on. Earlier weeks keep their list.`,
    h(
      'div',
      { class: 'grid2' },
      boxes.map(([t, b]) => h('label', {}, h('h3', { style: 'margin-bottom:6px' }, t), b)),
    ),
    h(
      'div',
      {},
      h(
        'button',
        {
          class: 'btn main',
          onclick: () => {
            const lists = boxes.map(([t, b]) => [
              t,
              unique(
                b.value
                  .split('\n')
                  .map(x => x.trim())
                  .filter(Boolean),
              ),
            ]);
            $('#dlg').close();
            editWeek(w, () => {
              saved.standing = [...(saved.standing || []).filter(x => x.from !== w), { from: w, lists }];
            });
          },
        },
        'Save the list',
      ),
    ),
  );
}

export const weekPage = {
  title: 'Weekly sheet',
  draw: () => {
    const w = state.ww || openWeek();
    const fri = addDays(w, 4);
    const s = sheetWeek(w);
    const cur = mondayOf(realToday());
    const go = n => () => {
      state.ww = addDays(w, n);
      state.we = null;
      render('ww' + n);
    };
    const which = w === cur ? 'This week' : w === addDays(cur, 7) ? 'Next week' : w < cur ? 'Past week' : '';
    const x = (id, label) =>
      h(
        'button',
        {
          class: 'wx noprint',
          'aria-label': `Hide ${label}`,
          title: 'Hide',
          onclick: () =>
            editWeek(w, z => {
              z.hide = unique([...(z.hide || []), id]);
            }),
        },
        '\u00D7',
      );
    const line = l => {
      const editing = state.we === l.id;
      const put = v => {
        state.we = null;
        v = v.trim();
        editWeek(w, z => {
          if (l.own) {
            const a = z.add[l.own[0]];
            if (v) a[l.own[1]] = v;
            else a.splice(l.own[1], 1);
          } else if (!v || v === l.auto) delete z.text[l.id];
          else (z.text ||= {})[l.id] = v;
        });
      };
      const finish = i => {
        if (i.dataset.x || !i.isConnected) return;
        i.dataset.x = 1;
        if (i.value.trim() === l.t) {
          state.we = null;
          setTimeout(redraw);
        } else put(i.value);
      }; // Enter, or clicking away
      return h(
        'div',
        { class: 'wl' + (l.done ? ' isdone' : '') },
        h('i', { class: 'cb' }, l.done ? '\u2713' : ''),
        h(
          'div',
          { class: 'wt' },
          editing
            ? h('input', {
                type: 'text',
                'data-k': 'we',
                value: l.t,
                'aria-label': 'Reword this line',
                onkeydown: e => {
                  if (e.key === 'Enter') finish(e.target);
                  if (e.key === 'Escape') {
                    e.target.dataset.x = 1;
                    state.we = null;
                    render();
                  }
                },
                onblur: e => finish(e.target),
              })
            : h(
                'button',
                {
                  class: 'wedit',
                  title: 'Click to reword',
                  onclick: () => {
                    state.we = l.id;
                    render('we');
                  },
                },
                l.t,
              ),
          l.late && h('b', { class: 'wlate' }, 'LATE'),
          l.tag && h('span', { class: 'wtag', title: l.tip }, l.tag),
          l.sub && h('small', {}, l.sub),
        ),
        h('span', { class: 'wd' }, l.day || ''),
        h('span', { class: 'wn' }),
        l.own
          ? h(
              'button',
              {
                class: 'wx noprint',
                'aria-label': `Remove ${l.t}`,
                title: 'Remove',
                onclick: () =>
                  editWeek(w, z => {
                    z.add[l.own[0]].splice(l.own[1], 1);
                  }),
              },
              '\u00D7',
            )
          : x(l.id, l.t),
      );
    };
    const adder = id =>
      h('input', {
        class: 'wadd noprint',
        type: 'text',
        'data-k': 'wa' + id,
        placeholder: 'Add a line, then press Enter',
        'aria-label': 'Add a line',
        onkeydown: e => {
          const v = e.target.value.trim();
          if (e.key === 'Enter' && v)
            editWeek(w, z => {
              ((z.add ||= {})[id] ||= []).push(v);
            });
        },
      });
    const sec = q =>
      h(
        'section',
        { class: 'wsecn' },
        h('div', { class: 'wh' }, h('h2', {}, q.head), q.info && h('span', {}, q.info)),
        q.strains && h('div', { class: 'wst' }, q.strains),
        q.lines.map(line),
        !q.lines.length && h('div', { class: 'wnone' }, q.none || 'Nothing scheduled.'),
        adder(q.id),
      );
    const rooms = s.secs.slice(0, 5);
    const side = s.secs.slice(5);
    return [
      h(
        'div',
        { class: 'head noprint' },
        h(
          'div',
          {},
          h('h1', {}, withHelp('Weekly sheet', 'p-week')),
          h(
            'p',
            { class: 'sub' },
            'Filled in from the schedule, Room progress, Mom Rotation and the IPM Calendar. Prints on one page.',
          ),
        ),
        h('div', { class: 'wbar' }, editBar()),
      ),
      h(
        'div',
        { class: 'head noprint' },
        h(
          'div',
          { class: 'wbar' },
          h('button', { class: 'btn', 'data-k': 'ww-7', onclick: go(-7) }, 'Earlier'),
          h('button', { class: 'btn', 'data-k': 'ww7', onclick: go(7) }, 'Later'),
          h('b', {}, `${showDate(w)} to ${showDate(fri, 1)}`),
          which && h('span', { class: 'sub' }, which),
        ),
        h(
          'div',
          { class: 'wbar' },
          editor.undoW.length > 0 &&
            h('button', { class: 'btn', 'data-k': 'wwundo', onclick: undoWeek }, 'Undo'),
          h('button', { class: 'btn', onclick: () => standingDialog(w) }, 'Change the standing list'),
          h('button', { class: 'btn main', onclick: () => print() }, 'Print'),
        ),
      ),
      h(
        'article',
        { class: 'sheet wsheet' },
        h(
          'div',
          { class: 'wtop' },
          h('h1', {}, 'Lantern Hill weekly tasks (fictional demo)'),
          h('b', {}, `${showDate(w)} to ${showDate(fri, 1)}`),
        ),
        h(
          'div',
          { class: 'wcols' },
          h(
            'div',
            {},
            rooms.map(sec),
            rooms.some(q => q.lines.some(l => l.rows)) &&
              h('div', { class: 'wkey' }, 'Rows left: 3 = both sides, 3L or 3R = one side, * = partly done'),
          ),
          h(
            'div',
            {},
            side.map(sec),
            h(
              'section',
              { class: 'wsecn' },
              h('div', { class: 'wh' }, h('h2', {}, 'Standing')),
              s.standing
                .filter(q => q[1].length)
                .map(([t, a]) =>
                  h(
                    'div',
                    { class: 'wstand' },
                    h('b', {}, t),
                    a.map(y => h('span', {}, h('i', { class: 'cb' }), y, x('s:' + y, y))),
                  ),
                ),
            ),
            h(
              'section',
              { class: 'wsecn' },
              h('div', { class: 'wh' }, h('h2', {}, 'Weekend')),
              h(
                'div',
                { class: 'wweek' },
                h('span', {}, `Sat ${showDate(addDays(w, 5))}`),
                h('i', {}),
                h('span', {}, `Sun ${showDate(addDays(w, 6))}`),
                h('i', {}),
              ),
            ),
          ),
        ),
        h(
          'section',
          { class: 'wsecn wnotes' },
          h('div', { class: 'wh' }, h('h2', {}, 'Notes')),
          h(
            'textarea',
            {
              class: 'noprint',
              'data-k': 'wnote',
              'aria-label': 'Notes for this week',
              placeholder: 'Notes to print on this sheet',
              onchange: e => {
                const v = e.target.value.trim();
                editWeek(w, z => {
                  z.note = v;
                });
              },
            },
            s.note,
          ),
          s.note && h('p', { class: 'ponly' }, s.note),
          h('div', { class: 'wlines' }),
        ),
      ),

      s.hidden.length > 0 &&
        h(
          'section',
          { class: 'card noprint' },
          h('h2', {}, 'Hidden this week'),
          h(
            'div',
            { class: 'plines', style: 'margin-top:8px' },
            s.hidden.map(l =>
              h(
                'div',
                { class: 'pline' },
                h('span', {}, `${l.head}: ${l.t}`),
                h(
                  'button',
                  {
                    class: 'btn',
                    onclick: () =>
                      editWeek(w, z => {
                        z.hide = z.hide.filter(y => y !== l.id);
                      }),
                  },
                  'Show again',
                ),
              ),
            ),
          ),
        ),
    ];
  },
};
