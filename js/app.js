import { $ } from './lib/dom.js';
import { PAGES } from './pages/index.js';
import { onMenuDrawn, startRouter } from './router.js';
import { growing, setLook } from './ui/look.js';
import { sideMenu } from './ui/menu.js';
import { startPrinting } from './ui/print.js';
import { startStatusBar, statusDot } from './ui/statusBar.js';
import { startWelcome } from './ui/welcome.js';

const look = $('.lookbtn');
look.setAttribute('aria-checked', String(growing()));
look.addEventListener('click', () => setLook(!growing()));

onMenuDrawn(sideMenu);
onMenuDrawn(statusDot);
startRouter(PAGES);
startStatusBar();
startPrinting();
startWelcome();
