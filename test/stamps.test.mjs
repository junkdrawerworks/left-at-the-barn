// The stamps are kept: with two tabs open, after the Back button, and where nothing can be kept, it says so:  node test/stamps.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { base, open, problems, done, driveOn, settled } from './site.mjs';

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true }, KEY = 'left-at-the-barn.v1';
const drive = async (page, id, mask) => { await page.evaluate(id => barn.go(id), id); await page.tap('#go'); await page.evaluate(m => { const t = barn.car.inside.trip; t.woke = m & 2 ? 0 : 1; t.uturns = m & 4 ? 0 : 1; }, mask); await driveOn(page, 400); assert.equal(await page.evaluate(() => barn.car.inside.phase), 'end'); await page.goBack(); await page.waitForFunction(() => !document.getElementById('home').hidden); }; // and home again
const stored = page => page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); return { done: s.done, drove: s.drove }; }, KEY);
const shown = page => page.evaluate(() => [...document.querySelectorAll('.map button')].slice(0, 3).map(b => b.querySelectorAll('.has').length)), next = page => page.locator('.map .next span').first().innerText();

{ // Two tabs, taking turns
  const a = await open('', PHONE), b = await a.context().newPage(); await b.goto(base); await b.waitForFunction(() => window.barn);
  await b.evaluate(() => { document.querySelectorAll('.map button')[2].focus({ preventScroll: true }); });
  await drive(a, 'barlow-1', 3); assert.ok(await b.waitForFunction(() => document.querySelectorAll('.map .has').length === 2, null, { timeout: 3000 }).then(() => true, () => false), 'the other tab’s glovebox shows it'); assert.match(await next(b), /The yard sale/); assert.equal(await b.evaluate(() => [...document.querySelectorAll('.map button')].indexOf(document.activeElement)), 2, 'and nobody loses their place');
  await drive(b, 'barlow-1', 5); await drive(b, 'barlow-2', 1); await drive(a, 'barlow-3', 7); assert.deepEqual((await stored(a)).done, { 'barlow-1': 7, 'barlow-2': 1, 'barlow-3': 7 }, 'the stamps from both'); assert.equal((await stored(a)).drove, 4);
  // And if it was never told: a phone may stop a tab in the background, and it finds out when it next has something to keep.
  await a.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.done['barlow-1'] = 0; s.done['barlow-2'] = 6; s.done['ridge-1'] = 5; s.days['2026-12-30'] = 3; s.drove = 9; localStorage.setItem(k, JSON.stringify(s)); }, KEY);
  await drive(a, 'barlow-3', 1); assert.deepEqual(await stored(a), { done: { 'barlow-1': 7, 'barlow-2': 7, 'barlow-3': 7, 'ridge-1': 5 }, drove: 10 }); assert.equal(await a.evaluate(k => JSON.parse(localStorage.getItem(k)).days['2026-12-30'], KEY), 3);
  assert.deepEqual(await shown(a), [3, 3, 3]);
  // Put by for the Back button, a page wakes up as it was, and has to look.
  await a.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.done['vesper-4'] = 7; localStorage.setItem(k, JSON.stringify(s)); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); }, KEY); assert.equal(await a.locator('.map button').last().locator('.has').count(), 3);
  assert.equal(await a.isVisible('#unkept'), false); await a.context().close();
}
{ // A browser that won't keep anything still plays, counts the stamps while it's open, and says they'll go
  const page = await open('', { ...PHONE, extra: () => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (...a) { if (!window.allowed) throw new DOMException('full', 'QuotaExceededError'); return set.apply(this, a); }; } });
  assert.equal(await page.isVisible('#unkept'), false, 'nothing to say yet'); await drive(page, 'barlow-1', 7); assert.deepEqual(await shown(page), [3, 0, 0]); assert.equal(await page.innerText('#unkept'), 'This browser isn’t keeping your stamps, so they’ll go when you close the page.');
  await page.evaluate(() => { window.allowed = true; }); await drive(page, 'barlow-2', 7); assert.equal(await page.isVisible('#unkept'), false, 'kept after all'); assert.deepEqual((await stored(page)).done, { 'barlow-1': 7, 'barlow-2': 7 }); await page.context().close();
}
{ // The moment they pull up it's kept, and once, though there's a look round before the card comes up: however that's cut short, and whatever's pressed
  const page = await open('', PHONE), up = () => page.evaluate(() => { const { car } = barn, I = car.inside, t = I.trip, { path } = I.built.par; I.stop(); for (let k = 0; k < 9000 && I.phase === 'drive'; k++) { if (t.ready && !t.call && t.node !== t.to) { const o = t.ways(), w = Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1]); if (w) car.call(w); } car.tick(1 / 30); } car.tick(0.4); I.draw(); return I.phase; });
  const phase = () => page.evaluate(() => barn.car.inside.phase), home = () => page.waitForFunction(() => !document.getElementById('home').hidden), menu = async what => { await page.tap('#menu'); await page.tap(`#page >> text=${what}`); };
  const ways = {
    'barlow-1': ['Back', async () => { await page.goBack(); await home(); }],
    'barlow-2': ['a reload', async () => { await page.reload(); await page.waitForFunction(() => window.barn && barn.car.inside.phase === 'plan'); await page.goBack(); await home(); }],
    'barlow-3': ['the glovebox, by the menu', async () => { await menu('Back to the glovebox'); await home(); }],
    'barlow-4': ['starting again, by the menu', async () => { await menu('Start this trip again'); await page.waitForFunction(() => barn.car.inside.phase === 'plan'); assert.equal(await page.isVisible('#go'), true); await page.goBack(); await home(); }],
    'lakes-1': ['the menu and back', async () => { await page.tap('#menu'); await page.evaluate(() => barn.car.inside.stop()); assert.equal(await phase(), 'there'); await page.tap('#page >> text=Back to the car'); await page.evaluate(() => barn.car.tick(2)); assert.equal(await phase(), 'end'); await page.goBack(); await home(); }],
    'lakes-2': ['a tap on the glass', async () => { await page.tap('#view', { position: { x: 60, y: 150 } }); assert.equal(await phase(), 'end'); assert.equal(await page.evaluate(() => document.activeElement.id), 'end-title'); await page.goBack(); await home(); }],
    'lakes-3': ['a key', async () => { await page.keyboard.press('ArrowLeft'); assert.equal(await phase(), 'end'); await page.waitForTimeout(500); await page.goBack(); await home(); }],
    'lakes-4': ['another trip straight after', async () => { await page.evaluate(() => { location.hash = '#ridge-1'; }); await page.waitForFunction(() => barn.car.inside.built?.id === 'ridge-1' && barn.car.inside.phase === 'plan'); await page.evaluate(() => { location.hash = ''; }); await home(); }],
    'ridge-1': ['putting the phone away', async () => { await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); assert.equal(await phase(), 'there'); await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); assert.equal(await page.isVisible('#sheet'), false); await page.goBack(); await home(); }],
  };
  let n = 0; const all = {};
  for (const [id, [how, go]] of Object.entries(ways)) {
    await page.evaluate(id => barn.go(id), id); await page.tap('#go'); assert.equal(await up(), 'there', how); all[id] = 7; assert.deepEqual(await stored(page), { done: all, drove: ++n }, `${how}: kept as they pull up`); assert.equal(await page.isVisible('#end'), false);
    await page.keyboard.up('ArrowLeft'); await go(); assert.deepEqual(await stored(page), { done: all, drove: n }, `${how}: and only once`); assert.equal(await page.locator(`.map [data-id="${id}"] .has`).count(), 3, how);
  }
  // What it had before is still told from what's been earned just now, though it's all been saved by then
  await page.evaluate(() => barn.go('ridge-2')); await page.tap('#go'); await page.evaluate(() => { barn.car.inside.trip.uturns = 1; }); await up(); await page.evaluate(() => barn.car.card()); await settled(page); await page.getByRole('button', { name: 'Again' }).tap(); await page.tap('#go'); await page.evaluate(() => { barn.car.inside.trip.woke = 1; }); await up(); await page.evaluate(() => barn.car.card());
  assert.deepEqual(await page.evaluate(() => [document.getElementById('end-title').textContent, ...[...document.querySelectorAll('#end .book > div')].map(d => d.className)]), ['That’s all three now.', 'has', 'before', 'has']); assert.deepEqual((await stored(page)).done['ridge-2'], 7);
  // Pressed as they pull up and let go on the card, or tapped twice, it isn't one of the card's buttons that's pressed
  await page.waitForTimeout(500); await page.evaluate(() => barn.go('ridge-3')); await page.tap('#go'); await up(); const spot = await page.locator('[data-way=left]').boundingBox(), at = [spot.x + spot.width / 2, spot.y + spot.height / 2]; await page.touchscreen.tap(...at); assert.equal(await phase(), 'there'); await page.evaluate(() => barn.car.card()); await page.touchscreen.tap(...at); assert.deepEqual(await page.evaluate(() => [barn.car.inside.built.id, barn.car.inside.phase]), ['ridge-3', 'end']);
  await page.context().close();
}
{ // Next trip on the card is the one the glovebox has marked Next, and never the one they've just driven
  const all = Object.fromEntries(['barlow', 'lakes', 'ridge', 'pickett', 'percolator', 'vesper'].flatMap(m => [1, 2, 3, 4].map(i => [`${m}-${i}`, 7]))), { 'vesper-4': _, ...most } = all;
  const end = async (page, id, asks = 0) => { await page.evaluate(id => barn.go(id), id); await page.tap('#go'); await page.evaluate(n => { barn.car.inside.trip.asks = n; }, asks); await driveOn(page, 400); return page.innerText('#after .big'); }, at = page => page.evaluate(() => (document.getElementById('home').hidden ? barn.car.inside.built.id : 'home'));
  const having = kept => open('', { ...PHONE, extra: `if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('${KEY}', '${JSON.stringify(kept)}'); }` });
  for (const id of ['day', 'any-0-abc']) { // today's trip, with one in the glovebox left halfway. (Any road only ever goes on to another.)
    const page = await having({ done: { 'barlow-1': 7 }, last: 'barlow-2', drove: 1 }); assert.match(await next(page), /The yard sale/); const says = await end(page, id); if (id === 'day') { assert.equal(says, 'Next trip'); await page.tap('#after .big'); assert.equal(await at(page), 'barlow-2'); } else assert.equal(says, 'Another one'); await page.context().close();
  }
  { const page = await having({ done: { 'barlow-1': 7 }, last: 'barlow-1', drove: 1 }); assert.equal(await end(page, 'day'), 'Next trip'); await page.tap('#after .big'); assert.equal(await at(page), 'barlow-2'); assert.equal(await end(page, 'barlow-2'), 'Next trip'); await page.tap('#after .big'); assert.equal(await at(page), 'barlow-3', 'and on along the glovebox'); await page.context().close(); }
  { // The last of all of them, without its three stamps: there's nothing after it but itself, and that's what Again's for
    const homes = Object.fromEntries(['barlow', 'lakes', 'ridge', 'pickett', 'percolator'].map(m => [m + '-home', 7])), page = await having({ done: { ...most, ...homes }, last: 'vesper-3', drove: 30 }); assert.equal(await end(page, 'vesper-4', 1), 'Glovebox'); await page.tap('#after .big'); await page.waitForFunction(() => !document.getElementById('home').hidden); assert.match(await next(page), /The last mile home/);
    assert.equal(await end(page, 'lakes-2'), 'Next trip', 'but after another it’s still to do'); await page.tap('#after .big'); assert.equal(await at(page), 'vesper-4'); await page.context().close();
  }
  { const page = await having({ done: most, last: 'vesper-3', drove: 30 }); assert.equal(await end(page, 'vesper-4', 1), 'Next trip'); await page.tap('#after .big'); assert.equal(await at(page), 'barlow-home', 'or there’s a drive home still to do'); await page.context().close(); }
}
{ // On a computer Share copies it, and says so for a moment, however often it's clicked
  const page = await open('#barlow-1', { viewport: { width: 1280, height: 800 }, extra: () => { window.sent = []; navigator.clipboard.writeText = async t => { sent.push(t); }; } }); await page.click('#go'); await driveOn(page, 400);
  await settled(page); const said = await page.evaluate(async () => { const b = document.querySelectorAll('#after .plain')[1], out = [b.textContent], wait = ms => new Promise(r => setTimeout(r, ms)); for (const ms of [200, 200, 1900]) { if (ms < 1000) b.click(); await wait(ms); out.push(b.textContent); } return out; });
  assert.deepEqual(said, ['Share', 'Copied', 'Copied', 'Share']);
  const sent = await page.evaluate(() => window.sent); assert.equal(sent.length, 2); assert.equal(sent[0], sent[1]); assert.match(sent[0], /#barlow-1$/); await page.context().close();
}
assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems along the way');
await done();
