import { TODAY } from '../clock.js';
import { clonePic, dryPic, momPic, stagePic, vegPic } from '../greenhouse/pictures.js';
import { h, svg } from '../lib/dom.js';
import {
  MONTHS,
  addDays,
  addMonths,
  daysBetween,
  monthName,
  percent,
  showDate,
  toTime,
} from '../lib/format.js';
import { MOMS, MOM_ROWS, isRoom, momFor, momName } from '../model/moms.js';
import { strainNames, strainsPlanned } from '../model/plans.js';
import { WORK_TASKS, goProgress, knownProgress, progressText, workDate } from '../model/progress.js';
import { dryEnd, roomNow, schedule } from '../model/schedule.js';
import { ROOM_ORDER } from '../settings.js';
import { growing } from './look.js';
import { hoverable } from './tooltip.js';

/* ===== schedule chart: the same dates by room or by stage. Color is the cycle, bright is happening today. =====
   Three colors, checked for color blindness. They repeat every three cycles, and every bar also names its cycle. */
const CYCLE_COLORS = ['#1f6fd1', '#9a6700', '#b8327f'];

export const cycleColor = c => CYCLE_COLORS[c % 3];
const TAGS = { clean1: 'U1', defol1: 'D1', trellis: 'T', clean2: 'U2', defol2: 'D2', finalClean: 'FC' };

