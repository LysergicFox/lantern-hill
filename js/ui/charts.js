import { h, svg } from '../lib/dom.js';
import { number } from '../lib/format.js';
import { table } from './table.js';
import { hoverable } from './tooltip.js';

/* ===== charts ===== */
export let redraws = [];

export function chartCard(title, sub, draw, { legend, head, rows, badge } = {}) {
  const box = h('div', { class: 'chart' });
  redraws.push(() => {
    const w = box.clientWidth;
    if (w) box.replaceChildren(draw(w));
  });
  return h(
    'section',
    { class: 'card' },
    h('h2', {}, title, badge && h('span', { class: 'badge' }, badge)),
    h('p', { class: 'sub' }, sub),
    legend &&
      h(
        'div',
        { class: 'legend' },
        legend.map(l =>
          h(
            'span',
            {},
            l[2] ? h('i', { class: 'dash' }) : h('i', { class: 'sw', style: `background:${l[1]}` }),
            l[0],
          ),
        ),
      ),
    box,
    head && h('details', { class: 'tv' }, h('summary', {}, 'View as table'), table(head, rows)),
  );
}

function ticks(max, min = 0, n = 4) {
  const raw = (max - min || 1) / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw);
  const a = Math.floor(min / st) * st;
  const o = [];
  for (let v = a; ; v += st) {
    o.push(+v.toFixed(6));
    if (v >= max) break;
  }
  return o;
}

export function columns(cats, series, fmt, tickFmt, H = 250) {
  return W => {
    const L = 54;
    const T = 16;
    const Bm = 26;
    const tk = ticks(Math.max(...series.flatMap(x => x.v.filter(v => v != null))));
    const top = tk.at(-1);
    const Y = v => T + (H - T - Bm) * (1 - v / top);
    const bw = (W - L) / cats.length;
    const w = Math.min(22, (bw * 0.72) / series.length);
    const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H });
    tk.forEach(v =>
      g.append(
        svg('line', { x1: L, x2: W, y1: Y(v), y2: Y(v), stroke: v ? 'var(--line)' : 'var(--axis)' }),
        svg('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, tickFmt(v)),
      ),
    );
    cats.forEach((c, i) => {
      const on = series.filter(x => x.v[i] != null);
      const x0 = L + bw * i + (bw - (w * on.length + 2 * (on.length - 1))) / 2;
      const m = svg('g', { class: 'm', 'pointer-events': 'none' });
      on.forEach((x, j) => {
        const v = x.v[i];
        const x1 = x0 + j * (w + 2);
        const y = Y(v);
        const b = Y(0);
        const r = Math.min(4, b - y);
        if (v > 0)
          m.append(
            svg('path', {
              d: `M${x1} ${b}V${y + r}q0 ${-r} ${r} ${-r}H${x1 + w - r}q${r} 0 ${r} ${r}V${b}z`,
              fill: x.color,
              style: `--g:${x.color}`,
            }),
          );
      });
      g.append(
        svg('rect', {
          class: 'hit',
          x: L + bw * i,
          y: T,
          width: bw,
          height: H - T - Bm,
          fill: 'transparent',
          ...hoverable(
            c,
            series.map(x => [x.name, x.v[i] == null ? 'none yet' : fmt(x.v[i]), x.color]),
          ),
        }),
        m,
        svg('text', { x: L + bw * (i + 0.5), y: H - 8, 'text-anchor': 'middle' }, c),
      );
    });
    return g;
  };
}

