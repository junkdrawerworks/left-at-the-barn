// The map as paper: where it lies, what's printed on it and what's drawn on it:  node test/paper.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, problems, done, driveOn } from './site.mjs';

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const lies = page => page.evaluate(() => { // how the map's lying, and whether you can see both ends of the trip on it
  const I = barn.car.inside, { map } = I, { w, setup } = I.built, on = id => { const [x, y] = map.toScreen(w.nodes[id].x, w.nodes[id].y); return x > 8 && y > 8 && x < map.cw - 8 && y < map.ch - 8; };
  return { zoom: +(map.view.k / map.fitK).toFixed(3), rot: map.view.rot, from: on(setup.from), to: on(setup.to) };
});
const settled = page => page.waitForTimeout(450);
const fingers = async page => { const cdp = await page.context().newCDPSession(page); return (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id = 0]) => ({ x, y, id })) }); };

// ---- At the end, it's the whole trip ----
// Whatever's been done to the map on the way, it's square and all of it shows when you get there, with your line and a good way on it.
const lean = async page => { const box = await page.locator('#map').boundingBox(), touch = await fingers(page), x = box.x + 150, y = box.y + 200; await touch('touchStart', [x - 20, y], [x + 20, y, 1]); for (let i = 1; i <= 8; i++) await touch('touchMove', [x - 20 - i * 6, y], [x + 20 + i * 6, y, 1]); await touch('touchEnd'); };
const turn = async page => { await page.tap('[data-tool=turn]'); await settled(page); };
for (const [what, act, size] of [
  ['leaning in', lean], ['asking', async page => { await page.tap('#ask'); await page.tap('#ask'); await driveOn(page, 5, false); await settled(page); await page.tap('#over'); }], ['turning it', turn],
  ['three turns', async page => { for (let i = 0; i < 3; i++) await turn(page); }], ['leaning in and turning it', async page => { await lean(page); await turn(page); }], ['turning it as you get there', page => page.tap('[data-tool=turn]')],
  ['nothing', () => {}], ['nothing, on a small phone', () => {}, { width: 360, height: 640 }], ['leaning in, on a small phone', lean, { width: 360, height: 640 }],
]) {
  const page = await open('#barlow-1', { ...PHONE, viewport: size ?? PHONE.viewport }); await page.tap('#go'); await driveOn(page, 3, false); await act(page);
  if (/leaning|asking/.test(what)) assert.ok((await lies(page)).zoom > 1.4, what);
  await driveOn(page, 300); await settled(page); const { zoom, ...rest } = await lies(page); assert.ok(Math.abs(zoom - 1) < 0.02, `after ${what}, the map ends at ${zoom} of the whole sheet`); assert.deepEqual(rest, { rot: 0, from: true, to: true }, `after ${what}`);
  // And the next one starts where a map starts, even if you're quick about it.
  await page.evaluate(() => { const { map } = barn.car.inside; map.zoomTo(3, 3, map.fitK * 3); document.querySelector('#after .big').click(); }); await settled(page);
  const next = await lies(page); await page.evaluate(() => barn.go('barlow-2')); assert.deepEqual(next, await lies(page), `the next trip after ${what}`); await page.context().close();
}
{ // A finger still on the map when you get there has let go: the pencil's put down, and stays down
  const page = await open('#barlow-1', PHONE), touch = await fingers(page); await page.tap('#go'); await driveOn(page, 3, false); await page.tap('[data-tool=pencil]');
  const box = await page.locator('#map').boundingBox(), x = box.x + 100, y = box.y + 150; await touch('touchStart', [x, y]); for (let i = 1; i <= 6; i++) await touch('touchMove', [x + i * 12, y]);
  await driveOn(page, 300); await touch('touchMove', [x + 90, y + 60]); await touch('touchEnd'); await settled(page);
  assert.deepEqual(await page.evaluate(() => [barn.car.inside.map.mode, document.querySelector('[data-tool=pencil]').getAttribute('aria-pressed'), document.querySelector('[data-tool=rub]').hidden]), ['hand', 'false', true]);
  const { zoom, rot } = await lies(page); assert.ok(Math.abs(zoom - 1) < 0.02 && rot === 0, `with a finger on it: ${zoom}, ${rot}`); await page.context().close();
}

// ---- The lettering ----
const print = page => page.evaluate(() => document.getElementById('map').toDataURL()), again = page => page.evaluate(() => { const { map } = barn.car.inside; map.show(map.w, map.copy); });
{ // The first map out of the glovebox is lettered like all the rest
  const page = await open('', PHONE); await page.locator('.map button').first().tap(); await page.waitForTimeout(1200);
  const first = await print(page); await again(page); assert.equal(await print(page) === first, true, 'the first map you open is in the wrong lettering'); await page.context().close();
}
{ // On a slow line the map's there before its lettering is. When that comes, nothing you've done to the map is lost.
  const held = []; let slow = true;
  const page = await open('', PHONE); await page.route('**/*.woff2', route => { if (slow) held.push(route); else route.continue(); }); await page.reload({ waitUntil: 'commit' }); await page.waitForFunction(() => window.barn); await page.locator('.map button').first().tap(); await page.waitForTimeout(200);
  const kept = () => page.evaluate(() => { const { map } = barn.car.inside, { strokes, penny } = map.copy; return { view: map.view, strokes, penny }; }), labels = () => page.evaluate(() => JSON.stringify(barn.car.inside.map.labels));
  await page.evaluate(() => { const { map } = barn.car.inside; map.copy.strokes.push([[1, 1], [2, 2]]); map.copy.penny = [3, 3]; Object.assign(map.view, { x: 3, y: 3, k: map.fitK * 2.2 }); map.settle(); map.draw(); });
  const was = await kept(), before = await labels(); assert.ok(held.length > 1, 'the lettering was held up'); slow = false; for (const route of held) await route.continue(); await page.waitForFunction(() => document.fonts.check('15px "Patrick Hand"')); await page.waitForTimeout(200);
  assert.deepEqual(await kept(), was); const now = await labels(); assert.notEqual(now, before, 'the names are placed again'); await again(page); assert.equal(now, await labels(), 'by the right widths'); await page.context().close();
}

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
