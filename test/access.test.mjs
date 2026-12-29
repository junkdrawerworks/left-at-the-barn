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

// ---- By keyboard, you never lose your place ----
{
  const page = await open('', { viewport: { width: 1280, height: 800 }, ...having() }), press = async key => { await page.keyboard.press(key); await page.waitForTimeout(120); }, on = () => page.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(); return a === document.body ? 'nothing' : r.bottom < 0 || r.top > innerHeight ? 'something off the screen' : a.id || Object.values(a.dataset)[0] || a.className || a.textContent; }), home = () => page.waitForFunction(() => !document.getElementById('home').hidden);
  // Home again, it's on the trip you've left, or today's.
  for (const [id, leave] of [['barlow-2', 'Back'], ['vesper-3', 'the menu'], ['any-1', 'Back'], ['today', 'the menu']]) {
    await page.focus(id === 'today' ? '#today' : `[data-id=${id}]`); await press('Enter'); await page.waitForFunction(() => document.activeElement.id === 'go'); if (leave === 'Back') await page.goBack(); else { await press('Escape'); await page.focus('#page .list button:last-child'); await press('Enter'); } await home(); await page.waitForTimeout(150); assert.equal(await on(), id, `home from ${id} by ${leave}`);
  }
  await page.focus('[data-id=barlow-1]'); await press('Enter'); await page.evaluate(() => barn.go('vesper-4', true)); await page.goBack(); await home(); await page.waitForTimeout(150); assert.equal(await on(), 'vesper-4', 'having gone on to others');
  // What's for reading opens at its top, and Tab goes round it.
  await page.focus('#how'); await press('Enter'); assert.equal(await on(), 'sheet-title'); await press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.type), 'checkbox'); await press('Shift+Tab'); assert.equal(await on(), 'Close'); await press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.type), 'checkbox'); await press('Escape'); assert.equal(await on(), 'how');
  await page.focus('[data-id=barlow-1]'); await press('Enter'); await settled(page); await press('k'); assert.equal(await on(), 'sheet-title'); await press('Escape'); assert.equal(await on(), 'go'); await press('Enter'); await settled(page);
  // Turning round greys out its own button for a moment, and rubbing out the last line takes its button away.
  await driveOn(page, 4, false); await page.focus('#round'); await press('Enter'); assert.deepEqual(await page.evaluate(() => [barn.car.inside.trip.uturns, document.getElementById('round').getAttribute('aria-disabled')]), [1, 'true']); assert.equal(await on(), 'round');
  await press('p'); const map = await page.locator('#map').boundingBox(); await page.mouse.move(map.x + 90, map.y + 90); await page.mouse.down(); await page.mouse.move(map.x + 190, map.y + 120, { steps: 5 }); await page.mouse.up(); await page.focus('[data-tool=rub]'); await press('Enter'); assert.equal(await page.evaluate(() => barn.car.inside.map.copy.strokes.length), 0); assert.equal(await on(), 'pencil');
  // And so does being shown a good way: it's on what's come up instead.
  await driveOn(page, 300); assert.equal(await on(), 'end-title'); await settled(page); await press('Tab'); assert.equal(await on(), 'best'); await press('Enter'); assert.equal(await on(), 'key'); assert.match(await page.evaluate(() => document.activeElement.textContent), /A good way/); await press('Tab'); assert.equal(await on(), 'map'); await page.context().close();
}

// ---- You can see where you are, and what's pressed ----
{ // In the car the ring's cream with a dark line either side. On paper it's blue.
  const page = await open('#barlow-1', { viewport: { width: 390, height: 844 }, ...having() }), ring = sel => page.evaluate(sel => { const e = document.querySelector(sel); e.focus(); const s = getComputedStyle(e); return [e.matches(':focus-visible') && s.outlineStyle, s.outlineColor, /rgb\(23, 20, 18\) 0px 0px 0px 6\.5px/.test(s.boxShadow)]; }, sel), cream = ['solid', 'rgb(255, 248, 226)', true], blue = ['solid', 'rgb(31, 111, 209)', false];
  await page.keyboard.press('Shift'); for (const s of ['#menu', '#sound', '#go', '[data-tool=turn]', '[data-tool=key]']) assert.deepEqual(await ring(s), cream, s); assert.deepEqual(await ring('#fold'), blue);
  await page.focus('#map'); assert.equal(await page.isVisible('#aim'), true); assert.match(await page.evaluate(() => getComputedStyle(document.getElementById('aim')).boxShadow), /rgb\(23, 20, 18\).*rgb\(255, 248, 226\).*rgb\(23, 20, 18\)/); await page.focus('#go'); assert.equal(await page.isVisible('#aim'), false);
  await settled(page); await page.keyboard.press('Enter'); await settled(page); await page.evaluate(() => { barn.car.call('right'); barn.car.over(); }); for (const s of ['#trip', '[data-way=left]', '[data-way=right]', '[data-pace=easy]', '[data-pace=cruise]', '#over', '#round', '#ask']) assert.deepEqual((await ring(s)).slice(0, s.includes('pace') ? 2 : 3), s.includes('pace') ? cream.slice(0, 2) : cream, s);
  await page.evaluate(() => barn.car.over()); await driveOn(page, 300); assert.deepEqual(await ring('#best'), blue); assert.deepEqual(await ring('#after .big'), cream); await page.context().close();
}
{ // In high contrast a button that's pressed looks it, and every button has an edge
  const page = await open('#barlow-1', { viewport: { width: 390, height: 844 }, forcedColors: 'active', ...having() }); await page.click('#go'); await settled(page); await page.evaluate(() => { barn.car.call('right'); barn.car.over(); barn.car.ask(); });
  const look = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#calls button, #gears button')].map(b => { const s = getComputedStyle(b); return [b.dataset.way ?? b.dataset.pace ?? b.id, [s.backgroundColor, s.color, s.borderTopWidth]]; })));
  for (const [on, off] of [['right', 'left'], ['cruise', 'easy'], ['over', 'left'], ['ask', 'left']]) { assert.notEqual(look[on][0], look[off][0], `${on} and ${off}`); assert.notEqual(look[on][0], look[on][1]); } for (const [k, v] of Object.entries(look)) assert.equal(v[2], '1px', k); await page.context().close();
}

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
