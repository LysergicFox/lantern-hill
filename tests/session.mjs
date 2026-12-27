// What every test file needs: the demo on a local address, a browser, and a way to report.
import { serve } from '../tools/serve.mjs';
import { openBrowser } from './browser.mjs';

/* Loads the page's own modules inside the browser, so tests can ask for the same numbers the page shows */
const PREPARE = async () => {
  const names = [
    'router',
    'settings',
    'clock',
    'data/index',
    'guide/guides',
    'lib/format',
    'model/alerts',
    'model/batches',
    'model/estimates',
    'model/layout',
    'model/plans',
    'model/progress',
    'model/schedule',
    'model/store',
    'model/week',
    'ui/details',
    'ui/look',
    'greenhouse/state',
    'greenhouse/sky',
    'greenhouse/rooms',
    'greenhouse/records',
    'model/moms',
    'data/refresh',
  ];
  const parts = await Promise.all(names.map(x => import(new URL(`js/${x}.js`, location.origin).href)));
  window.app = Object.assign({}, ...parts);
  window.wait = ms => new Promise(done => setTimeout(done, ms));
  /* the page is drawn once the router has filled it */
  for (let i = 0; i < 100 && !document.querySelector('#page')?.children.length; i++) await wait(20);
  window.open_ = async page => {
    location.hash = page;
    await wait(40);
    return document.querySelector('#page');
  };
  window.inRoom = async r => {
    await open_(`overview/${r}`);
    for (let i = 0; i < 100 && (app.roomScene.todo.length || !app.roomScene.open); i++) await wait(30);
    return app.roomScene;
  };
  window.clearState = () => Object.keys(app.state).forEach(k => delete app.state[k]);
};

export async function start(name) {
  const server = await serve();
  const browser = await openBrowser();
  const address = `http://localhost:${server.address().port}/`;
  let failed = 0;

  const visit = async (query = '', { fresh = true, welcome = false } = {}) => {
    if (fresh) {
      await browser.go(`${address}img/icon.svg`);
      await browser.run(() => localStorage.clear());
    }
    await browser.go(`${address}index.html${query}`);
    await browser.run(PREPARE);
    /* the welcome notice opens on every visit */
    if (!welcome) await browser.run(() => document.querySelector('#welcome').close());
  };
  /* fn runs in the page and returns true, or whatever is wrong */
  const check = async (what, fn, arg) => {
    let result;
    try {
      result = typeof fn === 'function' ? await browser.run(fn, arg) : fn;
    } catch (e) {
      result = e.message;
    }
    if (result !== true) failed++;
    console.log(
      result === true ? 'ok   ' : 'FAIL ',
      `${name}: ${what}`,
      result === true ? '' : JSON.stringify(result),
    );
  };
  const finish = async () => {
    await check('no script errors', browser.errors.length ? browser.errors : true);
    await browser.close();
    server.close();
    process.exitCode = failed ? 1 : 0;
  };
  return { browser, visit, check, finish };
}
