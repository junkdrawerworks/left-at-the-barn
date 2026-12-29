// The trip that's new every day, and links to it from anywhere on Earth:  node test/days.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, problems, done } from './site.mjs';

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true }, LA = { ...PHONE, timezoneId: 'America/Los_Angeles' }, NO = 'There’s no trip at that address.', SOON = 'That trip isn’t out yet. Here’s today’s.';
const at = page => page.evaluate(() => ({ id: barn.car.inside.built?.id ?? null, hash: location.hash, home: !document.getElementById('home').hidden, line: document.getElementById('lost').hidden ? null : document.getElementById('lost').textContent }));
const home = line => ({ id: null, hash: '', home: true, line }), day = page => page.innerText('#today b');

// Left open past midnight, the glovebox moves on by itself, and stays where it was with the same thing picked out.
{
  const page = await open('', { ...LA, at: '2027-01-05T23:58:30-08:00', extra: () => localStorage.setItem('left-at-the-barn.v1', JSON.stringify({ days: { '2027-01-05': 7, '2027-01-06': 1 } })) });
  assert.equal(await day(page), 'Today’s trip, Tuesday'); assert.equal(await page.locator('#today .has').count(), 3);
  await page.evaluate(() => { scrollTo(0, 700); document.querySelectorAll('.map button')[9].focus({ preventScroll: true }); }); const here = () => page.evaluate(() => [Math.round(document.activeElement.getBoundingClientRect().top), document.activeElement.textContent]), was = await here(); assert.equal(await page.evaluate(() => scrollY), 700);
  await page.clock.runFor(60000); assert.equal(await day(page), 'Today’s trip, Tuesday'); await page.clock.runFor(60000); assert.equal(await day(page), 'Today’s trip, Wednesday', 'a minute into the day'); assert.equal(await page.locator('#today .has').count(), 1, 'with its own stamps'); assert.deepEqual(await here(), was);
  // Asleep all night it had no minutes to count, so it looks when it's looked at.
  for (const [what, date, name] of [['focus', '2027-01-07', 'Thursday'], ['pageshow', '2027-01-08', 'Friday'], ['visibilitychange', '2027-01-09', 'Saturday']]) { await page.clock.setSystemTime(new Date(date + 'T07:30:00-08:00')); await page.evaluate(w => { (w === 'visibilitychange' ? document : window).dispatchEvent(new Event(w)); }, what); assert.equal(await day(page), `Today’s trip, ${name}`, what); assert.deepEqual(await here(), was, what); }
  await page.tap('#today'); assert.equal((await at(page)).id, 'day-2027-01-09'); await page.clock.setSystemTime(new Date('2027-01-10T07:30:00-08:00')); await page.evaluate(() => { dispatchEvent(new Event('focus')); }); assert.equal((await at(page)).id, 'day-2027-01-09', 'a trip that’s started isn’t swapped for another');
  await page.goBack(); await page.waitForFunction(() => !document.getElementById('home').hidden); assert.equal(await day(page), 'Today’s trip, Sunday'); await page.context().close();
}
// Tuesday evening in Los Angeles. In Kiribati it's Wednesday, so a friend there has sent Wednesday's, and it opens.
{
  const page = await open('#day-2027-01-06', { ...LA, at: '2027-01-05T20:00:00-08:00' }); assert.deepEqual(await at(page), { id: 'day-2027-01-06', hash: '#day-2027-01-06', home: false, line: null });
  await page.tap('#menu'); await page.locator('#page .list button').last().tap(); await page.waitForFunction(() => !document.getElementById('home').hidden); assert.equal(await day(page), 'Today’s trip, Tuesday');
  // Typed in from here, with the glovebox scrolled down: it says why not, once, and there's nothing of it left in the address.
  const type = async h => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(150); return at(page); };
  await page.evaluate(() => scrollTo(0, 900)); assert.deepEqual(await type('#day-2027-01-07'), home(SOON)); assert.ok(await page.evaluate(() => { const r = document.getElementById('lost').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }), 'and it can be seen');
  await page.tap('#today'); assert.equal((await at(page)).id, 'day-2027-01-05'); assert.deepEqual(await type('#attic'), home(NO), 'from a trip'); await page.goBack(); await page.waitForTimeout(150); assert.equal((await at(page)).id, 'day-2027-01-05', 'and Back is the trip'); await page.goBack(); await page.waitForTimeout(150); assert.deepEqual(await at(page), home(null), 'said once');
  await page.context().close();
}
for (const [hash, line] of [['#day-2027-04-02', SOON], ['#day-2027-02-30', NO], ['#day-2027-13-01', NO], ['#day-2026-12-28', NO], ['#barlow-9', NO], ['#%E0%A4%A', NO], ['#day', null], ['#', null]]) {
  const page = await open(hash, { ...LA, at: '2027-03-31T09:00:00-07:00' }); assert.deepEqual(await at(page), hash === '#day' ? { id: 'day-2027-03-31', hash: '#day-2027-03-31', home: false, line } : home(line), hash);
  if (line) { await page.reload(); await page.waitForFunction(() => window.barn); assert.deepEqual(await at(page), home(null), `${hash}, and again`); } await page.context().close();
}
{ // First thing in Kiribati, where the day starts
  const page = await open('#day', { ...PHONE, timezoneId: 'Pacific/Kiritimati', at: '2027-01-06T00:05:00+14:00' }); assert.equal((await at(page)).id, 'day-2027-01-06'); await page.context().close();
}
assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems along the way');
await done();
