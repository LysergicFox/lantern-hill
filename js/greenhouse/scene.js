import { TODAY } from '../clock.js';
import { colorOf } from '../data/strains.js';
import { h } from '../lib/dom.js';
import { daysBetween, sum } from '../lib/format.js';
import { dice } from '../lib/random.js';
import { calm, lively } from '../ui/look.js';
import {
  SCALE,
  atDepth,
  drawBuilding,
  drawFrame,
  drawLight,
  drawRooms,
  fade,
  innerX,
  rowX,
} from './building.js';
import { ease, mixColor, ramp, rgba, sheet2d, toRgb } from './color.js';
import { HARVEST_DAYS } from './harvest.js';
import { fitLife, paintLife, paintSky } from './life.js';
import { drawPlant } from './plants.js';
import { drenchIn, facilityRooms, roomPhase } from './rooms.js';
import { runScene } from './run.js';
import { SKY } from './sky.js';
import { scene } from './state.js';

export function fitScene(W) {
  // draws the kept pictures at the size of the window
  const S = scene;
  const up = lively() ? SKY.up : 0;
  const z = (W / SCALE.W) * Math.min(S.slow && up ? 1 : 2, devicePixelRatio || 1);
  const key = z.toFixed(4) + up;
  if (S.key === key) return paintScene(performance.now());
  S.key = key;
  S.z = z;
  S.up = up;
  S.skyAt = 0;
  S.canvas ||= h('canvas', { 'aria-hidden': 'true' });
  S.canvas.width = Math.round(SCALE.W * z);
  S.canvas.height = Math.round((SCALE.H + up) * z);
  const rooms = (S.rooms = facilityRooms());
  const layer = (S.layer = f => {
    const c = sheet2d(SCALE.W * z, (SCALE.H + up) * z);
    const x = c.getContext('2d');
    x.scale(z, z);
    x.translate(0, up);
    f(x, rooms);
    return c;
  });
  S.back = layer(up ? drawRooms : drawBuilding);
  if (up)
    rooms.forEach(m => {
      m.phase = roomPhase(m.r);
      m.wet = drenchIn(m.r);
      m.last = m.on && daysBetween(TODAY, m.b.cut) <= HARVEST_DAYS;
    });
  S.front = layer(drawFrame);
  S.light = layer(drawLight);
  const kinds = {};
  const R = dice(41);
  S.plants = [];
  rooms.forEach((m, i) => {
    if (!m.on) return;
    const age = ramp(m.d, -6, 30);
    const bud = ramp(m.d, 12, m.len - 6);
    const late = ramp(m.p, 0.68, 1);
    SCALE.depths.forEach((k, q) =>
      m.rows.forEach((seg, j) => {
        if (!seg.length || (m.phase === 'harvest' && (!q || (j > 1 && q < 3))) || (m.phase === 'load' && !q))
          return;
        const n = sum(seg.map(y => y[1] || 1));
        let u = ((q + 0.5) / SCALE.depths.length) * n;
        let st = seg.at(-1)[0];
        for (const [a, w] of seg) {
          if ((u -= w || 1) <= 0) {
            st = a;
            break;
          }
        }
        const v = Math.floor(R() * 3);
        const id = `${m.r}|${st}|${v}`;
        const pic = (kinds[id] ||= (() => {
          const c = sheet2d(130 * z, 270 * z);
          const x = c.getContext('2d');
          x.scale(z, z);
          x.translate(65, 262);
          drawPlant(x, {
            age,
            bud,
            late,
            color: toRgb(colorOf(st)),
            seed: m.r * 97 + v * 13 + st.length * 7,
          });
          x.globalCompositeOperation = 'source-atop';
          x.fillStyle = fade(
            x,
            -215,
            0,
            [0, rgba(m.light, 0.13)],
            [0.45, rgba(m.light, 0.03)],
            [0.62, 'rgba(5,18,13,.12)'],
            [1, 'rgba(5,18,13,.62)'],
          );
          x.fillRect(-65, -262, 130, 270);
          return c;
        })());
        const [x, y] = atDepth(i, rowX(i, j), SCALE.bench - 3, k);
        S.plants.push({
          i,
          q,
          k,
          x,
          y,
          pic,
          flip: R() < 0.5 ? -1 : 1,
          ph: R() * 7,
          sz: 0.93 + 0.13 * R(),
          wait: j * 70 + q * 90 + R() * 120,
        });
      }),
    );
  });
  S.plants.sort((a, b) => b.q - a.q);
  S.dust = rooms.flatMap((m, i) =>
    m.on
      ? Array.from({ length: 13 }, () => ({
          i,
          x: innerX(i)[0] + R() * 286,
          y: SCALE.lamp + R() * 230,
          s: 0.5 + R() * 0.9,
          v: 2 + R() * 4,
          ph: R() * 7,
          c: m.light,
        }))
      : [],
  );
  if (up) fitLife(S, z);
  paintScene(performance.now());
}

