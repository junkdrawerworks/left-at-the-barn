// The map as paper: where it lies, what's printed on it and what's drawn on it:  node test/paper.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, problems, done, driveOn, settled as ready } from './site.mjs';

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const lies = page => page.evaluate(() => { // how the map's lying, and whether you can see both ends of the trip on it
  const I = barn.car.inside, { map } = I, { w, setup } = I.built, on = id => { const [x, y] = map.toScreen(w.nodes[id].x, w.nodes[id].y); return x > 8 && y > 8 && x < map.cw - 8 && y < map.ch - 8; };
  return { zoom: +(map.view.k / map.fitK).toFixed(3), rot: map.view.rot, from: on(setup.from), to: on(setup.to) };
});
// The map's stopped: there's a trip open, nothing's moving, and it's lain where it is for a few frames together, however long a busy computer takes over them.
const settled = async page => {
  await ready(page); await page.evaluate(() => new Promise((yes, no) => {
    const end = performance.now() + 5000; let was = '', still = 0;
    const look = now => { const { map } = barn.car.inside, lies = JSON.stringify(map.view); still = !map.going && lies === was ? still + 1 : 0; was = lies; if (still > 5) yes(); else if (now > end) no(new Error('the map was still moving after five seconds')); else requestAnimationFrame(look); };
    requestAnimationFrame(look);
  }));
};
const fingers = async page => { const cdp = await page.context().newCDPSession(page); return (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id = 0]) => ({ x, y, id })) }); };

// ---- At the end, it's the whole trip ----
// Whatever's been done to the map on the way, it's square and all of it shows when you get there, with your line and a good way on it.
const lean = async page => { const box = await page.locator('#map').boundingBox(), touch = await fingers(page), x = box.x + 150, y = box.y + 200; await touch('touchStart', [x - 20, y], [x + 20, y, 1]); for (let i = 1; i <= 8; i++) await touch('touchMove', [x - 20 - i * 6, y], [x + 20 + i * 6, y, 1]); await touch('touchEnd'); };
const turn = async page => { await page.tap('[data-tool=turn]'); await settled(page); };
for (const [what, act, size] of [
  ['leaning in', lean], ['asking', async page => { await page.tap('#ask'); await page.tap('#ask'); await driveOn(page, 5, false); await settled(page); await page.tap('#over'); }], ['turning it', turn],
  ['three turns', async page => { for (let i = 0; i < 3; i++) await turn(page); }], ['leaning in and turning it', async page => { await lean(page); await turn(page); }], ['turning it as you get there', page => page.tap('[data-tool=turn]')],
  ['nothing', () => {}], ['nothing, on a small phone', () => {}, { width: 360, height: 640 }], ['leaning in, on a small phone', lean, { width: 360, height: 640 }],
]) {
  const page = await open('#barlow-1', { ...PHONE, viewport: size ?? PHONE.viewport }); await page.tap('#go'); await driveOn(page, 3, false); await act(page);
  if (/leaning|asking/.test(what)) assert.ok((await lies(page)).zoom > 1.4, what);
  await driveOn(page, 300); await settled(page); const { zoom, ...rest } = await lies(page); assert.ok(Math.abs(zoom - 1) < 0.02, `after ${what}, the map ends at ${zoom} of the whole sheet`); assert.deepEqual(rest, { rot: 0, from: true, to: true }, `after ${what}`);
  // And the next one starts where a map starts, even if you're quick about it.
  await page.evaluate(() => { const { map } = barn.car.inside; map.zoomTo(3, 3, map.fitK * 3); document.querySelector('#after .big').click(); }); await settled(page);
  const next = await lies(page); await page.evaluate(() => barn.go('barlow-2')); assert.deepEqual(next, await lies(page), `the next trip after ${what}`); await page.context().close();
}
{ // A finger still on the map when you get there has let go: the pencil's put down, and stays down
  const page = await open('#barlow-1', PHONE), touch = await fingers(page); await page.tap('#go'); await driveOn(page, 3, false); await page.tap('[data-tool=pencil]');
  const box = await page.locator('#map').boundingBox(), x = box.x + 100, y = box.y + 150; await touch('touchStart', [x, y]); for (let i = 1; i <= 6; i++) await touch('touchMove', [x + i * 12, y]);
  await driveOn(page, 300); await touch('touchMove', [x + 90, y + 60]); await touch('touchEnd'); await settled(page);
  assert.deepEqual(await page.evaluate(() => [barn.car.inside.map.mode, document.querySelector('[data-tool=pencil]').getAttribute('aria-pressed'), document.querySelector('[data-tool=rub]').hidden]), ['hand', 'false', true]);
  const { zoom, rot } = await lies(page); assert.ok(Math.abs(zoom - 1) < 0.02 && rot === 0, `with a finger on it: ${zoom}, ${rot}`); await page.context().close();
}

