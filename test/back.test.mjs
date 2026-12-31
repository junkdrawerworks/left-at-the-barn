// Back, Forward, links and the address, in every order somebody might use them:  node test/back.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { base, page, ctx, problems, cdp, done, driveOn } from './site.mjs';

const at = on => on.evaluate(() => ({ home: !document.getElementById('home').hidden, id: barn.car.inside.built?.id ?? null, phase: barn.car.inside.built ? barn.car.inside.phase : null, hash: location.hash, sheet: !document.getElementById('sheet').hidden }));
const wait = ms => page.waitForTimeout(ms);
const load = async (hash = '') => { await page.goto('about:blank'); await page.goto(base + hash); await page.waitForFunction(() => window.barn); };
const glovebox = async on => { await on.tap('#menu'); await on.locator('#page .list button').last().tap(); await on.waitForTimeout(700); }; // Menu, Back to the glovebox
const slip = async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 6, y: 500 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); }; // the phone takes a finger off the map
const start = async () => { await load(); await page.locator('.map button').first().tap(); await page.tap('#go'); };

const HOME = { home: true, id: null, phase: null, hash: '', sheet: false }, ON = { home: false, id: 'barlow-1', phase: 'drive', hash: '#barlow-1', sheet: false }, MENU = { ...ON, sheet: true }, NOTE = { ...ON, phase: 'plan' };
const again = async () => { await page.reload(); await page.waitForFunction(() => window.barn); await wait(250); };
const go = async (which, want, what) => { await (which === 'Back' ? page.goBack() : page.goForward()); await wait(200); assert.deepEqual(await at(page), want, what); }, ticks = () => page.evaluate(async () => { const t = barn.car.inside.trip, was = t.t; await new Promise(r => setTimeout(r, 200)); return t.t > was; }), menu = n => page.locator('#page .list button').nth(n).tap();

// From the glovebox, one Back from the note is home again. Once they're driving, the first only opens the menu, with the car stopped, and it's the next that's home. One more is off the site.
await load(); await page.locator('.map button').first().tap(); await page.waitForFunction(() => barn.car.inCar()); await go('Back', HOME, 'from the note'); await start(); assert.equal(await ticks(), true); await go('Back', MENU, 'one stray Back'); assert.equal(await page.textContent('#page .list button'), 'Drive on'); assert.equal(await ticks(), false); await go('Back', HOME, 'and another');
await page.goBack(); assert.equal(page.url(), 'about:blank');
await start(); await glovebox(page); assert.equal((await at(page)).home, true); await page.goBack(); assert.equal(page.url(), 'about:blank', 'and the menu leaves nothing extra behind');
// Drive on, and it's as if it had never happened: the same again next time, however many times. Nor does it matter how the menu's put away.
await start(); for (const on of [() => menu(0), () => page.keyboard.press('Escape'), () => page.goForward(), () => page.touchscreen.tap(195, 12)]) { await go('Back', MENU); await on(); await wait(200); assert.deepEqual(await at(page), ON); assert.equal(await ticks(), true); }
// A menu that was opened by hand is put away by Back, as it always was, and then there's still one to go.
await page.tap('#menu'); await go('Back', ON, 'the menu, put away'); await go('Back', MENU); await go('Back', HOME);
// From the menu that Back opened: How it works comes back to it, and Got it drives on. Starting again and the glovebox are still one Back from home, and from the site.
await start(); await go('Back', MENU); await menu(2); assert.match(await page.innerText('#page'), /How it works/); await go('Back', MENU, 'from How it works'); assert.equal(await page.textContent('#page .list button'), 'Drive on'); await menu(2); await page.getByText('Got it').tap(); await wait(200); assert.deepEqual(await at(page), ON); await go('Back', MENU); await go('Back', HOME);
for (const by of ['Back', 'hand']) {
  const up = async () => { if (by === 'Back') await go('Back', MENU); else await page.tap('#menu'); };
  await start(); await up(); await menu(1); await wait(300); assert.deepEqual(await at(page), NOTE, by); await go('Back', HOME, `started again, by ${by}`); await page.goBack(); assert.equal(page.url(), 'about:blank');
  await start(); await up(); await menu(4); await wait(300); assert.deepEqual(await at(page), HOME, by); await page.goBack(); assert.equal(page.url(), 'about:blank', by);
}
// Once they're there it's one Back again, from the look round and from the card, and from the next trip.
for (const secs of [0.3, 3]) { await start(); await driveOn(page, 300); if (secs > 1) await wait(300); await go('Back', HOME, 'there'); }
// However near it was: with the last of the road to go they put the menu away, and they're there before its own Back has landed.
await start(); for (let i = 0; i < 600 && !await page.evaluate(() => { const { trip } = barn.car.inside; return trip.node === trip.to && trip.left < 40; }); i++) await driveOn(page, 0.5); assert.equal((await at(page)).phase, 'drive'); await page.tap('#menu'); await wait(200);
await page.evaluate(() => { document.querySelector('#page .list button').click(); for (let i = 0; i < 600 && barn.car.inside.phase === 'drive'; i++) barn.car.tick(1 / 30); }); await wait(300); { const { home, phase, sheet } = await at(page); assert.deepEqual([home, /there|end/.test(phase), sheet], [false, true, false], 'there, just after the menu'); } await go('Back', HOME);
await start(); await driveOn(page, 300); await wait(500); await page.tap('#after .big'); await wait(150); assert.equal((await at(page)).id, 'barlow-2'); await go('Back', HOME, 'from the next trip'); await page.goBack(); assert.equal(page.url(), 'about:blank');

