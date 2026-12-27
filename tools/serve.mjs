// A tiny web server for working on the demo:  npm start  (or: node tools/serve.mjs 8080)
// The page is made of JavaScript modules, which browsers only load over http, not from a double-clicked file.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.join(import.meta.dirname, '..');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
};

export function serve(port = 0) {
  const server = createServer(async (request, response) => {
    const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = path.join(root, name.endsWith('/') ? name + 'index.html' : name);
    if (name === '/favicon.ico') return response.writeHead(204).end(); // browsers ask, the page has its own icon
    try {
      if (!file.startsWith(root + path.sep)) throw Error('outside the project');
      const body = await readFile(file);
      response.writeHead(200, {
        'content-type': types[path.extname(file)] || 'application/octet-stream',
        'cache-control': 'no-store',
      });
      response.end(body);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });
  return new Promise(ready => server.listen(port, '127.0.0.1', () => ready(server)));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const server = await serve(+(process.argv[2] || process.env.PORT || 5180));
  console.log(`Lantern Hill is at http://localhost:${server.address().port}`);
}
