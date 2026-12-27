import { TODAY } from '../clock.js';
import { colorOf } from '../data/strains.js';
import { plannerScene } from '../greenhouse/miniRooms.js';
import { h } from '../lib/dom.js';
import { daysBetween, number, percent, showDate, sum, toPounds, unique } from '../lib/format.js';
import { thcRules } from '../model/alerts.js';
import { FIRST_CYCLE, expectedGrams, finished } from '../model/batches.js';
import {
  CHOICES,
  PLAN_CYCLES,
  PLAN_RULES,
  decideBy,
  editPlan,
  editRoom,
  hasLittleData,
  lastPlan,
  planBatch,
  roomPlan,
  scoreFor,
  scores,
  shownPlan,
  strainList,
  thcRecord,
  trays,
  undoPlan,
  withSizes,
} from '../model/plans.js';
import { turnFor } from '../model/schedule.js';
import { editor, saved } from '../model/store.js';
import { render, state } from '../router.js';
import { ROOM_ORDER, SETTINGS } from '../settings.js';
import { editBar } from '../ui/editBar.js';
import { withHelp } from '../ui/help.js';
import { strainLabel } from '../ui/labels.js';
import { lively } from '../ui/look.js';
import { numeric, table } from '../ui/table.js';

const pickStrain = (cur, key, fn, first) =>
  h(
    'select',
    { 'data-k': key, 'aria-label': 'Strain', onchange: e => e.target.value && fn(e.target.value) },
    first && h('option', { value: '' }, first),
    CHOICES.map(([t, a]) =>
      h(
        'optgroup',
        { label: t },
        a.map(s => h('option', { value: s, selected: s === cur }, s)),
      ),
    ),
  );

const pickRows = (cur, key, fn) =>
  h(
    'select',
    { 'data-k': key, 'aria-label': 'Rows', style: 'min-width:92px', onchange: e => fn(+e.target.value) },
    [1, 2, 3, 4, 5].map(n => h('option', { value: n, selected: n === cur }, `${n} row${n > 1 ? 's' : ''}`)),
  );