// A link, opened with a page behind it: the first Back is the menu, and the next is the page.
await load('#barlow-1'); await page.tap('#go'); await go('Back', MENU, 'on a link'); await page.goBack(); assert.equal(page.url(), 'about:blank');
// Finish it, go on to the next trip, and the menu still goes to the glovebox and not off the site.
await load('#barlow-1'); await page.tap('#go'); await driveOn(page, 300); await wait(150); await page.tap('#after .big'); await wait(100); assert.equal((await at(page)).id, 'barlow-2');
await glovebox(page); assert.deepEqual(await at(page), HOME, 'the glovebox, from a link');
await page.tap('.map .next'); await go('Back', HOME, 'and Back works from there');
await load('#barlow-1'); await page.tap('#go'); await glovebox(page); assert.deepEqual(await at(page), HOME, 'and from halfway');
// The same link in a new tab with nothing behind it, as a chat opens one.
{
  const [tab] = await Promise.all([ctx.waitForEvent('page'), page.evaluate(u => { window.open(u, '_blank', 'noopener'); }, base + '#barlow-1')]);
  tab.on('pageerror', e => problems.push(e.message)); await tab.waitForFunction(() => window.barn); await tab.bringToFront(); assert.equal(await tab.evaluate(() => history.length), 1);
  await tab.tap('#go'); await driveOn(tab, 300); await tab.waitForTimeout(150); await tab.tap('#after .big'); await tab.waitForTimeout(100); assert.equal((await at(tab)).id, 'barlow-2'); assert.equal(await tab.evaluate(() => history.state.first), true, 'and there’s still nothing behind it');
  await glovebox(tab); assert.equal((await at(tab)).home, true, 'the glovebox, with nothing behind the link'); await tab.close(); await page.bringToFront();
}