export function bars(rows, fmt, color = 'var(--s1)', tname = 'Target') {
  return W => {
    const L = Math.max(120, Math.max(...rows.map(r => r.n.length)) * 6.7 + 16);
    const RH = 34;
    const H = rows.length * RH + 6;
    const max = Math.max(...rows.flatMap(r => [r.v, r.t || 0]));
    const X = v => L + ((W - L - 64) * v) / max;
    const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H });
    rows.forEach((r, i) => {
      const y = i * RH + 8;
      const x = X(r.v);
      const m = svg(
        'g',
        { class: 'm', 'pointer-events': 'none' },
        svg('path', {
          d: `M${L} ${y}H${x - 4}q4 0 4 4V${y + 14}q0 4 -4 4H${L}z`,
          fill: r.color || color,
          style: `--g:${r.color || color}`,
          'fill-opacity': r.dim ? 0.4 : 1,
        }),
      );
      if (r.t)
        m.append(
          svg('line', {
            x1: X(r.t),
            x2: X(r.t),
            y1: y - 4,
            y2: y + 22,
            stroke: 'var(--card)',
            'stroke-width': 6,
          }),
          svg('line', {
            x1: X(r.t),
            x2: X(r.t),
            y1: y - 4,
            y2: y + 22,
            stroke: 'var(--ink)',
            'stroke-width': 2,
            'stroke-dasharray': '4 3',
          }),
        );
      g.append(
        svg('rect', {
          class: 'hit',
          x: 0,
          y: i * RH,
          width: W,
          height: RH,
          fill: 'transparent',
          ...hoverable(r.n, [
            [r.vn || 'Value', fmt(r.v), r.color || color],
            ...(r.t ? [[tname, fmt(r.t)]] : []),
          ]),
        }),
        m,
        svg(
          'text',
          { class: 'strong', x: L - 10, y: y + 13, 'text-anchor': 'end', 'pointer-events': 'none' },
          r.n,
        ),
        svg(
          'text',
          { class: 'strong', x: Math.max(x, r.t ? X(r.t) : 0) + 8, y: y + 13, 'pointer-events': 'none' },
          fmt(r.v),
        ),
      );
    });
    g.append(svg('line', { x1: L, x2: L, y1: 0, y2: H, stroke: 'var(--axis)' }));
    return g;
  };
}

export function lineChart(cats, vals, fmt, ref, H = 250) {
  return W => {
    const L = 40;
    const T = 16;
    const Bm = 26;
    const R = 16;
    const have = vals.filter(v => v != null);
    const lo = Math.min(...have, ref || 1e9);
    const hi = Math.max(...have, ref || 0);
    const tk = ticks(hi + 2, lo - 2);
    const a = tk[0];
    const z = tk.at(-1);
    const Y = v => T + (H - T - Bm) * (1 - (v - a) / (z - a));
    const bw = (W - L - R) / cats.length;
    const X = i => L + bw * (i + 0.5);
    const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H });
    tk.forEach(v =>
      g.append(
        svg('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }),
        svg('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, v),
      ),
    );
    if (ref)
      g.append(
        svg('line', {
          x1: L,
          x2: W - R,
          y1: Y(ref),
          y2: Y(ref),
          stroke: 'var(--ink2)',
          'stroke-width': 1.5,
          'stroke-dasharray': '6 4',
        }),
        svg('text', { class: 'strong', x: L + 6, y: Y(ref) - 6 }, `Target ${fmt(ref)}`),
      );
    const pts = vals.map((v, i) => (v == null ? null : [X(i), Y(v), i])).filter(Boolean);
    g.append(
      svg('path', {
        class: 'ln',
        d: 'M' + pts.map(p => p[0] + ' ' + p[1]).join('L'),
        fill: 'none',
        stroke: 'var(--s1)',
        'stroke-width': 2,
        'stroke-linejoin': 'round',
      }),
    );
    cats.forEach((c, i) => {
      g.append(svg('text', { x: X(i), y: H - 8, 'text-anchor': 'middle' }, c));
      if (vals[i] != null)
        g.append(
          svg('rect', {
            class: 'hit',
            x: X(i) - bw / 2,
            y: T,
            width: bw,
            height: H - T - Bm,
            fill: 'transparent',
            ...hoverable('Cycle ' + c.slice(1), [['g/sq ft', number(vals[i], 1), 'var(--s1)']]),
          }),
          svg('circle', {
            class: 'm',
            'pointer-events': 'none',
            cx: X(i),
            cy: Y(vals[i]),
            r: 4.5,
            fill: 'var(--s1)',
            stroke: 'var(--card)',
            'stroke-width': 2,
          }),
        );
    });
    const e = pts.at(-1);
    g.append(
      svg('text', { class: 'strong', x: e[0], y: e[1] - 12, 'text-anchor': 'middle' }, fmt(vals[e[2]])),
    );
    return g;
  };
}
