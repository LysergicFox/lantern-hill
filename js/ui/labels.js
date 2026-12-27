import { colorOf } from '../data/strains.js';
import { h } from '../lib/dom.js';
import { signedPercent, versusTarget } from '../lib/format.js';

/* ===== shared bits ===== */
export const swatch = st => h('i', { class: 'sw', style: `background:${colorOf(st)}` });

export const strainLabel = st => h('span', { class: 'strain' }, swatch(st), st);

export const gradeBadge = b =>
  b.grade
    ? h(
        'span',
        { style: 'white-space:nowrap' },
        h('span', { class: 'grade' }, b.grade),
        b.gradeRaw !== b.grade && h('span', { class: 'sub' }, ` (${b.gradeRaw} before THC penalty)`),
      )
    : '';

export const targetLabel = x =>
  x == null
    ? h('span', { class: 'sub' }, 'No target')
    : h('span', { class: x <= -0.005 ? 'down' : x >= 0.005 ? 'up' : null }, versusTarget(x));

export const changeLabel = x => h('span', { class: x < 0 ? 'down' : 'up' }, signedPercent(x));
