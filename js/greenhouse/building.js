import { colorOf } from '../data/strains.js';
import { sum } from '../lib/format.js';
import { dice } from '../lib/random.js';
import { mixColor, rgba } from './color.js';

/* ----- the facility picture -----
   Drawn on a canvas, in units of a 1500 x 452 drawing that is scaled to the window. Nothing here changes a number.
   Each room has 5 rows running away from the viewer. Height and buds follow the cycle day; buds and the end of each slab have the strain's color.
   Everything heavy (the building, the light, each kind of plant) is drawn once and kept. After that a frame only tilts and places those pictures. */
export const SCALE = {
  W: 1500,
  H: 452,
  top: 100,
  floor: 424,
  eye: 236,
  lamp: 124,
  bench: 366,
  depths: [1, 0.84, 0.72, 0.63],
  back: 0.56,
};

/* The building with its rooms, drawn once. sky and ridge: wooded hills at night behind the roof, with one lantern lit */
const roomX = i => i * 300;

export const innerX = i => [roomX(i) + 7, roomX(i) + 293];
const middleX = i => (roomX(i) + 150) * 0.8 + 150;
export const atDepth = (i, x, y, k) => [middleX(i) + (x - middleX(i)) * k, SCALE.eye + (y - SCALE.eye) * k];
export const rowX = (i, j) => roomX(i) + 36 + j * 57;

export const shape = (c, pts, fill) => {
  c.fillStyle = fill;
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
  c.closePath();
  c.fill();
};

export const fade = (c, y0, y1, ...st) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  st.forEach(([t, x]) => g.addColorStop(t, x));
  return g;
};

function drawNight(c) {
  const R = dice(7);
  const { W } = SCALE;
  c.fillStyle = fade(c, 0, 96, [0, '#0a1720'], [1, '#1c3a3c']);
  c.fillRect(0, 0, W, 100);
  for (let i = 0; i < 110; i++) {
    c.fillStyle = `rgba(226,238,240,${0.12 + 0.5 * R() ** 3})`;
    const z = R() < 0.1 ? 1.5 : 0.9;
    c.fillRect(R() * W, R() * 56, z, z);
  }
  drawRidges(c, R, ['#15302f', '#0f2423'], '#0b1b1a');
  drawLantern(c, 1);
}

export function drawRidges(c, R, cols, trees) {
  const W = SCALE.W;
  for (const [y, a, col] of [
    [52, 13, cols[0]],
    [66, 8, cols[1]],
  ]) {
    const pts = [[0, 100]];
    let v = y;
    for (let x = 0; x <= W; x += R() * 46 + 18) {
      v = Math.max(y - a, Math.min(y + a, v + (R() - 0.5) * a * 1.3));
      pts.push([x, v]);
      if (R() < 0.35) pts.push([(x += R() * 60 + 30), v]);
    }
    pts.push([W, v], [W, 100]);
    shape(c, pts, col);
  }
  for (let x = 8; x < W; x += 16 + R() * 62) {
    const z = 7 + R() * 13;
    const y = 82;
    for (const k of [0, 1, 2])
      shape(
        c,
        [
          [x - z * (0.42 - 0.1 * k), y - z * (0.15 + 0.5 * k)],
          [x, y - z * (1 + 0.5 * k)],
          [x + z * (0.42 - 0.1 * k), y - z * (0.15 + 0.5 * k)],
        ],
        trees,
      );
  }
}

/* The lantern on the hill. lit 0 to 1: it glows from dusk on */
export function drawLantern(c, lit) {
  const x = 790;
  const y = 46;
  if (lit) {
    const g = c.createRadialGradient(x, y, 0, x, y, 34);
    g.addColorStop(0, `rgba(255,196,104,${0.85 * lit})`);
    g.addColorStop(0.18, `rgba(255,176,84,${0.35 * lit})`);
    g.addColorStop(1, 'rgba(255,170,80,0)');
    c.fillStyle = g;
    c.fillRect(x - 36, y - 36, 72, 72);
  }
  c.fillStyle = '#0b1b1a';
  c.fillRect(x - 1, y + 2, 2, 32);
  c.fillStyle = lit > 0.3 ? '#ffd58a' : '#c9b48a';
  c.fillRect(x - 2.5, y - 4, 5, 7);
}

