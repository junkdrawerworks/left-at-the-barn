// Installs it, then takes the network away in every way a phone does:  node test/offline.test.mjs  (needs Playwright)
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { root, net, base, unstall, until, settled, ctx, page, problems, cdp, browser, done } from './site.mjs';

// sw.js changes whenever a file it keeps does, so a release replaces the whole offline copy at once: FILES in sw.js is
// a fingerprint of every file in SHELL (sha1 of each, in the list's order, an address like './' read as its
// index.html; the first 8 hex of the sha1 of those).
const sw = await readFile(join(root, 'sw.js'), 'utf8');
const shell = [...sw.match(/SHELL = \[([^\]]*)\]/)[1].replace(/\/\/.*/g, '').matchAll(/'([^']*)'/g)].map(m => m[1]);
const kept = []; for (const dir of ['js', 'css', 'fonts', 'covers']) for (const f of await readdir(join(root, dir))) if (!f.startsWith('.')) kept.push(`${dir}/${f}`);
assert.deepEqual(kept.filter(f => !shell.includes(f)), [], 'files the game uses that aren’t in SHELL in sw.js, so it wouldn’t have them offline');
const all = createHash('sha1');
for (const f of shell) all.update(createHash('sha1').update(await readFile(join(root, f.endsWith('/') ? f + 'index.html' : f))).digest());
const files = all.digest('hex').slice(0, 8);
assert.equal(sw.match(/const FILES = '([0-9a-f]*)'/)?.[1], files, `a file sw.js keeps for offline has changed: set FILES in sw.js to '${files}'`);

page.setDefaultTimeout(30000); // a busy computer can take its time over keeping a copy. What's timed below is timed on its own

// It can be installed.
assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.filter(e => e.errorId !== 'in-incognito'), []);
// The worker's there before the page is opened again. One that arrives while a page is on its way in doesn't take that page over, only the next, and
// this waited for ever for it, one time in twenty on a busy computer. (Somebody who stays on the first page they opened is further down.)
await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
await page.goto(base);

// A link to it shows its picture, from its own address, and each picture is the size it's said to be.
const text = f => readFile(join(root, f), 'utf8'), size = async f => { const b = await readFile(join(root, f)); assert.equal(b.toString('latin1', 1, 4), 'PNG', f); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };
const here = `https://${(await text('CNAME')).trim()}/`, og = Object.fromEntries([...(await text('index.html')).matchAll(/<meta property="og:(\w+)" content="([^"]*)"/g)].map(m => [m[1], m[2]]));
assert.deepEqual([og.url, og.image], [here, here + 'og.png'], 'the address in CNAME'); assert.equal(await size('og.png'), '1200x630');
const manifest = JSON.parse(await text('manifest.webmanifest')), icons = manifest.icons.filter(i => i.type === 'image/png'); assert.ok(icons.length >= 3);
// Under its icon on a phone it's a name short enough to be shown whole, and everywhere else it's the game's own.
assert.ok(manifest.short_name.length <= 12, `“${manifest.short_name}” would be cut short under the icon`); assert.deepEqual([manifest.name, og.title, await page.title()], Array(3).fill('Left at the Barn'));
assert.equal(await page.getAttribute('meta[name=apple-mobile-web-app-title]', 'content'), manifest.short_name, 'and it’s the same on an iPhone, where this is what says so');
for (const i of icons) assert.equal(await size(i.src), i.sizes, i.src);

// Fits a phone: nothing scrolls sideways.
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'the page scrolls sideways on a phone');

// Works offline once it has been opened. The server goes down as well as the browser: in some Chromium builds the
// browser's offline switch alone doesn't stop the service worker's own requests, and this passed with no copy at all.
await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 30000 });
const title = await page.title();
// The page opened from a link with a query string (a shared link's ?fbclid=…) is kept in the copy under its plain
// address: see the release below.
await page.goto(base + '?x=1');
await page.goto(base);
net.is = 'down';
await ctx.setOffline(true);
await page.reload();
assert.equal(await page.title(), title, 'the page did not open offline');
await ctx.setOffline(false);