// ---- The pencil, and more than one finger ----
{
  const page = await open('#barlow-1', PHONE), where = () => page.evaluate(() => [...document.querySelectorAll('#tools button')].filter(b => !b.hidden && b.dataset.tool !== 'rub').map(b => [b.dataset.tool, b.getBoundingClientRect().x, b.getBoundingClientRect().y]));
  // Fingers by hand: [what, which finger, x, y], and what's become of the map.
  const hands = (...all) => page.evaluate(all => { const cv = document.getElementById('map'), b = cv.getBoundingClientRect(); for (const [type, pointerId, x, y] of all) cv.dispatchEvent(new PointerEvent('pointer' + type, { pointerId, pointerType: 'touch', isPrimary: pointerId === 1, bubbles: true, clientX: b.left + x, clientY: b.top + y })); const { map } = barn.car.inside, { mode, copy, stroke, view } = map; return { mode, lines: copy.strokes.length, drawing: !!stroke, zoom: view.k / map.fitK, rub: !document.querySelector('[data-tool=rub]').hidden }; }, all);
  const line = (id, long) => [['down', id, 80, 100], ...Array.from({ length: 10 }, (_, i) => ['move', id, 80 + long * (i + 1) / 10, 100])];
  const before = await where(); await page.tap('[data-tool=pencil]'); let s = await hands(...line(1, 120), ['up', 1, 200, 100]); assert.deepEqual([s.lines, s.mode, s.rub], [1, 'pencil', true]);
  // The rubber turns up beside the pencil, and nothing moves: the same tap again puts the pencil down, and the line's still there.
  assert.deepEqual(await where(), before, 'the buttons stay where they were'); const spot = await page.locator('[data-tool=pencil]').boundingBox(), rub = await page.locator('[data-tool=rub]').boundingBox(); assert.ok(rub.x + rub.width <= spot.x || rub.y >= spot.y + spot.height || rub.y + rub.height <= spot.y, 'clear of the pencil');
  await page.touchscreen.tap(spot.x + 22, spot.y + 22); assert.deepEqual(await hands().then(s => [s.lines, s.mode, s.rub]), [1, 'hand', false]); await page.tap('[data-tool=pencil]');
  // The side of your hand comes down while you're drawing: the line's kept. So it is when a call comes in, or the car gets there.
  s = await hands(...line(1, 150), ['down', 2, 300, 260]); assert.deepEqual([s.lines, s.drawing, s.mode], [2, false, 'pencil'], 'a palm on the paper'); await hands(['up', 2, 300, 260], ['up', 1, 230, 100]);
  s = await hands(...line(1, 150), ['cancel', 1, 230, 100]); assert.deepEqual([s.lines, s.drawing], [3, false], 'a finger that was taken away');
  // But the first finger of a pinch hasn't drawn anything, and neither has a tap.
  s = await hands(...line(1, 12), ['down', 2, 300, 260], ['up', 2, 300, 260], ['up', 1, 92, 100]); assert.equal(s.lines, 3, 'the start of a pinch'); s = await hands(...line(1, 12), ['cancel', 1, 92, 100]); assert.equal(s.lines, 3); s = await hands(['down', 1, 80, 100], ['up', 1, 80, 100]); assert.equal(s.lines, 3, 'a tap');
  // Three fingers, and one lifts: whichever it is, the other two carry on from where they are.
  await page.tap('[data-tool=pencil]');
  for (const gone of [1, 2, 3]) {
    const at = { 1: [100, 100], 2: [240, 220], 3: [130, 230] }, [a] = [1, 2, 3].filter(i => i !== gone), was = await hands(['down', 1, 120, 120], ['down', 2, 200, 200], ['move', 2, ...at[2]], ['move', 1, ...at[1]], ['down', 3, ...at[3]], ['up', gone, ...at[gone]]);
    s = await hands(['move', a, at[a][0] + 1, at[a][1]]); assert.ok(Math.abs(s.zoom / was.zoom - 1) < 0.05, `finger ${gone} of three lifts, and the map goes from ${was.zoom.toFixed(2)} to ${s.zoom.toFixed(2)}`); await hands(...[1, 2, 3].filter(i => i !== gone).map(i => ['up', i, ...at[i]]));
  }
  await page.context().close();
}
{ // A line you're halfway through when the car gets there is on the map at the end
  const page = await open('#barlow-1', PHONE), touch = await fingers(page); await page.tap('#go'); await driveOn(page, 3, false); await page.tap('[data-tool=pencil]'); const box = await page.locator('#map').boundingBox(), x = box.x + 100, y = box.y + 150;
  await touch('touchStart', [x, y]); for (let i = 1; i <= 6; i++) await touch('touchMove', [x + i * 12, y]); await driveOn(page, 300); assert.deepEqual(await page.evaluate(() => [barn.car.inside.phase, barn.car.inside.map.copy.strokes.length, barn.car.inside.map.mode]), ['end', 1, 'hand']); await touch('touchEnd'); await page.context().close();
}