export const drawBuilding = (c, rooms) => {
  drawNight(c);
  drawRooms(c, rooms);
};

export function drawRooms(c, rooms) {
  const { W, H, top, floor, back: k } = SCALE;
  c.fillStyle = '#2b443a';
  c.fillRect(0, 78, W, top - 78);
  c.fillStyle = '#4c6b5d';
  c.fillRect(0, 78, W, 1.5);
  c.fillStyle = 'rgba(0,0,0,.35)';
  c.fillRect(0, top - 3, W, 3); // roof
  c.fillStyle = fade(c, 83, 94, [0, '#7d958a'], [0.4, '#a9bdb2'], [1, '#3b5449']);
  c.fillRect(0, 83, W, 11);
  c.fillStyle = 'rgba(10,25,18,.45)';
  for (let x = 12; x < W; x += 30) c.fillRect(x, 83, 1.4, 11); // air duct
  rooms.forEach((m, i) => {
    const [x0, x1] = innerX(i);
    const P = (x, y, z = k) => atDepth(i, x, y, z);
    const li = m.on ? m.light : [60, 86, 76];
    const wall = t => rgba(mixColor([18, 42, 34], li, m.on ? t : t * 0.18));
    const a = P(x0, top);
    const b = P(x1, top);
    const d = P(x1, floor);
    const e = P(x0, floor);
    shape(c, [[x0, top], [x1, top], b, a], fade(c, top, a[1], [0, wall(0.04)], [1, wall(0.16)]));
    for (const [p, q, o] of [
      [a, e, [[x0, top], a, e, [x0, floor]]],
      [b, d, [[x1, top], b, d, [x1, floor]]],
    ])
      shape(c, o, fade(c, top, floor, [0, wall(0.2)], [0.45, wall(0.32)], [1, wall(0.1)]));
    c.fillStyle = fade(c, a[1], e[1], [0, wall(0.34)], [0.4, wall(0.52)], [1, wall(0.22)]);
    c.fillRect(a[0], a[1], b[0] - a[0], e[1] - a[1]);
    c.strokeStyle = 'rgba(6,20,14,.16)';
    c.lineWidth = 1;
    for (let z = 1; z < 6; z++) {
      const x = a[0] + ((b[0] - a[0]) * z) / 6;
      c.beginPath();
      c.moveTo(x, a[1]);
      c.lineTo(x, e[1]);
      c.stroke();
    }
    shape(c, [[x0, floor], [x1, floor], d, e], fade(c, e[1], floor, [0, wall(0.3)], [1, wall(0.13)]));
    for (const x of [x0 + (m.r % 2 ? 32 : 254)]) {
      const [u, v] = P(x, 150);
      c.fillStyle = 'rgba(8,24,17,.5)';
      c.beginPath();
      c.arc(u, v, 10, 0, 7);
      c.fill();
      c.strokeStyle = wall(0.7);
      c.lineWidth = 1;
      for (const q of [10, 6.5, 3]) (c.beginPath(), c.arc(u, v, q, 0, 7), c.stroke());
    } // wall fan
    for (let j = 0; j < 5; j++) {
      const x = rowX(i, j);
      const seg = m.rows[j] || [];
      const end = SCALE.back + 0.04;
      for (const z of [0.96, 0.74, 0.62]) {
        const [p, q] = P(x - 15, SCALE.bench + 5, z);
        const [u] = P(x + 15, SCALE.bench, z);
        const [, f] = P(x, floor - 4, z);
        c.fillStyle = 'rgba(9,26,19,.75)';
        c.fillRect(p, q, 2 * z, f - q);
        c.fillRect(u - 2 * z, q, 2 * z, f - q);
      }
      shape(
        c,
        [
          P(x - 21, SCALE.bench + 4, 1),
          P(x + 21, SCALE.bench + 4, 1),
          P(x + 21, SCALE.bench + 4, end),
          P(x - 21, SCALE.bench + 4, end),
        ],
        rgba(mixColor([44, 66, 57], li, m.on ? 0.22 : 0.02)),
      );
      c.fillStyle = rgba(mixColor([84, 112, 100], li, m.on ? 0.2 : 0));
      c.fillRect(x - 21, SCALE.bench + 4, 42, 4);
      if (m.on) {
        shape(
          c,
          [
            P(x - 12, SCALE.bench - 3, 1),
            P(x + 12, SCALE.bench - 3, 1),
            P(x + 12, SCALE.bench - 3, end),
            P(x - 12, SCALE.bench - 3, end),
          ],
          rgba(mixColor([198, 210, 204], li, 0.35)),
        );
        c.fillStyle = '#d5ded8';
        c.fillRect(x - 12, SCALE.bench - 3, 24, 7);
        const n = sum(seg.map(y => y[1] || 1));
        let u = x - 12;
        seg.forEach(([st, w]) => {
          const z = (24 * (w || 1)) / n;
          c.fillStyle = colorOf(st).startsWith('var') ? '#7f9a88' : colorOf(st);
          c.fillRect(u, SCALE.bench - 3, z, 7);
          u += z;
        });
      }
      const [lx, ly] = [x, SCALE.lamp];
      shape(
        c,
        [P(lx - 15, ly - 5, 1), P(lx + 15, ly - 5, 1), P(lx + 15, ly - 5, end), P(lx - 15, ly - 5, end)],
        '#0d1d17',
      );
      shape(
        c,
        [P(lx - 13, ly, 1), P(lx + 13, ly, 1), P(lx + 13, ly, end), P(lx - 13, ly, end)],
        m.on ? rgba(mixColor(li, [255, 255, 255], 0.55)) : '#24382f',
      );
      c.strokeStyle = m.on ? rgba(mixColor(li, [90, 80, 60], 0.45), 0.55) : 'rgba(6,16,12,.6)';
      c.lineWidth = 0.8;
      for (const o of [-6.5, 0, 6.5]) {
        c.beginPath();
        c.moveTo(...P(lx + o, ly, 1));
        c.lineTo(...P(lx + o, ly, end));
        c.stroke();
      }
      c.fillStyle = '#14271f';
      c.fillRect(lx - 15, ly - 6, 30, 6);
      c.strokeStyle = '#0b1a14';
      for (const o of [-11, 11]) {
        c.beginPath();
        c.moveTo(lx + o, top);
        c.lineTo(lx + o, ly - 6);
        c.stroke();
      }
    }
  });
}

