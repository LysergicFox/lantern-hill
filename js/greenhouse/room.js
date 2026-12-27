import { colorOf } from '../data/strains.js';
import { sum, unique } from '../lib/format.js';
import { dice } from '../lib/random.js';
import { plantMapOf } from '../model/batches.js';
import { blocksOf } from '../model/layout.js';
import { WORK_RULES, marksOf } from '../model/progress.js';
import { SETTINGS } from '../settings.js';
import { calm, lively } from '../ui/look.js';
import { fade, shape } from './building.js';
import { ease, mixColor, ramp, rgba, sheet2d, toRgb } from './color.js';
import { drawPlant } from './plants.js';
import { drawRack, drawSign, drawTrays, glint } from './props.js';
import { drenchIn, facilityRooms, roomPhase } from './rooms.js';
import { runScene } from './run.js';
import { puff, skyNow } from './sky.js';
import { roomScene } from './state.js';

calm.addEventListener('change', () => {
  if (roomScene.canvas?.isConnected) {
    paintRoom(performance.now());
    runScene(roomScene, paintRoom, 32);
  }
});

/* ----- Greenhouse enhanced: inside a room -----
   The view from the door, the same way round as Room progress: section 1 is at the far end. Sizes are in meters, more or less.
   X is across the room, Y is up, Z is away from the viewer. Everything is placed again for every picture, so the view can move with the pointer. */
const VIEW = {
  gap: 1.4,
  len: 0.82,
  near: 3,
  eye: 2.95,
  bench: 0.62,
  lamp: 3.4,
  ceil: 3.95,
  half: 3.75,
  unit: 0.0075,
  back: 0.8,
};

/* The places of a row, far end first. null is a gap */
function slotsOf(r, i) {
  const o = [];
  let n = 0;
  blocksOf(r, i).forEach(([, len], j) => {
    if (j) o.push(null);
    for (let q = 0; q < len; q++) o.push({ n: ++n, b: j });
  });
  while (o.length < WORK_RULES.sections) o.push(null);
  return o;
}

export function strainAt(seg, slots, s0) {
  if (seg.length < 2) return seg[0]?.[0];
  const real = slots.filter(Boolean);
  const bl = unique(real.map(x => x.b));
  if (bl.length === seg.length) return seg[seg.length - 1 - bl.indexOf(slots[s0].b)][0]; // the plant map lists a row from the door end
  let u = ((real.length - real.indexOf(slots[s0]) - 0.5) / real.length) * sum(seg.map(y => y[1] || 1));
  for (const [a, w] of seg) if ((u -= w || 1) <= 0) return a;
  return seg.at(-1)[0];
}

const slotZ = q => VIEW.near + (WORK_RULES.sections - 1 - q + 0.5) * VIEW.len;

