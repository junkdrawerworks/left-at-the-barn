// The map on real paper:  node test/print.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, problems, done, driveOn, settled } from './site.mjs';

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
// A browser whose own page about printing comes up as soon as it's asked. `deaf` is one that says it can print, and then nothing happens.
const printer = () => { window.prints = []; window.print = () => { if (window.deaf) return; dispatchEvent(new Event('beforeprint')); prints.push(document.getElementById('paper')?.innerText ?? null); }; };
const PAGES = pdf => pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g).length;
// What there'd be on the paper, by what's drawn in the two colours that only a drive leaves, and what's showing besides.
const sheet = page => page.evaluate(() => {
  const p = document.getElementById('paper'), map = p.querySelector(':scope > canvas'), { data } = map.getContext('2d').getImageData(0, 0, map.width, map.height); let pen = 0, marker = 0, bare = 0; for (let i = 0; i < data.length; i += 16) { const [r, g, b, a] = data.slice(i, i + 4); if (r < 60 && g > 70 && g < 95 && b > 140) pen++; if (r > 245 && g > 210 && g < 225 && b < 100) marker++; if (!a) bare++; }
  return { pen: pen > 200, marker: marker > 200, bare, words: [...p.querySelectorAll('h2, .top > p:not(:empty), .keys span, dt, dd')].map(e => (e.matches('.ways') ? [...e.children].map(x => x.textContent).join(' ') : e.textContent)).join(' '), cells: p.querySelectorAll('.keys div').length };
});
const others = page => page.evaluate(() => [...document.body.children].filter(e => e.id !== 'paper' && getComputedStyle(e).display !== 'none' && !/SCRIPT/.test(e.tagName)).map(e => e.id || e.tagName));