// ---- What's printed ----
{ // No lettering and no shield is over a bridge or the tracks, which are what you go by, and a highway has its number on it between one junction and the next, but for a few short stretches with no room
  const page = await open('#barlow-1', PHONE), printed = await page.evaluate(async () => {
    const { MAPS } = await import('./js/trips.js'), c = document.createElement('canvas').getContext('2d'), U = 1 / 30, over = [], bare = []; let crossings = 0;
    for (const m of MAPS) for (let i = 0; i < m.trips.length; i++) {
      const id = `${m.id}-${i + 1}`; barn.go(id); const { map } = barn.car.inside, { w, labels } = map, roads = w.edges.filter(e => !e.unmapped), at = roads.flatMap(e => e.crossings); crossings += at.length;
      for (const l of labels) { // the ink itself, turned the way it's printed
        c.font = (l.font ?? '').replace('SIZE', l.size); const wide = l.shield ? 0.24 : (c.measureText(l.text).width + (l.space ?? 0) * l.text.length) * U / 2, high = l.shield ? 0.24 : l.size * 0.36 * U, r = -(l.rot || 0);
        for (const x of at) { const dx = x.x - l.x, dy = x.y - l.y; if (Math.abs(dx * Math.cos(r) - dy * Math.sin(r)) < wide + 0.08 && Math.abs(dx * Math.sin(r) + dy * Math.cos(r)) < high + 0.08) over.push(`${id}: ${l.shield ? 'Route ' + l.shield : l.text} on the ${x.kind === 'river' ? 'bridge' : 'tracks'}`); }
      }
      const hwy = n => n.arms.filter(a => w.edges[a.edge].cls === 'hwy' && !w.edges[a.edge].unmapped), near = (e, l) => Math.min(...e.pts.map(p => Math.hypot(p[0] - l.x, p[1] - l.y))) < 0.27; // on it, or leaning off it to get by something
      for (const num of w.routes) { const left = new Set(roads.filter(e => e.routes.includes(num))); for (const e of left) { left.delete(e); const run = [e]; for (const r of run) for (const n of [w.nodes[r.a], w.nodes[r.b]]) if (hwy(n).length === 2) for (const a of n.arms) if (left.delete(w.edges[a.edge])) run.push(w.edges[a.edge]); const long = run.reduce((t, r) => t + r.len, 0); if (!labels.some(l => l.shield === num && run.some(r => near(r, l)))) bare.push([id, num, +long.toFixed(1)]); } }
    }
    barn.go('barlow-1'); const { w, labels } = barn.car.inside.map, up = w.edges.find(e => e.routes.length === 2), both = up.routes.filter(num => labels.some(l => l.shield === num && up.pts.some(p => Math.hypot(p[0] - l.x, p[1] - l.y) < 0.27))); // the road north from Satchel is two at once
    return { over, bare, crossings, both };
  });
  assert.deepEqual(printed.over, []); assert.ok(printed.crossings > 200); assert.deepEqual(printed.bare.filter(b => b[2] > 2.5), [], 'long stretches with no number'); assert.deepEqual(printed.both, [24, 7]); await page.context().close();
}
{ // No writing's over a landmark, and on all but a few of the maps you'll see, nothing you'd want to read is under a pencil circle or the word beside it
  const page = await open('#barlow-1', PHONE), { maps, over, under, home, sheets } = await page.evaluate(async () => {
    const { MAPS, tripSpec, homeSpec, daySpec, buildTrip } = await import('./js/trips.js'), { map } = barn.car.inside, c = document.createElement('canvas').getContext('2d'), U = 1 / 30, R = 13 * U, over = [], under = [], sheets = {}; barn.car.inside.stop();
    const specs = [...MAPS.flatMap(m => [...m.trips.map((_, i) => tripSpec(m.id, i)), homeSpec(m.id)]), ...Array.from({ length: 180 }, (_, i) => daySpec(new Date(Date.UTC(2026, 11, 29 + i, 12)).toISOString().slice(0, 10)))];
    for (const spec of specs) {
      const { w, copy } = buildTrip(spec); map.show(w, copy); const { labels } = map, bad = new Set(), ink = []; if (spec.sheet) (sheets[`${spec.sheet}, ${w.seed}`] ??= new Set()).add(JSON.stringify([labels, w.rose]));
      // Everything that's written: what it says, where the middle of it is, how far it goes each way, and how it's turned.
      for (const l of labels) { c.font = (l.font ?? '').replace('SIZE', l.size); ink.push({ text: l.text ?? `Route ${l.shield}`, x: l.x, y: l.y, a: l.rot || 0, wide: l.shield ? 0.22 : (c.measureText(l.text).width + (l.space ?? 0) * l.text.length) * U / 2, high: l.shield ? 0.22 : l.size * 0.36 * U }); }
      const printed = ink.length, circles = [copy.circle, copy.start].filter(Boolean); c.font = '15px "Patrick Hand"';
      for (const o of circles) { const tw = c.measureText(o.note).width * U, [dx, dy] = o.at; ink.push({ text: `“${o.note}”`, x: o.x + dx * (R * 1.25 + tw / 2), y: o.y + dy * (R + 9 * U), a: 0, wide: tw / 2, high: 0.17 }); }
      const on = (l, x, y, by = 0) => { const dx = x - l.x, dy = y - l.y; return Math.abs(dx * Math.cos(l.a) + dy * Math.sin(l.a)) < l.wide + by && Math.abs(dy * Math.cos(l.a) - dx * Math.sin(l.a)) < l.high + by; }, some = (n, f) => Array.from({ length: n }, (_, i) => f((i + 0.5) / n));
      const share = (l, m) => some(13, i => some(13, j => on(l, m.mx + (i - 0.5) * 0.54, m.my + (j - 0.5) * 0.54))).flat().filter(Boolean).length / 169, marks = w.marks.filter(m => !m.fresh);
      for (const l of ink) for (const m of marks) { const k = share(l, m); if (k > 0.25) over.push(`${spec.id}: ${l.text} over ${Math.round(k * 100)}% of the ${m.kind}`); }
      for (const o of circles) for (const l of ink.slice(0, printed)) if (some(60, t => on(l, o.x + Math.cos(t * 6.283) * R * 1.12, o.y + Math.sin(t * 6.283) * R)).some(Boolean)) bad.add(`the circle “${o.note}” through ${l.text}`);
      for (const l of ink.slice(printed)) {
        const inside = some(24, i => some(7, j => [l.x + (i - 0.5) * 2 * l.wide, l.y + (j - 0.5) * 2 * l.high])).flat(); if (Math.abs(l.x - w.W / 2) + l.wide > w.W / 2 + 0.3 || Math.abs(l.y - w.H / 2) + l.high > w.H / 2 + 0.3) bad.add(`${l.text} off the paper`);
        for (const p of ink.slice(0, printed)) if (inside.some(([x, y]) => on(p, x, y))) bad.add(`${l.text} over ${p.text}`); for (const m of marks) if (share(l, m) > 0.05) bad.add(`${l.text} over the ${m.kind}`);
        for (const e of w.edges) if (!e.unmapped) for (const x of e.crossings) if (on(l, x.x, x.y, 0.08)) bad.add(`${l.text} on the ${x.kind === 'river' ? 'bridge' : 'tracks'}`);
      }
      if (bad.size) under.push(`${spec.id}: ${[...bad].join(', ')}`);
    }
    return { maps: specs.length, over, under, home: under.filter(u => /-home:/.test(u)), sheets: Object.entries(sheets).filter(([, all]) => all.size > 1).map(([title]) => title) };
  });
  assert.equal(maps, 210); assert.deepEqual(over, [], 'landmarks you can’t make out'); assert.deepEqual(home, [], 'and it’s all clear on the drives home'); assert.ok(under.length < 22, `${under.length} of ${maps}:\n${under.join('\n')}`); assert.deepEqual(sheets, [], 'the same map, printed differently for another trip'); await page.context().close();
}

