import { dice } from '../lib/random.js';
import { mixColor, ramp, rgba } from './color.js';

/* Leaves and colas. bud 0 to 1 is how far the flowers are, late 0 to 1 how close the cut is */
export function plantKit(c, R, { bud, late, color, rich }) {
  const r2 = (a, b) => a + (b - a) * R();
  const green = t => mixColor(mixColor([22, 74, 44], [104, 186, 92], t), [186, 170, 74], late * 0.42 * R());
  /* one finger of a leaf seen up close: toothed edges and a pale rib */
  const finger = (x, y, dx, dy, l, w, sag, col) => {
    const P = (u, o) => [x + dx * l * u - dy * o, y + dy * l * u + dx * o + sag * u * u];
    const e = k => w * 0.92 * Math.sin(Math.PI * (k / 10) ** 0.75) * (k % 2 ? 1.12 : 0.78);
    c.fillStyle = rgba(col);
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 1; k < 10; k++) c.lineTo(...P(k / 10, e(k)));
    c.lineTo(...P(1, 0));
    for (let k = 9; k; k--) c.lineTo(...P(k / 10, -e(k)));
    c.fill();
    c.strokeStyle = rgba(mixColor(col, [232, 250, 200], 0.5), 0.55);
    c.lineWidth = 0.35;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(...P(0.9, 0));
    c.stroke();
  };
  const leaf = (x, y, r, dir, t) => {
    const k = r < 9 ? 5 : 7;
    const col = green(t);
    for (let i = 0; i < k; i++) {
      const o = (i - (k - 1) / 2) / ((k - 1) / 2);
      const a = dir + o * 1.95;
      const l = r * (1 - 0.55 * Math.abs(o) ** 1.4);
      const w = l * 0.17;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const ex = x + dx * l;
      const ey = y + dy * l + l * 0.12 * Math.abs(o);
      if (rich && r > 6) {
        finger(x, y, dx, dy, l, w, l * 0.12 * Math.abs(o), mixColor(col, [210, 240, 170], 0.16 * R()));
        continue;
      }
      c.fillStyle = rgba(mixColor(col, [210, 240, 170], 0.16 * R()));
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + dx * l * 0.45 - dy * w, y + dy * l * 0.45 + dx * w, ex, ey);
      c.quadraticCurveTo(x + dx * l * 0.45 + dy * w, y + dy * l * 0.45 - dx * w, x, y);
      c.fill();
    }
    c.strokeStyle = rgba(mixColor(col, [225, 245, 190], 0.35), 0.5);
    c.lineWidth = 0.45;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(dir) * r * 0.85, y + Math.sin(dir) * r * 0.85);
    c.stroke();
  };
  /* each cola is a stack of round nugs with small leaves between them. Hairs turn from cream to orange */
  const ripe = ramp(bud, 0, 0.5);
  const base = mixColor([112, 164, 84], color, 0.35 + 0.58 * ripe);
  const dark = mixColor(base, [10, 34, 20], 0.62);
  const lite = mixColor(base, [255, 250, 232], 0.38);
  const hair = mixColor([246, 238, 214], [222, 122, 50], ramp(late, 0.1, 0.9));
  const calyx = (x, y, a, turn, q) => {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.fillStyle = rgba(mixColor(dark, lite, Math.min(1, Math.max(0, q))));
    c.beginPath();
    c.moveTo(0, -a * 1.6);
    c.quadraticCurveTo(a * 1.25, -a * 0.1, 0, a);
    c.quadraticCurveTo(-a * 1.25, -a * 0.1, 0, -a * 1.6);
    c.fill();
    c.restore();
  };
  const cola = (x, y, len, w, tilt) => {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    const m = 2 + Math.round(len / (w * 1.15));
    const a = 1.25 + w * 0.16;
    for (let i = 0; i < m; i++) {
      const t = i / (m - 1);
      const r = w * (1 - 0.42 * t ** 1.6) * r2(0.86, 1.12);
      const cx = (i % 2 ? 1 : -1) * w * r2(0.05, 0.26) * (1 - t);
      const cy = -len * t * 0.9;
      for (const z of [-1, 1])
        if (R() < 0.85)
          leaf(
            cx + z * r * 0.5,
            cy + r * 0.3,
            r * r2(1.35, 2.1) + 2,
            -Math.PI / 2 + z * r2(0.75, 1.5),
            0.3 + 0.45 * R(),
          );
      c.fillStyle = rgba(dark);
      c.beginPath();
      c.ellipse(cx, cy, r * 0.86, r * 0.95, 0, 0, 7);
      c.fill();
      const k = Math.round(9 + r * 1.9);
      const dots = Array.from({ length: k }, () => {
        const g = R() * 6.283;
        const d = Math.sqrt(R());
        return [Math.cos(g) * d, Math.sin(g) * d];
      }).sort((p, q) => q[1] - p[1]);
      for (const [u, v] of dots)
        calyx(
          cx + u * r * 0.86,
          cy + v * r * 0.92,
          a * r2(0.85, 1.15),
          u * 0.9,
          0.46 - 0.4 * v - 0.16 * Math.abs(u) + r2(-0.16, 0.2),
        );
      for (let q = 0; q < 2 + r * 0.45; q++) {
        const g = r2(-2.9, -0.25);
        const hx = cx + Math.cos(g) * r * 0.7;
        const hy = cy + Math.sin(g) * r * 0.75;
        c.strokeStyle = rgba(hair, 0.92);
        c.lineWidth = 0.6;
        c.beginPath();
        c.moveTo(hx, hy);
        c.quadraticCurveTo(
          hx + Math.cos(g) * 2.4,
          hy + Math.sin(g) * 2.4 - 1,
          hx + Math.cos(g) * r2(2.5, 4.2) + r2(-1, 1),
          hy + Math.sin(g) * 3 - r2(0, 1.6),
        );
        c.stroke();
      }
      if (bud > 0.6)
        for (let q = 0; q < r * 1.6; q++) {
          c.fillStyle = `rgba(255,255,255,${r2(0.2, 0.6)})`;
          c.fillRect(cx + r2(-0.7, 0.7) * r, cy + r2(-0.8, 0.4) * r, 0.6, 0.6);
        }
      if (rich && bud > 0.3)
        for (let q = 0; q < r * 3.2 * bud; q++) {
          const g = R() * 6.283;
          const d = Math.sqrt(R()) * 0.86;
          c.fillStyle = `rgba(250,252,255,${r2(0.35, 0.85)})`;
          c.beginPath();
          c.arc(cx + Math.cos(g) * d * r, cy + Math.sin(g) * d * r, r2(0.16, 0.36), 0, 7);
          c.fill();
        }
    }
    c.restore();
  };
  return { r2, leaf, cola };
}

