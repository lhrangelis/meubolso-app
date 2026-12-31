// Serve dist/ no mesmo subcaminho e com as mesmas regras do GitHub Pages.
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';

const base = '/meubolso-app';
const root = resolve('dist');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
};

function find(path) {
  const file = resolve(root, '.' + path);
  if (file !== root && !file.startsWith(root + sep)) return null;
  const options = path.endsWith('/') ? [resolve(file, 'index.html')] : [file, file + '.html'];
  return options.find((f) => statSync(f, { throwIfNoEntry: false })?.isFile()) ?? null;
}

createServer((request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const inside = pathname.startsWith(base + '/');
  const file = inside ? find(decodeURIComponent(pathname.slice(base.length))) : null;
  const served = file ?? resolve(root, '404.html');
  response.writeHead(file ? 200 : 404, {
    'Content-Type': types[extname(served)] ?? 'application/octet-stream',
  });
  response.end(readFileSync(served));
}).listen(Number(process.env.PORT ?? 4173), '127.0.0.1');
