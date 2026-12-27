import { TODAY } from '../clock.js';
import { colorOf } from '../data/strains.js';
import { strainCards } from '../greenhouse/strainCards.js';
import { recordBoard, trophyCase } from '../greenhouse/trophyCase.js';
import { h } from '../lib/dom.js';
import {
  average,
  daysBetween,
  isPositive,
  number,
  percent,
  poundRange,
  showDate,
  signedPercent,
  sum,
  toPounds,
  unique,
} from '../lib/format.js';
import {
  CYCLES,
  FIRST_CYCLE,
  averageYield,
  batches,
  batchesIn,
  expectedGrams,
  lastFull,
  targetFor,
} from '../model/batches.js';
import { chartCycles, currentCycle, cycleTotals, openCycles, partlyFinishedNote } from '../model/cycles.js';
import { IN_PROCESS, estimateFor, pastMisses } from '../model/estimates.js';
import { PLAN_RULES } from '../model/plans.js';
import { render, state } from '../router.js';
import { ROOM_ORDER, SETTINGS } from '../settings.js';
import { bars, chartCard, columns, lineChart } from '../ui/charts.js';
import { batchDialog } from '../ui/details.js';
import { selectField } from '../ui/fields.js';
import { helpLink, withHelp } from '../ui/help.js';
import { gradeBadge, strainLabel } from '../ui/labels.js';
import { growing, lively } from '../ui/look.js';
import { cycleColor } from '../ui/scheduleChart.js';
import { numeric, table } from '../ui/table.js';
import { leftOut } from './projections.js';

/* Every batch that is cut and not finished, oldest first */
function inProcessing() {
  const a = IN_PROCESS.map(b => [b, estimateFor(b)]);
  const known = a.filter(x => x[1]);
  const s = pastMisses.shuckedtotal;
  const w = pastMisses.wettotal;
  return h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'head' },
      h(
        'div',
        {},
        h('h2', {}, withHelp('In processing', 'estimate')),
        h(
          'p',
          { class: 'sub' },
          `${a.length} batch${a.length === 1 ? '' : 'es'} cut and not finished, oldest first. The filters above do not change this list.${known.length ? ` Estimated so far: ${number(toPounds(sum(known.map(x => x[1].total))))} lb in ${known.length} batch${known.length === 1 ? '' : 'es'}.` : ''}`,
        ),
      ),
    ),
    a.length
      ? table(
          [
            'Strain',
            'Room',
            'Cycle',
            'Stage',
            numeric('Days since cut'),
            'Based on',
            numeric('Total (lb)'),
            numeric('Flower and popcorn (lb)'),
            numeric('Trim (lb)'),
            numeric('Packaged so far'),
          ],
          a.map(([b, e]) => ({
            go: () => batchDialog(b),
            cells: [
              strainLabel(b.strain),
              `Flower ${b.room}`,
              b.cycle,
              b.status,
              daysBetween(b.cut, TODAY),
              e
                ? e.from === 'shucked'
                  ? 'Shucked weight'
                  : 'Wet weight'
                : h('span', { class: 'warn' }, isPositive(b.wet) ? 'Not enough history' : 'Needs wet weight'),
              e
                ? `${number(toPounds(e.total))} \u00B1${number(toPounds(e.total * e.off), e.total * e.off < 2268 ? 1 : 0)}`
                : '',
              e ? poundRange(e.fLo, e.fHi).replace(' lb', '') : '',
              e ? poundRange(e.tLo, e.tHi).replace(' lb', '') : '',
              e && e.packed
                ? e.packed / e.total < 0.01
                  ? 'Under 1%'
                  : percent(Math.min(1, e.packed / e.total))
                : '',
            ],
          })),
        )
      : h('p', { class: 'sub', style: 'margin-top:8px' }, 'Nothing is being processed.'),
    s.mean != null && w.mean != null
      ? h(
          'details',
          { style: 'margin-top:10px' },
          h('summary', {}, 'How good these estimates are'),
          h(
            'ul',
            { class: 'sub' },
            h('li', {}, `Tested on ${w.n} finished batches, each estimated only from earlier cycles.`),
            h(
              'li',
              {},
              `Total weight: off by ${percent(s.mean, 1)} on average from the shucked weight (worst ${percent(s.worst, 1)}), and ${percent(w.mean, 1)} from the wet weight (worst ${percent(w.worst, 1)}).`,
            ),
            h(
              'li',
              {},
              `Flower and popcorn: off by ${percent(pastMisses.shuckedflower.mean, 1)} from shucked and ${percent(pastMisses.wetflower.mean, 1)} from wet, because the split depends on how the batch sorts and trims.`,
            ),
            h('li', {}, 'Every range shown is wide enough to have held 8 of 10 past batches.'),
          ),
        )
      : null,
  );
}

