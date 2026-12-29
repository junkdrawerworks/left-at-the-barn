// The stamps are kept: with two tabs open, after the Back button, and where nothing can be kept, it says so:  node test/stamps.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { base, open, problems, done, driveOn } from './site.mjs';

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
assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems along the way');
await done();
