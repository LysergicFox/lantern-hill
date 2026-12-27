// Drives a real browser over the DevTools protocol, so the tests need no packages.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CANDIDATES = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];
const pause = ms => new Promise(done => setTimeout(done, ms));

export async function openBrowser({ width = 1500, height = 1250 } = {}) {
  const program = CANDIDATES.find(x => x && fs.existsSync(x));
  if (!program) throw Error('No browser found. Set BROWSER to the path of Edge or Chrome.');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lantern-test-'));
  const flags = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    'about:blank',
  ];
  const child = spawn(program, flags, { stdio: 'ignore' });
  process.on('exit', () => child.kill()); // also when a test crashes

  let port;
  for (let i = 0; i < 80 && !port; i++) {
    await pause(150);
    try {
      port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
    } catch {
      /* not started yet */
    }
  }
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const socket = new WebSocket(tabs.find(x => x.type === 'page').webSocketDebuggerUrl);
  await new Promise(done => (socket.onopen = done));

  let id = 0;
  const waiting = {};
  const errors = [];
  socket.onmessage = message => {
    const data = JSON.parse(message.data);
    if (data.id) {
      waiting[data.id]?.(data);
      delete waiting[data.id];
    } else if (data.method === 'Runtime.exceptionThrown') {
      const e = data.params.exceptionDetails;
      errors.push(e.exception?.description || e.text);
    } else if (data.method === 'Log.entryAdded' && data.params.entry.level === 'error')
      errors.push(`${data.params.entry.text} ${data.params.entry.url || ''}`);
  };
  const send = (method, params = {}) =>
    new Promise(done => {
      waiting[++id] = done;
      socket.send(JSON.stringify({ id, method, params }));
    });
  for (const x of ['Runtime', 'Page', 'Log']) await send(`${x}.enable`);
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  const resize = (w, h) =>
    send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await resize(width, height);

  /* Runs a function inside the page. It gets one argument, copied as JSON. */
  const run = async (fn, arg) => {
    const expression = `(${fn})(${JSON.stringify(arg) ?? ''})`;
    const { result } = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails)
      throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  return {
    run,
    errors,
    resize,
    pause,
    async go(url) {
      await send('Page.navigate', { url });
      for (let i = 0; i < 100; i++) {
        await pause(40);
        if (
          await run(
            address => document.readyState === 'complete' && location.href === address,
            new URL(url).href,
          )
        )
          return;
      }
      throw Error(`${url} did not load`);
    },
    async shot(file, options = {}) {
      const r = await send('Page.captureScreenshot', {
        format: file.endsWith('.jpg') ? 'jpeg' : 'png',
        ...options,
      });
      fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
    },
    /* Shows the page the way paper gets it, or null to go back to the screen */
    media: name => send('Emulation.setEmulatedMedia', { media: name || '' }),
    /* Has the visitor asked for less motion? */
    calm: on =>
      send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: on ? 'reduce' : '' }],
      }),
    /* The number of sheets of paper the open page prints on */
    async printedPages() {
      const r = await send('Page.printToPDF', { preferCSSPageSize: true });
      return Buffer.from(r.result.data, 'base64')
        .toString('latin1')
        .match(/\/Type\s*\/Page[^s]/g)?.length;
    },
    async close() {
      await send('Browser.close');
      child.kill();
      await pause(400);
      try {
        fs.rmSync(profile, { recursive: true, force: true });
      } catch {
        /* the browser may still hold a file for a moment */
      }
    },
  };
}