/* Expected yield in pounds, at the bottom of Batches and strains. The filters above it do not change it. */
function expectedYield() {
  const T = chartCycles.map(cycleTotals);
  const c = +(state.yc || currentCycle());
  const a = ROOM_ORDER.flatMap(r => batchesIn(r, c));
  const tc = cycleTotals(c);
  const w = v => number(v) + ' lb';
  return [
    h('h1', { style: 'margin-top:8px' }, withHelp('Expected yield', 'expected')),
    chartCard(
      'Expected and actual weight by cycle',
      `All strains and rooms. Packaged flower and popcorn, in pounds. Expected uses the target each strain had going into that cycle. Estimated uses the weights of cut batches, once the whole cycle is weighed.${partlyFinishedNote(T)}`,
      columns(
        T.map(x => 'C' + x.c),
        [
          { name: 'Expected', v: T.map(x => x.lbp), color: 'var(--muted)' },
          { name: 'Estimated', v: T.map(x => x.lbe), color: 'var(--s3)' },
          { name: 'Actual', v: T.map(x => x.lbr), color: 'var(--s1)' },
        ],
        w,
        v => number(v),
      ),
      {
        legend: [
          ['Expected', 'var(--muted)'],
          ['Estimated from weight', 'var(--s3)'],
          ['Actual', 'var(--s1)'],
        ],
        head: [
          'Cycle',
          numeric('Expected (lb)'),
          numeric('Estimated (lb)'),
          numeric('Actual (lb)'),
          'Result',
          'Left out, no target',
        ],
        rows: T.map(x => [
          x.c,
          number(x.lbp),
          x.lbe ? number(x.lbe) : '',
          x.lbr ? number(x.lbr) : '',
          x.full
            ? signedPercent(x.lbr / x.lbp - 1) + ' against expected'
            : x.n
              ? `${x.n} of ${x.k} batches finished`
              : 'Not finished yet',
          x.x.join(', '),
        ]),
      },
    ),
    leftOut(T),
    h(
      'section',
      { class: 'card' },
      h(
        'div',
        { class: 'head', style: 'margin-bottom:8px' },
        h(
          'div',
          {},
          h('h2', {}, `Cycle ${c} by batch`),
          h(
            'p',
            { class: 'sub' },
            `Expected ${number(tc.lbp)} lb of flower and popcorn${tc.x.length ? `, without ${tc.x.join(' and ')}` : ''}.`,
          ),
        ),
        h(
          'div',
          { class: 'filters' },
          selectField(
            'Cycle',
            'yc',
            openCycles.map(x => [x, 'Cycle ' + x]),
            String(c),
          ),
        ),
      ),
      table(
        [
          'Room',
          'Strain',
          'Cut date',
          'Status',
          numeric('Plants'),
          numeric('Canopy (sq ft)'),
          numeric('Target (g/sq ft)'),
          numeric('Expected (lb)'),
        ],
        a.map(b => ({
          go: () => batchDialog(b),
          cells: [
            `Flower ${b.room}`,
            strainLabel(b.strain),
            showDate(b.cut),
            b.status,
            b.plants ? number(b.plants) : 'Not set',
            b.sqft ? number(b.sqft, 1) : '',
            b.tg ? number(b.tg, 1) : 'None',
            b.tg ? number(toPounds(expectedGrams(b))) : '',
          ],
        })),
      ),
    ),
  ];
}

