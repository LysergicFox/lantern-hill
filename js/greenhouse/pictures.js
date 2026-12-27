import { colorOf } from '../data/strains.js';
import { dice } from '../lib/random.js';
import { mixColor, ramp, rgba, sheet2d, toRgb } from './color.js';
import { drawPlant, plantKit } from './plants.js';

/* Small pictures for the other pages, each drawn once and kept: a plant on the timeline, a bud on a strain card, canopy seen from above */
const pictures = {};

const picture = (key, w, hh, draw) =>
  (pictures[key] ||= (() => {
    const z = Math.min(2, Math.max(1, devicePixelRatio || 1));
    const c = sheet2d(w * z, hh * z);
    const x = c.getContext('2d');
    x.scale(z, z);
    draw(x);
    return c.toDataURL();
  })());

export const stagePic = (p, st) => {
  const q = Math.round(p * 15) / 15;
  return picture(`stage ${q} ${st}`, 36, 60, c => {
    c.translate(18, 59);
    c.scale(0.245, 0.245);
    drawPlant(c, {
      age: ramp(q * 61, -6, 30),
      bud: ramp(q * 61, 12, 55),
      late: ramp(q, 0.68, 1),
      color: toRgb(st ? colorOf(st) : '#cfe3c4'),
      seed: 5 + (Math.round(q * 15) % 4),
    });
  });
};

export const budPic = st =>
  picture('bud ' + st, 96, 132, c => {
    const n = [...st].reduce((a, x) => (a * 31 + x.charCodeAt(0)) % 9973, 7);
    const R = dice(n);
    c.translate(48, 102);
    c.scale(2.5, 2.5);
    const { r2, leaf, cola } = plantKit(c, R, { bud: 1, late: 0.45 + 0.3 * R(), color: toRgb(colorOf(st)) });
    c.strokeStyle = '#54783f';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 12);
    c.lineTo(0, 0);
    c.stroke();
    for (const z of [-1, 1]) {
      leaf(0, 4, 17, -Math.PI / 2 + z * 1.25, 0.4);
      leaf(0, -6, 15, -Math.PI / 2 + z * 0.85, 0.55);
    }
    cola(0, 0, r2(27, 33), r2(8.6, 11), r2(-0.05, 0.05));
  });

export const canopy = (color, lit) =>
  `url(${picture(`canopy ${color} ${lit}`, 240, 96, c => {
    const R = dice(23);
    const col = toRgb(color || '#7fb36a');
    c.fillStyle = lit ? '#17402a' : '#0c1c15';
    c.fillRect(0, 0, 240, 96);
    for (let i = 0; i < 190; i++) {
      const x = R() * 240;
      const y = R() * 96;
      const r = 9 + R() * 7;
      const g = R() * 6.3;
      const t = i / 190;
      c.fillStyle = rgba(
        lit
          ? mixColor([30, 92, 52], [118, 205, 104], t * 0.7 + 0.3 * R())
          : mixColor([15, 34, 25], [30, 54, 41], t * 0.7 + 0.3 * R()),
      );
      for (const [u, v] of [
        [0, 0],
        [240, 0],
        [-240, 0],
        [0, 96],
        [0, -96],
      ])
        if (x + u > -18 && x + u < 258 && y + v > -18 && y + v < 114)
          for (let k = 0; k < 7; k++) {
            const a = g + k * 0.72;
            const l = r * (k === 0 || k === 6 ? 0.6 : 1);
            const dx = Math.cos(a) * l;
            const dy = Math.sin(a) * l;
            c.beginPath();
            c.moveTo(x + u, y + v);
            c.quadraticCurveTo(
              x + u + dx * 0.45 - dy * 0.18,
              y + v + dy * 0.45 + dx * 0.18,
              x + u + dx,
              y + v + dy,
            );
            c.quadraticCurveTo(x + u + dx * 0.45 + dy * 0.18, y + v + dy * 0.45 - dx * 0.18, x + u, y + v);
            c.fill();
          }
    }
    if (color)
      for (let i = 0; i < 30; i++) {
        const x = 8 + R() * 224;
        const y = 8 + R() * 80;
        for (let k = 0; k < 9; k++) {
          c.fillStyle = rgba(
            mixColor(
              mixColor(col, lit ? [255, 250, 235] : [10, 24, 17], lit ? 0.3 * R() : 0.72),
              [8, 26, 18],
              lit ? 0.25 * R() : 0.15,
            ),
          );
          c.beginPath();
          c.arc(x + (R() - 0.5) * 6.5, y + (R() - 0.5) * 6.5, 1.9, 0, 7);
          c.fill();
        }
      }
  })})`;
