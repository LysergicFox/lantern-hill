import { colorOf } from '../data/strains.js';
import { $, h } from '../lib/dom.js';
import { daysBetween, number, showDate, unique } from '../lib/format.js';
import { planBatch, roomPlan, thcRecord, withSizes } from '../model/plans.js';
import { schedule } from '../model/schedule.js';
import { IPM_PRODUCTS, tagged } from '../ui/ipmTags.js';
import { calm } from '../ui/look.js';
import { lamp } from '../ui/menu.js';
import { hideTip, showTip } from '../ui/tooltip.js';
import { lampAt, ramp, rgba, toRgb } from './color.js';
import { picture } from './pictures.js';
import { drawPlant } from './plants.js';
import { drenchIn } from './rooms.js';

/* ----- Greenhouse enhanced: small rooms, for Planner and IPM ----- */
const plantPic = (p, st, kind = '') => {
  const q = Math.round(p * 15) / 15;
  return picture(`plant ${q} ${st} ${kind}`, 46, 92, c => {
    c.translate(23, 91);
    c.scale(0.4, 0.4);
    drawPlant(c, {
      age: kind === 'mom' ? 0.62 : ramp(q * 61, -6, 30),
      bud: kind === 'mom' ? 0 : ramp(q * 61, 12, 55),
      late: ramp(q, 0.68, 1),
      color: toRgb(st ? colorOf(st) : '#cfe3c4'),
      seed: (kind ? 71 : 9) + (Math.round(q * 15) % 4),
      rich: true,
    });
  });
};

/* A list of strains and rows as 10 half rows. null is a row nobody planned */
const halfRows = list => {
  const o = [];
  let at = 0;
  const cuts = list.map(x => [x.s, (at += x.rows)]);
  for (let i = 0; i < 10; i++) {
    const x = (i + 0.5) / 2;
    o.push(cuts.find(c => x < c[1] + 1e-9)?.[0] || null);
  }
  return o;
};

function miniRoom(cells, { p = 1, kind = '', on = true, wet = false, was = null, ago = 0 } = {}) {
  const l = on ? lampAt(kind ? 0.3 : p) : [70, 96, 86];
  return h(
    'div',
    { class: 'mini' + (on ? '' : ' off') + (wet ? ' wet' : ''), style: `--lampc:${rgba(l)}` },
    h(
      'div',
      { class: 'mlamps' },
      [0, 1, 2, 3, 4].map(() => h('i', {})),
    ),
    cells.map((st, i) => [
      h('u', {
        style: `left:${2.2 + (i >> 1) * 19.2 + (i & 1) * 8.6}%;background:${st == null ? 'transparent' : st ? colorOf(st) : '#7f9a88'}`,
        class: st == null ? 'none' : null,
      }),
      st == null
        ? null
        : h('img', {
            class: 'sway' + (was && was[i] !== st ? ' in' : ''),
            src: plantPic(p, st, kind),
            alt: '',
            width: 46,
            height: 92,
            style: `left:${6.4 + (i >> 1) * 19.2 + (i & 1) * 8.6}%;animation-delay:${-(i * 0.73) % 4}s;--g:${-ago}ms`,
          }),
    ]),
    h('div', { class: 'mbench' }),
    wet
      ? h(
          'div',
          { class: 'mdrips' },
          [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i =>
            h('i', { style: `left:${6 + i * 11}%;animation-delay:${-(i * 0.37) % 1.3}s` }),
          ),
        )
      : null,
  );
}

/* Planner: the five rooms of the cycle as they are planned now */
const plannedBefore = {};

