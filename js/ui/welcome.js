import { $, h } from '../lib/dom.js';
import { resetEdits } from '../model/store.js';
import { render, state } from '../router.js';
import { openDialog } from './dialog.js';
import { growing, setLook } from './look.js';

const SEEN = 'lantern-welcome';
const seen = () => {
  try {
    return localStorage.getItem(SEEN) === 'yes';
  } catch {
    return false;
  }
};

/* The notice every visitor gets once, and again from the "Demo" label in the menu */
function openWelcome() {
  const dialog = $('#welcome');
  const choose = greenhouse => () => {
    dialog.close();
    if (greenhouse !== growing()) setLook(greenhouse);
  };
  dialog.replaceChildren(
    h('h1', { id: 'welcomeTitle' }, 'Welcome to Lantern Hill'),
    h(
      'p',
      {},
      h('b', {}, 'All data here is fictional.'),
      ' The company, strains, weights, dates and dollars are made up. Click and change anything you like: edits stay in your browser.',
    ),
    h(
      'p',
      {},
      'For the full experience, try the greenhouse view. It draws the building with living plants that match each room’s day and strains.',
    ),
    h(
      'div',
      { class: 'wchoice' },
      h(
        'button',
        { class: 'btn main', onclick: choose(true), autofocus: true },
        growing() ? 'Stay in the greenhouse view' : 'Switch to the greenhouse view',
      ),
      h(
        'button',
        { class: 'btn', onclick: choose(false) },
        growing() ? 'Use the plain view' : 'Continue in the plain view',
      ),
    ),
    h('p', { class: 'sub' }, 'You can switch at any time in the menu.'),
  );
  if (!dialog.open) dialog.showModal();
}

function askReset() {
  const reset = () => {
    $('#dlg').close();
    resetEdits();
    Object.keys(state).forEach(k => delete state[k]);
    render();
  };
  openDialog(
    'Reset the demo?',
    'This removes every change you made and brings back the original demo data.',
    h(
      'div',
      { class: 'wchoice' },
      h('button', { class: 'btn main', onclick: reset }, 'Reset demo'),
      h('button', { class: 'btn', onclick: () => $('#dlg').close() }, 'Keep my changes'),
    ),
  );
}

export function startWelcome() {
  $('.demolabel').addEventListener('click', openWelcome);
  $('.resetbtn').addEventListener('click', askReset);
  $('#welcome').addEventListener('close', () => {
    try {
      localStorage.setItem(SEEN, 'yes');
    } catch {
      /* it is shown again next time */
    }
  });
  if (!seen()) openWelcome();
}
