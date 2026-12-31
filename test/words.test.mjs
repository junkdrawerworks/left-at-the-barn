// The road in words: what's said as it goes by, and every junction on the map:  node test/words.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { buildTrip, tripSpec, homeSpec, daySpec, randomSpec, markOf, MAPS } from '../js/trips.js';
import { Trip } from '../js/trip.js';
import { KINDS } from '../js/world.js';
import { legible, square } from '../js/paper.js';
import { Passing, junctions, point, road } from '../js/words.js';
import { open, problems, done, driveOn, settled } from './site.mjs';

const name = m => `${/^[aeiou]/.test(KINDS[m.kind].name) ? 'an' : 'a'} ${KINDS[m.kind].name}`, clear = { mountains: true, lakes: true, seen: () => true, sight: 95 };
// Drives a trip and writes down what's said, and where they were and which way they were pointing when it was. `at` is told each moment, and can do something about it.
function drive(b, at = null, o = clear) {
  const t = new Trip(b.w, b.setup), p = new Passing(b.w, { heading: b.compass, ...o }), path = b.par.path, said = [], track = []; t.go();
  for (let k = 0; k < 30 * 1500 && t.state !== 'arrived'; k++) {
    at?.(t); if (t.asked && !t.call && t.node !== t.to) { const o = t.ways(); t.call = Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1]) ?? 'left'; }
    t.tick(1 / 30); t.take();
    const [x, y] = t.spot(0), h = t.headingAt(0) * Math.PI / 180; track.push({ mi: t.miles, h: h * 180 / Math.PI, on: b.w.nodes[t.node].arms.length > 2 || t.node === t.to ? t.left / 135 : Infinity }); for (const l of p.tick(t)) said.push({ ...l, mi: t.miles, x, y, dx: Math.sin(h), dy: -Math.cos(h), e: t.e.id, dir: t.dir, node: t.node, s: t.s, left: t.left });
  }
  assert.equal(t.state, 'arrived', b.id); return { said, t, track };
}
const sets = MAPS.flatMap(m => [...[0, 1, 2, 3].map(i => tripSpec(m.id, i)), homeSpec(m.id)]), days = Array.from({ length: 28 }, (_, i) => daySpec(new Date(Date.UTC(2027, 0, 11 + i)).toISOString().slice(0, 10))), any = Array.from({ length: 24 }, (_, i) => randomSpec(`wordsinroad${i % 10}${i}`.slice(-12).padStart(12, 'q'), i % 3));
const trips = [...sets, ...days, ...any].map(buildTrip);

