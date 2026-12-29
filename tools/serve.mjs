// A little web server for the tools and tests, and Playwright from wherever it's installed.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
export function serve() {
  return new Promise(done => {
    const s = createServer(async (q, a) => {
      let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
      try { const b = await readFile(new URL('..' + p, import.meta.url)); a.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'text/plain' }); a.end(b); } catch { a.writeHead(404); a.end(); }
    }).listen(0, () => done({ base: `http://localhost:${s.address().port}/`, close: () => s.close() }));
  });
}
const need = createRequire(import.meta.url);
export const playwright = (() => { try { return need('playwright'); } catch { return need(join(execSync('npm root -g').toString().trim(), 'playwright')); } })();