export function plannerScene(c, rooms, lbs) {
  return h(
    'section',
    { class: 'minis5', 'aria-label': `Cycle ${c} as planned` },
    rooms.map(x => {
      const cells = halfRows(x.list);
      const k = c + '-' + x.r;
      const w0 = plannedBefore[k];
      const now = performance.now();
      const moved = w0 && w0.cells.join() !== cells.join();
      const w = (plannedBefore[k] = moved ? { cells, old: w0.cells, at: now } : w0 || { cells });
      const was = w.old && now - w.at < 800 ? w.old : null;
      const no = unique(x.bs.filter(b => !b.tg).map(b => b.strain));
      const v = lbs(x.bs);
      const prev = x.last.c ? lbs(withSizes(x.r, x.last.list).map(y => planBatch(y, x.r, c))) : 0;
      const d = Math.round(v) - Math.round(prev);
      const risk = unique(x.list.map(y => y.s))
        .map(st => [st, thcRecord(st).label])
        .filter(y => y[1] === 'Risky' || y[1] === 'Watch');
      return h(
        'button',
        {
          class: 'mcard',
          'data-k': 'mr' + x.r,
          onclick: () => {
            const e = $(`[data-room="${x.r}"]`);
            e?.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
          },
        },
        miniRoom(cells, { was, ago: was ? Math.round(now - w.at) : 0 }),
        h(
          'span',
          { class: 'mtop' },
          h('b', {}, `Flower ${x.r}`),
          h('span', { class: 'mlb' }, v ? `${number(v)} lb` : 'No target'),
        ),
        h(
          'span',
          { class: 'sub' },
          no.length
            ? `Without ${no.join(' and ')}`
            : !x.last.c || !prev
              ? ''
              : d
                ? `${number(Math.abs(d))} lb ${d > 0 ? 'more' : 'less'} than Cycle ${x.last.c}\u2019s plan`
                : `Same as Cycle ${x.last.c}\u2019s plan`,
        ),
        risk.map(([st, l]) =>
          h('span', { class: 'mrisk' }, lamp(l === 'Risky' ? '--crit' : '--warn'), `${l} on THC: ${st}`),
        ),
      );
    }),
  );
}

/* IPM: the rooms on the day of the next drench, and what each one gets */
export function drenchScene(x) {
  const line = w => x.l.slice(1).filter(y => /^(Veg|Mom)/.test(y) && y.split(' - ')[0].includes(w));
  const extra = a =>
    IPM_PRODUCTS.map(p => p[0]).filter(p =>
      a.some(y => y.split(' - ').slice(1).join().toLowerCase().includes(p.toLowerCase())),
    );
  const product = x.l[0].split(' (')[0];
  const tile = (name, room, on, ex, note) =>
    h(
      'div',
      { class: 'mcard' + (on ? '' : ' idle') },
      room,
      h('span', { class: 'mtop' }, h('b', {}, name), !on && h('span', { class: 'sub' }, 'No drench')),
      on && h('span', { class: 'mtags' }, tagged(product), ex.map(tagged)),
      note && h('span', { class: 'sub' }, note),
    );
  return h(
    'section',
    { class: 'minis5 seven noprint', 'aria-label': `Rooms on ${showDate(x.d)}` },
    [1, 2, 3, 4, 5].map(r => {
      const s0 = schedule.find(y => y.r === r && y.start <= x.d && y.cut >= x.d);
      const d = drenchIn(r, x.d);
      const list = s0 && roomPlan(r, s0.c)?.list;
      return tile(
        `Flower ${r}`,
        miniRoom(s0 ? (list ? halfRows(list).map(y => y || '') : Array(10).fill('')) : Array(10).fill(null), {
          p: s0 ? daysBetween(s0.start, x.d) / daysBetween(s0.start, s0.cut) : 0,
          on: !!s0,
          wet: !!d,
        }),
        !!d,
        d ? d.extra : [],
        s0 ? `Day ${daysBetween(s0.start, x.d)}` : 'Empty that day',
      );
    }),
    ...[
      ['Veg', 'veg', 0.02],
      ['Mom', 'mom', 0.2],
    ].map(([w, kind, p]) => {
      const a = line(w);
      return tile(
        w,
        miniRoom(Array(10).fill(''), { p, kind, wet: a.length > 0 }),
        a.length > 0,
        extra(a),
        w === 'Mom' && a.length && x.n?.length
          ? h(
              'span',
              {
                onpointermove: e =>
                  showTip(
                    e,
                    'Moms only',
                    x.n.map(y => ['', y]),
                  ),
                onpointerleave: hideTip,
              },
              'Plus the moms only mix',
            )
          : null,
      );
    }),
  );
}
