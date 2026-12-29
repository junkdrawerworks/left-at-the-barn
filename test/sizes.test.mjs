// Every phone it's likely to be held on: notches, home bars, and the short screens a browser's own bars leave.
//   node test/sizes.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, problems, done, driveOn } from './site.mjs';

const phone = async (width, height, insets, hash = '#barlow-1') => { // `insets` is what a notch and a home bar take
  const page = await open(hash, { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); page.cdp = await page.context().newCDPSession(page);
  if (insets) await page.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets }); await page.evaluate(() => document.fonts.ready); return page;
};
const set = page => page.evaluate(async () => (await import('./js/trips.js')).MAPS.flatMap(m => m.trips.map((_, i) => `${m.id}-${i + 1}`)));
const go = async (page, id) => { await page.evaluate(id => barn.go(id), id); await page.waitForTimeout(40); };

// ---- Notches ----
{ // Upright, all of the note can be read: where you're going is its last line
  const page = await phone(393, 852, { top: 59, bottom: 34, left: 0, right: 0 }), cut = []; assert.equal((await set(page)).length, 24);
  for (const id of await set(page)) { await go(page, id); const [all, seen, top] = await page.evaluate(() => { const n = document.getElementById('note'); return [n.scrollHeight, n.clientHeight, n.getBoundingClientRect().top]; }); if (all > seen || top < 59) cut.push([id, all, seen, top]); }
  assert.deepEqual(cut, [], 'notes cut off'); await page.context().close();
}
{ // Sideways, nothing you read or press is under either end, and the map's laid out in the part that shows
  const page = await phone(852, 393, { top: 0, bottom: 21, left: 59, right: 59 });
  const under = () => page.evaluate(() => {
    const over = [...document.querySelectorAll('#car button, #note, #end, #bubble, #clock, #sign')].filter(b => b.offsetParent && !b.closest('[hidden]')).map(b => [b.id || Object.values(b.dataset)[0] || b.textContent, b.getBoundingClientRect()]).filter(([, r]) => r.left < 58 || r.right > 794 || r.bottom > 373).map(([k, r]) => `${k} ${Math.round(r.left)}-${Math.round(r.right)}, down to ${Math.round(r.bottom)}`);
    const { map } = barn.car.inside, p = map.paper, lap = document.getElementById('map').getBoundingClientRect(); for (const [x, y] of [[p.x, p.y], [p.x + p.w, p.y + p.h]]) { const [a, b] = map.toScreen(x, y); if (a + lap.left > 794 || a < 0 || b < 0 || b + lap.top > 373) over.push(`the map's corner at ${Math.round(a + lap.left)}, ${Math.round(b + lap.top)}`); } return over;
  });
  await go(page, 'barlow-2'); assert.deepEqual(await under(), [], 'planning'); await page.tap('#go'); await driveOn(page, 9, false); assert.equal(await page.isVisible('#bubble'), true); assert.deepEqual(await under(), [], 'driving');
  // A finger still lands where it looks like it does.
  const box = await page.locator('#map').boundingBox(); await page.touchscreen.tap(box.x + 120, box.y + 90); const [x, y] = await page.evaluate(() => { const { map } = barn.car.inside; return map.toScreen(...map.copy.penny); }); assert.ok(Math.abs(x - 120) < 1 && Math.abs(y - 90) < 1, `the penny's at ${x}, ${y}`);
  await driveOn(page, 300); await page.waitForTimeout(400); assert.deepEqual(await under(), [], 'at the end'); await page.context().close();
}

