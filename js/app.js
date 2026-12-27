import { $, h } from './lib/dom.js';
import { PAGES } from './pages/index.js';
import { onMenuDrawn, startRouter } from './router.js';
import { LOOKS, currentLook, setLook } from './ui/look.js';
import { sideMenu } from './ui/menu.js';
import { startPrinting } from './ui/print.js';
import { startStatusBar, statusDot } from './ui/statusBar.js';
import { startWelcome } from './ui/welcome.js';

const picker = $('.lookpick select');
picker.append(
  ...LOOKS.map(([value, name]) => h('option', { value, selected: value === currentLook() }, name)),
);
picker.addEventListener('change', () => setLook(picker.value));

onMenuDrawn(sideMenu);
onMenuDrawn(statusDot);
startRouter(PAGES);
startStatusBar();
startPrinting();
startWelcome();
