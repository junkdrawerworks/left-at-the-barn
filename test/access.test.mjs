// Everybody can play it: taking your time, by keyboard, by ear, and leaning in to read the small print:  node test/access.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, problems, done, driveOn, settled } from './site.mjs';

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const having = kept => ({ extra: `localStorage.getItem('left-at-the-barn.v1') ?? localStorage.setItem('left-at-the-barn.v1', ${JSON.stringify(JSON.stringify({ drove: 3, ...kept }))})` }); // somebody who's driven before, unless it says so
const said = page => page.evaluate(() => { const b = document.getElementById('bubble'); return b.hidden || b.classList.contains('tucked') ? '' : b.textContent; }), tag = page => page.evaluate(() => !document.getElementById('chip').hidden);
const tick = (page, secs) => page.evaluate(secs => { barn.car.inside.stop(); for (let i = 0; i < secs * 30; i++) barn.car.tick(1 / 30); }, secs);

// ---- Taking your time ----
{ // Asking takes two taps, and there's time to read what the first one says. With No hurry on there's as long as you like, till you press something else.
  const page = await open('#barlow-1', { ...PHONE, ...having(), at: '2027-01-05T10:00:00' }), ask = () => page.innerText('#ask'); await page.tap('#go'); await driveOn(page, 3, false);
  await page.tap('#ask'); assert.match(await said(page), /six minutes.*Press again if you mean it\.$/i); await page.clock.fastForward(6000); assert.equal(await ask(), 'Sure? 6 min'); await page.tap('#ask'); await driveOn(page, 5, false); assert.equal(await page.evaluate(() => barn.car.inside.trip.asks), 1, 'pressed again six seconds on, they ask');
  await page.tap('#ask'); await page.clock.fastForward(8500); assert.equal(await ask(), 'Ask', 'and left alone it’s forgotten');
  for (const other of ['[data-pace=easy]', '#trip', '[data-way=left]', '#over', '[data-tool=pencil]', '#menu']) { await page.evaluate(() => { barn.kept.relaxed = true; barn.car.again(); }); await page.tap('#go'); await page.tap('#ask'); await page.clock.fastForward(60000); assert.equal(await ask(), 'Sure? 6 min', 'a minute on'); await page.tap(other); assert.equal(await ask(), 'Ask', `then ${other}`); if (other === '#menu') await page.keyboard.press('Escape'); }
  await page.context().close();
}
{ // Stopped, with No hurry on, whoever's awake in the back lets you read the map, and what's said stays up twice as long
  const quiet = async relaxed => {
    const page = await open('#percolator-2', { ...PHONE, ...having({ relaxed }) }); await page.tap('#go'); const out = await page.evaluate(() => {
      const { car } = barn, t = car.inside.trip, b = document.getElementById('bubble'), heard = secs => { const seen = []; for (let i = 0; i < 30 * secs; i++) { car.tick(1 / 30); const text = b.hidden ? '' : b.textContent; if (text && text !== seen.at(-1)) seen.push(text); } return seen.length; };
      car.inside.stop(); for (let i = 0; i < 60; i++) car.tick(1 / 30); car.inside.say('Eighteen letters, OK'); let secs = 0; while (!b.hidden) { car.tick(1 / 30); secs += 1 / 30; } car.over(); t.lose(200); heard(4); while (!b.hidden) car.tick(1 / 30); const parked = heard(300); car.over(); return { secs: +secs.toFixed(1), parked, off: heard(12) };
    }); await page.context().close(); return out;
  };
  const now = await quiet(true), hurried = await quiet(false); assert.deepEqual([now.parked, hurried.parked > 15], [0, true], 'five minutes parked'); assert.ok(now.off > 0, 'and they’re heard again on the way'); assert.ok(Math.abs(now.secs - hurried.secs * 2) < 0.2, `${now.secs} and ${hurried.secs} seconds`);
}
{ // Asked which way, that's still up by the mirror whatever else is said, till it's answered
  const page = await open('#barlow-1', { ...PHONE, ...having() }); await page.tap('#go'); await page.evaluate(() => { const { car } = barn, t = car.inside.trip; car.inside.stop(); while (!t.asked) car.tick(1 / 30); }); assert.match(await said(page), /\w/); assert.equal(await tag(page), false, 'the question’s up');
  await page.evaluate(() => { const t = barn.car.inside.trip; t.lose(t.nap - 38); }); await tick(page, 0.1); assert.match(await said(page), /baby|Little noises/); assert.equal(await tag(page), true, 'and still there while the baby stirs'); await page.evaluate(() => { while (!document.getElementById('bubble').hidden) barn.car.tick(1 / 30); }); assert.equal(await tag(page), true, 'and after');
  await page.evaluate(() => { const t = barn.car.inside.trip; t.due = t.clock - 5; }); await tick(page, 0.1); assert.match(await said(page), /late now|time gone/); assert.equal(await tag(page), true); await page.tap('#ask'); assert.equal(await tag(page), true); await page.tap('[data-way=left]'); assert.equal(await tag(page), false, 'answered'); await tick(page, 0.1); assert.equal(await tag(page), false);
  // And the last thing the driver said is in the menu, in case it went by too fast.
  const last = await page.evaluate(() => { barn.car.inside.say('Woof.', { back: true }); return barn.car.lastSaid(); }); assert.match(last, /\w/); assert.notEqual(last, 'Woof.'); await page.tap('#menu'); assert.ok((await page.locator('#page .said').innerText()).endsWith(last)); await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  await page.evaluate(() => barn.car.again()); await page.tap('#menu'); assert.equal(await page.locator('#page .said').count(), 0, 'nothing yet'); await page.context().close();
}
{ // The first time there's ever a honk, it's mentioned that there needn't be
  const page = await open('#barlow-1', { ...PHONE, ...having() }), honk = () => page.evaluate(() => { const { car } = barn, t = car.inside.trip; car.setOff(); car.inside.stop(); const seen = new Set(), b = document.getElementById('bubble'); while (!t.call) { car.tick(1 / 30); if (!b.hidden) seen.add(b.textContent); } return [...seen].join(' / '); }), tip = /There’s No hurry in the menu, if you’d like longer\./;
  assert.match(await honk(), tip); await page.evaluate(() => barn.car.again()); assert.doesNotMatch(await honk(), tip); await page.reload(); await page.waitForFunction(() => window.barn); assert.doesNotMatch(await honk(), tip, 'nor another day'); await page.context().close();
}

