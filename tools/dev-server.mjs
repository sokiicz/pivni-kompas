// Místní server pro vývoj. Bez závislostí: node tools/dev-server.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const koren = resolve(fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.env.PORT) || 5188;
const typy = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

createServer(async (req, res) => {
  try {
    let cesta = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (cesta.endsWith('/')) cesta += 'index.html';
    const soubor = normalize(join(koren, cesta));
    if (soubor !== koren && !soubor.startsWith(koren + sep)) throw new Error('mimo složku');
    const data = await readFile(soubor);
    res.writeHead(200, {
      'Content-Type': typy[extname(soubor)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Nenalezeno');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Pivní kompas běží na http://localhost:${port}`);
});