{ // Everything beside the road is said once as they come up to it, on the side it's on, whether it's on the map or not. What's gone isn't there to be said.
  let marks = 0, corners = 0, fresh = 0;
  for (const b of trips) {
    const { w } = b, { said } = drive(b), lines = said.map(l => l.text), path = b.par.path;
    for (const m of w.marks.filter(m => m.edge !== undefined && path.includes(m.edge))) {
      const near = said.filter(l => l.e === m.edge && l.text.toLowerCase().startsWith(name(m) + ' on the ') && !/corner/.test(l.text) && Math.hypot(m.x - l.x, m.y - l.y) < 0.45), e = w.edges[m.edge], behind = path[0] === m.edge && Math.abs((e.a === b.setup.from ? m.s : e.len - m.s)) < b.setup.behind;
      if (m.gone) { assert.equal(near.length, 0, `${b.id}: ${m.kind} has gone`); continue; } if (behind) continue;
      assert.equal(near.length, 1, `${b.id}: ${m.kind} on ${m.edge}: ${lines.join(' ')}`); marks++; if (m.fresh) fresh++;
      const [l] = near, right = l.dx * (m.y - l.y) - l.dy * (m.x - l.x) > 0; assert.ok(l.text.endsWith(right ? 'right.' : 'left.'), `${b.id}: ${l.text}`);
    }
    let n = b.setup.from; for (const id of path) {
      const e = w.edges[id]; n = e.a === n ? e.b : e.a; if (w.nodes[n].arms.length < 3) continue; const at = said.filter(l => l.e === id && l.node === n && /corner\.$|straight ahead\.$/.test(l.text));
      const here = w.marks.filter(m => m.node === n && !m.gone); assert.deepEqual(at.map(l => l.text.toLowerCase().replace(/ (on the|straight).*/, '')).sort(), here.map(name).sort(), `${b.id}: the corners at ${n}`); corners += at.length;
      for (const l of at) { const m = here.find(m => l.text.toLowerCase().startsWith(name(m))), off = l.dx * (m.y - l.y) - l.dy * (m.x - l.x); if (!/straight/.test(l.text) && Math.abs(off) > 0.1) assert.ok(l.text.includes(off > 0 ? 'right' : 'left'), `${b.id}: ${l.text}`); }
    }
    for (const kind of ['rail', 'river']) { const over = path.flatMap(id => w.edges[id].crossings).filter(c => c.kind === kind).length, told = lines.filter(l => (kind === 'rail' ? /^Over the tracks/ : /bridge/).test(l)).length; assert.ok(told === over || told === over - 1, `${b.id}: ${kind} ${told} of ${over}`); } // the first might be behind them when they set off
    // Never where they are, nor what any of it's called. That's for them to work out.
    const secret = [...w.nodes.filter(n => n.town).map(n => n.town.name), w.river?.name, w.rail?.name, ...w.lakes.map(l => l.name)].filter(Boolean); for (const l of lines) { assert.ok(!/\d|Route|square|mile/.test(l) && !secret.some(s => l.includes(s)), `${b.id}: ${l}`); assert.match(l, /^[A-Z][^.]*\.$/); }
  }
  assert.ok(marks > 250 && corners > 90 && fresh > 3, [marks, corners, fresh].join());
}
{ // A bend's said at the start of it, and goes the way it says. And there's none that isn't
  let bends = 0; const turn = (a, b) => (b - a + 540) % 360 - 180;
  for (const b of trips) {
    const { said, track } = drive(b), told = said.filter(l => /bend/.test(l.text)), later = (i, far) => { let j = i; while (j < track.length - 1 && track[j].mi < track[i].mi + far) { if (track[j].on < 0.12) return null; j++; } return track[j].mi >= track[i].mi + far ? track[j] : null; };
    for (const l of told) { const i = track.findIndex(p => p.mi >= l.mi + 0.08), to = i < 0 ? null : later(i, 0.4); if (!to) continue; // once they're right round the corner, if they've just turned
      bends++; const by = turn(track[i].h, to.h); assert.ok(Math.sign(by) === (/right/.test(l.text) ? 1 : -1) && Math.abs(by) > (/sharp/.test(l.text) ? 30 : 5), `${b.id} at ${l.mi.toFixed(1)}: ${l.text} ${by.toFixed(0)}`); }
    for (let i = 0; i < track.length; i += 10) { const to = later(i, 0.4), by = to && turn(track[i].h, to.h); if (Math.abs(by) > 60) assert.ok(told.some(l => l.mi > track[i].mi - 0.6 && l.mi < to.mi && /right/.test(l.text) === by > 0), `${b.id}: ${by.toFixed(0)} at ${track[i].mi.toFixed(1)}`); }
  }
  assert.ok(bends > 150, `${bends}`);
}
{ // At a junction it says which ways there are, and then what the roads are, when they're near enough to see that. One that's shut is one of the things you'd see
  const b = buildTrip(tripSpec('barlow', 0)), { said } = drive(b), at = said.filter(l => l.gone && l.e === b.par.path[0]); assert.deepEqual(at.map(l => l.text), ['A junction: left, straight on or right.', 'A highway goes left and right.', 'Gravel straight on.']); assert.ok(at[0].left > at[1].left && at[1].left < 60);
  assert.deepEqual(said.slice(0, 3).map(l => l.text), ['On a county road, heading north.', 'A bridge over the river.', 'Into the woods.']);
  const shut = trips.filter(b => b.old).flatMap(b => drive(b).said.filter(l => /is shut\.$/.test(l.text)).map(l => ({ b, ...l }))); assert.ok(shut.length); for (const { b, text, e, node } of shut) { const n = b.w.nodes[node]; assert.ok(n.arms.some(a => b.w.edges[a.edge].closed), text); }
}
{ // A stuck compass isn't any use here either, and then it's the mountains, if it's a day you can see them
  const b = buildTrip(sets.find(s => s.compass === false) ?? { ...tripSpec('vesper', 2), compass: false }), all = drive(b).said.map(l => l.text).join(' '), fog = drive(b, null, { ...clear, mountains: false }).said.map(l => l.text).join(' ');
  assert.doesNotMatch(all, /heading|north|south|east|west/); assert.match(all, /with the mountains (ahead|on the (left|right))/); assert.doesNotMatch(fog, /heading|mountains/);
}
{ // In fog there's nothing said that's still in it: not the town, nor the ways there are, nor what's on the corners
  let far = 0; for (const b of trips.slice(0, 12)) { const { said } = drive(b, null, { mountains: false, seen: d => d < 60, sight: 62 }), { w } = b; for (const l of said) { if (/^(Into a town|A junction|A highway goes|Gravel (left|straight|right)|The road .*shut)/.test(l.text)) { assert.ok(l.left < 60, `${b.id}: ${l.text} ${l.left}`); far++; } if (/corner\.$|ahead\.$/.test(l.text) && !/^Tracks/.test(l.text)) assert.ok(w.marks.some(m => m.node === l.node && l.text.toLowerCase().startsWith(name(m)) && Math.hypot(m.x - l.x, m.y - l.y) * 135 < 60), `${b.id}: ${l.text}`); if (l.text === 'Tracks ahead.') assert.ok(w.edges[l.e].crossings.concat(...w.nodes[l.node].arms.map(a => w.edges[a.edge].crossings)).some(c => c.kind === 'rail' && Math.hypot(c.x - l.x, c.y - l.y) * 135 < 62)); } } assert.ok(far > 60, `${far}`);
}
{ // A lake's flat and off across the fields, so it's only said on a day you could see it
  const b = buildTrip(tripSpec('barlow', 2)), told = o => drive(b, null, { ...clear, ...o }).said.map(l => l.text), all = told(); assert.equal(all.filter(l => l === 'A lake on the left.').length, 1); assert.deepEqual(told({ lakes: false }), all.filter(l => !/lake/.test(l)));
}
{ // Round and back to the same junction, and round again: it's the same road, and it's all said again
  const b = trips.find(b => b.id === 'any-1-ordsinroad11'), at = 16, first = 19, loop = road(b.w, first, at), beside = loop.things.filter(t => t.m).map(t => name(t.m)); assert.equal(loop.to, at); assert.ok(beside.length > 2);
  let laps = 0; const { said } = drive(b, t => { if (laps < 3 && t.asked && !t.call && t.node === at) { laps++; const o = t.ways(); t.call = Object.keys(o).find(k => o[k] === first); } }), onto = said.flatMap((l, i) => (/^(Onto|Straight on)/.test(l.text) && l.e === first ? [i] : [])); assert.equal(onto.length, 3);
  for (const i of onto) { const next = said.slice(i + 1), lap = next.slice(0, next.findIndex(l => /^(Onto|Straight on)/.test(l.text))).filter(l => loop.run.some(r => r.e.id === l.e) && !/corner|straight ahead/.test(l.text)).map(l => l.text.toLowerCase()); assert.deepEqual(beside.filter(m => !lap.some(l => l.startsWith(`${m} on the `))), [], lap.join(' ')); }
}
{ // Turned round, it's all there again on the other side, and there's nothing about what they've turned their back on
  const b = buildTrip(tripSpec('barlow', 0)), barn = b.w.marks.find(m => m.edge === b.par.path[1]), len = b.w.edges[barn.edge].len; let turned = false;
  const { said } = drive(b, t => { if (!turned && t.e.id === barn.edge && t.s > (t.dir > 0 ? barn.s : len - barn.s) + 0.05) turned = t.uturn(); }), at = said.findIndex(l => /^Heading/.test(l.text)), on = said[at].e, after = said.slice(at).filter(l => l.e === on && l.dir === said[at].dir).map(l => l.text);
  assert.deepEqual([said[at - 1].text, ...after.slice(0, 2)], ['A red barn on the right.', 'Heading east.', 'A red barn on the left.']); assert.ok(!after.some(l => /bridge|bend/.test(l)), after.join(' '));
}
{ // On the map: every junction and town, and the roads between them the same from either end
  const flip = t => t.replace(/right|left/g, x => (x === 'left' ? 'right' : 'left')).replace(/into|out of/, x => (x === 'into' ? 'out of' : 'into')), copies = trips.map(b => [b, junctions(b.w, b.copy)]);
  for (const [b, all] of copies) {
    const { w } = b, arms = n => n.arms.filter(a => !w.edges[a.edge].unmapped), printed = w.nodes.filter(n => n.town || arms(n).length > 2), ringed = [b.copy.circle, b.copy.start].filter(Boolean);
    for (const n of printed) assert.ok(all.some(j => j.square === square(w, n)), `${b.id}: ${square(w, n)}`); assert.ok(all.length >= printed.length && all.length <= printed.length + 2, b.id);
    for (const o of ringed) { const j = all.filter(j => j.square === square(w, o)); assert.ok(j.some(j => j.about.some(a => a.startsWith('Circled') && a.includes(o.note))), `${b.id}: ${o.note}`); }
    const text = JSON.stringify(all), roads = all.flatMap(j => j.roads.map(r => ({ ...r, from: j.square }))); assert.doesNotMatch(text, /undefined|null|NaN|shut|new/, b.id);
    // The road there is the road back, with what's on it in the other order and on the other side. A bend or some woods can start before a thing from one end and after it from the other, and what a road changes to is only told from one.
    const plain = by => by.filter(t => !/^then |woods|bend/.test(t)), bends = by => by.filter(t => /bend/.test(t)).sort(), far = r => r.end.split(' ')[0];
    for (const r of roads.filter(r => /, to /.test(r.end))) { const by = r.by.map(flip).reverse(), to = r.end.slice(-2); assert.ok(roads.some(o => o.from === to && o.end.endsWith(r.from) && far(o) === far(r) && isDeepStrictEqual([plain(o.by), bends(o.by)], [plain(by), bends(by)])), `${b.id}: ${r.from} ${r.way}: ${r.by}. ${r.end}`); }
  }
  // Nothing that's changed since gets on it, and nothing that can't be read
  const now = ({ w, copy }) => junctions({ ...w, edges: w.edges.map(({ closed, ...e }) => e), marks: w.marks.filter(m => !m.fresh).map(({ gone, ...m }) => m) }, copy); let old = 0; for (const [b, all] of copies) if (b.old) { old++; assert.deepEqual(all, now(b), b.id); } assert.ok(old > 5);
  let hid = 0; for (const [b, all] of copies) { const { spot, hole } = b.copy.wear ?? {}; if (!spot) continue; hid++; const under = b.w.nodes.filter(n => Math.hypot(n.x - spot.x, n.y - spot.y) < spot.r), text = JSON.stringify(all); for (const n of under) { if (n.town) assert.ok(!text.includes(n.town.name), `${b.id}: ${n.town.name}`); const j = all.find(j => j.square === square(b.w, n)); assert.match(j.name, hole ? /^it’s torn away$/ : /^it’s under the coffee$/); assert.equal(j.roads.length, 0); } }
  // nor any landmark that's worn off or stained. The rest are on it twice, once from each end, unless the coffee's in the way
  let blurred = 0; for (const [b, all] of copies) { const { w, copy: { wear } } = b, by = all.flatMap(j => j.roads.flatMap(r => r.by)), beside = w.marks.filter(m => !m.fresh && (m.edge !== undefined ? !w.edges[m.edge].unmapped : !all.some(j => j.square === square(w, w.nodes[m.node])))), clear = beside.filter(m => legible(w, wear, m.mx, m.my)); blurred += beside.length - clear.length; for (const kind in KINDS) { const n = by.filter(t => t.startsWith(name({ kind }) + ' on the ')).length, can = 2 * clear.filter(m => m.kind === kind).length; assert.ok(wear?.spot ? n <= can : n === can, `${b.id}: ${n} of ${can}, ${kind}`); } }
  assert.ok(blurred > 10);
  assert.ok(hid > 8); assert.deepEqual([0, 44, 46, 180, 350].map(point), ['north', 'north-east', 'north-east', 'south', 'north']);
}

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, SAVE = 'left-at-the-barn.v1', on = () => { if (!localStorage.getItem('left-at-the-barn.v1')) localStorage.setItem('left-at-the-barn.v1', JSON.stringify({ words: true, drove: 1, honked: true })); };
const wait = (page, ms = 200) => page.waitForTimeout(ms), saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE), pick = (page, name) => page.locator('#page').getByRole('button', { name, exact: true }).tap(), strip = page => page.evaluate(() => { const w = document.getElementById('words'); return w.checkVisibility() ? w.textContent : null; });
const listen = page => page.evaluate(() => { window.told = []; window.shown = []; for (const [id, to] of [['heard', told], ['words', shown]]) new MutationObserver(() => { const t = document.getElementById(id).textContent.trim(); if (t) to.push(t); }).observe(document.getElementById(id), { childList: true }); });
// Goes on down the road like driveOn, but lets the page draw breath after each moment, so everything that's said along the way is heard.
const slowly = (page, secs, well = true) => page.evaluate(async ([secs, well]) => {
  const { car } = barn, I = car.inside, t = I.trip, path = I.built.par.path; for (let k = 0; k < secs * 30 && I.phase === 'drive'; k++) { if (well && t.asked && !t.call && t.node !== t.to && t.left < 50) { const o = t.ways(), w = Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1]); if (w) car.call(w); } car.tick(1 / 30); await null; }
}, [secs, well]);
{ // It's off till it's switched on, in the menu, and what they had before is as it was
  const page = await open('#barlow-1', { ...PHONE, extra: () => { if (!localStorage.getItem('left-at-the-barn.v1')) localStorage.setItem('left-at-the-barn.v1', JSON.stringify({ done: { 'ridge-1': 5 }, days: {}, best: {}, sound: false, relaxed: false, honked: true, last: 'ridge-1', drove: 3 })); } });
  await listen(page); await page.tap('#go'); await settled(page); await slowly(page, 6); await wait(page); assert.equal(await strip(page), null); assert.doesNotMatch((await page.evaluate(() => told)).join(' '), /bridge over the river|county road/);
  await page.tap('[data-tool=key]'); assert.equal(await page.locator('#page').getByText('Every junction').count(), 0); await pick(page, 'Back to the map'); await wait(page);
  const tall = () => page.evaluate(() => document.getElementById('view').getBoundingClientRect().height), before = await tall(); await page.tap('#menu'); const box = page.getByLabel('The road in words'); assert.equal(await box.isChecked(), false); await box.tap(); assert.equal(await box.isChecked(), true);
  const s = await saved(page); assert.deepEqual([s.words, s.done, s.sound, s.drove], [true, { 'ridge-1': 5 }, false, 3]); await pick(page, 'Drive on'); await wait(page); assert.ok(await tall() >= before - 1, 'the windshield’s no smaller');
  // From here it's on the strip, and it's read out, and nothing that's already gone by is
  await slowly(page, 10); await wait(page); const [told, shown] = await page.evaluate(() => [told.join(' '), shown.join(' ')]); assert.match(shown, /^On a county road, heading north\. /); for (const l of ['A junction: left, straight on or right.', 'A highway goes left and right.', 'Gravel straight on.', 'Onto a highway, heading west.']) assert.ok(told.includes(l) && shown.includes(l), `${l}: ${told} / ${shown}`); assert.doesNotMatch(shown, /river/);
  assert.equal(await page.getAttribute('#words', 'aria-hidden'), 'true', 'it’s only read out the once');
  // Lost? With everything in words, that is too, and the X is on the map as well
  await page.tap('#ask'); await wait(page, 100); await page.tap('#ask'); await driveOn(page, 10, false); assert.match(await page.textContent('#bubble'), /^They say we’re on Route 24, .+, heading west\. That’s square [A-D][1-4]\.$/); assert.equal(await page.evaluate(() => barn.car.map.copy.xs.length), 1);
  // The page has been loaded again: still on, and they're told where they were as far as they'd know
  await wait(page, 1200); await page.reload(); await page.waitForFunction(() => window.barn?.car.inCar()); await settled(page); await listen(page); await pick(page, 'Drive on'); await wait(page); await slowly(page, 3); assert.match(await page.evaluate(() => shown.join(' ')), /^On a highway, heading west\./);
  await page.tap('#over'); await driveOn(page, 900); await settled(page); assert.equal(await page.evaluate(() => barn.car.inside.phase), 'end'); assert.equal(await strip(page), null); await page.context().close();
}
{ // And the key has a page of every junction, which opens at the top, and a way back
  const page = await open('#barlow-1', { ...PHONE, extra: on }); await page.tap('[data-tool=key]'); await pick(page, 'Every junction, in words'); await wait(page);
  assert.deepEqual(await page.evaluate(() => [document.activeElement.id, document.activeElement.textContent, document.getElementById('page').scrollTop]), ['sheet-title', 'Every junction', 0]); const text = await page.innerText('#page'); assert.equal(await page.locator('#page h3').count(), junctions(trips[0].w, trips[0].copy).length); assert.match(text, /B1, the corner by the church\s+Circled: wedding\. The church is to the north\.\s+East, a county road: a grain elevator on the right\. 2 miles, to Rushlight, C1\./);
  await page.goBack(); await wait(page); assert.equal(await page.isVisible('#sheet'), false); assert.equal(await page.evaluate(() => barn.car.inside.phase), 'plan'); await page.context().close();
  // On Good luck where they're going isn't circled, and it isn't here either till it is
  const hard = await open('#any-2-findlong1346', { ...PHONE, extra: on }), read = async () => { await hard.tap('[data-tool=key]'); await pick(hard, 'Every junction, in words'); const t = await hard.innerText('#page'); await pick(hard, 'Back to the map'); await wait(hard); return t; };
  assert.equal(await hard.evaluate(() => !!barn.car.inside.built.where), true); assert.doesNotMatch(await read(), /Circled/); await hard.tap('#ring'); await wait(hard); assert.match(await read(), /Circled/); await hard.context().close();
  // A name's as good as it looks on this copy: one that's clear of the fold can be read, and one that's cut in two by it is only missing a letter. On the stained one, what's under the coffee can't be
  const worn = await open('#vesper-1', { ...PHONE, extra: on }); await worn.tap('[data-tool=key]'); await pick(worn, 'Every junction, in words'); const names = await worn.locator('#page h3').allInnerTexts(); for (const n of ['A3, Dogwood', 'C3, Turnip', 'D3, Sorrel', 'B5, Mercy']) assert.ok(names.includes(n), `${n}: ${names}`); await worn.context().close();
  const wet = await open('#percolator-2', { ...PHONE, extra: on }); await wet.tap('[data-tool=key]'); await pick(wet, 'Every junction, in words'); assert.ok((await wet.locator('#page h3').allInnerTexts()).includes('B4, it’s under the coffee')); await wet.context().close();
}
{ // Two in the car: whoever has the road has the strip, to read out, and whoever has the map has the page
  const page = await open('#barlow-1', { ...PHONE, extra: on }); await page.evaluate(() => barn.car.lend()); await page.tap('#go'); await settled(page); await driveOn(page, 7); assert.match(await strip(page), /woods|junction/); await page.context().close();
  const map = await open(`#map-barlow-1-${markOf(trips[0])}`, PHONE); await map.tap('#menu'); await map.getByLabel('The road in words').tap(); await pick(map, 'Back to the map'); await wait(map); assert.equal(await strip(map), null); await map.tap('[data-tool=key]'); await pick(map, 'Every junction, in words'); assert.match(await map.innerText('#page'), /A2, Ember/); await map.context().close();
}
{ // Nobody could see a lake in the dark, so nobody's told there's one. What's lit up is another matter
  for (const [id, secs, lake] of [['vesper-4', 45, false], ['barlow-3', 40, true]]) { const page = await open('#' + id, { ...PHONE, extra: on }); await listen(page); await page.tap('#go'); await settled(page); await slowly(page, secs); await wait(page); const said = await page.evaluate(() => told.join(' ') + shown.join(' ')); assert.equal(/A lake/.test(said), lake, `${id}: ${said}`); assert.match(said, /A lighthouse on the left\./); await page.context().close(); }
}
{ // Stopped at a junction with the map to look at, it's still up when they look back, however long that takes
  const page = await open('#barlow-1', { ...PHONE, extra: () => localStorage.setItem('left-at-the-barn.v1', JSON.stringify({ words: true, relaxed: true, drove: 1, honked: true })) }); await page.tap('#go'); await settled(page); await slowly(page, 90, false); await wait(page); assert.equal(await strip(page), 'A highway goes left and right. Gravel straight on.');
  await page.tap('#calls [data-way=left]'); await slowly(page, 6); await wait(page); assert.match(await strip(page), /^Onto a highway, heading west\./); await page.context().close();
}
{ // There's room for it on anything, with two lines of it, and nothing's in its way
  for (const [width, height] of [[320, 480], [320, 568], [360, 640], [375, 553], [390, 844], [667, 375], [844, 390], [768, 1024], [1280, 800]]) for (const id of ['barlow-1', 'ridge-3']) {
    const page = await open('#' + id, { viewport: { width, height }, hasTouch: true, extra: on }), where = `${id} at ${width}x${height}`; await page.tap('#go'); await settled(page);
    const bad = await page.evaluate(() => {
      const { car } = barn, I = car.inside, t = I.trip, path = I.built.par.path, box = id => document.getElementById(id).getBoundingClientRect(), out = [], all = document.createRange(); let two = 0, was = '';
      for (let k = 0; k < 90 * 30 && I.phase === 'drive'; k++) {
        if (t.asked && !t.call && t.node !== t.to && t.left < 40) { const o = t.ways(), w = Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1]); if (w) car.call(w); } car.tick(1 / 30);
        const el = document.getElementById('words'), b = document.getElementById('bubble'), said = el.textContent + b.textContent + b.hidden + b.className; if (said === was) continue; was = said; const w = box('words'), u = box('bubble');
        all.selectNodeContents(el); const foot = Math.max(...[...all.getClientRects()].map(r => r.bottom)); if (el.textContent && foot > box('dash').top) out.push('under the dash: ' + el.textContent);
        if (w.height > 20 && el.scrollHeight <= el.clientHeight) { if (/\. ./.test(el.textContent)) two++; } else out.push(el.textContent); if (!b.hidden && !b.classList.contains('tucked') && u.bottom > w.top) out.push('under ' + b.textContent);
      }
      const v = box('view'), w = box('words'), d = box('dash'), tools = [...document.querySelectorAll('#tools button')].filter(b => b.checkVisibility()).map(b => b.getBoundingClientRect()), lap = box('lap'); if (Math.abs(v.bottom - w.top) > 1 || w.bottom < d.top || v.height < 100) out.push(['stacked', v.height, v.bottom, w.top, w.bottom, d.top].join()); if (tools.some(b => b.top < lap.top - 0.5 || b.bottom > innerHeight)) out.push('tools'); if (!two) out.push('never two'); return out;
    }); assert.deepEqual(bad, [], where); await page.context().close();
  }
}
assert.deepEqual(problems, [], 'problems while using it');
await done();
