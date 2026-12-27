/* Opens every page and looks for blanks, wrong links, and money where it does not belong */
export const everyPage = async () => {
  const wrong = [];
  const money = /\$\s?\d|revenue|invoic|internal price/i;
  for (const id of app.pageIds()) {
    const page = await open_(id);
    page.querySelectorAll('details').forEach(d => (d.open = true));
    const text = page.innerText;
    if (!page.querySelector('h1')) wrong.push(`${id} is empty`);
    const blank = text.match(/.{0,30}\b(undefined|null|NaN|Infinity)\b.{0,20}|\[object/);
    if (blank) wrong.push(`${id}: ${blank[0]}`);
    if (!app.FINANCE_PAGES.includes(id) && money.test(text))
      wrong.push(`money on ${id}: ${text.match(money)[0]}`);
    if (!app.GUIDES[id] && !page.querySelector('h1 a.q')) wrong.push(`${id} has no ? beside its title`);
    for (const a of page.querySelectorAll('a.q')) {
      const [guide, entry] = a.getAttribute('href').slice(1).split('/');
      if (!app.GUIDES[guide]?.some(x => x.id === entry)) wrong.push(`${id} links to missing ${entry}`);
      if (guide === 'finguide' && !app.FINANCE_PAGES.includes(id))
        wrong.push(`${id} links to money: ${entry}`);
    }
  }
  return wrong.length ? wrong : true;
};
/* The planted problems of js/data/story.js, as a visitor meets them */
export const story = () => {
  const [late, missing, poor, soon] = app.alerts().map(x => x[3]);
  const has = (list, rx) => list.some(x => rx.test(`${x.a} ${x.b}`));
  const wrong = [];
  if (!has(late, /% done/)) wrong.push('no late room work');
  if (!has(late, /Trim not finished/)) wrong.push('no late trimming');
  if (!has(missing, /less than its shucked/)) wrong.push('no missing packages');
  if (!has(poor, /Velvet Static.*Grade [DF]/)) wrong.push('no failed batch');
  if (!has(poor, /THC 19\.2%/)) wrong.push('no batch under the THC limit');
  if (!soon.length) wrong.push('nothing to do this week');
  if (late.length > 4 || missing.length > 6 || poor.length > 8)
    wrong.push(`too many alerts: ${[late, missing, poor].map(x => x.length)}`);
  const best = app.finished.filter(b => b.sqft > 80).sort((a, b) => b.y - a.y)[0];
  if (best.strain !== 'Porchlight') wrong.push(`the best batch is ${best.strain}`);
  if (app.thcRecord('Orchard Ghost').label !== 'Watch') wrong.push('Orchard Ghost is not on Watch');
  return wrong.length ? wrong : true;
};
