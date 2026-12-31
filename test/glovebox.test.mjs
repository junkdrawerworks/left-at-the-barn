// What the glovebox makes of what you've driven, and what it offers next:  node test/glovebox.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, problems, done } from './site.mjs';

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

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems along the way');
await done();
