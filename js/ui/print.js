import { $ } from '../lib/dom.js';
import { render } from '../router.js';
import { growing, root } from './look.js';

/* Paper always gets the plain look. Sheets look the same in both looks and may hold a comment being typed, so they are not drawn again. */
let wasGrowing = false;
const redraw = () => $('.sheet') || render('');

/* The weekly sheet always prints on one letter page: it is scaled down only as far as a busy week needs */
const PAGE = { width: 735, height: 965 };
function fitWeeklySheet() {
  const sheet = $('.wsheet');
  if (!sheet) return;
  sheet.classList.add('wprint');
  let zoom = 1;
  for (; zoom > 0.6; zoom = +(zoom - 0.04).toFixed(2)) {
    sheet.style.cssText = `width:${PAGE.width / zoom}px;max-width:none`;
    if (sheet.offsetHeight * zoom <= PAGE.height) break;
  }
  sheet.style.cssText = `zoom:${zoom};width:100%;max-width:none;min-height:${PAGE.height / zoom}px`;
}

export function startPrinting() {
  addEventListener('beforeprint', () => {
    wasGrowing = growing();
    if (wasGrowing) {
      delete root.dataset.look;
      redraw();
    }
    fitWeeklySheet();
  });
  addEventListener('afterprint', () => {
    const sheet = $('.wsheet');
    if (sheet) {
      sheet.classList.remove('wprint');
      sheet.style.cssText = '';
    }
    if (!wasGrowing) return;
    root.dataset.look = 'grow';
    redraw();
  });
}
