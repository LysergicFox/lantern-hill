const LAMPS = [
  [0, [214, 232, 255]],
  [0.35, [255, 244, 220]],
  [0.7, [255, 200, 105]],
  [1, [255, 146, 50]],
]; // lamp color by share of the cycle: cool white to deep amber
export const mixColor = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const rgba = (a, o = 1) => `rgba(${a.map(Math.round).join(',')},${o})`;
export const ease = x => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
export const ramp = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const lampAt = p => {
  p = Math.min(1, Math.max(0, p));
  const i = Math.max(
    1,
    LAMPS.findIndex(x => x[0] >= p),
  );
  const [a, c] = LAMPS[i - 1];
  const [b, d] = LAMPS[i];
  return mixColor(c, d, (p - a) / (b - a));
};

export const sheet2d = (w, hh) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(hh));
  return c;
};

export const toRgb = (() => {
  const c = sheet2d(1, 1).getContext('2d', { willReadFrequently: true });
  const keep = {};
  return x =>
    (keep[x] ||=
      ((c.fillStyle = '#7f9a88'),
      (c.fillStyle = x),
      c.fillRect(0, 0, 1, 1),
      [...c.getImageData(0, 0, 1, 1).data].slice(0, 3)));
})();