export function paintScene(now) {
  const S = scene;
  const c = S.canvas.getContext('2d');
  const still = calm.matches;
  const t = still ? 0 : now / 1000;
  const age = still ? 1e9 : now - S.from;
  const on = ease(age / 900);
  const dy = S.up * S.z;
  if (S.up) {
    paintSky(c, t);
    S.gust *= 0.94;
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(S.back, 0, 0);
  S.rooms.forEach((m, i) => {
    if (!m.on) return;
    const [x0, x1] = innerX(i);
    c.setTransform(S.z, 0, 0, S.z, 0, dy);
    c.save();
    c.beginPath();
    c.rect(x0, SCALE.top, x1 - x0, SCALE.floor - SCALE.top);
    c.clip();
    const glow = a => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'screen';
      c.globalAlpha = on * a * (0.93 + 0.07 * Math.sin(t * 0.7));
      c.drawImage(S.light, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    };
    for (let q = SCALE.depths.length - 1; q >= 0; q--) {
      if (!q) glow(1);
      for (const p of S.plants)
        if (p.i === i && p.q === q) {
          const e = ease((age - p.wait) / 1300);
          if (!e) continue;
          const lean =
            0.016 * Math.sin(t * 0.8 + p.ph + p.x * 0.012) +
            0.007 * Math.sin(t * 1.9 + p.ph * 2) +
            (S.up
              ? (m.phase === 'harvest' ? 0.3 : 1) *
                (0.018 * Math.sin(t * 1.3 + p.ph) - S.gust * Math.exp(-(((p.x - S.px) / 44) ** 2)))
              : 0);
          const w = p.k * p.sz * S.z;
          c.setTransform(w * p.flip * (0.5 + 0.5 * e), 0, -lean * w, w * e, p.x * S.z, p.y * S.z + dy);
          c.drawImage(p.pic, -65, -262, 130, 270);
        }
      c.setTransform(S.z, 0, 0, S.z, 0, dy);
      if (q) {
        c.fillStyle = rgba(mixColor([14, 36, 28], m.light, 0.3), 0.13);
        c.fillRect(x0, SCALE.top, x1 - x0, SCALE.floor - SCALE.top);
      }
    }
    glow(0.3);
    c.restore();
  }); // most of the light falls behind the front plants, so their colors stay true
  if (S.up) paintLife(c, t);
  c.globalCompositeOperation = 'screen';
  c.setTransform(S.z, 0, 0, S.z, 0, dy);
  if (!still && !(S.slow && S.up))
    for (const d of S.dust) {
      const y = SCALE.lamp + ((d.y - SCALE.lamp + t * d.v) % 236);
      const x = d.x + 7 * Math.sin(t * 0.3 + d.ph);
      c.globalAlpha =
        on * 0.55 * Math.sin((Math.PI * (y - SCALE.lamp)) / 236) * (0.6 + 0.4 * Math.sin(t + d.ph));
      c.fillStyle = rgba(d.c);
      c.beginPath();
      c.arc(x, y, d.s, 0, 7);
      c.fill();
    }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(S.front, 0, 0);
}

calm.addEventListener('change', () => {
  if (scene.canvas?.isConnected) {
    paintScene(performance.now());
    runScene(scene, paintScene);
  }
});