export const batchesPage = {
  title: 'Batches and strains',
  draw: () => {
    const st = state.strain || '';
    const rm = state.room || '';
    const started = unique(batches.filter(b => b.status !== 'Planned').map(b => b.cycle))
      .filter(c => c >= FIRST_CYCLE)
      .sort((a, b) => a - b);
    const minC = +(state.cf || Math.max(started[0], lastFull - 4));
    const maxC = Math.max(minC, +(state.ct || started.at(-1)));
    const pick = batches.filter(
      b =>
        (!st || b.strain === st) &&
        (!rm || b.room === +rm) &&
        b.cycle >= minC &&
        b.cycle <= maxC &&
        b.status !== 'Planned',
    );
    const fin = pick.filter(b => b.y);
    const topC = fin.length ? Math.max(...fin.map(b => b.cycle)) : null;
    const cyc = CYCLES.filter(c => c >= Math.min(...fin.map(b => b.cycle)) && c <= (topC || 0));
    const span = cyc.length > 1 ? `Cycles ${cyc[0]} to ${topC}` : `Cycle ${topC}`;
    const trend = cyc.map(c => averageYield(fin.filter(b => b.cycle === c)));
    /* One bar per batch when a room or strain is picked, otherwise one bar per strain averaged over the cycles picked */
    const each = !!(rm || st);
    const need = Math.min(PLAN_RULES.proven, cyc.length);
    const few = a => !each && a.length < need;
    const nameOf = b =>
      each ? [`C${b.cycle}`, !st && b.strain, !rm && `Flower ${b.room}`].filter(Boolean).join(' ') : b.strain;
    const per = unique(fin.map(nameOf))
      .map(x => {
        const a = fin.filter(b => nameOf(b) === x);
        const g = a.filter(b => b.tg);
        return {
          n:
            each && a.length > 1
              ? `${x} (${a.length} batches)`
              : few(a)
                ? `${x} (${a.length} batch${a.length > 1 ? 'es' : ''})`
                : x,
          dim: few(a),
          vn: 'Yield',
          v: averageYield(a),
          t: g.length ? sum(g.map(expectedGrams)) / sum(g.map(b => b.sqft)) : null,
          a,
          c: each ? a[0].cycle : 0,
          color: each ? cycleColor(a[0].cycle) : colorOf(x),
        };
      })
      .sort((a, b) => b.c - a.c || a.dim - b.dim || b.v - a.v);
    const noT = fin.filter(b => !b.tg).length;
    const share = b => b.t / (b.f + b.p + b.t);
    const cols = [
      ['Strain', b => b.strain],
      ['Room', b => b.room],
      ['Cycle', b => b.cycle],
      ['Harvest batch', b => b.hb],
      ['Cut date', b => b.cut],
      ['Status', b => b.status],
      ['Grade', b => b.grade || 'Z'],
      ['THC', b => b.thc || 0, 1],
      ['Yield (g/sq ft)', b => b.y || 0, 1],
      ['Against target', b => b.dev ?? 9, 1],
      ['Trim share', b => (b.y ? share(b) : 0), 1],
    ];
    const wrap = h('div', { class: 'batches' });
    const COL_HELP = {
      Status: 'status-words',
      Grade: 'grade',
      'Yield (g/sq ft)': 'yield',
      'Against target': 'against',
      'Trim share': 'trim',
    };
    const drawT = () => {
      const k = state.sort ?? 4;
      const dir = state.dir ?? -1;
      const qq = (state.q || '').trim().toLowerCase();
      const rows = pick
        .filter(b => {
          const z = state.stage || 'f';
          return z === 'a' || (z === 'f') === (b.status === 'Finished');
        })
        .filter(b => !qq || (b.strain + ' ' + b.hb + ' ' + b.pb).toLowerCase().includes(qq))
        .sort((a, b) => {
          const x = cols[k][1](a);
          const y = cols[k][1](b);
          return (x < y ? -1 : x > y ? 1 : 0) * dir;
        });
      wrap.replaceChildren(
        h(
          'table',
          {},
          h(
            'thead',
            {},
            h(
              'tr',
              {},
              cols.map((c, i) =>
                h(
                  'th',
                  {
                    class: c[2] ? 'num' : null,
                    scope: 'col',
                    'aria-sort': i === k ? (dir > 0 ? 'ascending' : 'descending') : null,
                  },
                  h(
                    'button',
                    {
                      onclick: () => {
                        state.dir = i === k ? -dir : 1;
                        state.sort = i;
                        drawT();
                      },
                    },
                    c[0] + (i === k ? (dir > 0 ? ' \u25B2' : ' \u25BC') : ''),
                  ),
                  COL_HELP[c[0]] && helpLink(COL_HELP[c[0]], c[0]),
                ),
              ),
            ),
          ),
          h(
            'tbody',
            {},
            rows.map(b =>
              h(
                'tr',
                {
                  class: 'click',
                  tabindex: 0,
                  onclick: () => batchDialog(b),
                  onkeydown: e => e.key === 'Enter' && batchDialog(b),
                },
                h('td', {}, strainLabel(b.strain)),
                h('td', {}, `Flower ${b.room}`),
                h('td', {}, b.cycle),
                h('td', {}, b.hb),
                h('td', {}, showDate(b.cut, 1)),
                h('td', {}, b.status),
                h('td', {}, gradeBadge(b)),
                h('td', { class: 'num' }, b.thc ? number(b.thc, 1) + '%' : ''),
                h('td', { class: 'num' }, b.y ? number(b.y, 1) : ''),
                h(
                  'td',
                  { class: 'num' },
                  !b.y
                    ? ''
                    : b.dev == null
                      ? h('span', { class: 'sub' }, 'No target')
                      : h('span', { class: b.dev < 0 ? 'down' : 'up' }, signedPercent(b.dev)),
                ),
                h('td', { class: 'num' }, b.y ? percent(share(b)) : ''),
              ),
            ),
          ),
        ),
        rows.length ? '' : h('p', { class: 'sub', style: 'padding:16px 0' }, 'No batches match.'),
      );
    };
    drawT();
    return [
      h(
        'div',
        {},
        h('h1', {}, withHelp('Batches and strains', 'p-batches')),
        h(
          'p',
          { class: 'sub' },
          `A batch\u2019s target is the average yield of that strain\u2019s A and B batches in the ${SETTINGS.targetCycles} finished cycles before it. Test blocks under ${SETTINGS.targetMinArea} sq ft do not count.`,
        ),
      ),
      lively() && recordBoard(),
      h(
        'div',
        { class: 'filters' },
        selectField(
          'From cycle',
          'cf',
          started.map(c => [c, `Cycle ${c}`]),
          String(minC),
        ),
        h(
          'label',
          {},
          'To cycle',
          h(
            'select',
            {
              'data-k': 'ct',
              onchange: e => {
                state.ct = e.target.value;
                render('ct');
              },
            },
            started
              .filter(c => c >= minC)
              .map(c =>
                h(
                  'option',
                  { value: c, selected: c === maxC },
                  `Cycle ${c}${c > lastFull ? ' (in progress)' : ''}`,
                ),
              ),
          ),
        ),
        selectField(
          'Strain',
          'strain',
          [
            ['', 'All strains'],
            ...unique(batches.filter(b => b.status !== 'Planned').map(b => b.strain))
              .sort((a, b) => a.localeCompare(b))
              .map(x => [x, x]),
          ],
          '',
        ),
        selectField('Room', 'room', [['', 'All rooms'], ...[1, 2, 3, 4, 5].map(x => [x, 'Flower ' + x])], ''),
        selectField(
          'Batches listed',
          'stage',
          [
            ['f', 'Finished'],
            ['p', 'In progress'],
            ['a', 'All'],
          ],
          'f',
        ),
      ),
      growing() && fin.length ? strainCards(fin, st) : null,
      lively() && trophyCase(),
      !fin.length
        ? h(
            'section',
            { class: 'card' },
            h(
              'p',
              { class: 'sub' },
              'No finished batches match. Try more cycles, or change the strain or room.',
            ),
          )
        : h(
            'div',
            { class: 'grid2' },
            chartCard(
              withHelp('Yield against target', 'target'),
              (each
                ? `Every finished batch in ${span}, newest first, g/sq ft. The dashed line is its target.`
                : `Average for each strain in ${span}, g/sq ft. The dashed line is its average target.${per.some(x => x.dim) ? ` Faded strains have fewer than ${need} batches, too few to rank, so they are listed last.` : ''}`) +
                (noT ? ` ${noT} batch${noT > 1 ? 'es' : ''} had no target.` : ''),
              bars(per, v => number(v, 1)),
              {
                legend: [
                  ...(each ? unique(per.map(x => x.c)).map(c => [`Cycle ${c}`, cycleColor(c)]) : []),
                  ['Target', '', 1],
                ],
                head: [
                  each ? 'Batch' : 'Strain',
                  numeric('Batches'),
                  numeric('Yield'),
                  numeric('Target'),
                  numeric('THC'),
                  numeric('Trim share'),
                ],
                rows: per.map(p => [
                  p.n,
                  p.a.length,
                  number(p.v, 1),
                  p.t ? number(p.t, 1) : 'None',
                  number(average(p.a.map(b => b.thc)), 1) + '%',
                  percent(sum(p.a.map(b => b.t)) / sum(p.a.map(b => b.f + b.p + b.t))),
                ]),
              },
            ),
            chartCard(
              withHelp('Yield by cycle', 'yield'),
              `Average g/sq ft${st ? ' for ' + st : ''}${rm ? ' in Flower ' + rm : ''}. The scale does not start at zero.`,
              lineChart(
                cyc.map(c => 'C' + c),
                trend,
                v => number(v, 1),
                st ? targetFor(st) : null,
                300,
              ),
              {
                head: ['Cycle', numeric('Yield (g/sq ft)')],
                rows: cyc.map((c, i) => [c, trend[i] == null ? 'Not grown' : number(trend[i], 1)]),
              },
            ),
          ),
      h(
        'section',
        { class: 'card' },
        h(
          'div',
          { class: 'head', style: 'margin-bottom:8px' },
          h(
            'div',
            {},
            h('h2', {}, 'Batches'),
            h('p', { class: 'sub' }, 'Click a row for the full record, or a heading to sort.'),
          ),
          h('input', {
            type: 'search',
            placeholder: 'Find a strain or batch number',
            style: 'min-width:260px',
            'aria-label': 'Find a batch',
            value: state.q || '',
            oninput: e => {
              state.q = e.target.value;
              drawT();
            },
          }),
        ),
        wrap,
      ),
      inProcessing(),
      ...expectedYield(),
    ];
  },
};