export function fitRoom(r, W) {
  const S = roomScene;
  const z = Math.min(S.slow && lively() ? 1 : 1.5, devicePixelRatio || 1);
  const H = Math.round(Math.min(W * 0.68, Math.max(400, innerHeight - 250)));
  const key = [r, W, H, z].join();
  if (S.key === key) return paintRoom(performance.now());
  const inside = !!S.key; // the window changed size: the doors stay open
  const m = facilityRooms()[r - 1];
  const R = dice(r * 131);
  Object.assign(S, {
    key,
    r,
    W,
    H,
    z,
    m,
    f: W * 0.46,
    hor: H * 0.25,
    phase: roomPhase(r),
    wet: drenchIn(r),
    side: (WORK_RULES.door[r] - 3) * 0.06,
    items: [],
    todo: [],
    open: 0,
    hot: null,
    dim: 0,
    ready: false,
  });
  S.f = Math.min(S.f, ((H - S.hor - 6) * VIEW.near) / VIEW.eye);
  S.canvas.width = Math.round(W * z);
  S.canvas.height = Math.round(H * z);
  S.canvas.style.height = H + 'px';
  const on = m.on;
  const d = m.d || 0;
  const len = m.len || 66;
  const age = ramp(d, -6, 30);
  const bud = ramp(d, 12, len - 6);
  const late = ramp(m.p || 0, 0.68, 1);
  S.light = on ? m.light : [150, 186, 176];
  S.tall = VIEW.bench + 0.08 + (52 + 146 * age) * VIEW.unit;
  S.net = on && d >= SETTINGS.work.tasks.trellis.day;
  S.slots = [1, 2, 3, 4, 5].map(i => slotsOf(r, i));
  S.rows = m.rows;
  const kinds = {};
  const make = (st, v, band) =>
    (kinds[`${st}|${v}|${band}`] ||= (() => {
      const o = {};
      const px = (S.f / (VIEW.near + (2 - band) * 3 * VIEW.len + 0.1)) * VIEW.unit * z * 1.08;
      S.todo.push(() => {
        const c = sheet2d(130 * px, 270 * px);
        const x = c.getContext('2d');
        x.scale(px, px);
        x.translate(65, 262);
        drawPlant(x, {
          age,
          bud,
          late,
          color: toRgb(colorOf(st)),
          seed: r * 53 + v * 17 + st.length * 7,
          rich: band > 0,
        });
        x.globalCompositeOperation = 'source-atop';
        x.fillStyle = fade(
          x,
          -215,
          0,
          [0, rgba(S.light, 0.16)],
          [0.4, rgba(S.light, 0.04)],
          [0.6, 'rgba(5,18,13,.16)'],
          [1, 'rgba(5,18,13,.72)'],
        );
        x.fillRect(-65, -262, 130, 270);
        if (band < 2) {
          x.fillStyle = rgba(mixColor([14, 36, 28], S.light, 0.28), [0.34, 0.15][band]);
          x.fillRect(-65, -262, 130, 270);
        }
        o.pic = c;
      });
      return o;
    })());
  if (on)
    S.slots.forEach((row, j) =>
      row.forEach((x, q) => {
        if (
          !x ||
          !m.rows[j]?.length ||
          (S.phase === 'harvest' && (j > 1 || q > 5)) ||
          (S.phase === 'load' && q > 6)
        )
          return;
        const st = strainAt(m.rows[j], row, q);
        for (const a of [-1, 1])
          for (const u of [-0.25, 0.25])
            S.items.push({
              j,
              q,
              X: (j - 2) * VIEW.gap + a * 0.27 + (R() - 0.5) * 0.06,
              Z: slotZ(q) - u * VIEW.len + (R() - 0.5) * 0.08,
              st,
              o: make(st, Math.floor(R() * 3), Math.floor(q / 3)),
              flip: R() < 0.5 ? -1 : 1,
              ph: R() * 7,
              sz: 0.9 + 0.16 * R(),
            });
      }),
    );
  S.items.sort((a, b) => a.q - b.q || b.Z - a.Z || Math.abs(b.X - S.side) - Math.abs(a.X - S.side));
  if (S.phase === 'harvest' || S.phase === 'load') {
    const cut = S.phase === 'harvest';
    const px = 1.7 * z;
    S.props = [];
    unique(m.rows.flat().map(y => y[0]))
      .slice(0, 3)
      .forEach((st, i) =>
        S.todo.push(() => {
          const c = sheet2d(130 * px, 270 * px);
          const x = c.getContext('2d');
          x.scale(px, px);
          x.translate(65, 262);
          drawPlant(x, {
            age: cut ? 1 : 0.02,
            bud: cut ? 1 : 0,
            late: cut ? 0.9 : 0,
            color: toRgb(colorOf(st)),
            seed: 31 + i * 7,
            rich: true,
          });
          S.props.push(c);
        }),
      );
  }
  if (inside) S.open = performance.now() - 1e4;
  S.dust = Array.from({ length: 46 }, () => ({
    x: (R() - 0.5) * 7,
    y: 0.6 + R() * 2.8,
    z: 2.6 + R() * 7,
    v: 0.03 + R() * 0.06,
    ph: R() * 7,
  }));
  S.mist ||= [3, 8, 13].map(n => puff(n, 420, 170));
  paintRoom(performance.now());
}