// ---- The key ----
{ // It's drawn with the strokes the maps are, so nothing on a map is missing from it or looks any different, and every name starts with a capital
  const page = await open('#barlow-1', PHONE), drawn = await page.evaluate(async () => {
    const { PRINT } = await import('./js/map.js'), { KINDS } = await import('./js/world.js'), sets = { map: new Set(), key: new Set() }; let on = 'map';
    for (const [k, f] of Object.entries(PRINT)) PRINT[k] = (...a) => { const c = a[0]; if (k !== 'land') sets[on].add(k === 'town' ? (a[3] > 2 ? 'big town' : 'town') : k === 'bridge' ? (a[4] ? 'covered bridge' : 'bridge') : k); return f(...a); };
    for (const id of ['barlow-1', 'lakes-1', 'ridge-1', 'pickett-1', 'percolator-1', 'vesper-1']) barn.go(id); on = 'key'; dispatchEvent(new KeyboardEvent('keydown', { key: 'k' }));
    return { ...Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, [...v].sort()])), names: [...document.querySelectorAll('.keys span')].map(s => s.textContent), kinds: Object.values(KINDS).map(k => k.name) };
  });
  assert.deepEqual(drawn.map, drawn.key); assert.equal(drawn.key.length, 12); assert.equal(drawn.names.length, 12 + drawn.kinds.length); assert.ok(drawn.names.every(n => /^[A-Z][a-z]/.test(n)), drawn.names.join()); for (const n of [...drawn.kinds, 'covered bridge', 'big town', 'woods', 'mountains', 'county road', 'gravel road']) assert.ok(drawn.names.some(x => x.toLowerCase() === n), n);
  await page.context().close();
}

