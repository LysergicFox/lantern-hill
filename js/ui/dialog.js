import { $, h } from '../lib/dom.js';

export function openDialog(title, sub, ...body) {
  const d = $('#dlg');
  d.replaceChildren(
    h(
      'div',
      { class: 'stack' },
      h(
        'div',
        { class: 'head', style: 'align-items:start' },
        h('div', {}, h('h1', { id: 'dlgTitle' }, title), h('p', { class: 'sub' }, sub)),
        h('button', { class: 'btn', onclick: () => d.close(), autofocus: true }, 'Close'),
      ),
      ...body.filter(Boolean),
    ),
  );
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}

$('#dlg').addEventListener('click', e => {
  if (e.target === $('#dlg')) e.target.close();
});
