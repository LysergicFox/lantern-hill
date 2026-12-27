import { TODAY } from '../clock.js';
import { colorOf } from '../data/strains.js';
import { h } from '../lib/dom.js';
import { daysBetween, sum } from '../lib/format.js';
import { dice } from '../lib/random.js';
import { plantMapOf } from '../model/batches.js';
import { roomNow } from '../model/schedule.js';
import { calm } from '../ui/look.js';
import { SCALE, atDepth, drawBuilding, drawFrame, drawLight, fade, innerX, rowX } from './building.js';
import { ease, lampAt, mixColor, ramp, rgba, sheet2d, toRgb } from './color.js';
import { drawPlant } from './plants.js';

/* What grows in each of the 5 rows: [[strain, plants], ...]. Without a plant map the rows are shared out by canopy. */
function rowsIn(g) {
  const m = plantMapOf(g[0]);
  if (m) return m.map(x => x.map(y => [y[0], y[1]]));
  const all = sum(g.map(b => b.sqft || 1));
  let at = 0;
  const cuts = g.map(b => [b.strain, (at += (b.sqft || 1) / all)]);
  return [0.1, 0.3, 0.5, 0.7, 0.9].map(x => [[cuts.find(c => x <= c[1] + 1e-9)[0], null]]);
}

export const facilityRooms = () =>
  [1, 2, 3, 4, 5].map(r => {
    const { g, b, empty } = roomNow(r);
    if (!b) return { r, on: false, rows: [] };
    const len = daysBetween(b.start, b.cut);
    const d = daysBetween(b.start, TODAY);
    const p = empty ? 0 : d / len;
    return { r, b, g, on: !empty, len, d, p, rows: rowsIn(g), light: lampAt(p) };
  });

/* What the picture is made of right now. fitScene fills it in. */
export const scene = { canvas: null, key: '', from: 0, run: 0 };

export function fitScene(W) {
  // draws the kept pictures at the size of the window
  const S = scene;
  const z = (W / SCALE.W) * Math.min(2, devicePixelRatio || 1);
  const key = z.toFixed(4);
  if (S.key === key) return paintScene(performance.now());
  S.key = key;
  S.z = z;
  S.canvas ||= h('canvas', { 'aria-hidden': 'true' });
  S.canvas.width = Math.round(SCALE.W * z);
  S.canvas.height = Math.round(SCALE.H * z);
  const rooms = (S.rooms = facilityRooms());
  const layer = f => {
    const c = sheet2d(SCALE.W * z, SCALE.H * z);
    const x = c.getContext('2d');
    x.scale(z, z);
    f(x, rooms);
    return c;
  };
  S.back = layer(drawBuilding);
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
        if (!seg.length) return;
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
  paintScene(performance.now());
}

function paintScene(now) {
  const S = scene;
  const c = S.canvas.getContext('2d');
  const still = calm.matches;
  const t = still ? 0 : now / 1000;
  const age = still ? 1e9 : now - S.from;
  const on = ease(age / 900);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(S.back, 0, 0);
  S.rooms.forEach((m, i) => {
    if (!m.on) return;
    const [x0, x1] = innerX(i);
    c.setTransform(S.z, 0, 0, S.z, 0, 0);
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
          const lean = 0.016 * Math.sin(t * 0.8 + p.ph + p.x * 0.012) + 0.007 * Math.sin(t * 1.9 + p.ph * 2);
          const w = p.k * p.sz * S.z;
          c.setTransform(w * p.flip * (0.5 + 0.5 * e), 0, -lean * w, w * e, p.x * S.z, p.y * S.z);
          c.drawImage(p.pic, -65, -262, 130, 270);
        }
      c.setTransform(S.z, 0, 0, S.z, 0, 0);
      if (q) {
        c.fillStyle = rgba(mixColor([14, 36, 28], m.light, 0.3), 0.13);
        c.fillRect(x0, SCALE.top, x1 - x0, SCALE.floor - SCALE.top);
      }
    }
    glow(0.3);
    c.restore();
  }); // most of the light falls behind the front plants, so their colors stay true
  c.globalCompositeOperation = 'screen';
  c.setTransform(S.z, 0, 0, S.z, 0, 0);
  if (!still)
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

/* About 24 pictures a second while the scene is on screen. A hidden tab, another page or the "reduce motion" setting stops it. */
export function runScene() {
  const S = scene;
  const me = ++S.run;
  let last = 0;
  const step = now => {
    if (me !== S.run || !S.canvas?.isConnected) return;
    if (!calm.matches) {
      if (now - last > 40) {
        const b = S.canvas.getBoundingClientRect();
        if (b.bottom > 0 && b.top < innerHeight) paintScene(now);
        last = now;
      }
      requestAnimationFrame(step);
    }
  };
  requestAnimationFrame(step);
}

calm.addEventListener('change', () => {
  if (scene.canvas?.isConnected) {
    paintScene(performance.now());
    runScene();
  }
});
