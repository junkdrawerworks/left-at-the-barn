// Driving it by keyboard, by mouse and by thumb:  node test/hands.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { base, browser, problems, done, driveOn } from './site.mjs';

async function open(hash, options) {
  const page = await (await browser.newContext({ serviceWorkers: 'block', ...options })).newPage(); page.setDefaultTimeout(9000); page.on('pageerror', e => problems.push(e.message));
  await page.goto(base + hash); await page.waitForFunction(() => window.barn); return page;
}
const trip = page => page.evaluate(() => { const { trip: t, phase } = barn.car.inside; return { phase, state: t.state, call: t.call, pace: t.pace, uturns: t.uturns, nap: Math.round(t.nap) }; });
const ring = page => page.evaluate(() => { const b = document.activeElement; return b.matches('button') && getComputedStyle(b).outlineStyle !== 'none'; });

// ---- A computer ----
const DESK = { viewport: { width: 1280, height: 800 } };
for (const how of ['click', 'Enter']) { // Space pulls over from the moment you set off, however you did
  const page = await open('#barlow-1', DESK), key = k => page.keyboard.press(k), now = () => trip(page);
  if (how === 'click') await page.click('#go'); else await key('Enter');
  assert.equal((await now()).phase, 'drive'); await key('Space'); assert.deepEqual(await now().then(t => [t.state, t.call]), ['over', null], `Space, after setting off by ${how}`); await key('Space'); assert.deepEqual(await now().then(t => [t.state, t.call]), ['drive', null]);
  // And after anything's been clicked, a button or the menu.
  for (const sel of ['[data-pace=easy]', '[data-way=left]', '#over', '[data-tool=turn]']) { const { state } = await now(); await page.click(sel); const then = await now(); await key('Space'); const t = await now(); assert.equal(t.state, then.state === 'over' ? 'drive' : 'over', `Space, after clicking ${sel} (${state})`); assert.equal(t.call, then.call); if (t.state === 'over') await key('Space'); }
  await page.click('#menu'); await page.getByText('Drive on').click(); await page.waitForTimeout(100); await key('Space'); assert.equal((await now()).state, 'over', 'Space, after the menu'); assert.equal(await page.isVisible('#sheet'), false); await key('Space');
  // The rest of the keys the README has.
  await key('2'); assert.equal((await now()).pace, 'cruise'); await key('3'); assert.equal((await now()).pace, 'step'); await key('1'); assert.equal((await now()).pace, 'easy');
  for (const [k, way] of [['ArrowUp', 'straight'], ['ArrowRight', 'right'], ['ArrowLeft', 'left']]) { await key(k); assert.equal((await now()).call, way); }
  // Held down, a key counts once.
  await key('ArrowLeft'); for (let i = 0; i < 8; i++) await page.keyboard.down('ArrowLeft'); await page.keyboard.up('ArrowLeft'); assert.equal((await now()).call, 'left', 'a held arrow leaves the call made');
  await driveOn(page, 3); for (let i = 0; i < 8; i++) await page.keyboard.down('u'); await page.keyboard.up('u'); assert.equal((await now()).uturns, 1, 'a held U turns round once');
  for (let i = 0; i < 5; i++) await page.keyboard.down('Escape'); await page.keyboard.up('Escape'); assert.equal(await page.isVisible('#sheet'), true, 'a held Esc opens the menu and leaves it open'); await key('Escape'); await page.waitForTimeout(100); assert.equal(await page.isVisible('#sheet'), false);
  // A button that's been tabbed to is still pressed by Space or Enter.
  await page.evaluate(() => { barn.car.inside.trip.call = null; document.getElementById('calls').focus(); }); await key('Tab'); assert.equal(await page.evaluate(() => document.activeElement.dataset.way), 'left'); assert.equal(await ring(page), true, 'and says where it is');
  await key('Space'); assert.deepEqual(await now().then(t => [t.call, t.state]), ['left', 'drive']); await key('Tab'); await key('Enter'); assert.equal((await now()).call, 'straight'); await page.context().close();
}
{ // Turn round, clicked twice in a hurry, is once
  const page = await open('#barlow-1', DESK); await page.click('#go'); await driveOn(page, 4); await page.dblclick('#round'); assert.deepEqual(await trip(page).then(t => [t.uturns, t.nap]), [1, 92]); assert.equal(await page.isDisabled('#round'), true, 'and it’s greyed out until they’re round'); await driveOn(page, 4); assert.equal(await page.isDisabled('#round'), false); await page.context().close();
}

// ---- A phone ----
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
{ // From a link, no button wears a ring, until there's a keyboard
  const page = await open('#barlow-1', PHONE); assert.equal(await ring(page), false, 'Set off'); await page.tap('#go'); await page.waitForTimeout(100); assert.equal(await ring(page), false, 'on the way');
  await driveOn(page, 300); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Next trip'); assert.equal(await ring(page), false, 'Next trip'); await page.tap('#menu'); assert.equal(await ring(page), false, 'the menu'); await page.keyboard.press('Tab'); assert.equal(await ring(page), true, 'with a keyboard'); await page.context().close();
}
{ // One hand on the map, and the other thumb on the buttons
  const page = await open('#barlow-1', PHONE), cdp = await page.context().newCDPSession(page), now = () => trip(page), points = [], send = (type, touchPoints = points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints }), pause = () => page.waitForTimeout(60);
  const spot = async sel => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const tap = async (sel, { slideTo } = {}) => { points.push({ ...await spot(sel), id: 1 }); await send('touchStart'); await pause(); if (slideTo) { Object.assign(points.at(-1), await spot(slideTo)); await send('touchMove'); await pause(); } await send('touchEnd', [points.pop()]); await pause(); }; // for an end, it's the ones that lift
  await page.tap('#go'); await driveOn(page, 3, false);
  for (const holding of [true, false]) {
    if (holding) { points.push({ x: 180, y: 480, id: 0 }); await send('touchStart'); points[0].x += 30; await send('touchMove'); await pause(); }
    const said = holding ? 'with a finger on the map' : 'by itself';
    await tap('[data-way=left]'); assert.equal((await now()).call, 'left', `a tap on Left ${said}`); await tap('[data-way=left]'); assert.equal((await now()).call, null, `the same again takes it back, ${said}`);
    await page.waitForTimeout(700); await tap('[data-way=right]'); assert.equal((await now()).call, 'right'); await tap('[data-way=straight]', { slideTo: '[data-way=left]' }); assert.equal((await now()).call, 'right', `a finger that slides off before it lifts, ${said}`);
    await tap('[data-pace=easy]'); assert.equal((await now()).pace, 'easy'); await tap('[data-pace=cruise]'); await tap('#over'); assert.equal((await now()).state, 'over', `Pull over, ${said}`); await tap('#over'); assert.equal((await now()).state, 'drive');
    const { uturns } = await now(); await driveOn(page, 3, false); await tap('#round'); assert.equal((await now()).uturns, uturns + 1, `Turn round, ${said}`); await driveOn(page, 3, false);
    if (holding) { await send('touchEnd', [points.pop()]); await pause(); }
  }
  await page.context().close();
}
assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
