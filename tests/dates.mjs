// On other days every page still works, and the story still holds
import { everyPage, story } from './everyPage.mjs';
import { start } from './session.mjs';

const { visit, check, finish } = await start('dates');
for (const day of ['2027-01-04', '2027-01-15', '2027-02-02', '2027-02-20', '2027-03-08', '2028-02-29']) {
  await visit(`?today=${day}`);
  await check(`${day}, every page`, everyPage);
  await check(`${day}, the story`, story);
}
await finish();
