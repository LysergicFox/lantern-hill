import { $, h } from '../lib/dom.js';

/* ===== tooltip ===== */
const tooltip = $('#tip');

export function showTip(ev, title, rows) {
  tooltip.replaceChildren(
    h('div', { class: 't' }, title),
    ...rows.map(r =>
      h(
        'div',
        { class: 'r' },
        r[2] && h('i', { style: `background:${r[2]}` }),
        h('b', {}, r[1]),
        h('span', { class: 'sub' }, r[0]),
      ),
    ),
  );
  tooltip.style.display = 'block';
  let x = ev.clientX;
  let y = ev.clientY;
  if (x == null || ev.type === 'focus') {
    const b = ev.target.getBoundingClientRect();
    x = b.x + b.width / 2;
    y = b.y;
  }
  tooltip.style.left = Math.min(x + 14, innerWidth - tooltip.offsetWidth - 10) + 'px';
  tooltip.style.top = Math.max(8, Math.min(y + 14, innerHeight - tooltip.offsetHeight - 10)) + 'px';
}

export const hideTip = () => (tooltip.style.display = 'none');

export const hoverable = (title, rows) => ({
  tabindex: 0,
  role: 'img',
  'aria-label': `${title}: ${rows.map(r => r[0] + ' ' + r[1]).join(', ')}`,
  onpointermove: e => showTip(e, title, rows),
  onpointerleave: hideTip,
  onfocus: e => showTip(e, title, rows),
  onblur: hideTip,
});
