import { colorOf } from '../data/strains.js';
import { dice } from '../lib/random.js';
import { mixColor, ramp, rgba, sheet2d, toRgb } from './color.js';
import { drawPlant, plantKit } from './plants.js';

/* Small pictures for the other pages, each drawn once and kept: a plant on the timeline, a bud on a strain card, canopy seen from above */
const pictures = {};

export const picture = (key, w, hh, draw) =>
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

/* The other stages on the timeline: a cutting, a potted young plant, a cut plant hanging to dry, and a mom. Pots and cubes have the strain's color. p is how far along it is, 0 to 1 */
const potOf = (c, w, hh, st) => {
  const col = toRgb(st ? colorOf(st) : '#7f9a88');
  c.fillStyle = rgba(mixColor(col, [8, 20, 14], 0.12));
  c.beginPath();
  c.moveTo(-w / 2, -hh);
  c.lineTo(w / 2, -hh);
  c.lineTo(w * 0.38, 0);
  c.lineTo(-w * 0.38, 0);
  c.fill();
  c.fillStyle = rgba(mixColor(col, [255, 255, 255], 0.25));
  c.fillRect(-w / 2 - 0.8, -hh, w + 1.6, 1.8);
};

/* A leafy bush at its real size on screen, base at 0,0. wide is 0 for a young plant that narrows at the top, 1 for a topped mom with a flat, full head */
const bush = (c, w, hh, n, r, seed, wide) => {
  const R = dice(seed);
  const { leaf } = plantKit(c, R, { bud: 0, late: 0, color: [127, 154, 136] });
  const pts = Array.from({ length: n }, (_, i) => {
    const u = (i + 0.5) / n;
    const shape = wide
      ? 0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, 0.15 + u * 0.7))
      : Math.sin(Math.PI * (0.22 + 0.68 * u));
    return { u, x: (R() - 0.5) * w * shape, y: -hh * (0.12 + 0.8 * u) };
  });
  c.strokeStyle = '#5f8a4c';
  c.lineWidth = 1.3;
  c.lineCap = 'round';
  for (const p of pts.filter((_, i) => i % 3 === 0)) {
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(p.x * 0.4, p.y * 0.7, p.x, p.y);
    c.stroke();
  }
  for (const back of [1, 0])
    pts.forEach((p, i) => {
      if (i % 2 !== back) return;
      leaf(
        p.x,
        p.y,
        r * (1.12 - 0.3 * p.u) * (back ? 1.1 : 1),
        -Math.PI / 2 + (p.x / w) * 2.6 + (R() - 0.5) * 0.8,
        (back ? 0.12 : 0.45) + 0.42 * p.u + 0.15 * R(),
      );
    });
};

export const clonePic = (st, v = 0) =>
  picture(`clone ${st} ${v}`, 20, 24, c => {
    const R = dice(11 + v);
    const { leaf } = plantKit(c, R, { bud: 0, late: 0, color: [127, 154, 136] });
    c.translate(10, 23);
    c.strokeStyle = '#6f9a5c';
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(0, -5);
    c.lineTo((v - 1) * 0.8, -14);
    c.stroke();
    for (const [y, a, r] of [
      [-9, -0.95, 6],
      [-10, 0.95, 6],
      [-14, -0.4, 7],
      [-14, 0.5, 6.5],
    ])
      leaf(0, y, r, -Math.PI / 2 + a + (R() - 0.5) * 0.3, 0.5 + 0.3 * R());
    c.scale(1, 1);
    potOf(c, 8, 5.5, st);
  });

export const vegPic = (p, st) => {
  const q = Math.round(p * 6) / 6;
  return picture(`veg ${q} ${st}`, 36, 48, c => {
    c.translate(18, 47);
    c.save();
    c.translate(0, -7);
    bush(c, 9 + 15 * q, 9 + 24 * q, Math.round(7 + 17 * q), 6 + 2.6 * q, 17 + (Math.round(q * 6) % 3), 0);
    c.restore();
    potOf(c, 12, 8, st);
  });
};

export const momPic = (p, st) => {
  const q = Math.round(p * 6) / 6;
  return picture(`mom ${q} ${st}`, 54, 48, c => {
    c.translate(27, 47);
    c.save();
    c.translate(0, -7);
    bush(c, 15 + 25 * q, 11 + 20 * q, Math.round(11 + 33 * q), 6.5 + 2 * q, 29 + (Math.round(q * 6) % 3), 1);
    c.restore();
    potOf(c, 17, 8.5, st);
  });
};

export const dryPic = (p, st) => {
  const q = Math.round(p * 5) / 5;
  return picture(`dry ${q} ${st}`, 36, 54, c => {
    c.translate(18, 1);
    c.strokeStyle = '#b9c9bf';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 5);
    c.stroke();
    c.save();
    c.translate(0, 4);
    c.scale(0.25 * (1 - 0.16 * q), -0.235);
    drawPlant(c, {
      age: 0.93,
      bud: 1,
      late: 1,
      color: toRgb(st ? colorOf(st) : '#cfe3c4'),
      seed: 5 + (Math.round(q * 5) % 3),
    });
    c.restore();
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = `rgba(112,92,42,${0.12 + 0.42 * q})`;
    c.fillRect(-18, -1, 36, 54);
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