// On a connection that's up but not answering, it opens from the copy too, after the worker's few seconds' wait for
// the network: the page and every file it loads (were any of them left waiting on the network, it wouldn't open).
net.is = 'stalled';
const t0 = Date.now();
await page.reload({ timeout: 10000 }).catch(() => {});
const took = Date.now() - t0;
assert.ok(took < 8000, `the page took ${took} ms to open on a stalled connection`);
assert.equal(await page.title(), title, 'the page did not open on a stalled connection');
await unstall();

// On a connection that answers for the page but then holds on to the files it loads, it opens too: after the same
// wait, a file the copy has comes from it, and the rest of that page's files come from it straight away.
net.is = 'files stalled';
const t1 = Date.now();
await page.reload({ timeout: 10000 }).catch(() => {});
const took1 = Date.now() - t1;
assert.ok(took1 < 7000 && await page.evaluate(() => document.readyState) === 'complete', `the page took ${took1} ms to open when the files it loads stalled`);
await unstall();

// But never as a mix of two releases: a page the network has started sending newer files than the copy's (here the
// next release's css, the page itself unchanged), or a page newer than the copy's, waits on for the network.
const waitsForNetwork = async what => {
  await page.reload({ timeout: 5500 }).catch(() => {});
  assert.notEqual(await page.evaluate(() => document.readyState), 'complete', what);
};
net.next = 'files';
net.is = 'scripts stalled';
await waitsForNetwork("the copy's scripts opened a page beside the next release's css");
net.next = false;
await unstall();
await page.waitForFunction(() => document.readyState === 'complete');
net.next = true;
net.is = 'files stalled';
await waitsForNetwork("the copy's files opened the next release's page");
await unstall();
await page.waitForFunction(() => document.readyState === 'complete');

// A new release: every file in the new copy comes from the server, though the browser still has its own copies of
// the old ones for ten minutes. (The next release changes index.html, and so FILES in sw.js, as a real one does.)
net.next = true;
await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
await until(() => page.evaluate(async () => !!(await (await caches.match('index.html'))?.text())?.includes('<!-- the next release -->')),
  30000, "the new release's offline copy kept the old index.html");
// With the network down, the page opens from the new release's copy, not from an old page kept under ?x=1 (which
// would run the old index.html with the new release's files).
net.is = 'down';
await ctx.setOffline(true);
await page.reload();
assert.equal(await page.evaluate(() => [...document.childNodes].some(n => n.nodeType === Node.COMMENT_NODE && n.data.includes('the next release'))), true,
  'offline after a release, the page opened from an old copy kept under its query string');
assert.deepEqual(await page.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).map(r => r.url).filter(u => u.includes('?'))), [],
  'the copy kept a page under its query string');
await ctx.setOffline(false);
net.is = 'up';
net.next = false;

// Somebody whose first look at it was a link to one trip has all of it: with the server gone they can go home, covers
// and all, and drive today's.
const friend = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }), theirs = await friend.newPage();
theirs.on('pageerror', e => problems.push(e.message));
await theirs.goto(base + '#any-2-abc');
await theirs.waitForFunction(() => navigator.serviceWorker?.controller && window.barn, null, { timeout: 30000 });
const where = () => theirs.evaluate(() => barn.car.inside.built?.id ?? 'home');
assert.equal(await where(), 'any-2-abc');
net.is = 'down';
await friend.setOffline(true);
for (const [address, id] of [['', /^home$/], ['#day', /^day-/], ['#any-2-abc', /^any-2-abc$/]]) {
  await theirs.goto('about:blank');
  await theirs.goto(base + address);
  await theirs.waitForFunction(() => window.barn);
  assert.match(await where(), id, `${address || 'the glovebox'}, offline after arriving by a link`);
  if (!address) assert.deepEqual(await theirs.evaluate(() => Promise.all([...document.querySelectorAll('.cover')].map(async c => { const i = new Image(); i.src = getComputedStyle(c).backgroundImage.slice(5, -2); await i.decode().catch(() => {}); return i.naturalWidth > 0; }))), Array(6).fill(true), 'the covers');
  else { await settled(theirs); await theirs.tap('#go'); assert.equal(await theirs.evaluate(() => barn.car.inside.phase), 'drive'); }
}
await friend.close();
net.is = 'up';

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();