// ---- How it works says what there is ----
{ // On the smallest phone: the miles, No hurry, with its switch, and a way out at the bottom
  const page = await open('', { ...PHONE, viewport: { width: 320, height: 568 }, ...having() }); await page.tap('#how'); const text = await page.innerText('#page'); assert.match(text, /The miles.*Tap them to count from here/); assert.match(text, /No hurry\s+While you’re stopped the clock waits and nobody honks/); assert.doesNotMatch(text, /keyboard/);
  await page.getByLabel('No hurry').tap(); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('left-at-the-barn.v1')).relaxed), true); await page.evaluate(() => { const p = document.getElementById('page'); p.scrollTop = p.scrollHeight; }); const b = await page.getByText('Close', { exact: true }).boundingBox(); assert.ok(b.y > 0 && b.y + b.height <= 568 - 16, `Close is at ${b.y}`); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(150); assert.equal(await page.isVisible('#sheet'), false);
  await page.tap('.map .next'); assert.equal(await page.evaluate(() => barn.car.inside.trip.relaxed), true, 'before a trip’s even begun'); await page.context().close();
}
{ // With a keyboard, the keys too, and every one of them does what it says
  const page = await open('', { viewport: { width: 1280, height: 800 }, ...having() }); await page.click('#how'); assert.match(await page.innerText('#page'), /arrows call the turns, 1, 2 and 3 set the pace, Space pulls over and U turns round\. R turns the map, P is the pencil, K is the key to the map and Esc is the menu/); await page.keyboard.press('Escape');
  await page.click('.map .next'); await page.click('#go'); await driveOn(page, 3, false); const now = () => page.evaluate(() => { const { map, trip: t } = barn.car.inside; return [t.call, t.pace, t.state, t.uturns, (map.going ?? map.view).rot, map.mode, document.getElementById('sheet-title')?.isConnected && !document.getElementById('sheet').hidden ? document.getElementById('sheet-title').textContent : '']; });
  const does = async (key, i, want) => { await page.keyboard.press(key); assert.equal((await now())[i], want, `${key} does as it says`); }; await does('ArrowLeft', 0, 'left'); await does('ArrowUp', 0, 'straight'); await does('ArrowRight', 0, 'right'); await does('1', 1, 'easy'); await does('2', 1, 'cruise'); await does('3', 1, 'step'); await does(' ', 2, 'over'); await does('u', 3, 1); await does('r', 4, 90); await does('p', 5, 'pencil'); await does('k', 6, 'On the map'); await page.keyboard.press('Escape'); await page.waitForTimeout(100); await does('Escape', 6, 'You have the rings'); await page.context().close();
}

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
