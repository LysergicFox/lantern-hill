import { h } from '../lib/dom.js';
import { editor } from '../model/store.js';

/* Beside the title of every page that can be edited: whether the last change was kept */
export function editBar() {
  const time = editor.at?.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const text =
    editor.msg ||
    (time ? `Saved in this browser, ${time}` : 'Try it: changes are kept in this browser only.');
  return h('span', { class: 'sub', role: 'status' }, text);
}
