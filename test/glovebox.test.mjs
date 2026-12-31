// What the glovebox makes of what you've driven, and what it offers next:  node test/glovebox.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, driveOn, problems, done } from './site.mjs';

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, KEY = 'left-at-the-barn.v1', IDS = ['barlow', 'lakes', 'ridge', 'pickett', 'percolator', 'vesper'], four = (id, mask = 7) => Object.fromEntries([1, 2, 3, 4].map(i => [`${id}-${i}`, mask]));
const having = (kept, more = {}) => ({ ...PHONE, ...more, extra: `if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify({ drove: 3, ...kept }))}); }` });
const earn = (page, done) => page.evaluate(([k, done]) => { const s = JSON.parse(localStorage.getItem(k)); Object.assign(s.done, done); localStorage.setItem(k, JSON.stringify(s)); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); }, [KEY, done]);

{ // A map's stamped when it has all twelve, and not before, and its card has something else to say. With all seventy-two, so has the top of the page
  const maps = page => page.evaluate(() => [...document.querySelectorAll('.map')].map(m => ({ name: m.querySelector('h3').textContent, stamped: !!m.querySelector('.driven')?.getBoundingClientRect().width, says: m.querySelector('.in p').textContent }))), top = page => page.innerText('.lede');
  const page = await open('', having({ done: { ...four('barlow'), 'barlow-3': 6, ...four('vesper', 3) } })), was = await maps(page), lede = await top(page); assert.match(lede, /no blue dot/); assert.deepEqual(was.filter(m => m.stamped), [], 'eleven aren’t twelve');
  await earn(page, { 'barlow-3': 7 }); let now = await maps(page); assert.deepEqual(now.map(m => m.stamped), [true, false, false, false, false, false]); assert.equal(now[0].says, 'All twelve. You could do it without the map now.'); assert.deepEqual(now.slice(1), was.slice(1)); assert.equal(await top(page), lede);
  await earn(page, Object.assign({}, ...IDS.map(id => four(id)), { 'pickett-2': 5 })); assert.equal(await top(page), lede, 'seventy-one'); await earn(page, { 'pickett-2': 7 }); now = await maps(page); assert.ok(now.every(m => m.stamped && /^All twelve/.test(m.says))); assert.equal(new Set(now.map(m => m.says)).size, 6); assert.match(await top(page), /every map driven.*Any road/);
  // It's on the cover, clear of the map's name and its year, on every size of phone and on a computer
  for (const [width, height] of [[320, 568], [390, 844], [1280, 800]]) { await page.setViewportSize({ width, height }); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.cover')].filter(c => { const box = s => c.querySelector(s).getBoundingClientRect(), a = c.getBoundingClientRect(), s = box('.driven'); return s.left < a.left || s.right > a.right || s.top < box('h3').bottom || s.bottom > box('small').top; }).map(c => c.textContent)), [], `at ${width}`); }
  await page.context().close();
}

{ // Once today's trip's been driven its button says how that went, and what sort of day it is tomorrow
  const says = page => page.innerText('#today span'), page = await open('', having({ days: { '2027-01-04': 7 } }, { at: '2027-01-05T10:00:00Z', timezoneId: 'UTC' })); assert.equal(await says(page), 'Raining. The signs are up, if you can read them.');
  for (const [mask, how] of [[0, 'You got there.'], [4, 'One out of three.'], [6, 'Two out of three.'], [7, 'All three.']]) { await page.evaluate(([k, mask]) => { const s = JSON.parse(localStorage.getItem(k)); s.days['2027-01-05'] = mask; localStorage.setItem(k, JSON.stringify(s)); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); }, [KEY, mask]); assert.equal(await says(page), `${how} Tomorrow: early start, and a lot of gravel.`); }
  await page.clock.setSystemTime(new Date('2027-01-06T00:01:00Z')); await page.evaluate(() => { dispatchEvent(new Event('focus')); }); assert.equal(await says(page), 'Early start, and a lot of gravel.', 'and tomorrow it’s today'); await page.context().close();
  // Whatever tomorrow is, it's told as something still to come, and it's what the day turns out to be
  const week = await open('', having({})), told = await week.evaluate(async () => { const { daySpec } = await import('./js/trips.js'); return [...new Set(Array.from({ length: 200 }, (_, i) => { const { line, next } = daySpec(new Date(Date.UTC(2027, 0, 11 + i, 12)).toISOString().slice(0, 10)); return `${line} / ${next}`; }))]; });
  assert.equal(told.length, 11); for (const t of told) { const [line, next] = t.split(' / '); assert.ok(/^[a-z].*\.$/.test(next) && !/\b(put|tore|nodded)\b/.test(next), t); for (const w of ['rain', 'fog', 'gravel', 'cup', 'piece', 'old map', 'dark']) assert.equal(new RegExp(w, 'i').test(line), new RegExp(w, 'i').test(next), t); } await week.context().close();
}

