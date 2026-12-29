// Every phone it's likely to be held on: notches, home bars, and the short screens a browser's own bars leave.
//   node test/sizes.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, problems, done, driveOn } from './site.mjs';

const phone = async (width, height, insets, hash = '#barlow-1') => { // `insets` is what a notch and a home bar take
  const page = await open(hash, { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); page.cdp = await page.context().newCDPSession(page);
  if (insets) await page.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets }); await page.evaluate(() => document.fonts.ready); return page;
};
const set = page => page.evaluate(async () => (await import('./js/trips.js')).MAPS.flatMap(m => m.trips.map((_, i) => `${m.id}-${i + 1}`)));
const go = async (page, id) => { await page.evaluate(id => barn.go(id), id); await page.waitForTimeout(40); };

// ---- Notches ----
{ // Upright, all of the note can be read: where you're going is its last line
  const page = await phone(393, 852, { top: 59, bottom: 34, left: 0, right: 0 }), cut = []; assert.equal((await set(page)).length, 24);
  for (const id of await set(page)) { await go(page, id); const [all, seen, top] = await page.evaluate(() => { const n = document.getElementById('note'); return [n.scrollHeight, n.clientHeight, n.getBoundingClientRect().top]; }); if (all > seen || top < 59) cut.push([id, all, seen, top]); }
  assert.deepEqual(cut, [], 'notes cut off'); await page.context().close();
}
{ // Sideways, nothing you read or press is under either end, and the map's laid out in the part that shows
  const page = await phone(852, 393, { top: 0, bottom: 21, left: 59, right: 59 });
  const under = () => page.evaluate(() => {
    const over = [...document.querySelectorAll('#car button, #note, #end, #bubble, #clock, #sign')].filter(b => b.offsetParent && !b.closest('[hidden]')).map(b => [b.id || Object.values(b.dataset)[0] || b.textContent, b.getBoundingClientRect()]).filter(([, r]) => r.left < 58 || r.right > 794 || r.bottom > 373).map(([k, r]) => `${k} ${Math.round(r.left)}-${Math.round(r.right)}, down to ${Math.round(r.bottom)}`);
    const { map } = barn.car.inside, p = map.paper, lap = document.getElementById('map').getBoundingClientRect(); for (const [x, y] of [[p.x, p.y], [p.x + p.w, p.y + p.h]]) { const [a, b] = map.toScreen(x, y); if (a + lap.left > 794 || a < 0 || b < 0 || b + lap.top > 373) over.push(`the map's corner at ${Math.round(a + lap.left)}, ${Math.round(b + lap.top)}`); } return over;
  });
  await go(page, 'barlow-2'); assert.deepEqual(await under(), [], 'planning'); await page.tap('#go'); await driveOn(page, 9, false); assert.equal(await page.isVisible('#bubble'), true); assert.deepEqual(await under(), [], 'driving');
  // A finger still lands where it looks like it does.
  const box = await page.locator('#map').boundingBox(); await page.touchscreen.tap(box.x + 120, box.y + 90); const [x, y] = await page.evaluate(() => { const { map } = barn.car.inside; return map.toScreen(...map.copy.penny); }); assert.ok(Math.abs(x - 120) < 1 && Math.abs(y - 90) < 1, `the penny's at ${x}, ${y}`);
  await driveOn(page, 300); await page.waitForTimeout(400); assert.deepEqual(await under(), [], 'at the end'); await page.context().close();
}

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