export function paintRoom(now) {
  const S = roomScene;
  const c = S.canvas.getContext('2d');
  const still = calm.matches;
  const t = still ? 0 : now / 1000;
  const { W, H, z, f, light, m } = S;
  const sec = WORK_RULES.sections;
  const far = VIEW.near + sec * VIEW.len;
  const ZB = far + VIEW.back;
  const Zn = 1.7;
  if (S.todo.length) {
    const end = performance.now() + (still ? 1e9 : 12);
    while (S.todo.length && performance.now() < end) S.todo.shift()();
  }
  if (!S.todo.length && !S.open) S.open = now;
  const e = still ? 1e9 : S.open ? now - S.open : 0;
  const ajar = ramp(e, 40, 950);
  const on = m.on;
  const lift = (S.lift = S.lift == null || still ? +!!S.task : S.lift + ((S.task ? 1 : 0) - S.lift) * 0.13);
  const roof = 1 - ramp(lift, 0.05, 0.5);
  S.x += ((still ? 0 : S.eyeX) - S.x) * 0.07;
  S.y += ((still ? 0 : S.eyeY) - S.y) * 0.07;
  const cx = W / 2;
  const hor = (S.hz = S.hor * (1 - 0.5 * lift));
  const cam = (S.cam = {
    x: S.side + S.x * 0.55 + (still ? 0 : 0.05 * Math.sin(t * 0.31)),
    y: VIEW.eye + lift * 2.1 + S.y * 0.22 + (still ? 0 : 0.02 * Math.sin(t * 0.47)),
    z: -(1 - ease(e / 1500)) * 1.5,
  });
  const P = (X, Y, Z) => {
    const q = f / (Z - cam.z);
    return [cx + (X - cam.x) * q, hor - (Y - cam.y) * q];
  };
  const at = Z => f / (Z - cam.z);
  const wall = k => rgba(mixColor([16, 38, 31], light, on ? k : k * 0.55));
  c.setTransform(z, 0, 0, z, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  if (ajar > 0) {
    const quad = (a, b, col) => shape(c, [P(...a[0]), P(...a[1]), P(...b[1]), P(...b[0])], col);
    const h2 = VIEW.half;
    const yb = P(0, 0, ZB)[1];
    const yt = P(0, VIEW.ceil, ZB)[1];
    const pulse = on ? 0.96 + 0.04 * Math.sin(t * 0.7) : 1;
    if (lift > 0.01) {
      const k = skyNow(Date.now());
      const R = dice(11);
      c.fillStyle = fade(c, 0, yt + 20, [0, k.cols[0]], [1, k.cols[1]]);
      c.fillRect(0, 0, W, H);
      if (k.night)
        for (let i = 0; i < 120; i++) {
          c.fillStyle = `rgba(226,238,240,${k.night * (0.12 + 0.6 * R() ** 3)})`;
          c.fillRect(R() * W, R() * H * 0.42, 1.2, 1.2);
        }
    }
    c.globalAlpha = roof;
    if (roof)
      quad(
        [
          [-h2, VIEW.ceil, Zn],
          [h2, VIEW.ceil, Zn],
        ],
        [
          [-h2, VIEW.ceil, ZB],
          [h2, VIEW.ceil, ZB],
        ],
        fade(c, 0, yt, [0, wall(0.05)], [1, wall(0.17)]),
      );
    c.globalAlpha = 1;
    quad(
      [
        [-h2, 0, Zn],
        [h2, 0, Zn],
      ],
      [
        [-h2, 0, ZB],
        [h2, 0, ZB],
      ],
      fade(c, yb, H, [0, wall(0.36)], [1, wall(0.12)]),
    );
    for (const a of [-1, 1]) {
      quad(
        [
          [a * h2, VIEW.ceil, Zn],
          [a * h2, 0, Zn],
        ],
        [
          [a * h2, VIEW.ceil, ZB],
          [a * h2, 0, ZB],
        ],
        fade(c, yt, H, [0, wall(0.26)], [0.4, wall(0.3)], [1, wall(0.08)]),
      );
      c.strokeStyle = 'rgba(6,20,14,.28)';
      c.lineWidth = 1;
      for (let q = 0; q < 7; q++) {
        const Z = VIEW.near + q * 1.23;
        c.beginPath();
        c.moveTo(...P(a * h2, VIEW.ceil, Z));
        c.lineTo(...P(a * h2, 0, Z));
        c.stroke();
      }
    }
    {
      const a = P(-h2, VIEW.ceil, ZB);
      const b = P(h2, 0, ZB);
      c.fillStyle = fade(c, a[1], b[1], [0, wall(0.36)], [0.45, wall(0.54)], [1, wall(0.26)]);
      c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    }
    const q0 = at(ZB);
    for (const X of [-2.1, 2.1]) {
      const [u, v] = P(X, 3.05, ZB);
      const r = 0.42 * q0;
      c.fillStyle = 'rgba(8,24,17,.6)';
      c.beginPath();
      c.arc(u, v, r, 0, 7);
      c.fill();
      c.fillStyle = wall(0.62);
      for (let q = 0; q < 4; q++) {
        const a = t * (on ? 5 : 1.2) + X + q * 1.5708;
        c.beginPath();
        c.ellipse(u + Math.cos(a) * r * 0.46, v + Math.sin(a) * r * 0.46, r * 0.44, r * 0.2, a + 0.35, 0, 7);
        c.fill();
      }
      c.strokeStyle = wall(0.75);
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(u, v, r, 0, 7);
      c.stroke();
    }
    {
      const [u, v] = P(0, 3.1, ZB);
      const r = 0.3 * q0;
      const d = new Date();
      const k = (a, l, w) => {
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(u, v);
        c.lineTo(u + Math.sin(a) * l * r, v - Math.cos(a) * l * r);
        c.stroke();
      };
      c.fillStyle = '#e9efe8';
      c.beginPath();
      c.arc(u, v, r, 0, 7);
      c.fill();
      c.strokeStyle = '#14271f';
      c.stroke();
      k(((d.getHours() % 12) + d.getMinutes() / 60) * 0.5236, 0.5, 1.7);
      k(d.getMinutes() * 0.10472, 0.8, 1.1);
    } // the clock on the wall is right
    if (S.wet)
      quad(
        [
          [-h2, 0.01, Zn],
          [h2, 0.01, Zn],
        ],
        [
          [-h2, 0.01, ZB],
          [h2, 0.01, ZB],
        ],
        'rgba(120,190,230,.10)',
      );
    /* benches, slabs and lamps */
    const base = mixColor([44, 66, 57], light, on ? 0.22 : 0.16);
    const order = [0, 4, 1, 3, 2];
    for (const j of order) {
      const X = (j - 2) * VIEW.gap;
      const row = S.slots[j];
      for (let q = 0; q < sec;) {
        if (!row[q]) {
          q++;
          continue;
        }
        let u = q;
        while (u < sec && row[u]) u++;
        const Z1 = VIEW.near + (sec - q) * VIEW.len;
        const Z0 = VIEW.near + (sec - u) * VIEW.len;
        const B = VIEW.bench;
        c.fillStyle = 'rgba(8,24,17,.85)';
        for (let Zq = Z1 - 0.1; Zq >= Z0; Zq -= 1.6)
          for (const a of [-0.42, 0.38]) {
            const [x, y] = P(X + a, B, Zq);
            const [x2, y2] = P(X + a + 0.05, 0, Zq);
            c.fillRect(x, y, x2 - x, y2 - y);
          }
        quad(
          [
            [X - 0.5, B, Z0],
            [X + 0.5, B, Z0],
          ],
          [
            [X - 0.5, B, Z1],
            [X + 0.5, B, Z1],
          ],
          rgba(base),
        );
        const s1 = X < cam.x ? 0.5 : -0.5;
        quad(
          [
            [X + s1, B, Z0],
            [X + s1, B - 0.1, Z0],
          ],
          [
            [X + s1, B, Z1],
            [X + s1, B - 0.1, Z1],
          ],
          rgba(mixColor(base, [6, 18, 13], 0.45)),
        );
        quad(
          [
            [X - 0.5, B, Z0],
            [X + 0.5, B, Z0],
          ],
          [
            [X - 0.5, B - 0.1, Z0],
            [X + 0.5, B - 0.1, Z0],
          ],
          rgba(mixColor(base, light, 0.18)),
        );
        if (on)
          for (const a of [-0.27, 0.27]) {
            quad(
              [
                [X + a - 0.09, B + 0.08, Z0],
                [X + a + 0.09, B + 0.08, Z0],
              ],
              [
                [X + a - 0.09, B + 0.08, Z1],
                [X + a + 0.09, B + 0.08, Z1],
              ],
              rgba(mixColor([198, 210, 204], light, 0.35), 0.95),
            );
            quad(
              [
                [X + a - 0.09, B + 0.08, Z0],
                [X + a + 0.09, B + 0.08, Z0],
              ],
              [
                [X + a - 0.09, B, Z0],
                [X + a + 0.09, B, Z0],
              ],
              S.rows[j]?.length ? colorOf(strainAt(S.rows[j], row, u - 1)) : '#d5ded8',
            );
            c.strokeStyle = 'rgba(6,14,10,.8)';
            c.lineWidth = 1.2;
            c.beginPath();
            c.moveTo(...P(X + a + 0.13, B + 0.1, Z0));
            c.lineTo(...P(X + a + 0.13, B + 0.1, Z1));
            c.stroke();
          }
        c.globalAlpha = roof;
        for (let s0 = q; s0 < u && roof; s0++) {
          const Z = slotZ(s0);
          const a = VIEW.len * 0.42;
          const L = VIEW.lamp;
          quad(
            [
              [X - 0.24, L + 0.09, Z - a],
              [X + 0.24, L + 0.09, Z - a],
            ],
            [
              [X - 0.24, L, Z - a],
              [X + 0.24, L, Z - a],
            ],
            '#0d1d17',
          );
          quad(
            [
              [X - 0.24, L, Z - a],
              [X + 0.24, L, Z - a],
            ],
            [
              [X - 0.24, L, Z + a],
              [X + 0.24, L, Z + a],
            ],
            rgba(mixColor(light, [255, 255, 255], on ? 0.6 * pulse : 0.1), on ? 1 : 0.55),
          );
          c.strokeStyle = rgba(mixColor(light, [90, 80, 60], 0.45), 0.6);
          c.lineWidth = 0.8;
          for (const o of [-0.12, 0, 0.12]) {
            c.beginPath();
            c.moveTo(...P(X + o, L, Z - a));
            c.lineTo(...P(X + o, L, Z + a));
            c.stroke();
          }
        }
        c.globalAlpha = 1;
        q = u;
      }
    }
    if (on && roof) {
      c.save();
      c.globalAlpha = roof;
      c.globalCompositeOperation = 'screen';
      for (let j = 0; j < 5; j++)
        for (const s0 of [0, 2, 4, 6, 8]) {
          if (!S.slots[j][s0]) continue;
          const X = (j - 2) * VIEW.gap;
          const Z = slotZ(s0);
          const a = P(X - 0.2, VIEW.lamp, Z);
          const b = P(X + 0.2, VIEW.lamp, Z);
          const d = P(X + 0.62, 0.7, Z);
          const g = P(X - 0.62, 0.7, Z);
          shape(
            c,
            [a, b, d, g],
            fade(
              c,
              a[1],
              d[1],
              [0, rgba(light, 0.17 * pulse)],
              [0.5, rgba(light, 0.06)],
              [1, rgba(light, 0)],
            ),
          );
        }
      c.restore();
    }
    /* plants, far to near, with the trellis net between them */
    S.dim += ((S.hot ? 1 : 0) - S.dim) * (still ? 1 : 0.2);
    const keep = x => !S.hot || S.hot.row === x.j || (S.hot.st && S.hot.st === x.st);
    const netY = VIEW.bench + 0.08 + (S.tall - VIEW.bench) * 0.72;
    let q = -1;
    const net = s0 => {
      if (!S.net) return;
      c.setTransform(z, 0, 0, z, 0, 0);
      c.globalAlpha = 1 - 0.6 * S.dim;
      c.strokeStyle = 'rgba(236,240,232,.34)';
      c.lineWidth = Math.max(0.5, at(slotZ(s0)) * 0.006);
      c.beginPath();
      for (let j = 0; j < 5; j++) {
        if (!S.slots[j][s0] || (S.phase === 'harvest' && j > 1)) continue;
        const X = (j - 2) * VIEW.gap;
        const Z = slotZ(s0);
        const a = VIEW.len / 2;
        for (let u = -2; u <= 2; u++) {
          c.moveTo(...P(X + u * 0.26, netY, Z - a));
          c.lineTo(...P(X + u * 0.26, netY, Z + a));
        }
        for (const v of [-0.25, 0.25]) {
          c.moveTo(...P(X - 0.52, netY, Z + v * VIEW.len));
          c.lineTo(...P(X + 0.52, netY, Z + v * VIEW.len));
        }
      }
      c.stroke();
    };
    for (const p of S.items) {
      if (p.q !== q) {
        if (q >= 0) net(q);
        q = p.q;
      }
      if (!p.o.pic) continue;
      const [x, y] = P(p.X, VIEW.bench + 0.08, p.Z);
      const w = at(p.Z) * VIEW.unit * p.sz;
      if (x < -90 * w || x > W + 90 * w) continue;
      const brush =
        S.brush && Math.abs(S.brush.x - x) < 90 ? S.gust * Math.exp(-(((x - S.brush.x) / 46) ** 2)) : 0;
      const lean = 0.02 * Math.sin(t * 0.8 + p.ph + p.X) + 0.012 * Math.sin(t * 1.7 + p.ph * 2) - brush;
      c.globalAlpha = keep(p) ? 1 : 1 - 0.72 * S.dim;
      c.setTransform(z * w * p.flip, 0, -lean * w * z, w * z, x * z, y * z);
      c.drawImage(p.o.pic, -65, -262, 130, 270);
    }
    c.globalAlpha = 1;
    c.setTransform(z, 0, 0, z, 0, 0);
    if (q >= 0) net(q);
    c.globalAlpha = 1;
    S.gust = (S.gust || 0) * 0.93;
    /* what is special about today */
    const X0 = [-1.45, 1.35];
    const place = (X, Z, k, draw) => {
      const [x, y] = P(X, 0, Z);
      c.save();
      c.translate(x, y);
      c.scale(at(Z) * k, at(Z) * k);
      draw();
      c.restore();
    };
    if (S.phase === 'harvest' && S.props?.length)
      for (const [X, Z] of [
        [X0[1], 4.6],
        [0.7, 2.75],
      ])
        place(X, Z, 0.0098, () => drawRack(c, S.props, t));
    if (S.phase === 'load' && S.props?.length)
      for (const X of [-0.7, 0.7]) place(X, 2.8, 0.0088, () => drawTrays(c, S.props));
    if (S.phase === 'reset') {
      place(0.7, 3.4, 0.022, () => drawSign(c));
      for (let k = 0; k < 9; k++) {
        const w = (t * 0.4 + k * 0.21) % 1;
        const n = Math.floor(t * 0.4 + k * 0.21) + k * 3;
        const [x, y] = P(
          ((n % 5) - 2) * VIEW.gap + ((k % 3) - 1) * 0.25,
          VIEW.bench,
          VIEW.near + 0.3 + ((n * 7) % 60) / 10,
        );
        glint(c, x, y, 7 * Math.sin(Math.PI * w), Math.sin(Math.PI * w));
      }
    }
    if (S.wet && on) {
      c.fillStyle = 'rgba(160,218,255,.95)';
      for (let j = 0; j < 5; j++)
        for (let s0 = 5; s0 < sec; s0++) {
          if (!S.slots[j][s0]) continue;
          const X = (j - 2) * VIEW.gap;
          const a = X < cam.x - 0.2 ? 0.52 : X > cam.x + 0.2 ? -0.52 : s0 % 2 ? 0.52 : -0.52;
          for (let k = 0; k < 2; k++) {
            const w = (t * 0.8 + j * 0.23 + s0 * 0.37 + k * 0.5) % 1;
            const Z = slotZ(s0) + (k - 0.5) * 0.4;
            const [x, y] = P(X + a, VIEW.bench * (1 - w * w), Z);
            const r = at(Z) * 0.011;
            c.globalAlpha = 1 - w * 0.6;
            c.beginPath();
            c.ellipse(x, y, r, r * 2.1, 0, 0, 7);
            c.fill();
          }
        }
      c.globalAlpha = 1;
    }
    if (!still && !S.slow) {
      c.globalCompositeOperation = 'screen';
      S.mist.forEach((p, i) => {
        const w = (t * 0.012 + i * 0.37) % 1;
        const [x, y] = P(-5 + w * 10, 2.75 + 0.2 * Math.sin(t * 0.2 + i), 6.6 - i * 1.4);
        const k = at(6.6 - i * 1.4) * 3.4;
        c.globalAlpha = (on ? 0.13 : 0.07) * Math.sin(Math.PI * w);
        c.drawImage(p, x - k / 2, y - k * 0.2, k, k * 0.4);
      });
      c.fillStyle = rgba(light);
      for (const d of S.dust) {
        const Y = 0.7 + ((d.y + t * d.v) % 2.6);
        const [x, y] = P(d.x + 0.12 * Math.sin(t * 0.3 + d.ph), Y, d.z);
        c.globalAlpha =
          (on ? 0.5 : 0.2) * Math.sin((Math.PI * (Y - 0.7)) / 2.6) * (0.6 + 0.4 * Math.sin(t + d.ph));
        c.beginPath();
        c.arc(x, y, Math.min(2.2, at(d.z) * 0.009), 0, 7);
        c.fill();
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    /* finished sections of the task that was picked */
    if (S.task) {
      const marks = marksOf(S.r, m.b.cycle, S.task);
      const Y = on ? S.tall : VIEW.bench + 0.1;
      const age0 = still ? 1e9 : now - S.taskAt;
      for (let s0 = 0; s0 < sec; s0++)
        for (const j of order) {
          const x = S.slots[j][s0];
          if (!x) continue;
          const X = (j - 2) * VIEW.gap;
          const Z = slotZ(s0);
          const a = VIEW.len * 0.45;
          const k = ease((age0 - s0 * 45) / 300);
          if (k <= 0) continue;
          for (const sd of ['L', 'R']) {
            const d = !!marks[`${j + 1}-${x.n}${sd}`];
            const u = sd === 'L' ? -0.5 : 0.05;
            const pts = [
              P(X + u, Y, Z - a),
              P(X + u + 0.45, Y, Z - a),
              P(X + u + 0.45, Y, Z + a),
              P(X + u, Y, Z + a),
            ];
            c.globalAlpha = k;
            shape(c, pts, d ? 'rgba(95,214,140,.5)' : 'rgba(6,18,13,.55)');
            c.strokeStyle = d ? '#c9ffdc' : 'rgba(210,230,218,.5)';
            c.lineWidth = d ? 1.6 : 0.9;
            c.stroke();
            if (d) {
              const [p, v] = P(X + u + 0.225, Y, Z);
              const r = Math.min(0.13 * at(Z), a * at(Z) * 0.5);
              c.strokeStyle = '#06170e';
              c.lineWidth = Math.max(1.4, r * 0.3);
              c.lineCap = 'round';
              c.lineJoin = 'round';
              c.beginPath();
              c.moveTo(p - r * 0.7, v);
              c.lineTo(p - r * 0.15, v + r * 0.45);
              c.lineTo(p + r * 0.75, v - r * 0.5);
              c.stroke();
              c.lineCap = 'butt';
            }
          }
          const [p, v] = P(X, Y, Z);
          const fs = Math.max(8, Math.min(13, at(Z) * 0.1));
          c.font = `600 ${fs}px Segoe UI,sans-serif`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.lineWidth = 3;
          c.lineJoin = 'round';
          c.strokeStyle = 'rgba(4,14,9,.85)';
          c.strokeText(x.n, p, v);
          c.fillStyle = '#fff';
          c.fillText(x.n, p, v);
        }
      c.globalAlpha = 1;
    }
    /* a plate at the door end of each row */
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    const mapped = plantMapOf(m.b);
    for (let j = 0; j < 5; j++) {
      const X = (j - 2) * VIEW.gap;
      const near = S.slots[j].findLastIndex(Boolean);
      const [px, y] = P(X, VIEW.bench * 0.45, VIEW.near);
      const names = mapped && at(VIEW.near) > 100 ? [...S.rows[j]].reverse().map(x => x[0]) : [];
      const w = Math.min(138, at(VIEW.near) * 0.94);
      const hh = names.length ? 24 + 15 * names.length : 24;
      const x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, px));
      const top = Math.min(H - hh - 6, y - hh / 2);
      const hot = S.hot && (S.hot.row === j || (S.hot.st && S.rows[j]?.some(q => q[0] === S.hot.st)));
      c.fillStyle = 'rgba(7,20,14,.84)';
      c.strokeStyle = hot ? '#5fc287' : 'rgba(120,150,134,.55)';
      c.lineWidth = hot ? 2 : 1;
      c.beginPath();
      c.roundRect(x - w / 2, top, w, hh, 4);
      c.fill();
      c.stroke();
      c.textAlign = 'center';
      c.fillStyle = '#edf3ea';
      c.font = '600 13px Segoe UI,sans-serif';
      c.fillText(`Row ${j + 1}`, x, top + 13);
      c.font = '12px Segoe UI,sans-serif';
      names.forEach((n, i) => {
        const tw = Math.min(w - 24, c.measureText(n).width);
        const yy = top + 29 + i * 15;
        c.fillStyle = colorOf(n);
        c.fillRect(x - tw / 2 - 13, yy - 5, 9, 9);
        c.fillStyle = '#d3e0d7';
        c.fillText(n, x + 5, yy, w - 24);
      });
    }
  }
  /* the doors slide apart when you arrive */
  if (ajar < 1) {
    const w = W / 2 + 4;
    const o = ajar * (w + 30);
    for (const a of [-1, 1]) {
      c.save();
      c.translate(a * o, 0);
      const x = a < 0 ? 0 : W / 2;
      c.fillStyle = fade(c, 0, H, [0, '#3f6255'], [0.5, '#35534a'], [1, '#22382f']);
      c.fillRect(x, 0, W / 2, H);
      c.strokeStyle = '#14271f';
      c.lineWidth = 3;
      c.strokeRect(x + 1.5, 1.5, W / 2 - 3, H - 3);
      c.fillStyle = 'rgba(6,18,13,.35)';
      for (let y = H * 0.1; y < H; y += H * 0.2) c.fillRect(x, y, W / 2, 1.5);
      const wx = a < 0 ? W / 2 - 92 : W / 2 + 50;
      c.fillStyle = rgba(mixColor(light, [20, 40, 32], 0.25));
      c.fillRect(wx, H * 0.24, 42, H * 0.24);
      c.strokeStyle = '#8fa99c';
      c.lineWidth = 2;
      c.strokeRect(wx, H * 0.24, 42, H * 0.24);
      c.fillStyle = '#a9bdb2';
      c.fillRect(a < 0 ? W / 2 - 18 : W / 2 + 10, H * 0.52, 8, H * 0.12);
      c.beginPath();
      c.rect(x, 0, W / 2, H);
      c.clip();
      c.fillStyle = 'rgba(237,243,234,.92)';
      c.font = `600 ${Math.round(W * 0.055)}px Bahnschrift,"Segoe UI",sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`Flower ${S.r}`, W / 2, H * 0.76);
      c.restore();
    }
  }
}

/* Which section the pointer is over, on top of the plants or on the front of a bench */
export function roomHit(x, y) {
  const S = roomScene;
  const o = S.cam;
  if (!o) return null;
  const Y = S.m.on ? S.tall - 0.15 : VIEW.bench;
  const q = (y - S.hz) / (o.y - Y);
  if (q <= 0) return null;
  let Z = o.z + S.f / q;
  const n = WORK_RULES.sections;
  const row = k => {
    const X = ((x - S.W / 2) * (k - o.z)) / S.f + o.x;
    const j = Math.round(X / VIEW.gap) + 2;
    return j < 0 || j > 4 || Math.abs(X - (j - 2) * VIEW.gap) > 0.58
      ? null
      : { j, sd: X < (j - 2) * VIEW.gap ? 'L' : 'R' };
  };
  if (Z > VIEW.near + n * VIEW.len + 0.3) return null;
  if (Z < VIEW.near) Z = VIEW.near + 0.01;
  const a = row(Z);
  const s0 = Math.max(0, Math.min(n - 1, n - 1 - Math.floor((Z - VIEW.near) / VIEW.len)));
  if (!a) return null;
  const x0 = S.slots[a.j][s0];
  return x0 ? { ...a, q: s0, n: x0.n } : null;
}
