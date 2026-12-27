// The greenhouse enhanced look: rooms from the inside, the sky, records, and the pictures on other pages
import { start } from './session.mjs';

const { browser, visit, check, finish } = await start('enhanced');
await visit();

await check('the menu offers three looks and remembers the choice', () => {
  const picker = document.querySelector('.lookpick select');
  const wrong = [];
  for (const [look, growing, lively] of [
    ['more', true, true],
    ['grow', true, false],
    ['plain', false, false],
    ['more', true, true],
  ]) {
    picker.value = look;
    picker.dispatchEvent(new Event('change'));
    if (app.growing() !== growing || app.lively() !== lively || localStorage.getItem('lantern-look') !== look)
      wrong.push(look);
  }
  return wrong.length ? wrong : picker.options.length === 3;
});
await check('every page and room opens, with nothing blank and no money on work pages', async () => {
  const wrong = [];
  for (const id of [...app.pageIds(), ...[1, 2, 3, 4, 5].map(r => `overview/${r}`)]) {
    const page = await open_(id);
    page.querySelectorAll('details').forEach(d => (d.open = true));
    if (!page.querySelector('h1') || /\b(undefined|NaN|null)\b|\[object/.test(page.innerText)) wrong.push(id);
    if (!app.FINANCE_PAGES.includes(id) && /\$\s?\d|revenue|invoic/i.test(page.innerText))
      wrong.push(`money on ${id}`);
    for (const a of page.querySelectorAll('a.q')) {
      const [guide, entry] = a.getAttribute('href').slice(1).split('/');
      if (!app.GUIDES[guide]?.some(x => x.id === entry)) wrong.push(`${id} links to missing ${entry}`);
    }
  }
  return wrong.length ? wrong : true;
});
await check('clicking a room steps inside, and the keys work', async () => {
  await open_('overview');
  document.querySelector('button.rm').click();
  await wait(60);
  const at = [location.hash];
  for (const key of ['ArrowLeft', 'ArrowRight', 'Escape']) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    await wait(60);
    at.push(location.hash);
  }
  return at.join() === '#overview/1,#overview/5,#overview/1,#overview' || at;
});
await check('inside a room are the same facts as in the room window', async () => {
  const wrong = [];
  const flat = text => text.replace(/\s+/g, ' ').trim();
  for (const r of [1, 2, 3, 4, 5]) {
    const text = flat((await open_(`overview/${r}`)).innerText);
    app.roomDialog(r);
    const cells = [...document.querySelectorAll('#dlg td')].map(x => flat(x.innerText));
    document.querySelector('#dlg').close();
    cells.filter(x => x && !text.includes(x)).forEach(x => wrong.push([r, x]));
  }
  return wrong.length ? wrong.slice(0, 5) : true;
});
await check('the picture has every section of the room map, with the right strains', async () => {
  const wrong = [];
  for (const r of [1, 2, 3, 4, 5]) {
    const { slots, items, rows, phase } = await inRoom(r);
    slots.forEach(
      (row, i) => row.filter(Boolean).length !== app.sectionsOf(r, i + 1) && wrong.push([r, i + 1]),
    );
    if (phase !== 'grow') continue;
    rows.forEach((segments, j) => {
      const names = list => [...new Set(list)].sort().join();
      if (names(items.filter(x => x.j === j).map(x => x.st)) !== names(segments.map(x => x[0])))
        wrong.push([r, j + 1, 'strain']);
    });
    if (items.some(x => !x.o.pic)) wrong.push([r, 'a plant is missing']);
  }
  return wrong.length ? wrong : true;
});
await check('finished work can be shown and hidden', async () => {
  const r = [1, 2, 3, 4, 5].find(x => app.tracked(x) && !app.roomNow(x).empty);
  await inRoom(r);
  const wrong = [];
  for (const w of app.WORK_TASKS) {
    const button = () => document.querySelector(`[data-k=it${w.k}]`);
    button().click();
    await wait(30);
    if (app.roomScene.task !== w.k) wrong.push(w.k);
    button().click();
    await wait(30);
    if (app.roomScene.task) wrong.push(`${w.k} stays`);
  }
  return wrong.length ? wrong : true;
});
await check('records are the best there are, and never a test block', () => {
  const fair = app.finished.filter(b => b.sqft >= app.SETTINGS.targetMinArea);
  const [best, thc] = app.records();
  return (
    (best.v.startsWith(app.number(Math.max(...fair.map(b => b.y)), 1)) &&
      thc.v.startsWith(app.number(Math.max(...fair.map(b => b.thc)), 1))) || [best.v, thc.v]
  );
});
await check('trophies need three batches, and single ones have one holder', () => {
  const wrong = [];
  for (const x of app.trophies()) {
    if (x.one && x.won.length > 1) wrong.push(x.t);
    for (const w of x.won)
      if (
        app.finished.filter(b => b.strain === w.st && b.sqft >= app.SETTINGS.targetMinArea).length < 3 ||
        /undefined|NaN|null/.test(w.say)
      )
        wrong.push([x.t, w.st]);
  }
  return wrong.length
    ? wrong
    : app.trophies().filter(x => x.won.length).length > 8 || 'hardly any trophy is won';
});
await check('the Planner draws five rooms that follow the plan', async () => {
  await open_('planner');
  const cards = () => [...document.querySelectorAll('.minis5 .mcard')].map(x => x.innerText).join('|');
  const before = cards();
  const pick = document.querySelector('[data-k^=pr]');
  pick.value = pick.value === '1' ? '2' : '1';
  pick.dispatchEvent(new Event('change', { bubbles: true }));
  await wait(50);
  return (
    (document.querySelectorAll('.minis5 .mcard').length === 5 && cards() !== before) ||
    'the pictures did not change'
  );
});
await check('IPM shows the rooms of the next drench', async () => {
  await open_('ipm');
  const next = app.drenches.find(x => x.d >= app.TODAY);
  const drawn = [...document.querySelectorAll('.seven .mcard:not(.idle) .mtop b')]
    .map(x => x.innerText.replace('Flower ', 'F'))
    .sort();
  const want = [
    ...new Set(
      next.l
        .slice(1)
        .join(' ')
        .match(/F[1-5]|Veg|Mom/g),
    ),
  ].sort();
  return drawn.join() === want.join() || [drawn, want];
});
await check('Status draws a pipe for every source', async () => {
  await open_('status');
  const count = kind => document.querySelectorAll(`.pipes .pv.${kind}`).length;
  const part = app.REFRESH.sources.filter(x => x.notes.length).length;
  return (
    (count('part') === part && count('good') === app.REFRESH.sources.length - part + 1) || [
      count('good'),
      count('part'),
    ]
  );
});
await check('finishing a task sends one wave of light', async () => {
  app.resetEdits();
  await open_('progress');
  document.querySelector('[data-k=wall]').click();
  await wait(50);
  const now = !!document.querySelector('.wmap.wave');
  await wait(2100);
  app.render();
  return (now && !document.querySelector('.wmap.wave')) || [now];
});
await check('the sun is up at noon and down at midnight, all year', () => {
  const wrong = [];
  for (let month = 0; month < 12; month++) {
    const noon = app.skyNow(new Date(2027, month, 15, 12).getTime());
    const midnight = app.skyNow(new Date(2027, month, 15, 0).getTime());
    if (noon.sun.alt < 15 || noon.night > 0 || midnight.sun.alt > -10 || midnight.night < 0.7)
      wrong.push([month + 1, noon.sun.alt, midnight.sun.alt]);
  }
  return wrong.length ? wrong : true;
});
await check('paper gets the plain look, also from inside a room', async () => {
  const wrong = [];
  for (const id of ['overview', 'overview/1', 'progress', 'batches', 'planner', 'ipm', 'status']) {
    await open_(id);
    dispatchEvent(new Event('beforeprint'));
    if (app.growing() || document.querySelector('.fac,.inside,.recs,.trophs,.mini,.pipes,.hweek'))
      wrong.push(id);
    dispatchEvent(new Event('afterprint'));
    if (!app.lively()) wrong.push(`${id} afterwards`);
  }
  return wrong.length ? wrong : true;
});
await browser.calm(true);
await check('it stands still for visitors who asked for less motion', async () => {
  const { canvas } = await inRoom(1);
  await wait(300);
  const before = canvas.toDataURL();
  await wait(300);
  return (before.length > 50000 && before === canvas.toDataURL()) || 'it moves';
});
await finish();
