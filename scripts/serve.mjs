import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(process.env.FLORAFORGE_STATIC_ROOT ?? fileURLToPath(new URL('../', import.meta.url)));
const prefix = '/floraforge/';
const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };
const ext = path => path.slice(path.lastIndexOf('.')).toLowerCase();

async function handle(request, response) {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname === '/health') { response.writeHead(200, { 'content-type': 'text/plain' }); response.end('ok'); return; }
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/floraforge') { response.writeHead(308, { location: prefix }); response.end(); return; }
  if (pathname.startsWith(prefix)) pathname = pathname.slice(prefix.length);
  else if (pathname.startsWith('/')) pathname = pathname.slice(1);
  if (!pathname) pathname = 'index.html';
  const file = resolve(root, pathname);
  if (file !== root && !file.startsWith(root + sep)) { response.writeHead(403); response.end('forbidden'); return; }
  try {
    if (!(await stat(file)).isFile()) throw new Error('not file');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': contentTypes[ext(file)] ?? 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    response.end(body);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); response.end('not found');
  }
}

let port = Number(process.env.FLORAFORGE_PORT ?? 4173);
let server;
while (!server) {
  const candidate = createServer(handle);
  try { await new Promise((resolveListen, reject) => { candidate.once('error', reject); candidate.listen(port, '127.0.0.1', resolveListen); }); server = candidate; }
  catch (error) { if (error.code !== 'EADDRINUSE' || port >= 4190) throw error; port += 1; }
}
console.log(`FloraForge local server: http://127.0.0.1:${port}/floraforge/`);
server.on('close', () => console.log('FloraForge local server stopped'));
process.on('SIGINT', () => server.close(() => process.exit(0)));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
