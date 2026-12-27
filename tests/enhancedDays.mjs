// The days on which something special happens in a room: each has its own picture
import { start } from './session.mjs';

const { visit, check, finish } = await start('enhanced days');
for (const [day, phase, tag] of [
  ['2027-01-07', 'harvest', 'Cut day'],
  ['2027-01-08', 'reset', 'Cleaning and reset'],
  ['2027-01-09', 'empty', 'Empty until'],
  ['2027-01-11', 'load', 'Loading day'],
  ['2027-01-13', null, 'Drench today'],
]) {
  await visit(`?today=${day}`);
  await check(
    `${day}: ${tag}`,
    async ([phase, tag]) => {
      app.setLook('more');
      const page = await open_('overview');
      if (!phase && !page.querySelector('.drtag')) return 'no drench on Overview';
      if (phase && !page.querySelector('.hweek')) return 'no harvest week';
      const r = [1, 2, 3, 4, 5].find(x => (phase ? app.roomPhase(x) === phase : app.drenchIn(x)));
      if (!r) return 'no such room today';
      const scene = await inRoom(r);
      if (['harvest', 'load'].includes(phase) && !scene.props?.length) return 'nothing on the carts';
      const text = document.querySelector('.inbox').innerText;
      return text.includes(tag) || text;
    },
    [phase, tag],
  );
  await check(`${day}: the countdown points at the next cut`, async () => {
    const next = app.schedule.filter(x => x.cut >= app.TODAY).sort((a, b) => (a.cut < b.cut ? -1 : 1))[0];
    const text = (await open_('overview')).querySelector('.count').innerText.replace(/\s+/g, ' ');
    const days = app.daysBetween(app.TODAY, next.cut);
    return (text.includes(`Flower ${next.r}`) && text.startsWith(days ? String(days) : 'Cut day')) || text;
  });
}
await check('drench days name every flower room in the IPM Calendar', () => {
  const wrong = app.drenches.filter(x => {
    const want = [
      ...new Set(
        x.l
          .slice(1)
          .join(' ')
          .match(/F[1-5]/g) || [],
      ),
    ]
      .sort()
      .join();
    return (
      want !==
      [1, 2, 3, 4, 5]
        .filter(r => app.drenchIn(r, x.d))
        .map(r => `F${r}`)
        .join()
    );
  });
  return wrong.length ? wrong.map(x => x.d) : true;
});
await finish();
