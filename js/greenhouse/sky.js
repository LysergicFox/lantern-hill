import { dice } from '../lib/random.js';
import { SCALE, fade } from './building.js';
import { mixColor, rgba, sheet2d, toRgb } from './color.js';

/* ----- Greenhouse enhanced: the living building -----
   The sky follows the clock of this computer, and the rooms follow the schedule and the IPM Calendar. Only the plain greenhouse look is always at night. */
/* The sky is right for wherever the visitor is, near enough: the time zone gives the longitude, and Lantern Hill lends its latitude. up is the extra height of the sky */
const standardOffset = Math.max(
  ...[0, 6].map(m => new Date(new Date().getFullYear(), m, 1).getTimezoneOffset()),
);

export const SKY = { lat: 43, lon: -standardOffset / 4, up: 64 };

const SKIES = [
  [-16, '#0a1720', '#1c3a3c', '#15302f', '#0f2423', '#0b1b1a'],
  [-7, '#17244a', '#74485f', '#2b2944', '#191b2c', '#10131f'],
  [0, '#274472', '#e98b4c', '#54455c', '#2f2b3a', '#1b1c26'],
  [9, '#235a90', '#dcb58a', '#6d7580', '#46574b', '#25382b'],
  [28, '#1f5f9c', '#9cc8da', '#7f9aa6', '#5b7c60', '#2f5039'],
]; // sun height in degrees, then sky top, sky bottom, far hills, near hills, trees

export function skyNow(ms) {
  // where the sun and the moon are, good to about a degree, and tonight's moon phase
  const D = Math.PI / 180;
  const n = ms / 864e5 - 10957.5;
  const L = 280.46 + 0.9856474 * n;
  const g = (357.53 + 0.9856003 * n) * D;
  const sun = L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g);
  const phase = ((((ms / 864e5 - 10962.76) / 29.530588) % 1) + 1) % 1;
  const star = 280.4606 + 360.9856474 * n + SKY.lon;
  const at = l => {
    l *= D;
    const e = 23.44 * D;
    const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
    const de = Math.asin(Math.sin(e) * Math.sin(l));
    const H = ((((star - ra / D) % 360) + 540) % 360) - 180;
    const f = SKY.lat * D;
    const alt = Math.asin(Math.sin(f) * Math.sin(de) + Math.cos(f) * Math.cos(de) * Math.cos(H * D)) / D;
    const half = Math.acos(Math.min(1, Math.max(-1, -Math.tan(f) * Math.tan(de)))) / D;
    return {
      alt,
      x: SCALE.W * (0.5 + (0.43 * H) / half),
      y: SKY.up + 58 - Math.min(1, alt / 55) * (SKY.up + 26),
    };
  };
  const s0 = at(sun);
  const i = Math.max(
    1,
    SKIES.findIndex(x => x[0] >= s0.alt),
  );
  const j = s0.alt > 28 ? SKIES.length - 1 : i;
  const [a, ...p] = SKIES[j - 1];
  const [b, ...q] = SKIES[j];
  const k = Math.min(1, Math.max(0, (s0.alt - a) / (b - a)));
  return {
    sun: s0,
    moon: at(sun + phase * 360),
    phase,
    night: Math.min(1, Math.max(0, (-3 - s0.alt) / 9)),
    cols: p.map((x, z) => rgba(mixColor(toRgb(x), toRgb(q[z]), k))),
  };
}

export function drawSky(c, k) {
  const R = dice(7);
  const hh = SCALE.top + SKY.up;
  c.fillStyle = fade(c, 0, hh - 26, [0, k.cols[0]], [1, k.cols[1]]);
  c.fillRect(0, 0, SCALE.W, hh);
  if (k.night)
    for (let i = 0; i < 190; i++) {
      c.fillStyle = `rgba(226,238,240,${k.night * (0.12 + 0.6 * R() ** 3)})`;
      const z = R() < 0.1 ? 1.6 : 0.9;
      c.fillRect(R() * SCALE.W, R() * (56 + SKY.up), z, z);
    }
  const disc = (x, y, r, glow, col) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r * 7);
    g.addColorStop(0, glow);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
    if (col) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
  };
  if (k.sun.alt > -7)
    disc(
      k.sun.x,
      k.sun.y,
      11,
      k.sun.alt < 8 ? 'rgba(255,190,110,.75)' : 'rgba(255,240,200,.6)',
      k.sun.alt > -2 ? (k.sun.alt < 8 ? '#ffd9a0' : '#fff6dc') : null,
    );
  if (k.moon.alt > 0 && k.phase > 0.03 && k.phase < 0.97) {
    const { x, y } = k.moon;
    const r = 9;
    const z = Math.cos(2 * Math.PI * k.phase);
    const wax = k.phase < 0.5;
    disc(x, y, r, `rgba(214,230,240,${0.28 * k.night})`);
    c.save();
    c.translate(x, y);
    c.fillStyle = `rgba(240,244,236,${0.4 + 0.55 * k.night})`;
    c.beginPath();
    c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, !wax);
    c.ellipse(0, 0, Math.abs(z) * r, r, 0, Math.PI / 2, -Math.PI / 2, z > 0 === wax);
    c.fill();
    c.restore();
  }
}

/* A soft puff, for clouds and mist */
export const puff = (seed, w, hh) => {
  const c = sheet2d(w, hh);
  const x = c.getContext('2d');
  const R = dice(seed);
  for (let i = 0; i < 26; i++) {
    const u = R();
    const px = w * (0.16 + 0.68 * u);
    const py = hh * (0.62 - 0.3 * Math.sin(Math.PI * u) * R());
    const r = hh * (0.12 + 0.2 * R() * Math.sin(Math.PI * u));
    const g = x.createRadialGradient(px, py, 0, px, py, r * 1.5);
    g.addColorStop(0, 'rgba(255,255,255,.34)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(px - r * 2, py - r * 2, r * 4, r * 4);
  }
  return c;
};
