// The server and the phone that the browser tests share.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(join(execSync('npm root -g').toString().trim(), 'playwright')); }
export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
// The server answers the way GitHub Pages does: a browser may keep each file for ten minutes, and asks again by its
// ETag. `net.is` is the connection: 'up', 'down' (the server drops every connection), 'stalled' (a train, a captive
// wifi: it takes each request and holds on to it), 'files stalled' (it answers for a page, then holds on to the files
// the page loads) or 'scripts stalled' (it holds on to the scripts only). With `net.next` set it serves the next
// release (see the end); with `net.next` 'files', a next release that changes the css and js but not index.html.
// net.is says which, and net.next is the release.
export const net = { is: 'up', next: false };
const held = [];
let lastAsked = 0;
export const server = createServer((req, res) => {
  lastAsked = Date.now();
  const path = new URL(req.url, 'http://x').pathname;
  if (net.is === 'down') { req.socket.destroy(); return; }
  if (net.is === 'stalled' || (net.is === 'files stalled' && !/(\/|\.html)$/.test(path)) || (net.is === 'scripts stalled' && path.endsWith('.js'))) {
    held.push([req, res]);
    return;
  }
  serve(req, res);
}).listen(0);
async function serve(req, res) {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  let body;
  try { body = await readFile(join(root, path)); } catch { res.writeHead(404); res.end(); return; }
  if (net.next && path === '/sw.js') body = Buffer.from(String(body).replace(/const FILES = '[0-9a-f]*'/, "const FILES = 'next'"));
  else if (net.next && /\.(css|js)$/.test(path)) body = Buffer.concat([body, Buffer.from('\n/* the next release */\n')]);
  if (net.next === true && path === '/index.html') body = Buffer.concat([body, Buffer.from('<!-- the next release -->\n')]);
  const etag = `"${createHash('sha1').update(body).digest('hex').slice(0, 16)}"`;
  const head = { etag, 'cache-control': 'max-age=600', 'content-type': TYPES[extname(path)] || 'text/html' };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); res.end(); return; }
  res.writeHead(200, head);
  res.end(body);
}
export const base = `http://localhost:${server.address().port}/`;
// The connection comes back: the held requests are answered (as things are now, before `net.next` next changes).
// It also waits until the page has stopped asking, so nothing it had queued up lands in the next check.
export const unstall = async () => {
  net.is = 'up';
  await Promise.all(held.splice(0).map(([req, res]) => serve(req, res)));
  for (const end = Date.now() + 10000; Date.now() - lastAsked < 500 && Date.now() < end;) await new Promise(r => setTimeout(r, 100));
};
// Waits for ok() to come true, for up to ms, or fails saying what didn't happen.
export const until = async (ok, ms, what) => {
  for (const end = Date.now() + ms; !(await ok());) { assert.ok(Date.now() < end, what); await new Promise(r => setTimeout(r, 100)); }
};

export const browser = await pw.chromium.launch();
export const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
// In the car a press doesn't count just after the buttons have changed for others, and a button for a trip stays down till the trip's open.
// So here a tap waits till they've settled, as somebody would who'd looked, and then for what it opens.
export const settled = on => on.waitForFunction(() => !globalThis.barn || (barn.car.settled() && !document.querySelector('.down')));
const patient = page => { for (const how of ['tap', 'click', 'dblclick']) { const press = page[how].bind(page); page[how] = async (...a) => { await settled(page); await press(...a); await page.waitForFunction(() => !document.querySelector('.down')); }; } };
ctx.on('page', patient);
export const page = await ctx.newPage(); page.setDefaultTimeout(9000);
export const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
page.on('requestfailed', r => problems.push('failed: ' + r.url()));
page.on('request', r => { if (!r.url().startsWith(base)) problems.push('left the site: ' + r.url()); });

await page.goto(base);
await page.evaluate(() => document.fonts.ready);
export const cdp = await ctx.newCDPSession(page);
// Goes on down the road a while without waiting for it: `secs` of driving, with the right calls made if `well`. `on` is a page or a frame.
export const driveOn = (on, secs, well = true) => on.evaluate(([secs, well]) => {
  const { car } = barn, I = car.inside, t = I.trip, path = I.built.par.path;
  for (let k = 0; k < secs * 30 && /drive|there/.test(I.phase); k++) { if (well && t.ready && !t.call && t.node !== t.to) { const o = t.ways(), w = Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1]); if (w) car.call(w); } car.tick(1 / 30); }
  I.draw();
}, [secs, well]);
// Somebody else's phone or computer, with the game open at `hash`. `options` are the browser's; `at` is what its clock says, and `extra` runs before the page does.
export async function open(hash, { at, extra, ...options }) {
  const theirs = await browser.newContext({ serviceWorkers: 'block', ...options }); theirs.on('page', patient); const page = await theirs.newPage(); page.setDefaultTimeout(9000); page.on('pageerror', e => problems.push(e.message));
  if (at) await page.clock.install({ time: new Date(at) }); if (extra) await page.addInitScript(extra);
  await page.goto(base + hash); await page.waitForFunction(() => window.barn); return page;
}
export const done = async () => { await browser.close(); server.close(); };
