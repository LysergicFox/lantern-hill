// Everything a visitor can change, and that it is still there after a reload
import { start } from './session.mjs';

const { visit, check, finish } = await start('editing');
await visit();

await check('marking a square and undoing it', async () => {
  await open_('progress');
  const count = () => document.querySelectorAll('.spot.on').length;
  const before = count();
  document.querySelector('.spot:not(.on)').click();
  await wait(50);
  const after = count();
  document.querySelector('[data-k=wundo]').click();
  await wait(50);
  return (after === before + 1 && count() === before) || [before, after, count()];
});
await check('marking a whole room', async () => {
  document.querySelector('[data-k=wall]').click();
  await wait(50);
  return document.querySelectorAll('.spot:not(.on)').length === 0 || 'squares are left';
});
await check(
  'a late task that is finished leaves the alerts',
  () => !app.alerts()[0][3].some(x => /% done/.test(x.b)),
);
await check('planning a room', async () => {
  await open_('planner');
  const pick = document.querySelector('[data-k^=pr]');
  if (!pick) return 'nothing to plan';
  window.planned = pick.dataset.k;
  pick.value = pick.value === '1' ? '2' : '1';
  pick.dispatchEvent(new Event('change', { bubbles: true }));
  await wait(50);
  return /rows planned/.test(document.querySelector('#page').innerText) || 'the plan did not change';
});
await check('weekly sheet: add, reword and hide a line, and write a note', async () => {
  await open_('week');
  const box = document.querySelector('[data-k=waveg]');
  box.value = 'Test line';
  box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await wait(50);
  const note = document.querySelector('[data-k=wnote]');
  note.value = 'Test note';
  note.dispatchEvent(new Event('change', { bubbles: true }));
  await wait(50);
  const line = document.querySelector('.wedit');
  line.click();
  await wait(50);
  const input = document.querySelector('[data-k=we]');
  input.value = 'Reworded line';
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await wait(50);
  document.querySelectorAll('.wl .wx')[1].click();
  await wait(50);
  const text = document.querySelector('#page').innerText;
  const wrong = ['Test line', 'Reworded line', 'Hidden this week'].filter(x => !text.includes(x));
  return wrong.length ? wrong : true;
});
await check('the standing list can be changed', async () => {
  [...document.querySelectorAll('.btn')].find(x => /standing list/.test(x.textContent)).click();
  document.querySelector('#dlg textarea').value = 'Only this';
  document.querySelector('#dlg .btn.main').click();
  await wait(50);
  return document.querySelector('.wstand').innerText.includes('Only this') || 'it did not change';
});

await visit('', { fresh: false });
await check('all of it is there after a reload', async () => {
  const wrong = [];
  const text = (await open_('week')).innerText;
  ['Test line', 'Reworded line', 'Only this'].forEach(x => text.includes(x) || wrong.push(x));
  if (document.querySelector('[data-k=wnote]').value !== 'Test note') wrong.push('note');
  if (!/rows planned/.test((await open_('planner')).innerText)) wrong.push('plan');
  if (app.alerts()[0][3].some(x => /% done/.test(x.b))) wrong.push('marks');
  if (!(await open_('status')).innerText.includes('Laid over the demo data')) wrong.push('status');
  return wrong.length ? wrong : true;
});
await check('Reset demo brings back the original', async () => {
  document.querySelector('.resetbtn').click();
  document.querySelector('#dlg .btn.main').click();
  await wait(80);
  const wrong = [];
  if (localStorage.getItem('lantern-edits')) wrong.push('edits are still stored');
  if ((await open_('week')).innerText.includes('Test line')) wrong.push('week');
  if (!app.alerts()[0][3].some(x => /% done/.test(x.b))) wrong.push('marks');
  return wrong.length ? wrong : true;
});
await check('damaged storage does not stop the page', () => {
  localStorage.setItem('lantern-edits', '{broken');
  return true;
});
await visit('', { fresh: false });
await check('and the page opens anyway', () => !!document.querySelector('.room'));
await finish();