{ // At the foot of it is the index: every town there is, in order, with the square it's in by the letters and numbers printed round that map. Nothing else that can be on a map is given away
  const page = await open('', { ...PHONE, at: '2027-01-08T10:00:00Z', timezoneId: 'UTC', extra: () => { window.edge = {}; const print = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (s, x, y) { if (/^[A-H1-8]$/.test(s) && / 0\.24px/.test(this.font)) edge[s] = [x, y]; return print.call(this, s, x, y); }; } });
  for (const id of ['barlow-1', 'lakes-1', 'ridge-3', 'pickett-2', 'percolator-1', 'vesper-1', 'vesper-4', 'day-2027-01-07', 'any-2-twelveletter']) {
    const { index, want, off } = await page.evaluate(async id => {
      window.edge = {}; barn.go(id, true); const { w } = barn.car.inside.built, near = (list, at, i) => list.sort((a, b) => Math.abs(edge[a][i] - at) - Math.abs(edge[b][i] - at))[0], marks = Object.keys(edge); barn.car.inside.map.draw(); dispatchEvent(new KeyboardEvent('keydown', { key: 'k' })); await new Promise(r => setTimeout(r, 50));
      const index = [...document.querySelectorAll('#page .towns div')].map(d => d.innerText.trim().split(/\s*\n\s*/).join(' ')), out = [...document.querySelectorAll('.towns div')].filter(d => d.scrollWidth > d.clientWidth + 1 || d.getBoundingClientRect().height > 40).map(d => d.innerText);
      const want = w.nodes.filter(n => n.town).map(n => `${n.town.name} ${near(marks.filter(m => m > '9'), n.x, 0)}${near(marks.filter(m => m < '9'), n.y, 1)}`).sort(); dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); while (history.state.sheet) await new Promise(r => setTimeout(r, 20)); return { index, want, off: out };
    }, id); assert.ok(index.length > 3, id); assert.deepEqual(index, want, id); assert.deepEqual(off, [], id); if (id === 'vesper-1') assert.ok(index.includes('Mercy B5') && index.includes('Sorrel D3'));
  }
  // The rest goes by under the button at the foot of it, and on both sides of that it's clean paper, right to the edge
  await page.keyboard.press('k'); const { left, right, bottom, more } = await page.evaluate(() => { const p = document.getElementById('page'), { left, right, bottom } = p.getBoundingClientRect(); return { left, right, bottom, more: p.scrollHeight - p.clientHeight }; }); assert.ok(more > 50);
  for (const x of [left + 4, right - 16]) { const png = (await page.screenshot({ clip: { x, y: bottom - 20, width: 12, height: 6 } })).toString('base64'), off = await page.evaluate(async png => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const c = document.createElement('canvas').getContext('2d'); c.drawImage(i, 0, 0); return Math.max(...c.getImageData(0, 0, i.width, i.height).data.map((v, k) => Math.abs(v - [251, 245, 228, 255][k % 4]))); }, png); assert.ok(off < 3, `${off} off paper at ${x}`); }
  await page.context().close();
}

