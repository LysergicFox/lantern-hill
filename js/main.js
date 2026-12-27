/* Phones get a short message (in index.html) instead of the dashboard, so nothing else is loaded there.
   css/demo.css uses the same condition. */
const small = matchMedia(
  'screen and (max-width: 760px), screen and (pointer: coarse) and (max-height: 500px)',
);
let started = false;
function start() {
  if (small.matches || started) return;
  started = true;
  import('./app.js');
}
small.addEventListener('change', start);
start();
