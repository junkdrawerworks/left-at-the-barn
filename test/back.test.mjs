// Back, Forward, links and the address, in every order somebody might use them:  node test/back.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { base, page, ctx, problems, cdp, done, driveOn } from './site.mjs';

const at = on => on.evaluate(() => ({ home: !document.getElementById('home').hidden, id: barn.car.inside.built?.id ?? null, phase: barn.car.inside.built ? barn.car.inside.phase : null, hash: location.hash, sheet: !document.getElementById('sheet').hidden }));
const wait = ms => page.waitForTimeout(ms);
const load = async (hash = '') => { await page.goto('about:blank'); await page.goto(base + hash); await page.waitForFunction(() => window.barn); };
const glovebox = async on => { await on.tap('#menu'); await on.locator('#page .list button').last().tap(); await on.waitForTimeout(700); }; // Menu, Back to the glovebox
const slip = async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 6, y: 500 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); }; // the phone takes a finger off the map
const start = async () => { await load(); await page.locator('.map button').first().tap(); await page.tap('#go'); };

// From the glovebox, one Back is home again, and one more is off the site.
await start(); await page.goBack(); await wait(150); assert.deepEqual(await at(page), { home: true, id: null, phase: null, hash: '', sheet: false });
await page.goBack(); assert.equal(page.url(), 'about:blank');
await start(); await glovebox(page); assert.equal((await at(page)).home, true); await page.goBack(); assert.equal(page.url(), 'about:blank', 'and the menu leaves nothing extra behind');

// A link, opened with a page behind it: finish, go on to the next trip, and the menu still goes to the glovebox and not off the site.
await load('#barlow-1'); await page.tap('#go'); await driveOn(page, 300); await wait(150); await page.tap('#after .big'); await wait(100); assert.equal((await at(page)).id, 'barlow-2');
await glovebox(page); assert.deepEqual(await at(page), { home: true, id: null, phase: null, hash: '', sheet: false }, 'the glovebox, from a link');
await page.tap('.map .next'); await page.goBack(); await wait(150); assert.equal((await at(page)).home, true, 'and Back works from there');
// The same link in a new tab with nothing behind it, as a chat opens one.
{
  const [tab] = await Promise.all([ctx.waitForEvent('page'), page.evaluate(u => { window.open(u, '_blank', 'noopener'); }, base + '#barlow-1')]);
  tab.on('pageerror', e => problems.push(e.message)); await tab.waitForFunction(() => window.barn); await tab.bringToFront();
  await tab.tap('#go'); await driveOn(tab, 300); await tab.waitForTimeout(150); await tab.tap('#after .big'); await tab.waitForTimeout(100); assert.equal((await at(tab)).id, 'barlow-2'); assert.equal(await tab.evaluate(() => history.length), 1);
  await glovebox(tab); assert.equal((await at(tab)).home, true, 'the glovebox, with nothing behind the link'); await tab.close(); await page.bringToFront();
}

// A slip off the edge of the screen: still in the car, and still at its address, so a reload is the same trip.
await start(); await slip(); await page.goBack(); await wait(150); assert.deepEqual(await at(page), { home: false, id: 'barlow-1', phase: 'drive', hash: '#barlow-1', sheet: false });
await page.reload(); await page.waitForFunction(() => window.barn); assert.equal((await at(page)).id, 'barlow-1', 'a reload after a slip'); await page.goBack(); await wait(150); assert.equal((await at(page)).home, true, 'and one Back from there is home');
// But the menu's own way out isn't a slip, however soon after one.
await start(); await slip(); await glovebox(page); assert.equal((await at(page)).home, true, 'out by the menu, a moment after a slip');
await start(); await slip(); await page.tap('#menu'); await page.locator('#page .list button').first().tap(); await wait(150); assert.deepEqual(await at(page), { home: false, id: 'barlow-1', phase: 'drive', hash: '#barlow-1', sheet: false }, 'the menu closes'); await wait(1000); await page.goBack(); await wait(150); assert.equal((await at(page)).home, true);
// A right click on the map whose release never comes, and a drag let go outside the window, don't hold anybody in the car.
for (const [button, buttons] of [['right', 2], ['left', 1]]) {
  await start(); await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 200, y: 480, button, buttons, clickCount: 1 }); if (button === 'left') await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 200, y: 200, buttons: 0 });
  await page.goBack(); await wait(150); assert.equal((await at(page)).home, true, `Back after a ${button} button that never came up`); await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 200, y: 480, button, buttons: 0, clickCount: 1 });
}

// Forward onto a menu that's been closed is only the trip under it, and the menu still goes to the glovebox the first time.
await start(); await page.tap('#menu'); await page.goBack(); await wait(150); assert.equal((await at(page)).sheet, false); await page.goForward(); await wait(250); assert.deepEqual(await at(page), { home: false, id: 'barlow-1', phase: 'drive', hash: '#barlow-1', sheet: false });
await glovebox(page); assert.equal((await at(page)).home, true, 'the glovebox, after Forward onto a closed menu');
// Forward to it from the glovebox gets back into the car; then Back is home.
await page.goForward(); await wait(150); await page.goForward(); await wait(250); assert.equal((await at(page)).id, 'barlow-1'); await page.goBack(); await wait(150); assert.equal((await at(page)).home, true);
// A reload with the menu open: the menu's gone, and one Back is home.
await start(); await page.tap('#menu'); await page.reload(); await page.waitForFunction(() => window.barn); await wait(250); assert.deepEqual(await at(page), { home: false, id: 'barlow-1', phase: 'plan', hash: '#barlow-1', sheet: false }); await page.goBack(); await wait(150); assert.equal((await at(page)).home, true, 'one Back, after a reload with the menu open');
// An address typed in with How it works open: it opens the trip.
await load(); await page.tap('#how'); await page.evaluate(() => { location.hash = '#barlow-2'; }); await wait(200); assert.deepEqual(await at(page), { home: false, id: 'barlow-2', phase: 'plan', hash: '#barlow-2', sheet: false }); await glovebox(page); assert.equal((await at(page)).home, true);

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
