import { colorOf } from '../data/strains.js';
import { unique } from '../lib/format.js';
import { dice } from '../lib/random.js';
import { SCALE, atDepth, drawLantern, drawRidges, fade, innerX, rowX } from './building.js';
import { mixColor, rgba, sheet2d, toRgb } from './color.js';
import { drawPlant } from './plants.js';
import { drawRack, drawSign, drawTrays, glint } from './props.js';
import { drawSky, puff, skyNow } from './sky.js';
import { scene } from './state.js';

export function fitLife(S, z) {
  const pics = (m, o) =>
    unique(m.rows.flat().map(y => y[0]))
      .slice(0, 3)
      .map((st, i) => {
        const c = sheet2d(130 * z, 270 * z);
        const x = c.getContext('2d');
        x.scale(z, z);
        x.translate(65, 262);
        drawPlant(x, { ...o, color: toRgb(colorOf(st)), seed: 31 + i * 7 });
        return c;
      });
  S.rooms.forEach(m => {
    if (m.phase === 'harvest') m.cut = pics(m, { age: 1, bud: 1, late: 0.9 });
    if (m.phase === 'load') m.young = pics(m, { age: 0.02, bud: 0, late: 0 });
  });
  S.clouds = [
    [60, 30, 150, 2.6],
    [420, 8, 210, 3.4],
    [760, 46, 130, 2.2],
    [1040, 16, 190, 3],
    [1390, 38, 140, 2.4],
  ].map(([x, y, w, v], i) => ({ x, y, w, v, pic: puff(5 + i, w * z * 1.2, w * z * 0.42) }));
}