{ // Every trip there is goes on one page of either size, and so do a week of days and the other kinds of map, before and after
  const page = await open('#barlow-1', { ...PHONE, at: '2027-02-10T10:00:00Z', timezoneId: 'UTC' }); await page.evaluate(() => document.fonts.ready); const more = [];
  const ids = await page.evaluate(async () => (await import('./js/trips.js')).MAPS.flatMap(m => [...m.trips.map((_, i) => `${m.id}-${i + 1}`), m.id + '-home']));
  for (const [n, id] of [...ids, ...[1, 2, 3, 4, 5, 6, 7].map(d => `day-2027-02-0${d}`), 'any-2-abcdefghijkm', 'any-2-twelveroads1', 'any-1-twelveroads3'].entries()) for (const after of n % 5 ? [false] : [false, true]) {
    await page.evaluate(id => barn.go(id), id); if (after) { await page.evaluate(() => barn.car.setOff()); await driveOn(page, 600); }
    for (const format of ['Letter', 'A4']) { const pages = PAGES(await page.pdf({ format })); if (pages !== 1) more.push([id, after, format, pages]); }
  }
  assert.deepEqual(more, [], 'more than one page'); await page.context().close();
}
{ // It's the note, the map and the key, with nothing else that's on the screen. The coffee's on it, and what they've drawn, but not the penny. There's no line on it till they've been, and then there are two, asked for or not
  const page = await open('#lakes-2', { ...PHONE, extra: printer }); await page.evaluate(() => document.fonts.ready); await page.evaluate(() => { const { map } = barn.car.inside; map.copy.penny = [4, 4]; map.copy.strokes = [[[1, 1], [3, 3]]]; });
  await page.tap('#print'); await page.waitForTimeout(1200); assert.equal(await page.isVisible('#sheet'), false); assert.equal(await page.evaluate(() => prints.length), 1); let s = await sheet(page);
  assert.match(s.words, /^Late for your own talk You’re the guest speaker\. The subject is maps\. From Candlewick, heading north on the county road\. To Clementine, by 10:00\. Highway .*Lighthouse Candlewick C4 Clementine C1 .*Thimble A4$/); assert.deepEqual([s.cells, s.pen, s.marker, s.bare], [28, false, false, 0]);
  const on = await page.evaluate(() => { const { copy } = barn.car.page(); return [copy.penny, copy.strokes.length, copy.circle.note]; }); assert.deepEqual(on, [null, 1, 'your talk']);
  assert.equal(await page.isVisible('#paper'), false, 'on the screen there’s no sign of it'); await page.emulateMedia({ media: 'print' }); assert.deepEqual([await page.isVisible('#paper'), await others(page)], [true, []]); await page.emulateMedia({ media: 'screen' });
  assert.deepEqual(await page.evaluate(() => barn.car.inside.map.copy.penny), [4, 4], 'and the penny’s still on the one in your lap');
  // On the way there it's in the menu. The menu stays up, so the car's not off down the road while they pick a printer, and there's no more of it on the paper for that. The browser's own Print puts it up.
  const clock = () => page.evaluate(() => { const { trip, phase } = barn.car.inside; return [phase, trip.clock]; }), waits = async why => { const was = await clock(); assert.equal(was[0], 'drive'); await page.waitForTimeout(1200); assert.deepEqual(await clock(), was, why); assert.match(await page.innerText('#page'), /Drive on/, why); }, goOn = async () => { await page.locator('#page').getByText('Drive on').tap(); await page.waitForTimeout(400); };
  await page.tap('#go'); await driveOn(page, 5, false); await page.tap('#menu'); await page.locator('#page').getByText('Print this map').tap(); await waits('from the menu'); assert.deepEqual([await page.evaluate(() => prints.length), (await sheet(page)).pen], [2, false]); assert.equal(PAGES(await page.pdf({ format: 'Letter' })), 1); await goOn();
  const off = (await clock())[1]; await page.waitForTimeout(500); assert.ok((await clock())[1] > off, 'and it’s off again'); await page.evaluate(() => window.print()); assert.equal(await page.evaluate(() => prints.length), 3); await waits('the browser’s own'); await goOn();
  await driveOn(page, 600); await settled(page); await page.evaluate(() => { barn.car.inside.map.copy.best = null; }); await page.tap('#menu'); await page.locator('#page').getByText('Print this map').tap(); await page.waitForTimeout(1200); s = await sheet(page); await page.locator('#page').getByText('Back to the car').tap(); await page.waitForTimeout(200); assert.deepEqual([s.pen, s.marker], [true, true]); assert.match(s.words, /You: [\d.]+ miles, \d+ min A good way: [\d.]+ miles, \d+ min/); assert.equal(await page.evaluate(() => barn.car.inside.map.copy.best), null, 'on the paper only');
  // The browser's own Print does it too. In the glovebox there's no map to print, so that's as it always was.
  await page.evaluate(() => window.print()); assert.match(await page.evaluate(() => prints.at(-1)), /Late for your own talk/); await page.tap('#menu'); await page.getByText('Back to the glovebox').tap(); await page.waitForTimeout(700); await page.evaluate(() => window.print()); assert.equal(await page.evaluate(() => prints.at(-1)), null);
  await page.emulateMedia({ media: 'print' }); assert.equal(await page.isVisible('#home'), true); await page.emulateMedia({ media: 'screen' }); await page.context().close();
}
{ // On Good luck the place isn't circled on this one either, till it is on the other
  const page = await open('#any-2-twelveroads1', { ...PHONE, extra: printer }); assert.equal(await page.isVisible('#ring'), true); assert.equal(await page.evaluate(() => barn.car.page().copy.circle), null); await page.tap('#print'); await page.waitForTimeout(100); assert.match((await sheet(page)).words, / To (the town )?where /); await page.waitForTimeout(1100);
  await page.tap('#ring'); await page.waitForTimeout(500); assert.ok(await page.evaluate(() => barn.car.page().copy.circle)); await page.tap('#print'); await page.waitForTimeout(100); assert.doesNotMatch((await sheet(page)).words, / where /); await page.context().close();
}
{ // For somebody else who has the map, it's printed from where the link is, which stays up for that as well
  const page = await open('#barlow-1', { ...PHONE, extra: printer }); await page.tap('#two'); await page.locator('#page').getByText('Print it for them').tap(); await page.waitForTimeout(1200); assert.match(await page.evaluate(() => prints.at(-1)), /You have the rings/); assert.equal(await page.locator('#page').getByText(/the link$/).first().isVisible(), true); await page.context().close();
}
{ // One that says it can and then doesn't: somebody says so. And one that's never heard of it isn't asked
  let page = await open('#barlow-1', { ...PHONE, extra: printer }); await page.evaluate(() => { window.deaf = true; }); await page.tap('#print'); await page.getByText('Nothing happened?').waitFor(); await page.getByText('All right').tap(); await page.waitForTimeout(200); assert.deepEqual(await page.evaluate(() => [barn.car.inside.phase, document.getElementById('sheet').hidden]), ['plan', true]); await page.context().close();
  page = await open('#barlow-1', { ...PHONE, extra: () => { delete Window.prototype.print; delete window.print; } }); assert.equal(await page.evaluate(() => typeof window.print), 'undefined'); assert.equal(await page.locator('#print').count(), 0); await page.tap('#menu'); assert.equal(await page.locator('#page').getByText('Print this map').count(), 0); await page.context().close();
}
assert.deepEqual(problems, [], 'problems while using it');
await done();
