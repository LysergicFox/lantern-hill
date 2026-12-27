import { $ } from '../lib/dom.js';
import { render } from '../router.js';

/* The look of every page. "grow" is the greenhouse look, "more" is the greenhouse look with more on top. So whatever asks
   growing() applies to both, and whatever asks lively() only to the enhanced one. All looks show the same facts.
   Most of it is in css/greenhouse.css. */
export const LOOKS = [
  ['plain', 'Plain'],
  ['grow', 'Greenhouse'],
  ['more', 'Greenhouse enhanced'],
];

const LOOK_KEY = 'lantern-look'; // index.html reads it too, before anything is drawn
export const root = document.documentElement;
export const growing = () => root.dataset.look === 'grow';
export const lively = () => growing() && root.dataset.more === '1';
export const currentLook = () => (lively() ? 'more' : growing() ? 'grow' : 'plain');

export function setLook(look) {
  if (look === 'plain') delete root.dataset.look;
  else root.dataset.look = 'grow';
  if (look === 'more') root.dataset.more = '1';
  else delete root.dataset.more;
  try {
    localStorage.setItem(LOOK_KEY, look);
  } catch {
    /* a browser that keeps nothing still switches */
  }
  $('.lookpick select').value = look;
  render('look');
}

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
