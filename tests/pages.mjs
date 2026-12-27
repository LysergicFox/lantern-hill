// Every page, in the plain view
import { everyPage, story } from './everyPage.mjs';
import { start } from './session.mjs';

const { browser, visit, check, finish } = await start('pages');

await visit();
await check('every page opens, with nothing blank and no money on work pages', everyPage);
await check('the story is there today', story);
await check('every page has a Guide entry', () => {
  const missing = app
    .pageIds()
    .filter(
      id =>
        !app.GUIDES[id] &&
        !app.GUIDES[app.FINANCE_PAGES.includes(id) ? 'finguide' : 'guide'].some(x => x.id === `p-${id}`),
    );
  return missing.length ? missing : true;
});
await check('no money in the room and batch windows', () => {
  const wrong = [];
  const test = name =>
    /\$\s?\d|revenue|undefined|NaN/i.test(document.querySelector('#dlg').innerText) && wrong.push(name);
  [1, 2, 3, 4, 5].forEach(r => (app.roomDialog(r), test(`room ${r}`)));
  app.batches.forEach(b => (app.batchDialog(b), test(b.hb || b.pb)));
  document.querySelector('#dlg').close();
  return wrong.length ? wrong : true;
});
await check('strains with few batches never rank above proven ones', async () => {
  await open_('batches');
  const names = [...document.querySelectorAll('#page .grid2 section')[0].querySelectorAll('.hit')].map(x =>
    x.getAttribute('aria-label'),
  );
  const firstFew = names.findIndex(x => /batch(es)?\)/.test(x));
  return firstFew < 0 || names.slice(firstFew).every(x => /batch(es)?\)/.test(x)) || names;
});
await check('estimates add up and cover what is packaged', () => {
  const wrong = app.IN_PROCESS.map(b => [b, app.estimateFor(b)]).filter(
    ([, e]) =>
      !e ||
      !(
        e.fLo <= e.flower + 1e-6 &&
        e.flower <= e.fHi + 1e-6 &&
        Math.abs(e.flower + e.trim - e.total) < 1e-6 &&
        e.total >= e.packed - 1e-6
      ),
  );
  return wrong.length ? wrong.map(x => x[0].hb) : true;
});
await check('the THC penalty only ever lowers a grade', () =>
  app.finished.every(b => b.grade === b.gradeRaw || (b.thc < app.SETTINGS.thcMin && b.grade > b.gradeRaw)),
);
await check('a ? opens its entry, and Back returns to the same spot', async () => {
  await open_('batches');
  scrollTo(0, 300);
  const y = scrollY;
  document.querySelector('.batches a.q').click();
  await wait(120);
  if (!document.querySelector('.gentry.on')) return 'no entry is open';
  document.querySelector('[data-k=gback]').click();
  await wait(120);
  return (location.hash === '#batches' && Math.abs(scrollY - y) < 3) || [location.hash, y, scrollY];
});

/* the welcome notice */
await visit('', { welcome: true });
await check('the welcome notice opens, and offers all three looks', async () => {
  const box = document.querySelector('#welcome');
  if (!box.open || !/fictional/i.test(box.innerText)) return 'it did not open';
  if (app.growing()) return 'the first look is not the plain one';
  const offered = [...box.querySelectorAll('[data-look]')]
    .map(x => x.dataset.look)
    .sort()
    .join();
  if (offered !== 'grow,more,plain') return offered;
  for (const look of ['grow', 'more']) {
    document.querySelector('.demolabel').click();
    box.querySelector(`[data-look=${look}]`).click();
    await wait(80);
    if (box.open || app.currentLook() !== look) return `${look} did nothing`;
  }
  return true;
});
await visit('', { fresh: false, welcome: true });
await check('it opens again on the next visit, in the look that was chosen', () => {
  const box = document.querySelector('#welcome');
  return (box.open && app.lively() && /Stay with Greenhouse enhanced/.test(box.innerText)) || box.innerText;
});

/* phones */
await browser.resize(390, 800);
await browser.go((await browser.run(() => location.href)).replace(/#.*/, '') + '?phone');
await check('phones get the message instead of the dashboard', () => {
  const shown = document.querySelector('.phone').offsetHeight > 0;
  return (
    (shown &&
      !document.querySelector('#page').children.length &&
      document.documentElement.scrollWidth <= 390) || [shown, document.documentElement.scrollWidth]
  );
});
await browser.resize(1500, 1250);

await finish();
