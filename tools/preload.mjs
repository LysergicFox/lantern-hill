// Lists every module of the page in index.html, so browsers fetch them all at once instead of discovering them layer by layer.
// Run it after adding, renaming or removing a file in js:  npm run preload
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const START = '    <!-- modules: written by tools/preload.mjs -->\n';
const END = '    <!-- end of modules -->\n';

export function withPreloads(html) {
  const files = fs
    .readdirSync(path.join(root, 'js'), { recursive: true })
    .map(x => x.replaceAll('\\', '/'))
    .filter(x => x.endsWith('.js') && x !== 'main.js')
    .sort();
  /* phones only get a message, so they skip these */
  const links = files.map(x => `    <link rel="modulepreload" href="js/${x}" media="(min-width: 761px)" />\n`).join('');
  const before = html.slice(0, html.indexOf(START) + START.length);
  return before + links + html.slice(html.indexOf(END));
}

if (process.argv[1] === import.meta.filename) {
  const file = path.join(root, 'index.html');
  fs.writeFileSync(file, withPreloads(fs.readFileSync(file, 'utf8')));
}
