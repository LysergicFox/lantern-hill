import { h, svg } from '../lib/dom.js';
import { saved } from '../model/store.js';
import { clockTime } from '../ui/statusBar.js';
import { mixColor, rgba } from './color.js';
import { stagePic } from './pictures.js';
import { facilityRooms } from './rooms.js';

/* Status: every spreadsheet is a pipe that feeds the building */
export function pipesScene({ sources: src, ran }) {
  const rows = [
    ...src.map(x => ({
      n: x.name,
      k: x.notes.length ? 'part' : 'good',
      t: x.notes.length
        ? `${x.notes.length} thing${x.notes.length > 1 ? 's' : ''} to check`
        : x.read || 'Read',
    })),
    { n: 'Your changes', k: 'good', t: saved.at ? 'Kept in this browser' : 'None yet' },
  ];
  const H = rows.length * 36 + 24;
  const mid = H / 2;
  const W = 1000;
  const at = i => 30 + i * 36;
  const bx = 742;
  const by = mid - 92;
  const pipe = (d, k, w = 9) => [
    svg('path', { d, class: 'pw', 'stroke-width': w }),
    svg('path', { d, class: 'pf ' + k, 'stroke-width': w - 4 }),
  ];
  return h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'scroll' },
      svg(
        'svg',
        {
          class: 'pipes',
          viewBox: `0 0 ${W} ${H}`,
          role: 'img',
          'aria-label': `${rows.map(x => `${x.n}: ${x.t}`).join('. ')}. The last refresh worked.`,
        },
        rows.map((x, i) => {
          const y = at(i);
          return svg(
            'g',
            {},
            pipe(`M268 ${y}H380C480 ${y} 450 ${mid} 548 ${mid}`, x.k),
            svg('text', { x: 246, y: y - 1, 'text-anchor': 'end', class: 'pn' }, x.n),
            svg('text', { x: 246, y: y + 13, 'text-anchor': 'end', class: 'pt ' + x.k }, x.t),
            svg('circle', { cx: 264, cy: y, r: 9, class: 'pv ' + x.k }),
            svg('path', {
              class: 'pi',
              d: x.k === 'good' ? `M260 ${y}l3 3 5-6` : `M264 ${y - 4.5}v5M264 ${y + 3.5}v.6`,
            }),
            x.k === 'part'
              ? svg('path', {
                  class: 'pd',
                  d: 'M0 -5c2.600 3.600 3.200 4.800 3.200 6.200a3.200 3.200 0 0 1-6.400 0c0-1.400.6-2.600 3.200-6.200z',
                  transform: `translate(330 ${y + 7})`,
                })
              : null,
          );
        }),
        pipe(`M630 ${mid}H${bx + 10}`, 'good', 15),
        svg('rect', { x: 544, y: mid - 46, width: 88, height: 92, rx: 12, class: 'ptank' }),
        svg('text', { x: 588, y: mid - 14, 'text-anchor': 'middle', class: 'pt' }, 'Refresh'),
        svg('text', { x: 588, y: mid + 6, 'text-anchor': 'middle', class: 'pn' }, clockTime(ran)),
        svg('text', { x: 588, y: mid + 26, 'text-anchor': 'middle', class: 'pt good' }, 'Worked'),
        svg('path', {
          d: `M${bx} ${by + 52}L${bx + 122} ${by}L${bx + 244} ${by + 52}V${by + 176}H${bx}z`,
          class: 'pb',
        }),
        facilityRooms().map((m, i) => {
          const x = bx + 14 + i * 44;
          return [
            svg('rect', {
              x,
              y: by + 66,
              width: 40,
              height: 88,
              rx: 2,
              fill: m.on ? rgba(mixColor([18, 42, 34], m.light, 0.4)) : '#13241d',
            }),
            m.on && m.b
              ? svg('image', {
                  href: stagePic(m.p, m.g[0].strain),
                  x: x + 2,
                  y: by + 92,
                  width: 36,
                  height: 60,
                })
              : null,
            svg('rect', { x, y: by + 66, width: 40, height: 5, fill: m.on ? rgba(m.light) : '#24382f' }),
          ];
        }),
        svg('text', { x: bx + 122, y: by + 42, 'text-anchor': 'middle', class: 'pn' }, 'Dashboard'),
      ),
    ),
    h(
      'p',
      { class: 'pkey' },
      [
        ['good', 'Read, nothing to check'],
        ['part', 'Read, with things to check'],
      ].map(([k, t]) => h('span', {}, h('i', { class: k }), t)),
    ),
  );
}
