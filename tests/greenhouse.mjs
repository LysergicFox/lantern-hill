// The greenhouse view shows the same facts as the plain one, and paper always gets the plain one
import { start } from './session.mjs';

const { browser, visit, check, finish } = await start('greenhouse');
await visit();
await browser.run(() => {
  window.view = async on => {
    if (app.growing() !== on) app.setLook(on ? 'grow' : 'plain');
    await wait(100);
  };
});

await check('every page opens, with nothing blank', async () => {
  await view(true);
  const wrong = [];
  for (const id of app.pageIds()) {
    const page = await open_(id);
    if (!page.querySelector('h1') || /\b(undefined|NaN)\b|\[object/.test(page.innerText)) wrong.push(id);
  }
  return wrong.length ? wrong : true;
});
await check('Overview shows the same facts', async () => {
  await open_('overview');
  const facts = q => [...document.querySelectorAll(q)].map(x => x.innerText.replace(/\s+/g, ' ')).join('|');
  await view(false);
  const plain = [facts('.room .kv'), facts('.alist')];
  await view(true);
  const green = [facts('.rm .kv'), facts('.alist')];
  return (plain[0].length > 50 && plain.join() === green.join()) || [plain[0], green[0]];
});
await check('plants stand in every room that is growing', () => {
  const bare = app.scene.rooms.filter(m => m.on && !app.scene.plants.some(p => app.scene.rooms[p.i] === m));
  return bare.length ? bare.map(m => m.r) : app.scene.canvas.isConnected;
});
await check('strain cards match the batches and filter the page', async () => {
  clearState();
  app.state.cf = app.FIRST_CYCLE;
  await open_('batches');
  const wrong = app.unique(app.finished.map(b => b.strain)).filter(name => {
    const card = document.querySelector(`[data-k="sc${name}"]`);
    return !card?.innerText.includes(
      `${app.number(app.averageYield(app.finished.filter(b => b.strain === name)), 1)} g/sq ft`,
    );
  });
  document.querySelector('.scard').click();
  await wait(50);
  const one = document.querySelectorAll('.scard').length === 1;
  document.querySelector('.scard').click();
  return wrong.length ? wrong : one || 'the filter does not work';
});
await check('Room progress lights exactly what is marked', async () => {
  await open_('progress');
  const wrong = [];
  for (const r of [1, 2, 3, 4, 5])
    for (const w of app.WORK_TASKS) {
      Object.assign(app.state, { wr: r, wc: null, wk: w.k });
      app.render();
      const marks = app.marksOf(r, app.roomNow(r).b.cycle, w.k);
      const want = app.roomSpots(r).filter(k => marks[k]).length;
      if (document.querySelectorAll('.spot.on').length !== want) wrong.push([r, w.k]);
    }
  return wrong.length ? wrong : true;
});
await check('the schedule draws in every view', async () => {
  await open_('schedule');
  const wrong = [];
  for (const sv of ['room', 'stage', 'mom'])
    for (const span of ['91', '182', '365']) {
      Object.assign(app.state, { sv, span });
      app.render();
      if (
        !document.querySelector('.chart svg .beam') ||
        document.querySelectorAll('.chart image').length < 20
      )
        wrong.push(`${sv} ${span}`);
    }
  return wrong.length ? wrong : true;
});
await check(
  'the choice is remembered',
  () => localStorage.getItem('lantern-look') === 'grow' && !app.lively(),
);
await check('paper gets the plain view', async () => {
  clearState();
  const wrong = [];
  for (const id of app.pageIds()) {
    await open_(id);
    dispatchEvent(new Event('beforeprint'));
    if (app.growing() || document.querySelector('.fac,.beam,.scards,.dial,.minis,.spot[style]'))
      wrong.push(id);
    dispatchEvent(new Event('afterprint'));
    if (!app.growing()) wrong.push(`${id} afterwards`);
  }
  return wrong.length ? wrong : true;
});
await finish();
