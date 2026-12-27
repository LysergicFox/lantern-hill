import { shape } from './building.js';

/* A steel rack on wheels with cut plants hanging from it. 0,0 is on the floor in the middle; about 100 wide and 175 high */
export function drawRack(c, pics, t) {
  c.strokeStyle = '#93a69b';
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-46, -8);
  c.lineTo(-46, -172);
  c.lineTo(46, -172);
  c.lineTo(46, -8);
  c.moveTo(-50, -8);
  c.lineTo(50, -8);
  c.moveTo(-46, -92);
  c.lineTo(46, -92);
  c.stroke();
  c.fillStyle = '#0d1d17';
  for (const x of [-44, 44]) {
    c.beginPath();
    c.arc(x, -3, 4, 0, 7);
    c.fill();
  }
  for (const y of [-170, -90])
    for (let i = 0; i < 5; i++) {
      const p = pics[(i + (y < -100 ? 0 : 2)) % pics.length];
      const z = 74 / 270;
      c.save();
      c.translate(-36 + i * 18, y);
      c.rotate(0.05 * Math.sin(t * 1.1 + i * 1.3 + y));
      c.scale(1, -1);
      c.drawImage(p, -65 * z * 1.25, -262 * z, 130 * z * 1.25, 270 * z);
      c.restore();
    }
}

/* A cart with trays of young plants, same place and size */
export function drawTrays(c, pics) {
  c.strokeStyle = '#93a69b';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-46, -8);
  c.lineTo(-46, -150);
  c.moveTo(46, -150);
  c.lineTo(46, -8);
  c.stroke();
  c.fillStyle = '#0d1d17';
  for (const x of [-44, 44]) {
    c.beginPath();
    c.arc(x, -3, 4, 0, 7);
    c.fill();
  }
  for (const y of [-104, -58, -12]) {
    for (let i = 0; i < 8; i++) {
      const z = 0.44;
      c.drawImage(pics[i % pics.length], -41 + i * 11.7 - 65 * z, y - 4 - 262 * z, 130 * z, 270 * z);
    }
    c.fillStyle = '#22352c';
    c.fillRect(-47, y - 6, 94, 7);
    c.fillStyle = '#93a69b';
    c.fillRect(-47, y + 1, 94, 2);
  }
}

export function drawSign(c) {
  shape(
    c,
    [
      [-9, 0],
      [0, -26],
      [9, 0],
    ],
    '#e3b322',
  );
  shape(
    c,
    [
      [4, 0],
      [0, -26],
      [14, -2],
    ],
    '#a57f12',
  );
  c.fillStyle = '#3a2c05';
  c.fillRect(-1, -16, 2, 7);
  c.fillRect(-1, -7, 2, 2);
}

export const glint = (c, x, y, r, a) => {
  c.strokeStyle = `rgba(235,255,245,${a})`;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x - r, y);
  c.lineTo(x + r, y);
  c.moveTo(x, y - r);
  c.lineTo(x, y + r);
  c.stroke();
};