/* One plant, base at 0,0 and growing up. age 0 to 1 is height */
export function drawPlant(c, { age, bud, late, color, seed, rich }) {
  const R = dice(seed);
  const { r2, leaf, cola } = plantKit(c, R, { bud, late, color, rich });
  const H = 52 + 146 * age;
  const wide = 17 + 17 * age;
  const n = 3 + Math.round(2 * age);
  const lean = r2(-3, 3);
  const at = t => [lean * t * t, -H * t];
  const tips = [];
  for (let i = 0; i < n; i++)
    for (const z of [-1, 1]) {
      const t = 0.14 + 0.13 * i + r2(0, 0.05);
      const q = (i + 0.5) / n;
      tips.push({
        from: at(t),
        x: z * wide * (1.02 - 0.62 * q) * r2(0.85, 1.12),
        y: -H * (0.56 + 0.3 * q) - r2(0, H * 0.05),
        z,
      });
    }
  c.lineCap = 'round';
  for (const p of tips) {
    c.strokeStyle = rgba([62, 104, 56]);
    c.lineWidth = 1 + age;
    c.beginPath();
    c.moveTo(...p.from);
    c.quadraticCurveTo(p.x * 1.05, p.from[1] - H * 0.06, p.x, p.y);
    c.stroke();
  }
  c.strokeStyle = rgba([84, 126, 66]);
  c.lineWidth = 1.7 + 1.8 * age;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(0, -H * 0.5, ...at(1));
  c.stroke();
  const big = 10 + 9 * age;
  const along = (p, t) => [
    (1 - t) * (1 - t) * p.from[0] + 2 * t * (1 - t) * p.x * 1.05 + t * t * p.x,
    (1 - t) * (1 - t) * p.from[1] + 2 * t * (1 - t) * (p.from[1] - H * 0.06) + t * t * p.y,
  ];
  for (const layer of [0, 1])
    for (const p of tips)
      for (const t of layer ? [0.72, 1] : [0.35, 0.6, 0.9]) {
        const [x, y] = along(p, t);
        leaf(
          x,
          y,
          big * r2(0.75, 1.05) * (layer ? 0.9 : 1),
          -Math.PI / 2 + p.z * r2(0.35, 1.75),
          layer ? 0.35 + 0.4 * t * R() + 0.1 : 0.05 + 0.25 * R(),
        );
      }
  for (const t of [0.3, 0.42, 0.54, 0.66, 0.78, 0.9])
    for (const z of [-1, 1]) {
      const [x, y] = at(t);
      leaf(x, y, big * (1.12 - 0.45 * t), -Math.PI / 2 + z * r2(0.5, 1.3), 0.25 + 0.5 * t * R());
    }
  if (rich)
    for (const p of tips)
      for (const t of [0.5, 0.82]) {
        const [x, y] = along(p, t);
        leaf(x, y, big * r2(0.6, 0.85), -Math.PI / 2 + p.z * r2(-0.5, 1.9), 0.4 + 0.45 * R());
      } // more leaves at the front
  if (bud < 0.35) leaf(...at(1), big * 0.8, -Math.PI / 2 + r2(-0.2, 0.2), 0.85);
  if (bud > 0.02) {
    const L = 8 + H * 0.22 * bud;
    const w = 2.8 + 7.4 * bud;
    for (const p of [...tips].sort((a, b) => a.y - b.y)) {
      cola(p.x, p.y, L * 0.72, w * 0.8, p.z * 0.12);
      if (R() < 0.7)
        leaf(
          p.x - p.z * 2,
          p.y + L * 0.25,
          big * r2(0.6, 0.85),
          -Math.PI / 2 + p.z * r2(0.9, 1.7),
          0.4 + 0.4 * R(),
        );
    }
    const [mx, my] = at(1);
    cola(mx, my + L * 0.35, L * 1.25, w * 1.05, lean * 0.01);
  }
}