// A slip off the edge of the screen: still in the car and still going, and at its address, so a reload is the same trip.
await start(); await slip(); await go('Back', ON, 'a slip');
await again(); assert.deepEqual(await at(page), MENU, 'a reload after a slip'); await go('Back', HOME, 'and one Back from there is home');
// But the menu's own way out isn't a slip, however soon after one.
await start(); await slip(); await glovebox(page); assert.equal((await at(page)).home, true, 'out by the menu, a moment after a slip');
await start(); await slip(); await page.tap('#menu'); await menu(0); await wait(150); assert.deepEqual(await at(page), ON, 'the menu closes'); await wait(1000); await go('Back', MENU); await go('Back', HOME);
// A right click on the map whose release never comes, and a drag let go outside the window, don't hold anybody in the car.
for (const [button, buttons] of [['right', 2], ['left', 1]]) {
  await start(); await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 200, y: 480, button, buttons, clickCount: 1 }); if (button === 'left') await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 200, y: 200, buttons: 0 });
  await go('Back', MENU, `Back after a ${button} button that never came up`); await go('Back', HOME); await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 200, y: 480, button, buttons: 0, clickCount: 1 });
}

// Forward onto a menu that's been closed is only the trip under it, and the menu still goes to the glovebox the first time.
await start(); await page.tap('#menu'); await go('Back', ON); await go('Forward', ON); await glovebox(page); assert.equal((await at(page)).home, true, 'the glovebox, after Forward onto a closed menu');
// Forward from the glovebox gets back into the car, at the note. The drive's over, so Forward onto that is the note as well, and then Back is home.
await go('Forward', NOTE); await go('Forward', NOTE); await go('Back', HOME);
await start(); await driveOn(page, 300); await wait(500); await page.tap('#after .big'); await wait(150); await page.goForward(); await wait(300); assert.equal((await at(page)).id, 'barlow-2', 'nor is it the trip before'); await go('Back', HOME);
// A reload at the note is the note, and at the card it's the note. On the way, the drive's still there and it's stopped, whether or not there was a menu open and whoever opened it: Drive on and it's as it was, or one Back is home.
await load(); await page.locator('.map button').first().tap(); await page.waitForFunction(() => barn.car.inCar()); await again(); assert.deepEqual(await at(page), NOTE); await go('Back', HOME);
await start(); await driveOn(page, 300); await wait(300); await again(); assert.deepEqual(await at(page), NOTE); await go('Back', HOME);
for (const up of [async () => {}, () => page.tap('#menu'), () => page.goBack(), async () => { await page.goBack(); await wait(100); await menu(2); }]) {
  await start(); await up(); await wait(100); await again(); assert.deepEqual(await at(page), MENU); assert.equal(await page.textContent('#page .list button'), 'Drive on'); assert.equal(await ticks(), false); await go('Back', HOME, 'one Back, after a reload'); await page.goBack(); assert.equal(page.url(), 'about:blank');
  await start(); await up(); await wait(100); await again(); await menu(0); await wait(100); assert.deepEqual(await at(page), ON); assert.equal(await ticks(), true); await go('Back', MENU); await go('Back', HOME); await go('Forward', NOTE, 'it went when they left');
}
// On a link as well, and somebody who goes off to another page and comes back is where they were.
await load('#barlow-1'); await page.tap('#go'); await again(); assert.deepEqual(await at(page), MENU); await page.goBack(); assert.equal(page.url(), 'about:blank'); await page.goForward(); await page.waitForFunction(() => window.barn); await wait(250); assert.deepEqual(await at(page), MENU, 'back from another page'); await menu(4); await wait(300); assert.deepEqual(await at(page), HOME);
// An address typed in with How it works open: it opens the trip. So does one typed in on the road, and Back from that is the note of the one they were on.
await load(); await page.tap('#how'); await page.evaluate(() => { location.hash = '#barlow-2'; }); await wait(200); assert.deepEqual(await at(page), { ...NOTE, id: 'barlow-2', hash: '#barlow-2' }); await glovebox(page); assert.equal((await at(page)).home, true);
await start(); await page.evaluate(() => { location.hash = '#barlow-2'; }); await wait(200); assert.equal((await at(page)).id, 'barlow-2'); await page.tap('#go'); await go('Back', { ...MENU, id: 'barlow-2', hash: '#barlow-2' }); await go('Back', NOTE); await go('Back', HOME);

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
