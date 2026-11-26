// A tiny static server for app/ (Node 22, standard library only).
//
// Run it with `node serve.ts` and open http://localhost:8080 — no build
// step, no dependencies. Pass `--port <n>` to listen somewhere else. It
// only ever serves files from inside app/, sends the MIME types a browser
// needs, and otherwise does nothing clever: a development convenience, not
// a web server for the internet.

import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_ROOT = resolve(fileURLToPath(new URL('./app', import.meta.url)));

const TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
  ['.webmanifest', 'application/manifest+json'],
]);

function pickPort(argv) {
  const at = argv.indexOf('--port');
  const wanted = at === -1 ? 8080 : Number(argv[at + 1]);
  if (Number.isInteger(wanted) && wanted > 0 && wanted < 65536) return wanted;
  return 8080;
}

function insideRoot(candidate) {
  return candidate === APP_ROOT || candidate.startsWith(APP_ROOT + sep);
}

function serveFile(request, response) {
  const url = new URL(request.url === undefined ? '/' : request.url, 'http://localhost');
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400).end('bad request');
    return;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(join(APP_ROOT, normalize(pathname)));
  if (!insideRoot(file)) {
    response.writeHead(403).end('forbidden');
    return;
  }
  let size;
  try {
    const info = statSync(file);
    if (!info.isFile()) throw new Error('not a file');
    size = info.size;
  } catch {
    response.writeHead(404).end('not found');
    return;
  }
  const type = TYPES.get(extname(file).toLowerCase());
  response.writeHead(200, {
    'content-type': type === undefined ? 'application/octet-stream' : type,
    'content-length': size,
    'cache-control': 'no-store',
  });
  createReadStream(file).pipe(response);
}

const port = pickPort(process.argv.slice(2));
createServer(serveFile).listen(port, '127.0.0.1', () => {
  console.log('app/ is on http://localhost:' + port);
});
