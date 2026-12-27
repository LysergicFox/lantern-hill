import { $ } from '../lib/dom.js';
import { render } from '../router.js';

/* The greenhouse view: a second look for the same pages, turned on with the switch in the menu and remembered by the browser.
   Most of it is in css/greenhouse.css. Pages that also draw something differently ask growing(), and always show the same facts. */
export const root = document.documentElement;

const LOOK_KEY = 'lantern-look';
export const growing = () => root.dataset.look === 'grow';

export function setLook(on) {
  if (on) root.dataset.look = 'grow';
  else delete root.dataset.look;
  try {
    localStorage.setItem(LOOK_KEY, on ? 'grow' : 'plain');
  } catch {
    /* a browser that keeps nothing still switches */
  }
  $('.lookbtn').setAttribute('aria-checked', String(on));
  render('look');
}

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
