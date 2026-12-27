// Runs every test file at the same time, each with its own server and browser.  npm test
import { spawn } from 'node:child_process';
import path from 'node:path';

const files = ['data', 'pages', 'dates', 'printing', 'editing', 'greenhouse', 'enhanced', 'enhancedDays'];
const run = name =>
  new Promise(done => {
    const child = spawn(process.execPath, [path.join(import.meta.dirname, `${name}.mjs`)]);
    let text = '';
    child.stdout.on('data', x => (text += x));
    child.stderr.on('data', x => (text += x));
    child.on('close', code => {
      process.stdout.write(text);
      done(code);
    });
  });
const codes = await Promise.all(files.map(run));
const bad = files.filter((_, i) => codes[i]);
console.log(bad.length ? `Failed: ${bad.join(', ')}` : 'All passed');
process.exitCode = bad.length ? 1 : 0;
