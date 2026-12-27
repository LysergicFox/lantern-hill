import { $, h } from './lib/dom.js';
import { redraws } from './ui/charts.js';
import { hideTip } from './ui/tooltip.js';

/* ===== navigation =====
   Every page is an address like "#schedule". "#guide/target" is the Guide, opened at one entry. */

/* What was picked on each page: filters, open room, sort order. Gone when the page closes. */
export const state = {};

/* These pages sit under the Financials tab. Anything about money stays on them. */
export const FINANCE_PAGES = ['financials', 'sales', 'projections', 'monthly', 'finguide'];

const pages = {};
const listeners = [];
export const pageIds = () => Object.keys(pages);
export const pageTitle = id => pages[id]?.title;
/* fn runs after every drawing of the menu */
export const onMenuDrawn = fn => listeners.push(fn);

const isGuide = id => id === 'guide' || id === 'finguide';

export function openPage() {
  const [key, entry] = location.hash.slice(1).split('/');
  return { id: pages[key] ? key : 'overview', entry };
}

function drawMenu(id) {
  const finance = FINANCE_PAGES.includes(id);
  const subnav = $('.subnav');
  const link = (k, name, on) => h('a', { href: '#' + k, 'aria-current': on ? 'page' : null }, name);
  const main = pageIds().filter(k => !FINANCE_PAGES.includes(k) && k !== 'status' && k !== 'guide');
  $('nav').replaceChildren(
    ...main.map(k => link(k, pages[k].title, k === id)),
    link('financials', 'Financials', finance),
    link('status', 'Status', id === 'status'),
    link('guide', 'Guide', id === 'guide'),
  );
  $('nav a[href="#financials"]').after(subnav);
  subnav.hidden = !finance;
  subnav.replaceChildren(...FINANCE_PAGES.map(k => link(k, pages[k].title, k === id)));
  listeners.forEach(fn => fn());
}

/* focusKey: the data-k of the control that was used. It gets the focus back, and the page does not scroll. */
export function render(focusKey) {
  const { id, entry } = openPage();
  const y = scrollY;
  redraws.length = 0;
  hideTip();
  drawMenu(id);
  $('#page').replaceChildren(...[pages[id].draw()].flat().filter(Boolean));
  redraws.forEach(fn => fn());
  if (typeof focusKey === 'string') {
    if (focusKey) $(`[data-k="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
    scrollTo(0, y);
    return;
  }
  const at = entry && document.getElementById(`${id}/${entry}`);
  const back = state.from; // set by helpLink, so that coming back lands on the same spot
  if (!isGuide(id)) state.from = null;
  if (at) {
    at.classList.add('on');
    at.scrollIntoView();
  } else scrollTo(0, back && !isGuide(id) && back.h === (location.hash || '#overview') ? back.y : 0);
}

export function startRouter(list) {
  Object.assign(pages, list);
  addEventListener('hashchange', () => {
    if ($('#dlg').open) $('#dlg').close();
    render();
  });
  let timer;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => redraws.forEach(fn => fn()), 120);
  });
  render();
}
