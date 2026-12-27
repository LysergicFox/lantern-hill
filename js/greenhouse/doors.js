import { $ } from '../lib/dom.js';
import { roomDialog } from '../ui/details.js';
import { lively } from '../ui/look.js';

export const openRoom = r => {
  if (!lively()) return roomDialog(r);
  if ($('#dlg').open) $('#dlg').close();
  location.hash = 'overview/' + r;
};

export const insideRoom = () => {
  const [p, r] = location.hash.slice(1).split('/');
  return lively() && (p || 'overview') === 'overview' && /^[1-5]$/.test(r || '') ? +r : 0;
};

addEventListener('keydown', e => {
  const r = insideRoom();
  if (
    !r ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    $('#dlg').open ||
    e.target.closest?.('select,input,textarea')
  )
    return;
  if (e.key === 'Escape') location.hash = 'overview';
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    location.hash = 'overview/' + (((r + (e.key === 'ArrowRight' ? 0 : 3)) % 5) + 1);
  }
});