export function scheduleChart(view, from, to, shown) {
  return W0 => {
    const W = Math.max(W0, 860);
    const L = 112;
    const T = 50;
    const n = daysBetween(from, to);
    const px = (W - L) / n;
    const X = d => L + px * Math.min(n, Math.max(0, daysBetween(from, d)));
    const g = svg('svg', { viewBox: `0 0 ${W} 100` });
    const grid = svg('g', {});
    const top = svg('g', {});
    const dots = svg('g', {});
    g.append(grid);
    const cut = (o, w) => o.find(t => t.length * 6.7 + 18 < w) || '';
    const halo = 'paint-order:stroke;stroke:var(--card);stroke-width:4px;stroke-linejoin:round';
    /* one bar: r room, c cycle, a to z dates, y top edge, names longest first */
    const bar = (r, c, a, z, y, names, stage, o = {}) => {
      if (!a || z <= from || a >= to) return;
      const kind = o.kind || 'flower';
      const BH = o.bh || (tall ? 62 : 26);
      const x = X(a);
      const w = Math.max(3, X(z) - x - 2);
      const now = a <= TODAY && TODAY < z;
      const txt = cut(names, w);
      g.append(
        svg('rect', {
          class: 'hit',
          x,
          y: y - 2,
          width: w,
          height: BH + 4,
          fill: 'transparent',
          ...hoverable(
            o.title || `Flower ${r}, Cycle ${c}`,
            o.rows || [
              [stage, `${showDate(a)} to ${showDate(z)}`, cycleColor(c)],
              ['Strains', strainNames(r, c) || 'Not planned yet'],
              ...(now ? [['Today', `Day ${daysBetween(a, TODAY)} of ${daysBetween(a, z)}`]] : []),
            ],
          ),
        }),
        tall
          ? svg(
              'g',
              { class: 'm', 'pointer-events': 'none' },
              svg('rect', {
                x,
                y,
                width: w,
                height: BH,
                rx: 4,
                fill: o.color || cycleColor(c),
                'fill-opacity': now ? 0.34 : 0.16,
              }),
              kind !== 'flower'
                ? others(kind, r, a, z, x, w, y, BH, now, o)
                : Array.from({ length: Math.max(0, Math.floor((w - 14) / 21)) }, (_, i) => {
                    const px0 = x + 17 + i * 21;
                    const day = (px0 - L) / px - daysBetween(from, a);
                    const st = strainsPlanned(r, c);
                    const grown = now && addDays(a, Math.floor(day)) <= TODAY;
                    return svg('image', {
                      href: stagePic(
                        Math.min(1, Math.max(0, day / daysBetween(a, z))),
                        st.length ? st[i % st.length] : '',
                      ),
                      x: Math.round(px0 - 18),
                      y: y + BH - 63,
                      width: 36,
                      height: 60,
                      opacity: grown ? 1 : 0.5,
                    });
                  }),
              svg('rect', {
                x,
                y: kind === 'dry' ? y : y + BH - 4,
                width: w,
                height: 4,
                rx: 2,
                fill: o.color || cycleColor(c),
                'fill-opacity': now ? 1 : 0.55,
              }),
            )
          : svg('rect', {
              class: 'm',
              'pointer-events': 'none',
              x,
              y,
              width: w,
              height: 26,
              rx: 4,
              fill: o.color || cycleColor(c),
              'fill-opacity': now ? 1 : 0.42,
            }),
      );
      if (txt)
        top.append(
          svg(
            'text',
            {
              x: x + 9,
              y: kind === 'dry' && tall ? y + BH - 6 : y + (tall ? 16 : 17),
              style: tall
                ? 'fill:#fff;paint-order:stroke;stroke:#0b1712;stroke-width:4px;stroke-linejoin:round'
                : now
                  ? `fill:#fff;paint-order:stroke;stroke:${o.color || cycleColor(c)};stroke-width:4px;stroke-linejoin:round`
                  : 'fill:var(--ink)',
              'pointer-events': 'none',
            },
            txt,
          ),
        );
    };
    /* greenhouse look, By room: a line of plants stands on each bar, as tall and as far along as they are on that date */
    const tall = growing();
    const more = tall ? 36 : 0;
    /* the same for the other stages: cuttings under a dome until they are transplanted, then pots. Cut plants hang from the top of the bar and turn brown */
    const others = (kind, r, a, z, x, w, y, bh, now, o) => {
      const step = kind === 'mom' ? 34 : kind === 'dry' ? 24 : 22;
      const all = daysBetween(a, z);
      const tp = o.tp && o.tp > a ? Math.min(all, daysBetween(a, o.tp)) : 0;
      const list = o.list || [];
      const off = (X(a) - L) / px - daysBetween(from, a);
      const dome = tp && addDays(a, tp) > from ? [x + 2, Math.min(x + w - 2, X(addDays(a, tp)))] : null;
      const count = Math.floor((w - 8) / step) || (w > (kind === 'mom' ? 44 : 18) ? 1 : 0); // a narrow bar still gets one, if it fits
      return [
        Array.from({ length: count }, (_, i) => {
          const cx = w < step + 8 ? x + w / 2 : x + 4 + step / 2 + i * step;
          const day = (cx - L) / px - daysBetween(from, a);
          const st = list.length ? list[i % list.length] : '';
          const op = now && addDays(a, Math.floor(day)) <= TODAY ? 1 : 0.58;
          const young = day < tp;
          const p = Math.min(1, Math.max(0, (day - tp) / Math.max(1, all - tp)));
          const [href, iw, ih] =
            kind === 'dry'
              ? [dryPic(p, st), 36, 54]
              : young
                ? [clonePic(st, i % 3), 20, 24]
                : kind === 'mom'
                  ? [momPic(p, st), 54, 48]
                  : [vegPic(p, st), 36, 48];
          return svg('image', {
            href,
            x: Math.round(cx - iw / 2),
            y: kind === 'dry' ? y + 3 : y + bh - 3 - ih,
            width: iw,
            height: ih,
            opacity: op,
          });
        }),
        dome && dome[1] - dome[0] > 14
          ? svg('path', {
              d: `M${dome[0]} ${y + bh - 4}V${y + bh - 22}q0 -8 8 -8H${dome[1] - 8}q8 0 8 8V${y + bh - 4}`,
              fill: 'rgba(214,240,232,.09)',
              stroke: 'rgba(214,240,232,.5)',
              'stroke-width': 1.2,
            })
          : null,
      ];
    };
    const sample = (y, a) => {
      let x = 0;
      a.forEach(([href, w, hh]) => {
        g.append(svg('image', { href, x, y: y - hh, width: w, height: hh, 'pointer-events': 'none' }));
        x += w - 4;
      });
    };
    let H = T;
    if (view === 'stage') {
      const pack = a => {
        const ends = [];
        return a
          .sort((x, y) => (x.a < y.a ? -1 : x.a > y.a ? 1 : 0))
          .map(x => {
            let i = ends.findIndex(e => e <= x.a);
            if (i < 0) i = ends.length;
            ends[i] = x.z;
            return { ...x, lane: i };
          });
      };
      [
        ['Clone and veg', x => [x.clone, x.start], 'veg', 54],
        ['Flower', x => [x.start, x.cut], 'flower', 62],
        ['Drying', x => [x.cut, dryEnd(x)], 'dry', 74],
      ].forEach(([nm, f, kind, bh]) => {
        const step = tall ? bh + 6 : 30;
        const inWin = shown
          .map(x => {
            const [a, z] = f(x);
            return { r: x.r, c: x.c, a, z, tp: x.transplant };
          })
          .filter(x => x.a && x.z > from && x.a < to);
        const items =
          nm === 'Flower' ? inWin.map(x => ({ ...x, lane: ROOM_ORDER.indexOf(x.r) })) : pack(inWin);
        const lanes = Math.max(2, ...items.map(x => x.lane + 1));
        const at = d => items.filter(x => x.a <= d && d < x.z).length;
        const most = Math.max(...Array.from({ length: n }, (_, i) => at(addDays(from, i))));
        grid.append(svg('line', { x1: 0, x2: W, y1: H, y2: H, stroke: 'var(--axis)' }));
        g.append(
          svg('text', { class: 'strong', x: 0, y: H + 25, style: 'font-weight:600' }, nm),
          svg('text', { x: 0, y: H + 42 }, `${at(TODAY)} now, most ${most}`),
        );
        items.forEach(x => {
          const st = strainNames(x.r, x.c);
          const q = `Flower ${x.r}, Cycle ${x.c}`;
          bar(
            x.r,
            x.c,
            x.a,
            x.z,
            H + 8 + x.lane * step,
            [...(st ? [`${q}: ${st}`] : []), q, `F${x.r} C${x.c}`, `F${x.r}`],
            nm,
            tall ? { kind, bh, tp: kind === 'veg' ? x.tp : null, list: strainsPlanned(x.r, x.c) } : {},
          );
        });
        if (tall) {
          const w = items.find(x => x.a <= TODAY && TODAY < x.z) || items[0];
          const st = (w && strainsPlanned(w.r, w.c)[0]) || '';
          sample(
            H + (kind === 'veg' ? 102 : 114),
            {
              veg: [
                [clonePic(st), 20, 24],
                [vegPic(0.4, st), 36, 48],
                [vegPic(1, st), 36, 48],
              ],
              flower: [
                [stagePic(0.2, st), 36, 60],
                [stagePic(0.6, st), 36, 60],
                [stagePic(1, st), 36, 60],
              ],
              dry: [
                [dryPic(0, st), 36, 54],
                [dryPic(1, st), 36, 54],
              ],
            }[kind],
          );
        }
        H += lanes * step + 12;
      });
    } else if (view === 'mom')
      MOM_ROWS.forEach(k => {
        const y = H;
        const room = isRoom(k);
        const mine = MOMS.filter(m => m.g === k);
        const next = mine.find(m => m.cut >= TODAY);
        const lanes = room ? 2 : 1;
        const bh = tall ? 54 : 26;
        const step = tall ? 66 : 30;
        const marks = tall && px * 7 >= 30;
        grid.append(svg('line', { x1: 0, x2: W, y1: y, y2: y, stroke: 'var(--axis)' }));
        g.append(
          svg(
            'text',
            { class: 'strong', x: 0, y: y + (room ? 42 : 34), style: 'font-weight:600' },
            momName(k),
          ),
          next ? svg('text', { x: 0, y: y + (room ? 59 : 51) }, `Next cuts ${showDate(next.cut)}`) : null,
        );
        mine.forEach(m => {
          const st = room ? strainNames(+k, m.c) : '';
          const by = y + 23 + (room ? m.c % 2 : 0) * step;
          const nm = room ? `Moms for Cycle ${m.c}` : `${k} moms`;
          bar(
            +k || 0,
            m.c,
            m.cut,
            m.end,
            by,
            [...(st ? [`${nm}: ${st}`] : []), nm, room ? `C${m.c}` : 'Moms'],
            '',
            {
              ...(tall ? { kind: 'mom', bh, tp: m.tp, list: room ? strainsPlanned(+k, m.c) : [] } : {}),
              title: room ? `Moms for ${momFor(m)}` : nm,
              color: room ? null : '#666',
              rows: [
                ['Mom cuts', showDate(m.cut), room ? cycleColor(m.c) : '#666'],
                ['Transplant', showDate(m.tp) + (room ? '' : ', about')],
                ...(m.tops.length ? [['Toppings', m.tops.map(d => showDate(d)).join(', ')]] : []),
                ...(m.fin && room ? [['Final topping', showDate(m.fin)]] : []),
                [room ? 'Flower clones' : 'Next recut', showDate(m.end)],
                ...(room ? [['Strains', st || 'Not planned yet']] : []),
              ],
            },
          );
          if (m.cut >= from && m.cut < to) {
            const x = X(m.cut);
            const t = `${m.cut < TODAY ? 'Cuts' : 'Take cuts'} ${showDate(m.cut)}`;
            const w = t.length * 6.8;
            const end = x + w > W;
            top.append(
              svg('line', {
                x1: x,
                x2: x,
                y1: y + 6,
                y2: by + bh,
                stroke: 'var(--ink)',
                'stroke-width': 2,
                'pointer-events': 'none',
              }),
              svg(
                'text',
                {
                  class: 'strong',
                  x: end ? x - 5 : x + 5,
                  y: y + 16,
                  'text-anchor': end ? 'end' : 'start',
                  style: halo + (m.cut < TODAY ? '' : ';font-weight:600'),
                  'pointer-events': 'none',
                },
                t,
              ),
            );
          }
          if (marks) {
            let end = 0;
            [
              [m.tp, 'T', 'Transplant'],
              ...m.tops.map((d, i) => [d, String(i + 1), `Topping ${i + 1}`]),
              [m.fin, 'F', room ? 'Final topping' : 'Final topping before the recut'],
            ]
              .filter(q => q[0] && q[0] >= from && q[0] < to && q[0] <= m.end)
              .sort((a, b) => (a[0] < b[0] ? -1 : 1))
              .forEach(([d, txt, name]) => {
                const cx = X(d);
                if (cx - 8 < end) return;
                end = cx + 8;
                const old = d < TODAY;
                dots.append(
                  svg(
                    'g',
                    {
                      ...hoverable(name, [
                        ['Planned', showDate(d)],
                        ['Moms for', room ? momFor(m) : k],
                      ]),
                    },
                    svg('circle', {
                      cx,
                      cy: by + bh + 1,
                      r: 8,
                      fill: 'var(--card)',
                      stroke: old ? 'var(--axis)' : 'var(--accent)',
                      'stroke-width': 1.3,
                    }),
                    svg(
                      'text',
                      {
                        x: cx,
                        y: by + bh + 5,
                        'text-anchor': 'middle',
                        style: `font-size:11px;font-weight:600;fill:${old ? 'var(--ink2)' : 'var(--ink)'}`,
                      },
                      txt,
                    ),
                  ),
                );
              });
          }
        });
        if (tall && room)
          sample(y + 122, [
            [
              momPic(
                1,
                strainsPlanned(+k, (mine.find(m => m.cut <= TODAY && m.end > TODAY) || {}).c || 0)[0] || '',
              ),
              54,
              48,
            ],
          ]);
        H += lanes * step + 30;
      });
    else
      ROOM_ORDER.forEach(r => {
        const y = H;
        const mine = schedule.filter(x => x.r === r).sort((a, b) => (a.start < b.start ? -1 : 1));
        const { b, empty } = roomNow(r);
        let end = 0;
        grid.append(svg('line', { x1: 0, x2: W, y1: y, y2: y, stroke: 'var(--axis)' }));
        g.append(
          svg('text', { class: 'strong', x: 0, y: y + 36, style: 'font-weight:600' }, `Flower ${r}`),
          b
            ? svg(
                'text',
                { x: 0, y: y + 53 },
                empty ? 'Empty now' : `Day ${daysBetween(b.start, TODAY)} of ${daysBetween(b.start, b.cut)}`,
              )
            : null,
        );
        mine.forEach((x, i) => {
          const st = strainNames(r, x.c);
          const nx = mine[i + 1];
          bar(
            r,
            x.c,
            x.start,
            x.cut,
            y + 23,
            [...(st ? [`Cycle ${x.c}: ${st}`] : []), `Cycle ${x.c}`, `C${x.c}`],
            'Flower',
          );
          const back = nx ? nx.start : x.cut;
          if (back > from && x.cut < to) {
            const t = `Cut ${showDate(x.cut)}${nx ? `, load ${showDate(nx.start)}` : ''}`;
            const hw = t.length * 3.3;
            top.append(
              svg(
                'text',
                {
                  class: 'strong',
                  x: Math.min(W - hw, Math.max(L + hw, (X(x.cut) + X(back)) / 2)),
                  y: y + 16,
                  'text-anchor': 'middle',
                  style: halo,
                  'pointer-events': 'none',
                },
                t,
              ),
            );
          }
          if (px * 7 < 30) return;
          WORK_TASKS.map(w => ({ k: w.k, t: w.name, d: workDate(r, x.c, w.k) }))
            .filter(q => q.d && q.d >= from && q.d < to)
            .sort((a, z) => (a.d < z.d ? -1 : a.d > z.d ? 1 : 0))
            .forEach(q => {
              const p = knownProgress(r, x.c, q.k);
              const st2 = p ? p.st : '';
              const part = st2 === 'open' && p.n > 0;
              const txt =
                TAGS[q.k] +
                (st2 === 'done' ? ' \u2713' : st2 === 'late' ? ' !' : part ? ` ${percent(p.p)}` : '');
              const w = 11 + txt.length * 6.8;
              const tx = Math.max(X(q.d), end);
              const fill = st2 === 'done' ? '#0b7a1c' : st2 === 'late' ? '#b42b2c' : 'var(--card)';
              const strong = st2 === 'done' || st2 === 'late';
              const go = p && b && !empty && b.cycle === x.c ? () => goProgress(r, q.k) : null;
              const faded = !strong && !part && (q.d < TODAY || st2 === 'skip');
              if (tx + w > W) return;
              end = tx + w + 3;
              top.append(
                svg(
                  'g',
                  {
                    ...hoverable(`${q.t}, Flower ${r}, Cycle ${x.c}`, [
                      ['Planned', showDate(q.d)],
                      ...(p
                        ? [
                            ['Done', percent(p.p)],
                            ['Status', progressText(p)],
                          ]
                        : []),
                    ]),
                    ...(go
                      ? {
                          role: 'button',
                          style: 'cursor:pointer',
                          onclick: go,
                          onkeydown: e => e.key === 'Enter' && go(),
                        }
                      : {}),
                  },
                  svg('rect', {
                    x: tx,
                    y: y + 55 + more,
                    width: w,
                    height: 18,
                    rx: 4,
                    fill,
                    stroke: strong ? fill : part ? 'var(--accent)' : faded ? 'var(--line)' : 'var(--axis)',
                  }),
                  svg(
                    'text',
                    {
                      x: tx + w / 2,
                      y: y + 68 + more,
                      'text-anchor': 'middle',
                      style: `font-size:11px;fill:${strong ? '#fff' : faded ? '#8a8a8a' : 'var(--ink)'}`,
                    },
                    txt,
                  ),
                ),
              );
            });
        });
        H += (px * 7 < 30 ? 60 : 84) + more;
      });
    /* dates along the top: months, then Mondays */
    for (let d = from; d < to; d = addDays(d, 1)) {
      const x = X(d);
      const first = d.endsWith('-01');
      if (first || d === from) {
        const nextM = addMonths(d.slice(0, 7), 1) + '-01';
        if (first) grid.append(svg('line', { x1: x, x2: x, y1: 18, y2: H, stroke: 'var(--axis)' }));
        if (X(nextM) - x > 62)
          top.append(
            svg(
              'text',
              { class: 'strong', x: x + (first ? 5 : 0), y: 28, style: halo },
              d === from || d.slice(5, 7) === '01' ? monthName(d.slice(0, 7)) : MONTHS[+d.slice(5, 7) - 1],
            ),
          );
      }
      if (px * 7 >= 30 && new Date(toTime(d)).getUTCDay() === 1)
        grid.append(
          svg('line', { x1: x, x2: x, y1: T - 4, y2: H, stroke: 'var(--line)' }),
          svg('text', { x, y: T - 8, 'text-anchor': 'middle' }, +d.slice(8)),
        );
    }
    const tx = X(TODAY);
    if (growing())
      g.append(
        svg(
          'defs',
          {},
          svg(
            'linearGradient',
            { id: 'beam' },
            [
              [0, 0],
              [0.5, 0.27],
              [1, 0],
            ].map(([o, a]) => svg('stop', { offset: o, 'stop-color': '#fff1c9', 'stop-opacity': a })),
          ),
        ),
        svg('rect', {
          class: 'beam',
          x: tx - 20,
          y: 16,
          width: 40,
          height: H - 16,
          fill: 'url(#beam)',
          'pointer-events': 'none',
        }),
      );
    g.append(
      svg('line', {
        x1: tx,
        x2: tx,
        y1: 16,
        y2: H,
        stroke: 'var(--ink)',
        'stroke-width': 1.5,
        'pointer-events': 'none',
      }),
      svg(
        'text',
        { class: 'strong', x: tx, y: 11, 'text-anchor': 'middle', style: 'font-weight:600' },
        `Today, ${showDate(TODAY)}`,
      ),
      top,
      dots,
    );
    g.setAttribute('viewBox', `0 0 ${W} ${H + 4}`);
    g.setAttribute('height', H + 4);
    g.setAttribute('style', `min-width:${W}px`);
    return h('div', { style: 'overflow-x:auto' }, g);
  };
}