// ---- The lettering ----
const print = page => page.evaluate(() => document.getElementById('map').toDataURL()), again = page => page.evaluate(() => { const { map } = barn.car.inside; map.show(map.w, map.copy); });
{ // The first map out of the glovebox is lettered like all the rest
  const page = await open('', PHONE); await page.locator('.map button').first().tap(); await page.waitForTimeout(1200);
  const first = await print(page); await again(page); assert.equal(await print(page) === first, true, 'the first map you open is in the wrong lettering'); await page.context().close();
}
{ // On a slow line the map's there before its lettering is. When that comes, nothing you've done to the map is lost.
  const held = []; let slow = true;
  const page = await open('', PHONE); await page.route('**/*.woff2', route => { if (slow) held.push(route); else route.continue(); }); await page.reload({ waitUntil: 'commit' }); await page.waitForFunction(() => window.barn); await page.locator('.map button').first().tap(); await page.waitForTimeout(200);
  const kept = () => page.evaluate(() => { const { map } = barn.car.inside, { strokes, penny } = map.copy; return { view: map.view, strokes, penny }; }), labels = () => page.evaluate(() => JSON.stringify(barn.car.inside.map.labels));
  await page.evaluate(() => { const { map } = barn.car.inside; map.copy.strokes.push([[1, 1], [2, 2]]); map.copy.penny = [3, 3]; map.zoomTo(3, 3, map.fitK * 2.2); }); await settled(page);
  const was = await kept(), before = await labels(); assert.ok(held.length > 1, 'the lettering was held up'); slow = false; for (const route of held) await route.continue(); await page.waitForFunction(() => document.fonts.check('15px "Patrick Hand"')); await page.waitForTimeout(200);
  assert.deepEqual(await kept(), was); const now = await labels(); assert.notEqual(now, before, 'the names are placed again'); await again(page); assert.equal(now, await labels(), 'by the right widths'); await page.context().close();
}

