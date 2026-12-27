import { $, h } from '../lib/dom.js';
import { resetEdits } from '../model/store.js';
import { render, state } from '../router.js';
import { openDialog } from './dialog.js';
import { currentLook, setLook } from './look.js';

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
  const now = currentLook();
  const choose = (look, text, main) => {
    const onclick = () => {
      dialog.close();
      if (look !== now) setLook(look);
    };
    return h(
      'button',
      { class: main ? 'btn main' : 'btn', 'data-look': look, autofocus: main, onclick },
      text,
    );
  };
  dialog.replaceChildren(
    h('h1', { id: 'welcomeTitle' }, 'Welcome to Lantern Hill'),
    h(
      'p',
      {},
      h('b', {}, 'All data here is fictional.'),
      ' The company, strains, weights, dates and dollars are made up. Click and change anything you like: edits stay in your browser.',
    ),
    h('p', {}, 'The plain look is all business. For something more fun, pick another one:'),
    h(
      'ul',
      { class: 'wlooks' },
      h(
        'li',
        {},
        h('b', {}, 'Greenhouse'),
        ' draws the building with living plants that match each room’s day and strains.',
      ),
      h(
        'li',
        {},
        h('b', {}, 'Greenhouse enhanced'),
        ' is even more fun: a sky that follows your clock, rooms you can step into, records and trophies.',
      ),
    ),
    h(
      'div',
      { class: 'wchoice' },
      choose('more', 'Greenhouse enhanced', true),
      choose('grow', 'Greenhouse'),
      choose('plain', now === 'plain' ? 'Stay with plain' : 'Plain'),
    ),
    h('p', { class: 'sub' }, 'You can switch at any time under “Look” in the menu.'),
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