/* Walls and floor nearest the viewer, over the plants */
export function drawFrame(c) {
  const { W, H, top, floor } = SCALE;
  for (let i = 0; i <= 5; i++) {
    const x = i * 300 - 7;
    c.fillStyle = '#2b443a';
    c.fillRect(x, top, 14, floor - top);
    c.fillStyle = '#4c6b5d';
    c.fillRect(x, top, 1.2, floor - top);
    c.fillRect(x + 12.8, top, 1.2, floor - top);
  }
  c.fillStyle = '#2b443a';
  c.fillRect(0, floor, W, H - floor);
  c.fillStyle = '#4c6b5d';
  c.fillRect(0, floor, W, 1.5);
  c.strokeStyle = 'rgba(76,107,93,.35)';
  c.lineWidth = 1;
  c.beginPath();
  for (let x = -20; x < W; x += 11) {
    c.moveTo(x, H);
    c.lineTo(x + H - floor, floor + 2);
  }
  c.stroke();
}

export function drawLight(c, rooms) {
  rooms.forEach((m, i) => {
    if (!m.on) return;
    const [x0, x1] = innerX(i);
    const l = m.light;
    c.save();
    c.beginPath();
    c.rect(x0, SCALE.top, x1 - x0, SCALE.floor - SCALE.top);
    c.clip();
    for (let j = 0; j < 5; j++) {
      const x = rowX(i, j);
      shape(
        c,
        [
          [x - 12, SCALE.lamp],
          [x + 12, SCALE.lamp],
          [x + 46, SCALE.floor],
          [x - 46, SCALE.floor],
        ],
        fade(c, SCALE.lamp, SCALE.floor, [0, rgba(l, 0.3)], [0.35, rgba(l, 0.09)], [1, rgba(l, 0)]),
      );
      const g = c.createRadialGradient(x, SCALE.lamp, 0, x, SCALE.lamp, 34);
      g.addColorStop(0, rgba(l, 0.5));
      g.addColorStop(1, rgba(l, 0));
      c.fillStyle = g;
      c.fillRect(x - 34, SCALE.lamp - 34, 68, 68);
    }
    c.restore();
  });
}