/* The sky, drawn again once a minute, with the clouds in front of it and the hills in front of them. The hills shift a little with the pointer */
export function paintSky(c, t) {
  const S = scene;
  const z = S.z;
  const minute = Math.floor(Date.now() / 6e4);
  if (S.skyAt !== minute) {
    S.skyAt = minute;
    const k = (S.sky = skyNow(Date.now()));
    S.skyPic = sheet2d(SCALE.W * z, (SCALE.top + S.up) * z);
    const x = S.skyPic.getContext('2d');
    x.scale(z, z);
    drawSky(x, k);
    S.hills = sheet2d(SCALE.W * z, (SCALE.top + S.up) * z);
    const y = S.hills.getContext('2d');
    y.scale(z, z);
    y.translate(0, S.up);
    drawRidges(y, dice(19), k.cols.slice(2, 4), k.cols[4]);
    drawLantern(y, k.night);
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(S.skyPic, 0, 0);
  c.setTransform(z, 0, 0, z, 0, 0);
  c.globalAlpha = 0.16 + 0.5 * (1 - S.sky.night);
  for (const o of S.clouds)
    c.drawImage(o.pic, ((o.x + t * o.v) % (SCALE.W + 260)) - 240, o.y, o.w * 1.2, o.w * 0.42);
  c.globalAlpha = 1;
  const w = t % 23;
  if (S.sky.night > 0.6 && t && w < 0.7) {
    const n = Math.floor(t / 23);
    const x = 200 + ((n * 377) % 1000) + w * 230;
    const y = 18 + ((n * 13) % 30) + w * 46;
    c.strokeStyle = fade(
      c,
      y - 14,
      y,
      [0, 'rgba(255,255,255,0)'],
      [1, `rgba(240,250,255,${0.9 * (1 - w / 0.7)})`],
    );
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(x - 60, y - 12);
    c.lineTo(x, y);
    c.stroke();
  } // a falling star now and then
  c.drawImage(S.hills, -14 + (S.eyeX || 0) * 9, 0, SCALE.W + 28, SCALE.top + S.up);
}

/* Everything in the rooms that moves and is not a plant */
export function paintLife(c, t) {
  const S = scene;
  const z = S.z;
  c.setTransform(z, 0, 0, z, 0, S.up * z);
  S.rooms.forEach((m, i) => {
    const [x0, x1] = innerX(i);
    const [u, v] = atDepth(i, x0 + (m.r % 2 ? 32 : 254), 150, SCALE.back);
    c.save();
    c.beginPath();
    c.rect(x0, SCALE.top, x1 - x0, SCALE.floor - SCALE.top);
    c.clip();
    c.save();
    c.translate(u, v);
    c.rotate(t * (m.on ? 5 : 1.2) + i);
    c.fillStyle = m.on ? rgba(mixColor([40, 70, 58], m.light, 0.35), 0.9) : 'rgba(70,100,86,.9)';
    for (let q = 0; q < 3; q++) {
      c.rotate(2.0944);
      c.beginPath();
      c.ellipse(0, -4.6, 2.5, 4.6, 0.35, 0, 7);
      c.fill();
    }
    c.restore();
    if (m.last) {
      const k = 0.2 + 0.09 * Math.sin(t * 1.5);
      const x = (x0 + x1) / 2;
      const g = c.createRadialGradient(x, SCALE.top + 20, 10, x, SCALE.top + 20, 300);
      g.addColorStop(0, `rgba(255,120,30,${k})`);
      g.addColorStop(1, 'rgba(255,90,20,0)');
      c.globalCompositeOperation = 'screen';
      c.fillStyle = g;
      c.fillRect(x0, SCALE.top, x1 - x0, SCALE.floor - SCALE.top);
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = `rgba(255,170,80,${0.35 + k})`;
      c.lineWidth = 3;
      c.strokeRect(x0 + 1.5, SCALE.top + 1.5, x1 - x0 - 3, SCALE.floor - SCALE.top - 3);
    } // the last week before the cut
    if (m.phase === 'harvest')
      for (const x of [-62, 66]) {
        c.save();
        c.translate((x0 + x1) / 2 + x, SCALE.floor - 3);
        c.scale(1.1, 1.1);
        drawRack(c, m.cut, t);
        c.restore();
      }
    if (m.phase === 'load')
      for (const x of [-66, 62]) {
        c.save();
        c.translate((x0 + x1) / 2 + x, SCALE.floor - 3);
        drawTrays(c, m.young);
        c.restore();
      }
    if (m.phase === 'reset') {
      c.save();
      c.translate(x1 - 40, SCALE.floor - 4);
      c.scale(1.15, 1.15);
      drawSign(c);
      c.restore();
      for (let q = 0; q < 5; q++) {
        const w = (t * 0.45 + q * 0.37) % 1;
        const a = Math.sin(Math.PI * w);
        glint(
          c,
          rowX(i, (q * 2 + Math.floor(t * 0.45 + q * 0.37)) % 5) - 10 + q * 4,
          SCALE.bench + 5,
          5 * a,
          a,
        );
      }
    }
    if (m.wet) {
      c.fillStyle = 'rgba(150,214,255,.95)';
      for (let j = 0; j < 5; j++)
        for (let q = 0; q < 4; q++) {
          const w = (t * (0.7 + 0.07 * q) + j * 0.23 + q * 0.31) % 1;
          const y = SCALE.bench + 9 + w * w * (SCALE.floor - SCALE.bench - 14);
          const x = rowX(i, j) - 15 + q * 10;
          c.globalAlpha = 1 - w * 0.5;
          c.beginPath();
          c.ellipse(x, y, 1.3, 2.6, 0, 0, 7);
          c.fill();
        }
      c.globalAlpha = 1;
      for (let j = 0; j < 5; j++) {
        c.strokeStyle = 'rgba(150,214,255,.5)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(rowX(i, j) - 21, SCALE.bench + 4);
        c.lineTo(rowX(i, j) + 21, SCALE.bench + 4);
        c.stroke();
      }
    }
    c.restore();
  });
  const w = (t % 47) - 6;
  if (w > 0 && w < 17) {
    const x = -20 + w * 92;
    const y = 30 - 16 * Math.sin(w * 0.7);
    const up = Math.sin(w * 9) * 5;
    c.strokeStyle = 'rgba(8,20,24,.85)';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - 11, y - up);
    c.quadraticCurveTo(x - 5, y - 3 - up * 0.3, x, y);
    c.quadraticCurveTo(x + 5, y - 3 - up * 0.3, x + 11, y - up);
    c.stroke();
    c.lineCap = 'butt';
  }
}