// ---- Finding the place yourself ----
{ // On a new Good luck road the note says how to find where you're going. Nothing's circled, and the map doesn't open any differently for it
  const page = await open('#any-2-freshroad036', PHONE), rings = () => page.evaluate(() => { const { map, trip, built } = barn.car.inside; return [!!map.copy.circle, trip.stamps.way, map.copy.see.map(n => n.id).join() === built.setup.from + '']; }), note = () => page.innerText('#note .by'), said = () => page.textContent('#heard'); await settled(page);
  const told = 'To the town where the road from Saffron comes in and one of the roads is gravel. Be there by 9:45.'; assert.equal(await note(), told); assert.deepEqual(await rings(), [false, true, true]); assert.doesNotMatch(await page.innerText('body'), /Quill/, 'nothing says which town'); const bare = await print(page);
  // Anywhere else on the note still folds it, and that doesn't cost anything.
  await page.tap('#note .by'); assert.equal(await page.isVisible('#ring'), false); await page.tap('#fold'); assert.deepEqual(await rings(), [false, true, true]); assert.equal(await page.innerText('#ring'), 'Circle it for me\nIt costs the never lost stamp.');
  await page.tap('#ring'); await settled(page); assert.deepEqual(await rings(), [true, false, false]); assert.equal(await note(), 'To Quill, by 9:45.'); assert.equal(await page.locator('#ring').count(), 0); assert.equal(await said(), 'Circled on the map: Quill.'); assert.equal(await page.evaluate(() => document.getElementById('note').classList.contains('folded')), false); assert.deepEqual({ ...(await lies(page)), zoom: 0 }, { zoom: 0, rot: 0, from: true, to: true }); assert.notEqual(await print(page), bare);
  await page.tap('#menu'); assert.doesNotMatch(await page.innerText('#page'), /Circle it|The note says/); await page.keyboard.press('Escape');
  // Again, and it's to be found again. On the way it's in the menu, with what the note said.
  await page.evaluate(() => barn.car.again()); await settled(page); assert.equal(await note(), told); assert.deepEqual(await rings(), [false, true, true]); assert.equal(await print(page), bare); await page.tap('#go'); await driveOn(page, 3, false); await page.tap('#menu'); assert.match(await page.innerText('#page'), new RegExp(`The note says\\s+${told}`));
  await page.locator('#page button', { hasText: 'Circle it for me' }).tap(); await page.waitForFunction(() => document.getElementById('sheet').hidden && barn.car.inside.map.copy.circle); assert.deepEqual(await rings(), [true, false, false]); assert.equal(await page.evaluate(() => barn.car.inside.trip.asks), 0);
  await driveOn(page, 600); await settled(page); assert.match(await page.innerText('#end'), /Had it circled/); await page.context().close();
}
{ // Found without it, it's circled when you get there, and all three stamps are yours
  const page = await open('#any-2-freshroad036', { viewport: { width: 1280, height: 800 } }); await settled(page); await page.focus('#ring'); await page.keyboard.press('Enter'); assert.equal(await page.evaluate(() => document.activeElement.id), 'go', 'and a keyboard’s on to the next thing'); await page.evaluate(() => barn.car.again()); await settled(page);
  await page.click('#go'); await driveOn(page, 600); await settled(page); assert.ok(await page.evaluate(async () => (await import('./js/lines.js')).LINES.perfect.includes(document.getElementById('end-title').textContent))); assert.equal(await page.evaluate(() => barn.car.inside.map.copy.circle?.note), await page.evaluate(() => barn.car.inside.built.circle)); await page.context().close();
}
{ // A road somebody shared before then is circled, as it always was
  const page = await open('#any-2-longroad1', PHONE); await settled(page); assert.deepEqual(await page.evaluate(() => [!!barn.car.inside.map.copy.circle, document.getElementById('ring')]), [true, null]); await page.context().close();
}
{ // However long it takes to say, on a small phone it's all there, clear of the buttons, and there's map enough to look for it on
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [667, 375], [1280, 800]]) for (const id of ['any-2-findlong1346', 'any-2-findlong0644']) {
    const page = await open('#' + id, { viewport: { width, height } }); await settled(page); const got = await page.evaluate(() => { const box = id => document.getElementById(id).getBoundingClientRect(), n = document.getElementById('note'), r = box('ring'); return { fits: n.scrollHeight <= n.clientHeight + 1, over: ['menu', 'sound'].filter(id => box(id).bottom > box('note').top + 4 && innerWidth < innerHeight), tap: r.height >= 44 && r.width > 100, map: box('lap').height > 150, long: document.querySelector('#note .by').textContent.length > 110 }; });
    assert.deepEqual(got, { fits: true, over: [], tap: true, map: true, long: true }, `${id} at ${width}x${height}`); await page.context().close();
  }
}

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
