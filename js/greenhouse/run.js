import { redraws } from '../ui/charts.js';
import { calm, lively, root } from '../ui/look.js';
import { roomScene, scene } from './state.js';

/* About 24 pictures a second while the scene is on screen. A hidden tab, another page or the "reduce motion" setting stops it. */
export function runScene(S, paint, wait = 40) {
  const me = ++S.run;
  let last = 0;
  let seen = 0;
  let over = 0;
  const step = now => {
    if (me !== S.run || !S.canvas?.isConnected) return;
    if (!calm.matches) {
      if (now - last > (S.slow && lively() ? 80 : wait)) {
        const b = S.canvas.getBoundingClientRect();
        const on = b.bottom > 0 && b.top < innerHeight;
        if (on) paint(now);
        if (lively() && on && !S.slow && last) {
          seen++;
          if (now - last > wait * 2.4 && now - last < 900) over++;
          if (seen === 60) {
            if (over > 30) {
              scene.slow = roomScene.slow = true;
              root.dataset.slow = '1';
              S.key = '';
              redraws.forEach(f => f());
            }
            seen = over = 0;
          }
        } // too slow for this computer: fewer pictures, less detail
        last = now;
      }
      requestAnimationFrame(step);
    }
  };
  requestAnimationFrame(step);
}