// ---- Short screens: what a browser's own bars leave, and small phones ----
// On all 24 trips the map opens big enough to read, with both ends of the trip on it (only the far one if you nodded off). The note and
// the card at the end show all they have to say, however the trip went, and the end map's the whole sheet.
for (const [w, h, least] of [[390, 664, 10.7], [375, 553, 9], [360, 640, 10], [320, 568, 8.9]]) {
  const page = await phone(w, h), wrong = []; await page.emulateMedia({ reducedMotion: 'reduce' });
  const look = when => page.evaluate(when => {
    const out = [], { map, built } = barn.car.inside, { w, setup } = built, k = map.view.k, names = Math.min(...map.labels.filter(l => /^[78]00/.test(l.font) && !l.space).map(l => l.size)) * Math.pow(k / 30, 0.62), dash = document.getElementById('dash').getBoundingClientRect(), whole = (id, what) => { const n = document.getElementById(id); if (n.scrollHeight > n.clientHeight) out.push(`${what} is cut off: ${n.scrollHeight} in ${n.clientHeight}`); };
    for (const id of built.nod ? [setup.to] : [setup.from, setup.to]) { const [x, y] = map.toScreen(w.nodes[id].x, w.nodes[id].y); if (x < 15 || y < 15 || x > map.cw - 15 || y > map.ch - 15) out.push(`${id === setup.to ? 'the finish' : 'the start'} is at ${Math.round(x)}, ${Math.round(y)} of ${map.cw} by ${map.ch}`); }
    if (when === 'plan') whole('note', 'the note'); else if (when === 'end') { whole('end', 'the card'); if (Math.abs(k / map.fitK - 1) > 0.02) out.push(`the end map is ${k / map.fitK} of the sheet`); }
    if (when !== 'end') out.push(...names < window.least ? [`names are ${names.toFixed(1)}px`] : []); if (map.ch < 150) out.push(`the map has ${map.ch}px`); if (dash.top < 90) out.push('no road'); return out;
  }, when);
  await page.evaluate(least => { window.least = least; }, least);
  for (const id of await set(page)) for (const how of ['well', 'badly']) {
    const note = async when => { for (const x of await look(when)) wrong.push(`${id}, ${when}${when === 'end' ? `, driven ${how}` : ''}: ${x}`); };
    await go(page, id); if (how === 'well') await note('plan'); await page.evaluate(() => barn.car.setOff()); if (how === 'well') await note('drive');
    if (how === 'badly') await page.evaluate(() => { const { trip } = barn.car.inside; Object.assign(trip, { uturns: 2, asks: 2, woke: 3, clock: trip.due + 11, to: trip.node }); });
    await driveOn(page, 600); await note('end'); if (how === 'badly') { await page.evaluate(() => document.getElementById('best').click()); await note('end'); }
  }
  assert.deepEqual(wrong, [], `at ${w}x${h}`); await page.context().close();
}
{ // On a tablet all of the sheet can be read, so all of it shows
  const page = await phone(768, 1024); assert.equal(await page.evaluate(() => { const { map } = barn.car.inside; return map.view.k === map.fitK; }), true); await page.context().close();
}
{ // Half a mile of road on the narrowest phone, with the widest signposts: what's said keeps off the sign and off the dash
  const page = await phone(320, 568), wrong = await page.evaluate(async ids => {
    const { LINES } = await import('./js/lines.js'), { M } = await import('./js/trip.js'), $ = id => document.getElementById(id), box = id => $(id).getBoundingClientRect(), out = [], seen = new Set(), lines = [...LINES.junction, ...LINES.noway.left, ...LINES.closed, ...LINES.honk, 'Junction. Which way? Left, straight or right, down there.'].sort((a, b) => b.length - a.length).slice(0, 6);
    for (const id of ids) {
      barn.go(id); barn.car.setOff(); const I = barn.car.inside, t = I.trip, { w } = I.built; I.stop();
      for (const n of w.nodes) for (const a of n.arms) {
        if (n.id === t.to) continue; const e = w.edges[a.edge]; t.e = e; t.dir = e.b === n.id ? 1 : -1; t.s = e.len - 50 / M; t.asked = true; I.signs(); const post = $('sign'), says = post.innerText; if (post.hidden || seen.has(says)) continue; seen.add(says);
        const s = box('sign'), dash = box('dash').top; if (s.bottom > dash || s.width > 320 * 0.58 || post.scrollWidth > post.clientWidth) out.push(`the sign: ${says}`);
        for (const text of lines) { I.say(text); const b = box('bubble'); if (b.bottom > dash + 1 || b.left < 0 || b.right > 320 || (b.right > s.left && b.bottom > s.top && b.top < s.bottom)) out.push(`${text} beside ${says}`); }
      }
    }
    return [seen.size > 60, out];
  }, (await set(page)).filter(id => /-[12]$/.test(id)));
  assert.deepEqual(wrong, [true, []]); await page.context().close();
}

// ---- Two fingers ----
{ // In the car they're for the map, and the page stays the size it is. Anywhere there's something to read, they zoom it.
  const page = await phone(390, 844, null, ''), touch = (type, ...points) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) }), scale = () => page.evaluate(() => visualViewport.scale);
  const spread = async (x, y, from = 30, to = 95) => { const at = r => [[x - r, y - 4, 1], [x + r, y + 4, 2]]; await touch('touchStart', at(from)[0]); await touch('touchStart', ...at(from)); for (let i = 1; i <= 10; i++) { await touch('touchMove', ...at(from + (to - from) * i / 10)); await page.waitForTimeout(16); } await touch('touchEnd'); await page.waitForTimeout(200); };
  const over = async sel => { const b = await page.locator(sel).boundingBox(); return [Math.max(100, Math.min(290, b.x + b.width / 2)), b.y + b.height / 2]; };
  await spread(200, 600); assert.ok(await scale() > 1.5, 'the glovebox zooms');
  // Zoomed in when you get in the car, it goes back with two fingers anywhere, the map too.
  for (const where of ['#glass', '#map']) { await page.evaluate(() => barn.go('barlow-1')); assert.ok(await scale() > 1.5); for (let i = 0; i < 4 && await scale() > 1.01; i++) { const v = await page.evaluate(sel => { const v = visualViewport, r = document.querySelector(sel).getBoundingClientRect(), y = Math.max(r.top, v.offsetTop) + Math.min(r.bottom, v.offsetTop + v.height); return [v.width / 2, y / 2 - v.offsetTop, v.scale]; }, where); await spread(v[0] * v[2], v[1] * v[2], 95, 30); } assert.ok(await scale() < 1.02, `out again on ${where}`); await page.evaluate(() => barn.car.setOff()); if (where === '#glass') { await page.goBack(); await page.waitForTimeout(150); await spread(200, 600); } }
  for (const sel of ['#glass', '#dash', '#controls', '#map']) { await spread(...await over(sel)); assert.equal(await scale(), 1, `two fingers on ${sel} zoom the page`); }
  await page.tap('#menu'); await spread(200, 420); assert.ok(await scale() > 1.2, 'the menu zooms'); await page.context().close();
}

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
