// The game as one file, inside somebody else's page, where it can't touch its address, the clipboard or anything kept:
//   node test/single.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root, browser, problems, done, driveOn, settled } from './site.mjs';

const dir = await mkdtemp(join(tmpdir(), 'left-at-the-barn-'));
let html; try { execFileSync(process.execPath, [join(root, 'tools/build.mjs'), dir]); html = await readFile(join(dir, 'left-at-the-barn.html'), 'utf8'); } finally { await rm(dir, { recursive: true }); }
const HOST = 'http://single.test/', frame = where => `<!doctype html><body style="margin:0"><iframe sandbox="allow-scripts" style="width:100vw;height:100vh;border:0"></iframe><script>const f = document.querySelector('iframe'); ${where}</script>`;
const PAGES = {
  src: frame("f.src = '/game.html';"),
  srcdoc: frame(`f.srcdoc = ${JSON.stringify(html).replace(/<\/script/g, '<\\/script').replace(/<!--/g, '<\\!--')};`),
  'game.html': html,
};
for (const how of ['src', 'srcdoc']) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block' })).newPage(); page.setDefaultTimeout(9000); page.on('pageerror', e => problems.push(`${how}: ${e.message}`));
  await page.route(HOST + '**', r => r.fulfill({ contentType: 'text/html', body: PAGES[new URL(r.request().url()).pathname.slice(1)] ?? '' }));
  await page.goto(HOST + how); const f = page.frameLocator('iframe'), g = page.frames()[1]; await g.waitForFunction(() => window.barn);
  const at = () => g.evaluate(() => ({ home: !document.getElementById('home').hidden, id: barn.car.inside.built?.id ?? null, phase: barn.car.inside.phase })), wait = (ms = 250) => page.waitForTimeout(ms);
  await f.locator('.map .next').tap(); await settled(g); assert.equal(await f.locator('#print').count(), 0, `${how}: in somebody else’s page there’s no printing, so it isn’t offered`); // Somebody else can have the map all the same. The link's to the real game, since this copy hasn't an address, and it says so. It can't be copied, so it's there to be read.
  await f.locator('#two').tap(); assert.match(await f.locator('#page').innerText(), /This is a copy of the game, and the link opens the real one, at left-at-the-barn\.junkdrawer\.works\./); assert.equal(await f.getByText('Print it for them').count(), 0); assert.equal(await g.evaluate(() => document.getElementById('lap').checkVisibility()), false); await f.getByText(/the link$/).first().tap(); assert.match(await f.locator('#page textarea').inputValue(), /^https:\/\/left-at-the-barn\.junkdrawer\.works\/#map-barlow-1-[a-z0-9]{5}$/);
  await f.getByRole('button', { name: 'Done' }).tap(); await wait(); await f.locator('#two').tap(); await f.getByText('have the map back').tap(); await wait(); assert.equal(await g.evaluate(() => document.getElementById('lap').checkVisibility()), true, `${how}: and here it is again`);
  await f.locator('#go').tap(); await settled(g); assert.deepEqual(await at(), { home: false, id: 'barlow-1', phase: 'drive' }, how);
  await f.locator('#menu').tap(); assert.equal(await f.getByText('Print this map').count(), 0); assert.equal(await f.getByText('Buzz', { exact: true }).count(), 0, `${how}: in somebody else’s page a phone won’t`); await f.getByText('Drive on').tap(); await wait(); assert.deepEqual(await at(), { home: false, id: 'barlow-1', phase: 'drive' }, `${how}: still driving after the menu`);
  await f.locator('[data-tool=key]').tap(); await f.getByText('Back to the map').tap(); await wait(); assert.equal((await at()).phase, 'drive', `${how}: and after the key`);
  await driveOn(g, 300); await settled(g); assert.equal((await at()).phase, 'end', how);
  // Nothing can be copied from in here, so what there is to share is shown, and all of it: the link's the last line.
  await f.getByText('Share').tap(); const t = f.locator('#page textarea'); assert.match(await t.inputValue(), /#barlow-1$/); assert.deepEqual(await t.evaluate(x => [x.scrollHeight <= x.clientHeight, x.clientHeight > 60]), [true, true], `${how}: the link is cut off`);
  for (const width of [320, 390]) { await page.setViewportSize({ width, height: 700 }); await f.getByRole('button', { name: 'Done' }).tap(); await f.getByText('Share').tap(); assert.equal(await t.evaluate(x => x.scrollHeight <= x.clientHeight), true, `${how}: the link is cut off at ${width}`); }
  await f.getByRole('button', { name: 'Done' }).tap(); await wait(); assert.equal((await at()).phase, 'end', `${how}: still at the end`);
  await f.getByText('Next trip').tap(); await settled(g); assert.equal((await at()).id, 'barlow-2'); await f.locator('#menu').tap(); await f.getByText('Back to the glovebox').tap(); await wait(700); assert.equal((await at()).home, true, `${how}: the glovebox`);
  assert.equal(await f.locator('.map button').first().locator('.st.has').count(), 3, `${how}: stamps last as long as the page does`);
  assert.deepEqual(await g.evaluate(() => { const all = Object.fromEntries(['barlow', 'lakes', 'ridge', 'pickett', 'percolator', 'vesper'].map(id => [`${id}-home`, barn.specFor(`${id}-home`)?.title])); return [...new Set(Object.values(all))]; }), ['The drive home'], `${how}: the drives home are in it`);
  await page.context().close();
}
assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
