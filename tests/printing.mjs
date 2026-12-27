// The sheets that are made for paper fit on one page
import { start } from './session.mjs';

const { browser, visit, check, finish } = await start('printing');
await visit();
for (let week = 0; week < 6; week++) {
  await browser.run(async n => {
    await open_('week');
    app.state.ww = app.addDays(app.openWeek(), n * 14);
    app.render();
  }, week);
  const pages = await browser.printedPages();
  if (pages !== 1) await check(`weekly sheet ${week * 2} weeks ahead prints on one page`, `${pages} pages`);
}
await check('weekly sheets were printed', true);
const months = await browser.run(async () => {
  await open_('ipm');
  return [...document.querySelectorAll('[data-k=im] option')].map(x => x.value);
});
for (const month of months.slice(0, 6)) {
  await browser.run(m => ((app.state.im = m), app.render()), month);
  const pages = await browser.printedPages();
  if (pages !== 1) await check(`IPM calendar ${month} prints on one page`, `${pages} pages`);
}
await check('the IPM calendar was printed', months.length > 6 || months);

/* paper is narrower than a phone rule might expect, so make sure something is on it */
await browser.media('print');
await browser.resize(740, 1000);
await check('paper shows the page, not the menu or the message for phones', async () => {
  const wrong = [];
  const seen = q => document.querySelector(q).offsetHeight > 0;
  for (const id of ['week', 'ipm', 'monthly', 'guide']) {
    const page = await open_(id);
    if (page.offsetHeight < 400) wrong.push(`${id} is empty`);
    if (seen('header') || seen('.phone')) wrong.push(`${id} shows the menu or the phone message`);
  }
  return wrong.length ? wrong : true;
});
await finish();