// ---- The last few days ----
const days = page => page.evaluate(() => (document.getElementById('days').hidden ? null : [...document.querySelectorAll('#days button')].map(b => `${b.innerText.split('\n')[0]} ${b.classList.contains('missed') ? '-' : b.querySelectorAll('.has').length}`)));
{ // Five of them, up to yesterday, each with its own stamps. A day that was missed is blank, and it's still there to be driven
  const page = await open('', having({ days: { '2027-01-04': 7, '2027-01-08': 0, '2027-01-09': 5, '2027-01-11': 1 } }, { at: '2027-01-10T10:00:00Z', timezoneId: 'UTC' })); assert.deepEqual(await days(page), ['Tue -', 'Wed -', 'Thu -', 'Fri 0', 'Sat 2']);
  assert.equal(await page.getAttribute('#days', 'aria-label'), 'The last few days'); for (const [i, name] of [[2, 'Thursday’s trip Not driven yet'], [3, 'Friday’s trip No stamps yet'], [4, 'Saturday’s trip On time, Never lost']]) assert.equal(await page.getByRole('button', { name, exact: true }).count(), 1, name + i);
  // It opens the trip it was on the day, even one whose kind of day has been given another version of itself since, and what's earned goes on it. Then you're back at it
  await page.getByRole('button', { name: /^Thursday’s trip/ }).tap(); await page.waitForFunction(() => barn.car.inside.built?.id === 'day-2027-01-07'); assert.equal(await page.textContent('#note-title'), 'Thursday’s trip'); await page.evaluate(() => barn.car.setOff()); await driveOn(page, 600);
  const mask = await page.evaluate(() => barn.kept.days['2027-01-07']); assert.ok(mask > 0); assert.equal(await page.evaluate(() => barn.kept.days['2027-01-10']), undefined); await page.goBack(); await page.waitForFunction(() => !document.getElementById('home').hidden); assert.equal((await days(page))[2], `Thu ${[0, 1, 2, 4].filter(b => mask & b).length}`); assert.equal(await page.evaluate(() => document.activeElement.dataset.id), 'day-2027-01-07');
  // Overnight they all move along one, and one that was picked out and has gone leaves you at today's
  await page.focus('#days button'); await page.clock.setSystemTime(new Date('2027-01-11T00:01:00Z')); await page.evaluate(() => { dispatchEvent(new Event('focus')); }); assert.deepEqual((await days(page)).map(d => d.slice(0, 3)), ['Wed', 'Thu', 'Fri', 'Sat', 'Sun']); assert.equal(await page.evaluate(() => document.activeElement.id), 'today');
  for (const [width, height] of [[320, 568], [390, 844], [1280, 800]]) { await page.setViewportSize({ width, height }); assert.deepEqual(await page.evaluate(() => { const r = [...document.querySelectorAll('#days button')].map(b => b.getBoundingClientRect()), t = document.getElementById('today').getBoundingClientRect(); return [new Set(r.map(x => x.top)).size, r.every(x => x.height >= 44 && x.width >= 44), r[0].left >= t.left - 1 && r[4].right <= t.right + 1, [...document.querySelectorAll('#days .got')].every(g => g.scrollWidth <= g.parentNode.clientWidth)]; }), [1, true, true, true], `at ${width}`); }
  await page.context().close();
}
{ // None from before the first day there was, and nothing at all for somebody who's never driven
  for (const [at, kept, want] of [['2026-12-28', { drove: 1 }, null], ['2026-12-29', { drove: 1 }, null], ['2026-12-31', { drove: 1 }, ['Tue -', 'Wed -']], ['2027-01-20', { drove: 0 }, null], ['2027-01-20', { drove: 0, days: { '2026-12-30': 1 } }, ['Fri -', 'Sat -', 'Sun -', 'Mon -', 'Tue -']]]) { const page = await open('', having(kept, { at: at + 'T10:00:00Z', timezoneId: 'UTC' })); assert.deepEqual(await days(page), want, `${at} ${JSON.stringify(kept)}`); await page.context().close(); }
}
{ // They come and go above the maps, and the maps stay where you were looking at them
  const page = await open('', having({ drove: 1 }, { at: '2026-12-29T23:59:00Z', timezoneId: 'UTC' })), where = () => page.evaluate(() => Math.round(document.querySelector('[data-id=lakes-2]').getBoundingClientRect().top)); await page.evaluate(() => scrollTo(0, 900)); const was = await where(); assert.equal(await days(page), null);
  await page.clock.setSystemTime(new Date('2026-12-30T00:01:00Z')); await page.evaluate(() => { dispatchEvent(new Event('focus')); }); await page.waitForTimeout(100); assert.deepEqual(await days(page), ['Tue -']); assert.equal(await where(), was); await page.context().close();
}

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems along the way');
await done();