export const plannerPage = {
  title: 'Planner',
  draw: () => {
    const title = h(
      'div',
      {},
      h('h1', {}, withHelp('Cycle planner', 'p-planner')),
      h(
        'p',
        { class: 'sub' },
        'Choose strains for the next cycles. Drafts are used on the schedule until the cycle is in your workbooks.',
      ),
    );
    if (!PLAN_CYCLES.all.length)
      return [
        title,
        h('section', { class: 'card' }, h('p', { class: 'sub' }, 'No upcoming cycles are in Room Schedule.')),
      ];
    const c = +(state.pn || PLAN_CYCLES.open[0] || PLAN_CYCLES.all[0]);
    const z = saved.plans?.[c];
    const rooms = ROOM_ORDER.filter(r => turnFor(r, c)).map(r => {
      const p = shownPlan(r, c);
      const list = withSizes(r, p.list);
      const bs = list.map(x => planBatch(x, r, c));
      const d = decideBy(r, c);
      return { r, p, list, bs, d, rows: sum(list.map(x => x.rows)), last: lastPlan(r, c) };
    });
    const flat = rooms.flatMap(x => x.bs);
    const lbs = a => toPounds(sum(a.map(expectedGrams)));
    const noT = unique(flat.filter(b => !b.tg).map(b => b.strain));
    const prev = ROOM_ORDER.flatMap(r => {
      const p = roomPlan(r, c - 1);
      return p ? withSizes(r, p.list).map(x => planBatch(x, r, c)) : [];
    });
    const prevNo = unique(prev.filter(b => !b.tg).map(b => b.strain));
    const book = rooms.every(x => x.p.src === 'book');
    const left = rooms.filter(x => x.p.src === 'copy').length;
    const without = a => (a.length ? `, without ${a.join(' and ')}` : '');
    const inPlan = s => sum(flat.filter(b => b.strain === s).map(b => b.rows));
    const needs = z?.needs || [];
    const warnings = x => {
      const o = [];
      x.list.forEach(y => {
        const t = thcRecord(y.s);
        const n = finished.filter(b => b.strain === y.s).length;
        if (t.label === 'Risky' || t.label === 'Watch')
          o.push([
            t.label === 'Risky' ? 'down' : 'warn',
            `${y.s}: ${t.label.toLowerCase()} on THC, ${t.why}`,
          ]);
        if (n < PLAN_RULES.proven)
          o.push([
            'sub',
            n
              ? `${y.s}: only ${n} finished batch${n > 1 ? 'es' : ''} to go on, last in Cycle ${scoreFor(y.s).last}`
              : `${y.s}: no finished batches on record`,
          ]);
        if (strainList[y.s]?.reserve === 0) o.push(['sub', `${y.s}: not approved for the Reserve line`]);
        if (x.p.src === 'draft' && x.d && x.d < TODAY && !x.last.list.some(l => l.s === y.s))
          o.push([
            'down',
            `Mom cuts for this room were due ${showDate(x.d)}. Check that you have moms for ${y.s}`,
          ]);
      });
      if (x.rows !== PLAN_RULES.rows) o.push(['down', `${x.rows} of ${PLAN_RULES.rows} rows planned`]);
      if (unique(x.list.map(y => y.s)).length < x.list.length)
        o.push(['down', 'The same strain is listed twice']);
      return o;
    };
    const card = x => {
      const { r, p, list, d } = x;
      const ed = p.src !== 'book';
      const late = d && d < TODAY;
      const n = d ? daysBetween(TODAY, d) : 0;
      return h(
        'section',
        { class: 'card proom', 'data-room': r },
        h(
          'div',
          { class: 'head', style: 'align-items:baseline' },
          h('h2', {}, `Flower ${r}`),
          h(
            'span',
            { class: p.src === 'copy' ? 'warn' : 'sub' },
            p.src === 'book'
              ? 'In your workbook'
              : p.src === 'draft'
                ? 'Draft saved'
                : `Copied from Cycle ${p.from}, not saved`,
          ),
        ),
        h(
          'p',
          { class: p.src === 'copy' && d && n <= PLAN_RULES.decideDays ? 'down' : 'sub' },
          !d
            ? 'No mom cut date in Mom Rotation.'
            : late
              ? `Mom cuts were due ${showDate(d)}.`
              : `Decide by ${showDate(d)}, when mom cuts are due (${n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`}).`,
        ),
        h(
          'div',
          { class: 'plines' },
          list.map((y, i) =>
            h(
              'div',
              { class: 'pline' },
              ed
                ? [
                    h('i', { class: 'sw', style: `background:${colorOf(y.s)}` }),
                    pickStrain(y.s, `ps${r}-${i}`, v =>
                      editRoom(c, r, a => {
                        a[i].s = v;
                      }),
                    ),
                    pickRows(y.rows, `pr${r}-${i}`, v =>
                      editRoom(c, r, a => {
                        a[i].rows = v;
                      }),
                    ),
                    h(
                      'button',
                      {
                        class: 'btn',
                        'aria-label': `Remove ${y.s}`,
                        onclick: () =>
                          editRoom(c, r, a => {
                            a.splice(i, 1);
                          }),
                      },
                      'Remove',
                    ),
                  ]
                : [strainLabel(y.s), h('span', { class: 'sub' }, `${y.rows} row${y.rows > 1 ? 's' : ''}`)],
              h(
                'span',
                { class: 'num plb' },
                x.bs[i].tg ? `${number(toPounds(expectedGrams(x.bs[i])))} lb` : 'No target',
              ),
            ),
          ),
        ),
        ed &&
          h(
            'div',
            { class: 'wbar' },
            pickStrain(
              '',
              `pa${r}`,
              v =>
                editRoom(c, r, a => {
                  a.push({ s: v, rows: Math.min(5, Math.max(1, PLAN_RULES.rows - sum(a.map(q => q.rows)))) });
                }),
              'Add a strain...',
            ),
            p.src === 'copy' &&
              h(
                'button',
                { class: 'btn', 'data-k': `pk${r}`, onclick: () => editRoom(c, r, () => {}) },
                'Keep as is',
              ),
          ),
        warnings(x).map(([k, t]) => h('p', { class: k, style: 'font-size:13px' }, t)),
      );
    };
    const met = q => inPlan(q.s) >= q.rows;
    const where = s => unique(flat.filter(b => b.strain === s).map(b => `Flower ${b.room}`)).join(' and ');
    const th = t =>
      h(
        'span',
        {
          class:
            t.label === 'Safe' ? 'up' : t.label === 'Watch' ? 'warn' : t.label === 'Risky' ? 'down' : 'sub',
        },
        t.label,
      );
    const scoreRows = a =>
      a.map(x => ({
        go: () => {
          Object.assign(state, { strain: x.st, room: '', cf: FIRST_CYCLE, ct: null });
          location.hash = 'batches';
        },
        cells: [
          strainLabel(x.st),
          th(x.thc),
          x.thc.n ? number(x.thc.mean, 1) + '%' : '',
          x.thc.n ? number(x.thc.lo.labThc, 2) + '%' : '',
          number(x.y, 1),
          x.sd == null ? '' : '\u00B1' + number(x.sd, 1),
          percent(x.trim),
          x.n,
          `C${x.last}`,
          strainList[x.st]?.reserve === 1 ? 'Yes' : strainList[x.st]?.reserve === 0 ? 'No' : '',
          inPlan(x.st) || '',
        ],
      }));
    const head = [
      'Strain',
      withHelp('THC', 'thc'),
      numeric('Average'),
      numeric('Lowest'),
      numeric('Yield'),
      numeric('Varies'),
      numeric('Trim'),
      numeric('Batches'),
      'Last',
      'Reserve',
      numeric('Rows planned'),
    ];
    const typed = rooms.filter(x => x.p.src !== 'book');
    return [
      h('div', { class: 'head' }, title, h('div', { class: 'wbar' }, editBar())),
      h(
        'div',
        { class: 'head' },
        h(
          'div',
          { class: 'filters' },
          h(
            'label',
            {},
            'Cycle',
            h(
              'select',
              {
                'data-k': 'pn',
                onchange: e => {
                  state.pn = e.target.value;
                  render('pn');
                },
              },
              PLAN_CYCLES.all.map(y =>
                h(
                  'option',
                  { value: y, selected: y === c },
                  `Cycle ${y}${PLAN_CYCLES.open.includes(y) ? '' : ' (in your workbook)'}`,
                ),
              ),
            ),
          ),
        ),
        editor.undoP.length > 0 &&
          h('button', { class: 'btn', 'data-k': 'pundo', onclick: undoPlan }, 'Undo'),
      ),
      h(
        'section',
        { class: 'card' },
        h(
          'div',
          { class: 'pstats' },
          h(
            'div',
            {},
            h('div', { class: 'sub' }, `Cycle ${c} expected`),
            h('div', { class: 'v' }, `${number(lbs(flat))} lb`),
            h('div', { class: 'sub' }, `Flower and popcorn${without(noT)}`),
          ),
          h(
            'div',
            {},
            h('div', { class: 'sub' }, `Cycle ${c - 1}, same targets`),
            h('div', { class: 'v' }, prev.length ? `${number(lbs(prev))} lb` : 'Not planned'),
            h('div', { class: 'sub' }, prev.length ? `Flower and popcorn${without(prevNo)}` : ''),
          ),
          h(
            'div',
            {},
            h('div', { class: 'sub' }, 'Rooms decided'),
            h('div', { class: 'v' }, `${rooms.length - left} of ${rooms.length}`),
            h(
              'div',
              { class: 'sub' },
              book ? 'All in your workbook' : left ? 'The rest are copies of the last cycle' : 'All saved',
            ),
          ),
          h(
            'div',
            {},
            h('div', { class: 'sub' }, 'Buyer requests met'),
            h(
              'div',
              { class: 'v' },
              needs.length ? `${needs.filter(met).length} of ${needs.length}` : 'None entered',
            ),
            h('div', { class: 'sub' }, needs.length ? 'See below' : ''),
          ),
        ),
      ),
      lively() && plannerScene(c, rooms, lbs),
      h(
        'div',
        { class: 'pgrid' },
        h(
          'div',
          { class: 'pcol' },
          rooms.map(card),
          h(
            'section',
            { class: 'card proom' },
            h('h2', {}, 'Buyer requests'),
            needs.length
              ? h(
                  'div',
                  { class: 'plines' },
                  needs.map((q, i) =>
                    h(
                      'div',
                      { class: 'pline' },
                      h('i', { class: 'sw', style: `background:${colorOf(q.s)}` }),
                      pickStrain(q.s, `qs${i}`, v =>
                        editPlan(c, w => {
                          w.needs[i].s = v;
                        }),
                      ),
                      pickRows(q.rows, `qr${i}`, v =>
                        editPlan(c, w => {
                          w.needs[i].rows = v;
                        }),
                      ),
                      h(
                        'button',
                        {
                          class: 'btn',
                          'aria-label': `Remove request for ${q.s}`,
                          onclick: () =>
                            editPlan(c, w => {
                              w.needs.splice(i, 1);
                            }),
                        },
                        'Remove',
                      ),
                      h(
                        'span',
                        { class: 'plb ' + (met(q) ? 'up' : 'down') },
                        met(q)
                          ? `Met, ${where(q.s)}`
                          : inPlan(q.s)
                            ? `${inPlan(q.s)} of ${q.rows} rows`
                            : 'Not in the plan',
                      ),
                    ),
                  ),
                )
              : h('p', { class: 'sub' }, 'No requests entered for this cycle.'),
            pickStrain(
              '',
              'qa',
              v =>
                editPlan(c, w => {
                  w.needs.push({ s: v, rows: 1 });
                }),
              'Add a request...',
            ),
            h(
              'textarea',
              {
                'data-k': 'qn',
                'aria-label': 'Notes for this cycle',
                placeholder: 'Notes from the buyer or for this cycle',
                onchange: e => {
                  const v = e.target.value.trim();
                  editPlan(c, w => {
                    w.note = v;
                  });
                },
              },
              z?.note || '',
            ),
          ),
        ),
        h(
          'section',
          { class: 'card pscore' },
          h('h2', {}, withHelp('Strain scorecard', 'scorecard')),
          h(
            'p',
            { class: 'sub', style: 'margin-bottom:8px' },
            `THC safety first, because under ${SETTINGS.thcMin}% cannot be sold in stores, then yield. Yield is the average of the last ${PLAN_RULES.recent} finished batches, g/sq ft. Click a strain for its batches.`,
          ),
          h('h3', { style: 'margin-top:12px' }, `Proven: ${PLAN_RULES.proven} or more finished batches`),
          table(head, scoreRows(scores.filter(x => !hasLittleData(x)))),
          h(
            'h3',
            { style: 'margin-top:18px' },
            `Little data: 1 or 2 finished batches since Cycle ${FIRST_CYCLE}`,
          ),
          table(['Strain', 'THC', ...head.slice(2)], scoreRows(scores.filter(hasLittleData))),
          h(
            'details',
            { style: 'margin-top:12px' },
            h('summary', {}, 'What Safe, Watch and Risky mean'),
            h(
              'ul',
              { class: 'sub' },
              thcRules().map(x => h('li', {}, x)),
              h(
                'li',
                {},
                'Varies: how far batches usually land from the strain\u2019s average, in g/sq ft. Smaller is steadier.',
              ),
            ),
          ),
        ),
      ),
      typed.length
        ? h(
            'section',
            { class: 'card' },
            h('h2', {}, 'To enter in Cycle Plan'),
            h(
              'p',
              { class: 'sub', style: 'margin-bottom:8px' },
              `In your workbook\u2019s order. Once Cycle ${c} is in Cycle Plan or Batch History, the workbook is used and these drafts are ignored.`,
            ),
            table(
              [
                'Room',
                'Genetic',
                numeric('# of rows'),
                numeric('Cuts per room'),
                numeric('Clone trays'),
                numeric('Needed per room'),
                numeric('Transplant total'),
                'Clone',
                'Transplant',
                'Harvest',
              ],
              typed.flatMap(x => {
                const s = turnFor(x.r, c);
                return x.list.map((y, i) => [
                  i ? '' : `Flower #${x.r}${x.p.src === 'copy' ? ' (not saved)' : ''}`,
                  y.s,
                  y.rows,
                  trays(y.rows) * PLAN_RULES.perTray,
                  trays(y.rows),
                  y.plants,
                  Math.round(y.plants * PLAN_RULES.extra),
                  showDate(s.clone, 1),
                  showDate(s.transplant, 1),
                  showDate(s.cut, 1),
                ]);
              }),
            ),
          )
        : null,
    ];
  },
};
