// Plays the game in Chromium through the real page:  node test/play.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { base, open, page, problems, cdp, done, driveOn, settled } from './site.mjs';

// ---- Driving it, with a finger ----
const touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
const state = () => page.evaluate(() => { const I = barn.car.inside, t = I.trip; return { id: I.built?.id, phase: I.phase, state: t?.state, call: t?.call, asked: t?.asked, clock: t?.clock, pace: t?.pace, uturns: t?.uturns, asks: t?.asks, v: t?.v, view: I.map.view && { ...I.map.view }, penny: I.map.copy?.penny, strokes: I.map.copy?.strokes.length, xs: I.map.copy?.xs.length, note: document.getElementById('note').innerText, bubble: document.getElementById('bubble').hidden ? '' : document.getElementById('bubble').textContent, kept: JSON.parse(localStorage.getItem('left-at-the-barn.v1') ?? '{}') }; });
const drive = (secs, well) => driveOn(page, secs, well);
async function swipe([x, y], [dx, dy]) {
  await touch('touchStart', [x, y]); for (let i = 1; i <= 6; i++) await touch('touchMove', [x + dx * i / 6, y + dy * i / 6]);
  await page.waitForTimeout(120); await touch('touchMove', [x + dx, y + dy + 1]); // let go at rest, as a hand does: Chromium reads a sudden stop as a flick, and eats the next tap
  await touch('touchEnd'); await page.waitForTimeout(60);
}
const back = async () => { const landed = page.evaluate(() => new Promise(r => addEventListener('popstate', () => setTimeout(r), { once: true }))); await page.goBack(); await landed; }; // on a busy machine the page is a while finding out
const out = async () => { await back(); if (await page.isVisible('#sheet')) await back(); }; // all the way to the glovebox: while they're driving, the first one's only the menu
const middle = async sel => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };

// The glovebox: today's trip, six maps with four trips on each, and any road.
assert.equal(await page.locator('.map').count(), 6); assert.equal(await page.locator('.map button').count(), 24); assert.equal(await page.locator('#levels button').count(), 3);
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'the glovebox scrolls sideways on a phone');
assert.equal(await page.locator('.map .next').innerText().then(t => t.includes('You have the rings')), true, 'it says where to start');

// The trips are the same ones here as they are in Node, which is where test/trips.txt was written: the first and last on each map, a few days and a few roads.
{
  const all = (await readFile(new URL('trips.txt', import.meta.url), 'utf8')).trim().split('\n'), some = all.filter((_, i) => i < 24 ? i % 4 === 0 || i % 4 === 3 : i % 6 === 0);
  const theirs = await page.evaluate(async ids => { const { specs, print } = await import('./test/prints.mjs'), { buildTrip } = await import('./js/trips.js'); return specs().filter(s => ids.includes(s.id)).map(s => print(buildTrip(s))); }, some.map(l => l.split(' ')[0]));
  assert.ok(some.length > 30); assert.deepEqual(theirs, some, 'Chromium has different trips');
}

// Get in. The note says where you're going, and nothing moves until you say.
await page.tap('.map .next');
let s = await state(); assert.deepEqual([s.id, s.phase, s.state], ['barlow-1', 'plan', 'parked']); assert.match(s.note, /church, by 3:00/); assert.match(page.url(), /#barlow-1$/);
// Drag the map, pinch it, set a penny down on it and pick it up again, draw on it, and rub that out.
const m = await middle('#map'), v0 = s.view;
await touch('touchStart', [m[0] - 40, m[1]], [m[0] + 40, m[1]]); for (let i = 1; i <= 6; i++) await touch('touchMove', [m[0] - 40 - i * 9, m[1]], [m[0] + 40 + i * 9, m[1]]); await touch('touchEnd'); await page.waitForTimeout(60);
s = await state(); assert.ok(s.view.k > v0.k * 1.5, 'pinched closer');
await swipe(m, [60, 30]);
assert.ok((await state()).view.x < s.view.x - 0.3, 'dragged along'); assert.equal((await state()).penny, null, 'a drag isn’t a tap');
await page.touchscreen.tap(...m); assert.ok((await state()).penny, 'a penny on the map'); await page.touchscreen.tap(...m); assert.equal((await state()).penny, null, 'and off');
await page.tap('[data-tool=pencil]'); await swipe(m, [60, 30]);
assert.equal((await state()).strokes, 1); await page.tap('[data-tool=rub]'); assert.equal((await state()).strokes, 0); await page.tap('[data-tool=pencil]');
await page.tap('[data-tool=turn]'); await page.waitForTimeout(400); assert.equal((await state()).view.rot, 90); for (let i = 0; i < 3; i++) { await page.tap('[data-tool=turn]'); await page.waitForTimeout(400); } assert.equal((await state()).view.rot, 0);
await page.tap('[data-tool=key]'); assert.ok(await page.locator('.keys div').count() > 18); await page.tap('#page button'); await page.waitForTimeout(150); assert.equal(await page.isVisible('#sheet'), false);

// Set off, and be asked at the junction.
await page.tap('#go'); await page.waitForTimeout(400);
s = await state(); assert.deepEqual([s.phase, s.state], ['drive', 'drive']); assert.ok(s.v > 0.5, 'moving');
await drive(9, false); s = await state(); assert.equal(s.asked, true); assert.match(s.bubble, /way/i);
assert.ok(await page.isVisible('#sign'), 'the signpost is up close'); assert.match(await page.locator('#sign').innerText(), /Satchel/);
await page.tap('[data-way=left]'); s = await state(); assert.equal(s.call, 'left'); assert.equal(await page.getAttribute('[data-way=left]', 'aria-pressed'), 'true');
// The signpost and the calls are road-sign green, boards and all.
for (const sel of ['#sign', '[data-way=straight]']) assert.deepEqual(await page.locator(sel).evaluate(x => { const c = getComputedStyle(x); return [c.backgroundColor, c.boxShadow !== 'none']; }), ['rgb(36, 102, 79)', true], sel + ' has lost its green');
await page.tap('[data-pace=easy]'); assert.equal((await state()).pace, 'easy'); await page.tap('[data-pace=cruise]');
// The menu stops everything, and Back closes it.
await page.tap('#menu'); s = await state(); await page.waitForTimeout(300); assert.equal((await state()).clock, s.clock, 'paused'); await page.goBack(); await page.waitForTimeout(150); assert.equal(await page.isVisible('#sheet'), false); assert.equal((await state()).phase, 'drive', 'still in the car');
// A drag that slips off the edge of the screen isn't a Back.
await touch('touchStart', [6, m[1]]); await touch('touchCancel'); await page.goBack(); await page.waitForTimeout(150); assert.equal((await state()).id, 'barlow-1', 'a slip off the edge stays in the car');
await drive(200); await page.waitForTimeout(100);
s = await state(); assert.equal(s.phase, 'end'); assert.equal(s.kept.done['barlow-1'], 7, 'all three stamps, and kept'); assert.match(await page.locator('#end').innerText(), /to spare[\s\S]*slept the whole way[\s\S]*Never lost/);
await page.tap('#after .big'); s = await state(); assert.deepEqual([s.id, s.phase], ['barlow-2', 'plan'], 'and on to the next');

// Done badly: turned round, asked, and the X goes on the map.
await page.tap('#go'); await drive(5, false); await page.tap('#round'); await drive(4, false); assert.equal((await state()).uturns, 1);
await page.tap('#ask'); assert.equal((await state()).asks, 0, 'asking takes two taps'); await page.tap('#ask'); await drive(5, false); s = await state(); assert.deepEqual([s.asks, s.xs, s.state], [1, 1, 'over']);
await page.tap('#over'); assert.equal((await state()).state, 'drive');
await page.evaluate(() => { const t = barn.car.inside.trip; t.to = t.node; }); await drive(120, false); s = await state(); assert.equal(s.phase, 'end'); assert.equal(s.kept.done['barlow-2'] & 4, 0); assert.match(await page.locator('#end').innerText(), /Turned round once, asked once/);
assert.ok(await page.isVisible('#best')); await page.tap('#best'); assert.match(await page.locator('#end').innerText(), /A good way: [\d.]+ miles/);
await page.tap('#after .plain'); assert.equal((await state()).phase, 'plan', 'again');

// The keyboard can do all of it.
await settled(page); await page.keyboard.press('Enter'); await page.waitForTimeout(100); assert.equal((await state()).phase, 'drive');
await page.keyboard.press('ArrowRight'); assert.equal((await state()).call, 'right'); await page.keyboard.press('ArrowRight'); assert.equal((await state()).call, null, 'the same again takes it back'); await page.keyboard.press('1'); assert.equal((await state()).pace, 'easy'); await page.keyboard.press('Escape'); assert.ok(await page.isVisible('#sheet')); await page.keyboard.press('Escape'); await page.waitForTimeout(150); assert.equal(await page.isVisible('#sheet'), false);
// Back goes to the glovebox, where the stamps are, by way of the menu when they're driving.
await back(); assert.deepEqual([await page.isVisible('#sheet'), (await state()).phase], [true, 'drive']); await back(); assert.ok(await page.isVisible('#home')); assert.equal(await page.locator('.map button').first().locator('.st.has').count(), 3);

// Today's trip, a random road, a link to either, and a link to nothing.
await page.tap('#today'); s = await state(); assert.match(s.id, /^day-\d{4}-\d\d-\d\d$/); const url = page.url(); await page.tap('#go'); await drive(300); s = await state(); assert.equal(s.phase, 'end'); assert.equal(s.kept.days[s.id.slice(4)], 7); await page.goBack(); await page.waitForTimeout(150);
for (let i = 0; i < 3; i++) { await page.locator('#levels button').nth(i).tap(); await settled(page); assert.match((await state()).id, new RegExp(`^any-${i}-[a-z0-9]{12}$`)); await page.tap('#go'); await drive(400); assert.equal((await state()).phase, 'end'); await page.goBack(); await page.waitForTimeout(150); assert.ok(await page.isVisible('#home')); }
await page.goto('about:blank'); await page.goto(url); await page.waitForFunction(() => window.barn); assert.match((await state()).id, /^day-/); await page.tap('#menu'); await page.locator('#page .list button').last().tap(); await page.waitForTimeout(200); assert.ok(await page.isVisible('#home'), 'out to the glovebox from a link');
await page.goto('about:blank'); await page.goto(base + '#%E0%A4%A'); await page.waitForFunction(() => window.barn); assert.ok(await page.isVisible('#home'));
await page.goto('about:blank'); await page.goto(base + '#nowhere-9'); await page.waitForFunction(() => window.barn); assert.ok(await page.isVisible('#home'));

// Every size it's likely to be: nothing scrolls sideways, every button is on the screen, and the note isn't cut off.
for (const [w, h] of [[320, 568], [360, 640], [390, 844], [430, 932], [844, 390], [667, 375], [768, 1024], [1280, 800], [1920, 1080]]) {
  await page.setViewportSize({ width: w, height: h }); await page.evaluate(() => barn.go('barlow-3')); await page.waitForTimeout(120);
  const off = () => page.evaluate(() => [...document.querySelectorAll('#car button')].filter(b => b.offsetParent && !b.closest('[hidden]')).filter(b => { const r = b.getBoundingClientRect(); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.width < 30 || r.height < 30 || b.scrollWidth > b.clientWidth + 1; }).map(b => b.id || b.textContent));
  assert.deepEqual(await off(), [], `planning at ${w}x${h}`); assert.equal(await page.evaluate(() => { const n = document.getElementById('note'); return n.scrollHeight <= n.clientHeight + 2; }), true, `the note fits at ${w}x${h}`);
  await page.tap('#go'); await page.waitForTimeout(60); assert.deepEqual(await off(), [], `driving at ${w}x${h}`); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.ok(await page.evaluate(() => { const r = document.getElementById('map').getBoundingClientRect(); return r.width > 200 && r.height > 180; }), `room for the map at ${w}x${h}`);
  await out();
}
// What's said never covers the signpost, whoever says it.
for (const [w, h] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
  await page.setViewportSize({ width: w, height: h }); await page.evaluate(() => barn.go('barlow-1')); await page.tap('#go'); await drive(9, false); await page.waitForSelector('#sign:visible');
  for (const back of [false, true]) assert.deepEqual(await page.evaluate(back => { barn.car.inside.say('Left, straight or right? Take your time, there’s nobody behind us.', { back }); const p = document.getElementById('bubble').getBoundingClientRect(), q = document.getElementById('sign').getBoundingClientRect(), g = document.getElementById('dash')?.getBoundingClientRect(); return [p.right <= q.left || p.top >= q.bottom, p.left >= 0, !g || p.bottom <= g.top + 1]; }, back), [true, true, true], `${back ? 'the back seat' : 'the driver'} at ${w}x${h}`);
  await out();
}
// By the road, only the boards that face the car have words on them. The rest are for whoever's coming the other way, and would send you wrong. And the one that's up on the windshield to be read isn't there twice.
const boards = await page.evaluate(async () => {
  const [{ Scene, signFor }, { MAPS }, { makeWorld, along, bearing }, { M }] = await Promise.all(['scene', 'trips', 'world', 'trip'].map(f => import(`./js/${f}.js`))), cv = document.createElement('canvas'), s = new Scene(cv), said = [], wrong = []; let signs = 0, towns = 0, here = null;
  s.resize(600, 400, 1); s.sky = s.ground = s.roads = s.hazeOver = () => {}; s.c.fillText = t => said.push(t); s.mesh = function (it, ...a) { if (Math.hypot(it.x - here.x * M, it.y - here.y * M) < 90) Scene.prototype.mesh.call(this, it, ...a); }; // wide, so everything at this junction is in view, and nothing from the next one
  for (const m of MAPS) {
    const w = makeWorld(m.world); w.signs = 2; s.show(w, 'clear');
    for (const n of w.nodes) for (const a of n.arms) {
      here = n;
      const e = w.edges[a.edge], look = (metres, out, read) => { const at = metres / M, p = along(e, e.a === n.id ? at : e.len - at), away = e.a === n.id === out ? 0 : 180; said.length = 0; s.render({ x: p.x * M, y: p.y * M, h: bearing(p.dx, p.dy) + away }, { t: 1, read: read ? `${n.id}:${a.edge}` : '' }); return [said.filter(t => /^[←↑→]/.test(t)).map(t => t.slice(2)).sort().join(), said.filter(t => /^POP/.test(t)).join()]; };
      const mine = n.arms.length > 2 ? signFor(w, n, a).map(x => x.short).sort().join() : ''; if (mine) signs++; if (n.town) towns++;
      for (const [metres, out, want, read] of [[55, false, [mine, '']], [110, false, [mine, n.town ? 'POP. ' + n.town.pop : '']], [14, true, ['', '']], [50, true, ['', '']], [44, false, ['', ''], true]]) { const got = look(metres, out, read); if (got.join('|') !== want.join('|')) wrong.push([m.id, n.id, a.edge, metres, out ? 'leaving' : 'coming in', got, want]); }
    }
  }
  return { signs, towns, wrong };
});
assert.ok(boards.signs > 100 && boards.towns > 50, JSON.stringify([boards.signs, boards.towns])); assert.deepEqual(boards.wrong, [], 'boards that face the other way can be read');
// A way that isn't there, called as the car goes into the turn: the driver says so and carries on, and the drive doesn't stop.
await page.evaluate(() => barn.go('barlow-1')); await page.tap('#go');
const lateOne = await page.evaluate(() => {
  const { car } = barn, I = car.inside, t = I.trip, path = I.built.par.path; I.stop();
  for (let k = 0; k < 9000; k++) {
    if (t.ready && t.node !== t.to) {
      const o = t.ways(), good = Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1]), bad = ['left', 'straight', 'right'].find(x => t.hears()[x] === undefined);
      if (!t.call) car.call(good); if (bad && t.asked && t.left < 3) { car.call(bad); car.tick(1 / 30); const said = document.getElementById('bubble').textContent, pressed = document.querySelector('#calls [aria-pressed=true]')?.dataset.way; for (let i = 0; i < 60; i++) car.tick(1 / 30); return { good, said, pressed, on: path.indexOf(t.e.id) > 0, v: t.v }; }
    }
    car.tick(1 / 30);
  }
});
assert.match(lateOne.said, new RegExp(`Too late, I’m going .*${lateOne.good}`)); assert.equal(lateOne.pressed, lateOne.good); assert.ok(lateOne.on && lateOne.v > 5, 'still driving'); await out();
// Another way, tapped as the car goes into the turn: the driver says it's too late, the button that's lit stays lit, and nothing's called for the junction after.
await page.evaluate(() => barn.go('barlow-1')); await page.tap('#go'); await page.evaluate(() => { const { car } = barn, t = car.inside.trip; car.inside.stop(); while (!t.asked) car.tick(1 / 30); car.call('left'); while (t.left > 6) car.tick(1 / 30); });
const lit = () => page.evaluate(() => [[...document.querySelectorAll('#calls [aria-pressed=true]')].map(b => b.dataset.way), document.getElementById('bubble').textContent]), first = await page.evaluate(() => barn.car.inside.trip.e.id);
await page.tap('[data-way=left]'); await drive(0.05, false); assert.ok(!/Too late/.test((await lit())[1]), 'the same again needs no answer'); await page.tap('[data-way=right]'); await drive(0.05, false); assert.deepEqual(await lit(), [['left'], 'Too late, I’m going left.']);
await drive(2, false); assert.notEqual(await page.evaluate(() => barn.car.inside.trip.e.id), first); assert.deepEqual((await lit())[0], []); assert.equal((await state()).call, null); await out();
// Getting there just before, just after and a minute after: the dash, the driver and the card all go by the same clock.
{
  const at = []; let took = 0;
  for (const by of [null, -0.4, 0.4, 1.01]) { // the first time only to see how long it takes
    await page.evaluate(() => barn.go('barlow-1'));
    const end = await page.evaluate(async ([by, took]) => {
      const { LINES } = await import('./js/lines.js'), { car } = barn, I = car.inside, t = I.trip, path = I.built.par.path, $ = id => document.getElementById(id); car.setOff(); I.stop(); if (by !== null) t.clock = t.due + by - took; const from = t.clock; let late = false;
      for (let k = 0; k < 9000 && I.phase === 'drive'; k++) { if (t.asked && !t.call) { const o = t.ways(); car.call(Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1])); } car.tick(1 / 30); late ||= LINES.late.includes($('bubble').textContent); }
      car.card(); I.dials(); return { took: t.clock - from, dash: $('clock').textContent, red: $('clock').parentElement.classList.contains('late'), late, card: document.querySelector('#end .book span').textContent, stamp: t.stamps.time };
    }, [by, took]);
    if (by === null) took = end.took; else at.push([end.dash, end.red, end.late, end.stamp, end.card]); await out();
  }
  assert.deepEqual(at, [['2:59', false, false, true, 'On time, with 1 minute to spare'], ['3:00', false, false, true, 'On time, just'], ['3:01', true, true, false, 'Late by 1 minute']]);
}
// The dial counts from the last junction, straight on or not, which is what it says it does. Where it's counting from somewhere else it says so.
{
  await page.evaluate(() => barn.go('barlow-4')); const says = () => page.locator('#trip').evaluate(x => [...x.children].map(c => c.textContent)); assert.deepEqual(await says(), ['0.0', 'since you woke'], 'asleep, you missed the junction'); await page.tap('#go'); await page.evaluate(() => barn.car.inside.stop()); await drive(4, false);
  await page.tap('#trip'); assert.deepEqual(await says(), ['0.0', 'since you tapped']); await drive(2, false); await page.tap('#round'); await drive(0.1, false); await page.evaluate(() => barn.car.inside.dials()); assert.deepEqual(await says(), ['0.0', 'since the U-turn']); await out();
  await page.evaluate(() => barn.go('barlow-1')); assert.deepEqual(await says(), ['0.0', 'since the junction']); await out();
  await page.evaluate(() => barn.go('barlow-4')); const turns = await page.evaluate(() => {
    const { car } = barn, I = car.inside, t = I.trip, path = I.built.par.path, out = []; car.setOff(); I.stop(); let way, e = t.e, big = false;
    for (let k = 0; k < 9000 && I.phase === 'drive'; k++) { if (t.asked && !t.call) { const o = t.ways(); car.call(way = Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1])); } big = t.ready; car.tick(1 / 30); if (t.e !== e && I.phase === 'drive') { e = t.e; if (big) { I.dials(); out.push([way, document.getElementById('miles').textContent]); } } }
    return out;
  });
  assert.ok(turns.some(([way]) => way === 'straight') && turns.some(([way]) => way !== 'straight'), JSON.stringify(turns)); for (const [way, miles] of turns) assert.equal(miles, '0.0', way); assert.equal(await page.locator('#trip small').textContent(), 'since the junction'); await out();
}
// Starting out on gravel: the driver sees everybody in before there's anything to say about the road.
await page.evaluate(() => barn.go('ridge-1')); await page.tap('#go');
{
  const said = await page.evaluate(async () => { const { LINES, BACK } = await import('./js/lines.js'), { car } = barn, out = []; car.inside.stop(); for (let i = 0; i < 240; i++) { const b = document.getElementById('bubble'), text = b.hidden ? '' : b.textContent; if (text && text !== out.at(-1)?.text) out.push({ text, at: +(i / 30).toFixed(1), gravel: LINES.gravel.includes(text), off: BACK.cat.off.includes(text) }); car.tick(1 / 30); } return out; });
  assert.ok(said[0].off, 'setting off: ' + JSON.stringify(said)); const g = said.findIndex(s => s.gravel); assert.ok(g > 0 && said[g].at > 3.5, 'the gravel is left till they’ve set off: ' + JSON.stringify(said));
}
await out();
// Pulled over for two minutes by the dash, the driver mentions it, once for each stop. Not if there's no hurry, or if you've been and asked. The first Step on it of a trip gets a word as well, though never over a question.
{
  const page = await open('#barlow-1', { viewport: { width: 390, height: 844 }, extra: `localStorage.setItem('left-at-the-barn.v1', '{"drove":3}')` }), got = await page.evaluate(async () => {
    const { LINES } = await import('./js/lines.js'), { car } = barn, I = car.inside, b = document.getElementById('bubble'), says = l => !b.hidden && l.includes(b.textContent), dash = () => Math.floor(I.trip.clock);
    const wait = (secs, list = LINES.two) => { const at = [], from = dash(); let was = false; for (let i = 0; i < secs * 30; i++) { car.tick(1 / 30); const now = says(list); if (now && !was) at.push(dash() - from); was = now; } return at; }, set = (relaxed = false) => { barn.go('barlow-1'); car.setOff(); I.stop(); I.trip.relaxed = relaxed; wait(5); }, over = () => { car.over(); while (I.trip.v) car.tick(1 / 30); };
    set(); over(); const twice = [wait(40)]; car.over(); wait(1); over(); twice.push(wait(20)); set(true); over(); const relaxed = wait(40); set(); over(); car.ask(); car.ask(); const asked = wait(40);
    const step = () => { car.pace('cruise'); car.pace('step'); return says(LINES.step); }; set(); const first = [step(), step(), (wait(9), step())]; set(); while (!I.trip.asked) car.tick(1 / 30); const posed = [step(), says(LINES.junction)]; return { twice, relaxed, asked, first, posed };
  });
  assert.deepEqual(got, { twice: [[2], [2]], relaxed: [], asked: [], first: [true, true, false], posed: [false, true] }); await page.context().close();
}
// Asking, and then changing your mind: driving on, a call and turning round all let it go, and the car doesn't ask by itself at the next stop.
for (const what of ['#over', '[data-way=left]', '#round']) {
  await page.evaluate(() => barn.go('barlow-1')); await page.tap('#go'); await drive(4, false); const wide = () => page.evaluate(() => [...document.querySelectorAll('#gears button')].map(b => Math.round(b.getBoundingClientRect().width))), was = await wide();
  await page.tap('#ask'); assert.equal(await page.innerText('#ask'), 'Sure? 6 min'); assert.deepEqual(await wide(), was, 'the others stay where they are'); await page.tap('#ask'); assert.equal(await page.innerText('#ask'), 'Asking…'); assert.deepEqual(await wide(), was);
  await page.tap(what); assert.equal(await page.innerText('#ask'), 'Ask', `${what} lets it go`); await drive(14, false); s = await state(); assert.deepEqual([s.asks, s.xs], [0, 0], `nobody asked after ${what}`); await out();
}
// The first time out, a few things to know: each comes up once, when there's one to look at, and stays up as long as it takes to read. After that there's none of it.
{
  const lines = async (id, how = 'path', pace = '') => { // what's said, and when, driving the good way (or the quick one)
    await page.evaluate(id => barn.go(id), id);
    const said = await page.evaluate(([how, pace]) => {
      const { car } = barn, I = car.inside, t = I.trip, path = how === 'path' ? I.built.par.path : I.built.par.quick.path, out = [], b = document.getElementById('bubble'); car.setOff(); I.stop();
      for (let k = 0; k < 9000 && I.phase === 'drive'; k++) {
        const text = b.hidden ? '' : b.textContent, was = out.at(-1); if (text !== was?.text) { if (was) was.secs = t.t - was.at; out.push({ text, at: t.t, rail: t.far('rail') }); }
        if (t.asked && !t.call) { for (let i = 0; i < 20; i++) car.tick(1 / 30); const o = t.ways(); car.call(Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1])); } if (pace && t.far('rail') < 40) car.pace(pace); car.tick(1 / 30);
      }
      return out;
    }, [how, pace]); await out(); return said;
  };
  const known = [/^Watch for things that are on the map\. Barns, churches, bridges\.$/, /Left, straight or right, down there\.$/, /^You can call the next one now/, /^Gravel\. That’s the dashed line on the map\. Easy keeps it quiet\.$/, /^Tracks ahead\. Tap Easy\.$/], which = said => said.filter(s => s.text).map(s => known.findIndex(k => k.test(s.text))).filter(i => i >= 0);
  const afresh = async () => { await page.goto('about:blank'); await page.goto(base); await page.evaluate(() => localStorage.clear()); await page.goto('about:blank'); await page.goto(base); await page.waitForFunction(() => window.barn); };
  for (const [id, how, want] of [['barlow-1', 'path', [0, 1, 2, 4]], ['barlow-1', 'quick', null], ['lakes-1', 'path', [0, 1, 2, 3]], ['ridge-1', 'path', [0, 4, 3, 2, 1]], ['pickett-1', 'path', null]]) {
    await afresh(); const said = await lines(id, how), all = JSON.stringify(said.map(s => [s.text, +s.at.toFixed(1), +(s.secs ?? 0).toFixed(1)])); if (want) assert.deepEqual(which(said), want, `${id}: ${all}`);
    assert.equal(said[0].at, 0, all); assert.match(said[0].text, known[0]); assert.ok(said[0].secs > 4.9, all); assert.equal(new Set(which(said)).size, which(said).length, 'each once: ' + all);
    for (const s of said) { const i = known.findIndex(k => k.test(s.text)); if (i === 3) assert.ok(s.secs > 4.9, all); if (i === 2) assert.ok(s.secs > 4.9, all); if (i === 4) assert.ok(s.secs > 3.9 && s.rail > 30 && s.rail < 95, all); }
    assert.deepEqual(which(await lines(id, how)), [], `${id}: the second time out it’s only small talk`);
  }
  // (On the ridge the cat's stirring as they come to the first junction, and that's answered before there's been time to ask, so how to answer is said at the second.)
  await afresh(); const quick = (await lines('barlow-1', 'path', 'easy')).find(s => known[4].test(s.text)); assert.ok(quick.secs < 3.9, 'done as it says, it goes');
}
// Somebody stirring or waking is up for as long as it takes to read, whatever comes along meanwhile, and a question that's had to wait for it, or been cut off by it, is asked after it. A river isn't mentioned with a question about to be.
{
  const page = await open('#barlow-1', { viewport: { width: 390, height: 844 }, extra: `localStorage.setItem('left-at-the-barn.v1', '{"drove":3}')` }), got = await page.evaluate(async () => {
    const { MAPS } = await import('./js/trips.js'), { LINES, BACK } = await import('./js/lines.js'), back = Object.values(BACK), b = document.getElementById('bubble'), read = s => 0.9 + s.length * 0.035, out = { stir: 0, close: 0, woke: 0, river: 0, asked: 0, cut: [], lost: [] };
    const news = s => (back.some(x => x.stir.includes(s)) ? 'stir' : back.some(x => x.close.includes(s)) ? 'close' : back.some(x => x.woke.some(w => s.endsWith(w))) ? 'woke' : LINES.bridge.includes(s) ? 'river' : null), asks = new Set([...LINES.junction, ...LINES.wait, ...LINES.honk, ...LINES.longer]);
    for (const m of MAPS) for (let i = 1; i < 5; i++) for (const [waits, often] of [[false, 0], [true, 0], [true, 5.3]]) { // told early, or when they've stopped and wondered a while; and somebody in the back who's up and down the whole way
      barn.go(`${m.id}-${i}`); const { car } = barn, I = car.inside, t = I.trip, { path } = I.built.par, id = `${I.built.id}${waits ? ', waiting' : ''}${often ? ', restless' : ''}`; car.setOff(); I.stop(); let was = null, since = 0, up = 0, most = 0, next = often;
      const look = () => { const text = b.hidden || b.classList.contains('tucked') ? '' : b.textContent; if (text === was) return; const kind = was && news(was); if (kind && I.phase === 'drive' && !(often && kind === 'river')) { out[kind]++; if (t.t - since < read(was) - 0.05) out.cut.push(`${id}: ${was} (${(t.t - since).toFixed(1)} s, then ${text})`); } was = text; since = t.t; };
      for (let k = 0; k < 30 * 900 && I.phase === 'drive'; k++) {
        if (t.ready && !t.call && t.node !== t.to && (waits ? t.waited > 4 : t.left < 150)) { const o = t.ways(); if (waits) { out.asked++; if (most < 0.99) out.lost.push(`${id}, junction ${t.node}`); } car.call(Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1])); look(); up = most = 0; }
        if (often && t.t > next) { next += often; if (!t.awake) { t.nap = 41; t.jolt([2, 28, 50, 2, 28][Math.round(next / often) % 5], 'tracks'); } }
        car.tick(1 / 30); look(); if (asks.has(was)) { up += 1 / 30; most = Math.max(most, up / read(was)); } else if (!was) up = 0;
      }
    }
    return out;
  });
  assert.deepEqual([got.cut, got.lost], [[], []]); assert.ok(got.stir > 40 && got.close > 40 && got.woke > 40 && got.river > 25 && got.asked > 150, JSON.stringify(got)); await page.context().close();
}
// Where they pull up, you turn to look at what you came for, and it's there to be seen, clear of the mirror's middle, when the card goes up over it. The car hasn't moved, so the compass hasn't. At a town there's only the board to look round at, and not far, and nothing at all if nobody's put one up.
{
  const page = await open('#barlow-1', { viewport: { width: 390, height: 844 }, extra: `localStorage.setItem('left-at-the-barn.v1', '{"drove":3}')` });
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion }); const got = await page.evaluate(async () => {
      const { MAPS } = await import('./js/trips.js'), out = { marks: 0, towns: 0, round: 0, wrong: [], secs: new Set() }, { car } = barn, says = () => document.getElementById('ball').getAttribute('aria-label');
      for (const m of MAPS) for (let i = 1; i < 5; i++) {
        barn.go(`${m.id}-${i}`); const I = car.inside, t = I.trip, { w, par: { path } } = I.built, S = I.scene; car.setOff(); I.stop();
        for (let k = 0; k < 9000 && I.phase === 'drive'; k++) { if (t.ready && !t.call && t.node !== t.to) { const o = t.ways(); car.call(Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1])); } car.tick(1 / 30); }
        I.draw(); const mark = w.nodes[t.to].town ? null : w.marks.find(x => x.node === t.to && !x.gone && !x.fresh), it = mark && [...S.set.grid.values()].flat().find(x => w.marks[x.mark] === mark), h = t.pose().h, compass = says(), heads = []; let n = 0; const from = JSON.stringify(t.pose());
        while (I.phase === 'there' && n < 150) { I.draw(); heads.push(S.h); car.tick(1 / 30); n++; } if (!I.built.fireworks) out.secs.add(Math.round(n / 3) / 10); I.draw(); const x = it && S.at(it.x, it.y, 3)?.[0] / S.W, board = S.theirs && S.at(S.theirs.x, S.theirs.y, 1.5)?.[0] / S.W;
        if (it) out.marks++; else out.towns++; if (Math.max(...heads.map((h, k) => Math.abs(h - (heads[k - 1] ?? h)))) > 1 && Math.abs(S.h - h) > 40) out.round++;
        if (I.phase !== 'end' || says() !== compass || JSON.stringify(t.pose()) !== from || (it ? !(x > 0.12 && x < 0.88) || S.h !== heads.at(-1) || Math.abs(x - 0.5) < 0.1 : !S.theirs ? heads.some(x => x !== h) || S.h !== h : Math.abs(S.h - h) > 24.01 || S.h !== heads.at(-1) || !(board > 0.05 && board < 0.95))) out.wrong.push([I.built.id, mark?.kind, x, S.h - h, board]);
      }
      return { ...out, secs: [...out.secs] };
    });
    assert.deepEqual([got.marks, got.towns, got.wrong], [11, 13, []], reducedMotion); assert.ok(got.secs.length === 1 && Math.abs(got.secs[0] - (reducedMotion === 'reduce' ? 0.8 : 1.9)) < 0.11, JSON.stringify(got.secs)); assert.ok(reducedMotion === 'reduce' ? got.round === 0 : got.round > 5, `${got.round} turned to`);
  }
  await page.context().close();
}
// With the card, your way goes on the map in pen as you watch, and then the good way in highlighter. Where you asked stays marked. Turned, or over to another trip, it doesn't go on after.
{
  const page = await open('#barlow-1', { viewport: { width: 390, height: 844 }, hasTouch: true, extra: `localStorage.setItem('left-at-the-barn.v1', '{"drove":3}')` }), there = async (id, asks = 0) => { await page.evaluate(id => barn.go(id), id); await page.tap('#go'); await page.evaluate(n => { const { trip: t, map } = barn.car.inside; if (n) { t.asks = n; map.copy.xs.push({ x: 3, y: 3, h: 90 }); } }, asks); return page.evaluate(() => { const { car } = barn, I = car.inside, t = I.trip, { path } = I.built.par; for (let k = 0; k < 9000 && I.phase === 'drive'; k++) { if (t.ready && !t.call && t.node !== t.to) { const o = t.ways(); car.call(Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1])); } car.tick(1 / 30); } car.card(); return { ...I.map.copy.drawn }; }); };
  // How much of each is on, frame by frame for so many seconds, and whether there's ink at the far end of your way
  const watch = secs => page.evaluate(secs => new Promise(done => { const { map } = barn.car.inside, seen = [], t0 = performance.now(); const go = () => { const { drawn } = map.copy; seen.push([drawn.track ?? 1, drawn.best ?? 1]); if (performance.now() - t0 < secs * 1000) requestAnimationFrame(go); else done(seen); }; go(); }), secs);
  const ink = () => page.evaluate(() => { const { map } = barn.car.inside, blue = p => { const [x, y] = map.toScreen(...p), d = map.c.getImageData(Math.round(x * map.d) - 2, Math.round(y * map.d) - 2, 5, 5).data; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > d[i] + 60 && d[i] < 90) return true; return false; }, { track } = map.copy; return [0.1, 0.9].map(k => blue(track[Math.floor(track.length * k)])); });
  assert.deepEqual(await there('barlow-2'), { track: 0, best: 0 }); const seen = await watch(3), at = k => seen.map(s => s[k]), up = l => l.every((v, i) => !i || v >= l[i - 1]);
  assert.ok(up(at(0)) && up(at(1)) && at(0).filter(v => v > 0 && v < 1).length > 2 && at(1).filter(v => v > 0 && v < 1).length > 1, 'a bit at a time'); assert.equal(seen.some(([a, b]) => a < 1 && b > 0), false, 'yours, and then the good way'); assert.deepEqual([seen.at(-1), await ink()], [[1, 1], [true, true]]);
  await there('barlow-2'); await page.evaluate(() => { const { map } = barn.car.inside; map.stop(); map.view.rot = 0; map.lay('flat'); map.copy.drawn.track = 0.5; cancelAnimationFrame(map.inking); map.draw(); }); assert.deepEqual(await ink(), [true, false], 'half of it');
  for (const [how, go] of [['a turn of the map', () => { barn.car.useTool('turn'); }], ['the phone turned over', () => { barn.car.resize(); }]]) { await there('barlow-2'); assert.deepEqual(await page.evaluate(go).then(() => page.evaluate(() => { const { map } = barn.car.inside; return [map.copy.drawn, map.pens.length]; })), [{ track: 1, best: 1 }, 0], how); }
  // Woken partway along a road, both start from there and not from the junction behind
  for (const id of ['barlow-2', 'barlow-4', 'pickett-4', 'vesper-4']) { await there(id); const [apart, first, on] = await page.evaluate(() => { document.getElementById('best')?.click(); const { track, best } = barn.car.inside.map.copy, d = ([x, y], [u, v]) => Math.hypot(x - u, y - v), off = p => Math.min(...best.slice(1).map((b, i) => { const a = best[i], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (d(a, b) ** 2 || 1))); return d(p, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); })); return [d(track[0], best[0]), d(best[0], best[1]), Math.max(...track.map(off))]; }); assert.ok(apart < 0.001 && first < 0.4 && on < 0.02, `${id}: ${apart} ${first} ${on}`); }
  await there('barlow-3'); await page.evaluate(() => barn.go('barlow-4')); assert.deepEqual(await page.evaluate(() => { const { map } = barn.car.inside; return [map.copy.track, map.copy.drawn, map.pens.length]; }), [null, {}, 0], 'another trip');
  // Asked on the way, there's a cross where they were, and the good way's only there when it's asked for
  await there('barlow-1', 1); assert.equal(await page.evaluate(() => barn.car.inside.map.copy.best), null); assert.equal(await page.evaluate(() => barn.car.inside.map.copy.xs.length), 1); await settled(page); assert.deepEqual(await page.evaluate(() => { document.getElementById('best').click(); return { ...barn.car.inside.map.copy.drawn }; }), { track: 1, best: 0 }); assert.deepEqual((await watch(1.5)).at(-1), [1, 1]);
  await settled(page); await page.getByRole('button', { name: 'Again' }).tap(); assert.deepEqual(await page.evaluate(() => { const { copy } = barn.car.inside.map; return [copy.xs, copy.track, copy.best, copy.drawn]; }), [[], null, null, {}], 'a clean map');
  await page.emulateMedia({ reducedMotion: 'reduce' }); await there('barlow-2'); assert.deepEqual(await watch(0.2).then(l => [l[0], l.at(-1)]), [[1, 1], [1, 1]]); assert.deepEqual(await ink(), [true, true], 'all there at once'); await page.context().close();
}
// In the mirror there's no mistaking how close they are: asleep, one eye open, both, and up. The last bit of the way they breathe quicker and can't keep still, and they're bumped about with the car. Up to then it's as it was.
{
  const page = await open('#barlow-1', { viewport: { width: 390, height: 844 } }), got = await page.evaluate(async () => {
    const { drawMirror } = await import('./js/mirror.js'), cv = document.createElement('canvas'); cv.width = 132; cv.height = 46; const c = cv.getContext('2d', { willReadFrequently: true }), look = { top: '#58a', low: '#fec', land: '#9b5', road: '#777' };
    const at = (who, nap, o = {}) => { drawMirror(c, who, { nap, awake: !nap, t: 0.5, look, ...o }); return [...c.getImageData(0, 0, 132, 46).data]; }, differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) n++; return n; };
    return ['baby', 'dog', 'grandpa', 'cat'].map(who => { const moves = nap => { const seen = Array.from({ length: 20 }, (_, i) => at(who, nap, { t: i * 0.15 })); return Math.max(...seen.map(s => differ(s, seen[0]))); }; return { who, same: differ(at(who, 40), at(who, 17)), near: differ(at(who, 17), at(who, 16)), up: differ(at(who, 16), at(who, 0)), still: moves(17), fidgets: moves(16), bump: differ(at(who, 17), at(who, 17, { bump: 2 })) }; });
  });
  for (const g of got) assert.ok(g.same === 0 && g.near > 60 && g.up > 200 && g.fidgets > g.still + 60 && g.bump > 60, JSON.stringify(g));
  // For somebody who'd rather things didn't move, neither do they: the picture's the same from one moment to the next, on a road that shakes the car
  const steady = async reducedMotion => { await page.emulateMedia({ reducedMotion }); return page.evaluate(() => { barn.go('ridge-1'); const { car } = barn, I = car.inside, t = I.trip, m = document.getElementById('mirror'), shots = new Set(); car.setOff(); I.stop(); for (let i = 0; i < 150; i++) car.tick(1 / 30); for (let i = 0; i < 12; i++) { t.nap = 12; t.awake = false; I.draw(); shots.add(m.toDataURL()); car.tick(1 / 30); } return shots.size; }); };
  assert.equal(await steady('reduce'), 1); assert.ok(await steady('no-preference') > 8); await page.context().close();
}
// What you hear, you can see: the arrow goes on and off with the indicator, and there's a car in the mirror before anybody honks, with its lights going when they do.
{
  const wait = async () => { await page.evaluate(() => barn.go('barlow-1')); return page.evaluate(() => {
    const { car } = barn, I = car.inside, t = I.trip, el = document.getElementById('car'), arrow = document.querySelector('[data-way=left] svg'), out = { behind: {}, arrow: [], seen: new Set() }; car.setOff(); I.stop();
    const lamp = () => { I.draw(); const cv = document.getElementById('mirror'), k = cv.width / 132; return cv.getContext('2d').getImageData(Math.round(29 * k), Math.round(24 * k), 1, 1).data.slice(0, 3).join(); };
    while (!t.waited) car.tick(1 / 30); const at = s => { while (t.waited < s) car.tick(1 / 30); return lamp(); }; out.behind = { 1: at(1), 3: at(3), 6: at(6), 7.05: at(7.05), 8.5: at(8.5) };
    car.call('left'); for (let i = 0; i < 60; i++) { car.tick(1 / 30); if (!el.dataset.blink) break; out.arrow.push(el.classList.contains('lit') ? 1 : 0); out.seen.add(getComputedStyle(arrow).opacity); }
    while (el.dataset.blink) car.tick(1 / 30); return { ...out, seen: [...out.seen], after: [el.classList.contains('lit'), getComputedStyle(arrow).opacity] };
  }); };
  const { behind, arrow, seen, after } = await wait(); await out(); assert.equal(behind[1], behind[3], 'nobody yet'); assert.notEqual(behind[6], behind[3], 'somebody’s behind'); assert.notEqual(behind[7.05], behind[6], 'and flashing'); assert.equal(behind[8.5], behind[6], 'and done flashing');
  assert.match(arrow.join(''), /^1{10,12}0{10,12}1{10,12}0{10,12}/); assert.deepEqual(seen, ['1', '0.22']); assert.deepEqual(after, [false, '1']);
  await page.emulateMedia({ reducedMotion: 'reduce' }); assert.deepEqual((await wait()).seen, ['1'], 'steady for anybody who’d rather'); await out(); await page.emulateMedia({ reducedMotion: 'no-preference' });
}
// Whoever was coming the other way is behind you once you've turned round, and not on the road in front. With the dice loaded, there's always somebody.
{
  await page.evaluate(() => { Math.random = () => 0.4; barn.go('barlow-1'); }); const [before, after, uturns] = await page.evaluate(() => {
    const { car } = barn, I = car.inside, t = I.trip, coming = () => { let n; I.scene.render = (p, o) => { n = o.cars.length; }; I.draw(); delete I.scene.render; return n; }; car.setOff(); I.stop();
    for (let i = 0; i < 9000 && !(coming() && t.canTurn()) && t.state !== 'arrived'; i++) { car.tick(1 / 30); if (t.ready && !t.call) { const { path } = I.built.par, w = t.ways(), next = Object.keys(w).find(k => w[k] === path[path.indexOf(t.e.id) + 1]); if (next) car.call(next); } }
    const n = coming(); car.round(); return [n, coming(), t.uturns];
  }); assert.deepEqual([before, after, uturns], [1, 0, 1]); await out();
}
// For anybody who'd rather things didn't move: parked in the rain nothing does, and turning round goes from one way to the other with nothing in between.
{
  await page.evaluate(() => barn.go('lakes-1')); const glass = () => page.evaluate(() => ['view', 'mirror', 'compass'].map(id => document.getElementById(id).toDataURL())), later = async () => { const was = await glass(); await page.waitForTimeout(500); return (await glass()).map((x, i) => x === was[i]); };
  assert.deepEqual((await later()).slice(0, 2), [false, false], 'it rains, and they breathe'); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(200); assert.deepEqual(await later(), [true, true, true], 'and not a thing moves');
  const headings = () => page.evaluate(() => { const { car } = barn, I = car.inside, t = I.trip, seen = new Set(); if (I.phase === 'plan') { car.setOff(); I.stop(); } while (!t.canTurn()) car.tick(1 / 30); I.scene.render = p => { seen.add(Math.round(p.h + 720) % 360); }; I.scene.fade = () => {}; I.draw(); car.round(); while (t.spin) { I.draw(); car.tick(1 / 30); } I.draw(); delete I.scene.render; delete I.scene.fade; return [...seen]; });
  const [there, back, ...more] = await headings(); assert.equal((back - there + 360) % 360, 180); assert.deepEqual(more, []); await page.emulateMedia({ reducedMotion: 'no-preference' }); assert.ok((await headings()).length > 20, 'the car swings round'); await out();
}
// Asleep they can be heard breathing, and when they're about to wake it stops. In the rain the wipers can be heard, as often as they're seen to turn.
{
  await page.evaluate(() => { Math.random = () => 0.9; }); // nobody's coming the other way yet
  await page.evaluate(() => { const make = AudioContext.prototype.createBufferSource; AudioContext.prototype.createBufferSource = function () { window.noises++; return make.call(this); }; });
  const noises = async id => { await page.evaluate(id => barn.go(id), id); await page.tap('#go'); const n = await page.evaluate(() => { const { car } = barn, t = car.inside.trip; car.inside.stop(); return [90, 38, 90].map(nap => { window.noises = 0; const until = t.t + 2 * Math.PI / 2.6 * 1.5; while (t.t < until) { t.nap = nap; car.tick(1 / 30); } return window.noises; }); }); await out(); return n; };
  const dry = await noises('barlow-2'), wet = await noises('lakes-3'); assert.ok(dry[0] > 0 && dry[1] === 0 && dry[2] > 0, `breathing: ${dry}`); assert.equal(wet[1], 3, `wipers: ${wet}`);
}
// Whatever was going on when a trip was left, the next one starts clean: every control, every label, every noise, and the car as far as the first junction. The dice are loaded, so anybody coming the other way comes at the same moment each time.
{
  await page.goto('about:blank'); await page.goto(base); await page.waitForFunction(() => window.barn);
  await page.evaluate(() => { Math.random = () => 0.5; const make = AudioContext.prototype.createBufferSource; AudioContext.prototype.createBufferSource = function () { window.noises++; return make.call(this); }; });
  const look = () => page.evaluate(() => {
    const car = document.getElementById('car'), { trip } = barn.car.inside, parts = [...car.querySelectorAll('button, #sign, #bubble, #note, #end, #calls, #gears, #after, #clock, #miles, #due')].filter(b => !b.closest('#after button, #end button'));
    return { car: [{ ...car.dataset }, car.className, car.getAttribute('style')], at: trip.spot(0), trip: Object.fromEntries(Object.entries(trip).filter(([, v]) => typeof v !== 'object')), parts: parts.map(b => [b.id || Object.values(b.dataset)[0], b.hidden, b.disabled, b.className, b.getAttribute('aria-pressed'), b.id === 'bubble' || b.closest('[hidden]') ? '' : b.textContent.replace(/\s+/g, ' ')]) };
  });
  const first = async () => { const note = await look(), noises = await page.evaluate(() => { window.noises = 0; const { car } = barn, t = car.inside.trip; car.setOff(); car.inside.stop(); while (!t.asked) car.tick(1 / 30); car.call('left'); for (let i = 0; i < 90; i++) car.tick(1 / 30); return window.noises; }); return { note, noises, driving: await look() }; };
  await page.tap('.map .next'); await out(); await page.evaluate(() => barn.go('barlow-1')); const fresh = await first(); assert.ok(fresh.noises > 10, `the indicator can be heard (${fresh.noises})`); await out();
  const menu = n => async () => { await page.tap('#menu'); await page.locator('#page .list button').nth(n).tap(); await page.waitForTimeout(100); };
  const leave = { back: out, again: menu(1), menu: async () => { await menu(4)(); await page.waitForFunction(() => !document.getElementById('home').hidden); }, next: async () => { await page.evaluate(() => { const t = barn.car.inside.trip; t.to = t.node; }); await drive(200, false); await page.tap('#after .big'); } };
  const act = { asking: async () => { await page.tap('#ask'); await page.tap('#ask'); }, 'about to ask': () => page.tap('#ask'), 'turning round': () => page.tap('#round'), drawing: async () => { await page.tap('[data-tool=pencil]'); await page.tap('[data-pace=easy]'); }, 'pulled over': () => page.tap('#over'),
    indicating: () => page.evaluate(() => { const { car } = barn, t = car.inside.trip; if (!t.call) car.call('left'); while (!t.asked) car.tick(1 / 30); for (let i = 0; i < 9; i++) car.tick(1 / 30); }) };
  for (const [doing, how] of [['asking', 'back'], ['asking', 'again'], ['asking', 'menu'], ['about to ask', 'menu'], ['about to ask', 'next'], ['indicating', 'back'], ['indicating', 'next'], ['turning round', 'again'], ['drawing', 'back'], ['pulled over', 'menu']]) {
    await page.evaluate(id => barn.go(id), how === 'again' ? 'barlow-1' : 'vesper-4'); await page.tap('#go'); await drive(how === 'again' ? 4 : 30); await act[doing](); await leave[how]();
    if (how !== 'again') await page.evaluate(() => barn.go('barlow-1'));
    const now = await first(); for (const k in fresh) assert.deepEqual(now[k], fresh[k], `left while ${doing} (${how}): the next trip isn't a clean start`); await out();
  }
}
// The tag on the next trip is beside the last of its title, whichever trip that is. On the narrowest phones it can need a line to itself, and then it starts where the title does.
for (const width of [320, 360, 390]) {
  const page = await open('', { viewport: { width, height: 800 }, hasTouch: true }); await page.evaluate(() => document.fonts.ready);
  const alone = await page.evaluate(() => { const was = document.querySelector('.map .next'), gap = was.textContent.slice(was.textContent.trimEnd().length); return [...document.querySelectorAll('.map button')].filter(b => { const t = b.firstElementChild, r = document.createRange(); if (b !== was) t.textContent += gap; b.classList.add('next'); r.selectNodeContents(t); if (b.scrollWidth > b.clientWidth || getComputedStyle(t, '::after').marginLeft !== '0px') throw new Error(t.textContent); return t.getBoundingClientRect().bottom - r.getBoundingClientRect().bottom > 12; }).map(b => b.firstElementChild.textContent.trim()); });
  assert.ok(width < 360 ? alone.length < 20 : !alone.length, `${width}: ${alone}`); await page.context().close();
}

// ---- The card at the end ----
// One drive of `id`, and what the card made of it. `went` is what's gone wrong by the time they get there: the clock, who woke, a turn round.
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true }, having = kept => ({ ...PHONE, extra: `localStorage.getItem('left-at-the-barn.v1') ?? localStorage.setItem('left-at-the-barn.v1', ${JSON.stringify(JSON.stringify({ drove: 3, ...kept }))})` });
const card = async (page, went = {}) => {
  await settled(page); await page.tap('#go'); await page.evaluate(went => { barn.car.inside.stop(); Object.assign(barn.car.inside.trip, went); }, went); await driveOn(page, 400);
  return page.evaluate(() => ({ head: document.getElementById('end-title').textContent, news: document.querySelector('#end > :first-child').textContent, stamps: [...document.querySelectorAll('#end .book > div')].map(d => { const c = getComputedStyle(d.querySelector('svg')); return `${d.className || 'none'} ${c.animationName === 'none' ? c.opacity : 'lands'}`; }), said: [...document.querySelectorAll('#end .book > div')].map(d => d.textContent), next: document.querySelector('#after .big').textContent }));
};
const LATE = { clock: 2000 }, WOKE = { woke: 1, woken: ['honk'] }, NOW = 'has lands', WAS = 'before 0.45', NOT = 'none 1';
{ // A stamp from another drive is still there, faded, over what happened this time. The one that makes it three gets a word, and the chime
  const page = await open('#barlow-1', having({ done: { 'barlow-1': 5 } })); await page.evaluate(() => { const set = AudioParam.prototype.setValueAtTime; window.rung = 0; AudioParam.prototype.setValueAtTime = function (v, t) { if (v === 1047) window.rung++; return set.call(this, v, t); }; }); // the top note of the chime
  const rung = async () => { await page.waitForTimeout(1900); return page.evaluate(() => window.rung); };
  let c = await card(page, LATE); assert.deepEqual([c.head, c.stamps], ['That’s all three now.', [WAS, NOW, NOW]]); assert.match(c.said[0], /^Late by \d+ minutes\(earned before\)$/); assert.ok(!/before/.test(c.said[1] + c.said[2])); assert.equal(await rung(), 1, 'the chime');
  await page.tap('#after .plain'); c = await card(page, LATE); assert.deepEqual([c.head, c.stamps], ['Quietly done.', [WAS, NOW, NOW]], 'and it’s only said the once'); assert.equal(await rung(), 1);
  await page.evaluate(() => barn.go('barlow-2', true)); c = await card(page, { ...LATE, ...WOKE }); assert.deepEqual([c.head, c.stamps], ['You got there.', [NOT, NOT, NOW]], 'nothing from any other trip'); await page.tap('#after .plain'); c = await card(page, { ...LATE, uturns: 1 }); assert.deepEqual([c.head, c.stamps], ['Quietly done.', [NOT, NOW, WAS]], 'and two isn’t three');
  await page.evaluate(() => barn.go('any-0-again', true)); await card(page); await page.tap('#after .plain:not(:last-child)'); c = await card(page, LATE); assert.deepEqual(c.stamps, [NOT, NOW, NOW], 'nothing’s kept of any road'); await page.context().close();
}
{ // All three on one drive is said a different way each time, till they've all been said, and it's on one line on the narrowest phone, where a second would push the map's buttons off the map
  const page = await open('#barlow-1', { ...having({ done: { 'barlow-1': 7 } }), viewport: { width: 320, height: 568 } }), heads = []; for (let i = 0; i < 5; i++) { heads.push((await card(page)).head); assert.equal(await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById('end-title')); return new Set([...r.getClientRects()].map(x => x.top)).size; }), 1, heads.at(-1)); await settled(page); await page.tap('#after .plain'); }
  assert.deepEqual([...heads].sort(), await page.evaluate(async () => [...(await import('./js/lines.js')).LINES.perfect].sort())); await page.context().close();
}
{ // The card opens with how the errand went: one thing if they're on time, another if they're late, and somebody listening has it read out before the stamps
  const page = await open('#barlow-2', having({})); let c = await card(page); assert.equal(c.news, 'It’s still there. It’s green.'); assert.equal(await page.evaluate(() => document.getElementById('end-title').getAttribute('aria-describedby').split(' ').map(id => document.getElementById(id).textContent)[0]), c.news);
  await page.tap('#after .plain'); c = await card(page, LATE); assert.equal(c.news, 'Somebody’s carrying a canoe. It isn’t us.'); await page.evaluate(() => barn.go('day-2026-12-30', true)); c = await card(page, LATE); assert.equal(c.news, await page.evaluate(() => barn.car.inside.built.news[1]), 'and on a day’s trip'); await page.context().close();
}
{ // The fireworks go up if they're there in time for them, over the card as well, and then they're over. They don't if they're late, or on any other trip
  const page = await open('#vesper-3', having({})), night = () => page.evaluate(() => { const I = barn.car.inside, cv = document.getElementById('view'), d = (I.draw(), cv.getContext('2d').getImageData(0, 0, cv.width, cv.height * 0.4).data); let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) > 150) n++; return n; });
  const there = async went => { await settled(page); await page.tap('#go'); return page.evaluate(went => { const { car } = barn, I = car.inside, t = I.trip; I.stop(); Object.assign(t, went, { to: t.node }); for (let k = 0; k < 9000 && I.phase === 'drive'; k++) car.tick(1 / 30); return I.phase; }, went); }, wait = s => page.evaluate(s => { barn.car.tick(s); return barn.car.inside.phase; }, s);
  await settled(page); const parked = await night(); assert.equal(await there(LATE), 'there'); const dark = await night(); await wait(1.3); assert.ok(Math.abs(await night() - dark) < 60, 'late, and there’s only the moon'); assert.equal(await wait(1), 'end'); assert.equal(await page.innerText('#news'), 'That was the last one. They’re folding up the chairs.');
  await page.tap('#after .plain'); await there({}); await wait(1.3); const up = await night(); assert.ok(up > dark + 300, `${up} against ${dark}`); assert.equal(await page.isVisible('#sign'), false); assert.equal(await wait(1.5), 'there', 'there’s longer to look'); assert.equal(await wait(2), 'end'); assert.equal(await page.innerText('#news'), 'There goes the first one.');
  await page.tap('#after .plain'); await settled(page); await page.tap('#go'); await page.evaluate(() => { const { car } = barn, I = car.inside; I.trip.to = I.trip.node; for (let k = 0; k < 9000 && I.phase === 'drive'; k++) car.tick(1 / 30); car.tick(4.2); }); assert.equal(await page.evaluate(() => barn.car.inside.phase), 'end'); // and this time it's left running
  const sky = [], began = Date.now(), over = () => sky.length > 3 && Math.max(...sky.slice(-4)) - Math.min(...sky.slice(-4)) < 12; for (const till = Date.now() + 40000; Date.now() < till && !over();) { sky.push(await night()); await page.waitForTimeout(400); }
  assert.ok(over(), `they never stop: ${sky}`); assert.ok(Date.now() - began > 6000 && Math.max(...sky) > sky.at(-1) + 300, `they go on over the card for a while: ${sky}`);
  await page.tap('#after .plain'); await settled(page); assert.ok(Math.abs(await night() - parked) < 60, 'and none before they’ve got there'); await page.emulateMedia({ reducedMotion: 'reduce' }); await there({}); const still = await night(); assert.ok(still > dark + 300); await wait(1); assert.equal(await night(), still, 'they stay where they are for anybody who’d rather they did'); await page.context().close();
}
for (const viewport of [PHONE.viewport, { width: 1280, height: 800 }]) { // Somebody's painted a board, and it's there to be read as they pull up and when they have. It isn't on the map, and it's gone if they start again
  const page = await open('#barlow-2', { ...having({}), viewport }); await page.evaluate(() => { const f = CanvasRenderingContext2D.prototype.fillText; window.wrote = []; CanvasRenderingContext2D.prototype.fillText = function (t, x, y, ...a) { const p = this.getTransform().transformPoint({ x, y }); window.wrote.push([this.canvas.id, t, this.font, p.x / this.canvas.width, p.y / this.canvas.height]); return f.call(this, t, x, y, ...a); }; });
  const to = left => page.evaluate(left => { const { car } = barn, I = car.inside, t = I.trip, { path } = I.built.par; I.stop(); let said = ''; for (let k = 0; k < 9000 && I.phase === 'drive' && !(t.node === t.to && t.left < left); k++) { if (t.ready && !t.call && t.node !== t.to) { const o = t.ways(), w = Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1]); if (w) car.call(w); } car.tick(1 / 30); said = document.getElementById('heard').textContent; } if (I.phase === 'there') car.tick(1.2); window.wrote = []; I.draw(); I.map.draw(); return { phase: I.phase, said, board: window.wrote.filter(x => x[1] === 'CANOE $40'), up: !!I.scene.theirs }; }, left);
  await settled(page); await page.click('#go'); let s = await to(150); assert.deepEqual([s.phase, s.up], ['drive', true]); assert.ok(!/CANOE/.test(s.said), 'it’s too far off to read'); s = await to(40); assert.match(s.said, /A painted board: CANOE \$40\./); assert.equal(s.board.length, 1);
  s = await to(0); assert.equal(s.phase, 'there'); assert.equal(s.board.length, 1, 'once, and not on the map'); const [[where, , font, x, y]] = s.board; assert.equal(where, 'view'); assert.match(font, /Patrick Hand/); assert.ok(parseFloat(font) > 18 && x > 0.12 && x < 0.88 && y > 0.3 && y < 0.95, `${font} at ${x}, ${y}`);
  await page.evaluate(() => barn.car.again()); assert.equal((await to(1e9)).up, false); await page.evaluate(() => barn.go('pickett-2', true)); await settled(page); await page.click('#go'); assert.equal((await to(0)).up, false, 'nobody’s put one up at his old house'); await page.context().close();
}
for (const viewport of [PHONE.viewport, { width: 1280, height: 800 }]) { // An old map's put right in pencil once they're there, and not before. The one after starts with a clean one, and a new map has nothing to put right
  const page = await open('#pickett-1', { ...having({}), viewport }), look = () => page.evaluate(() => { const { map } = barn.car.inside, cv = document.getElementById('map'), wrote = [], f = CanvasRenderingContext2D.prototype.fillText; map.dry(); CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { wrote.push(t); return f.call(this, t, ...a); }; map.draw(); CanvasRenderingContext2D.prototype.fillText = f; const line = document.getElementById('amended'); return { new: wrote.filter(t => t === 'new').length, says: line && line.getBoundingClientRect().height > 0 ? line.textContent : null, card: barn.car.inside.phase === 'end' && document.getElementById('end').scrollHeight <= document.getElementById('end').clientHeight + 1, paint: cv.toDataURL() }; });
  await settled(page); let s = await look(); const before = s.paint; assert.deepEqual([s.new, s.says], [0, null]); await page.click('#go'); await page.evaluate(() => { const { car } = barn, I = car.inside; I.stop(); window.early = 0; for (let k = 0; k < 9000 && I.phase !== 'end'; k++) { const t = I.trip, { path } = I.built.par; if (t.ready && !t.call && t.node !== t.to) { const o = t.ways(); car.call(Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1])); } if (I.map.copy.since) window.early++; car.tick(1 / 30); } });
  assert.equal(await page.evaluate(() => window.early), 0, 'and nothing’s given away before then'); s = await look(); assert.deepEqual([s.new, s.says, s.card], [1, 'Since 1958: one road shut, one built, the radio mast’s gone, and there’s a giant cow.', true]);
  const bare = await page.evaluate(() => { const { map } = barn.car.inside, was = map.copy.since; map.copy.since = null; map.draw(); const d = document.getElementById('map').toDataURL(); map.copy.since = was; return d; }); assert.notEqual(bare, s.paint);
  const seen = await page.evaluate(() => { // a landmark that's struck out can still be made out under the line: how much of each one there'd be left to see
    const { map, built: { w } } = barn.car.inside, cv = document.getElementById('map'), was = map.copy, clean = { ...was, track: null, best: null, circle: null, start: null, since: null }, out = [], paint = copy => { map.copy = copy; map.draw(); return cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; }, whole = paint(clean);
    for (const m of w.marks.filter(m => !m.fresh)) { m.fresh = true; const without = paint(clean); delete m.fresh; const struck = paint({ ...clean, since: { shut: [], built: null, gone: [m], fresh: [] } }), far = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); let ink = 0, left = 0; for (let i = 0; i < whole.length; i += 4) if (far(whole, without, i) > 90) { ink++; if (far(whole, struck, i) < 60) left++; } if (ink > 40) out.push([m.kind, left / ink]); }
    paint(was); return out;
  }); assert.ok(seen.length > 12 && seen.every(([, k]) => k > 0.5), `${seen.map(([kind, k]) => `${kind} ${k.toFixed(2)}`)}`);
  const said = await page.evaluate(() => document.getElementById('end-title').getAttribute('aria-describedby').split(' ').map(id => document.getElementById(id).textContent)); assert.equal(said.at(-1), s.says, 'and it’s read out');
  await page.click('#after .plain'); await settled(page); s = await look(); assert.deepEqual([s.new, s.says, s.paint === before], [0, null, true]); await page.evaluate(() => barn.go('barlow-1', true)); await card(page); s = await look(); assert.deepEqual([s.new, s.says], [0, null]); await page.context().close();
}
for (const [id, where, viewport] of [['pickett-1', 'ahead', PHONE.viewport], ['percolator-4', 'behind', { width: 1280, height: 800 }]]) { // A train goes over, with the lights going, and it's in the windshield or in the mirror. Whoever's coming the other way waits for it. It's said once for anybody listening, and it's gone by the next time
  const page = await open('#' + id, { ...having({}), viewport }); await settled(page); await page.evaluate(() => {
    const { scene } = barn.car.inside, render = scene.render, stop = CanvasGradient.prototype.addColorStop, tint = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'fillStyle'), box = CanvasRenderingContext2D.prototype.fillRect; window.seen = { lamps: 0, train: 0, cars: [] }; Math.random = () => 0.02; // there's somebody coming as often as there can be
    scene.render = function (p, o) { const t = o.cars.filter(c => c.long), others = o.cars.filter(c => !c.long); window.seen.train = t.length; window.seen.cars.push(...others.map(c => ({ u: Math.hypot(c.x - p.x, c.y - p.y), near: Math.min(99, ...t.map(x => Math.hypot(c.x - x.x, c.y - x.y) - (x.long / 2))) }))); return render.call(this, p, o); };
    CanvasGradient.prototype.addColorStop = function (at, c) { if (at === 0 && c.startsWith('rgba(255,65,48') && window.looking) window.seen.lamps++; return stop.call(this, at, c); };
    CanvasRenderingContext2D.prototype.fillRect = function (...a) { if (this.canvas.id === 'mirror' && this.fillStyle === 'rgba(43, 40, 38, 0.8)') window.seen.mirror = (window.seen.mirror ?? 0) + 1; return box.apply(this, a); }; window.looking = true;
  });
  const drive = until => page.evaluate(until => { const { car } = barn, I = car.inside, t = I.trip, { path } = I.built.par, done = Function('I', 'return ' + until); Object.assign(window.seen, { lamps: 0, mirror: 0, cars: [] }); let said = '', k = 0; for (; k < 9000 && I.phase === 'drive' && !done(I); k++) { if (t.ready && !t.call && t.node !== t.to) { const o = t.ways(); car.call(Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1])); } car.tick(1 / 30); if (I.rails.train) I.draw(); const h = document.getElementById('heard').textContent; if (!said.endsWith(h)) said += h; } return { ...window.seen, cars: window.seen.cars.map(c => c.near), k, said, phase: I.phase, on: !!I.rails.train, nose: I.rails.train?.nose ?? null }; }, until);
  await page.click('#go'); await page.evaluate(() => barn.car.inside.stop()); await drive('I.trip.far("rail") < 170'); const lamps = () => page.evaluate(() => { window.seen.lamps = 0; barn.car.inside.draw(); return window.seen.lamps; }); assert.equal(await lamps(), 0, 'the lights are off till there’s one coming'); let s = await drive('I.rails.train'); assert.equal(s.on, true); s = await drive('I.rails.train.nose > 5'); assert.equal(s.lamps > 10, where === 'ahead', `${s.lamps} times a light was on in front of them`); const flash = await lamps(); // one of each pair
  assert.equal(s.mirror > 0, where === 'behind', 'in the mirror'); assert.ok(s.train >= 4); const near = [...s.cars]; s = await drive('I.rails.shut === null'); near.push(...s.cars); assert.ok(near.every(d => d > 5), `somebody’s ${Math.min(...near).toFixed(1)} m from it`); s = await drive('false'); assert.equal(s.lamps, 0, 'and they stop when it’s gone'); assert.equal(s.phase, 'there');
  const twice = await page.evaluate(() => { barn.car.again(); return barn.car.inside.rails.train; }); assert.equal(twice, null); await settled(page); await page.click('#go'); await page.evaluate(() => barn.car.inside.stop()); await drive('I.rails.train'); s = await drive('false'); assert.equal((s.said.match(/freight train/g) ?? []).length, 1); assert.match(s.said, new RegExp(`A freight train goes over the tracks ${where}`));
  if (where === 'ahead') { await page.emulateMedia({ reducedMotion: 'reduce' }); await page.evaluate(() => barn.car.again()); await settled(page); await page.click('#go'); await page.evaluate(() => barn.car.inside.stop()); await drive('I.rails.train?.nose > -20'); const lit = []; for (let i = 0; i < 8; i++) lit.push((await drive(`I.rails.train.nose > ${-19 + i * 3}`)).k && await lamps()); assert.equal(new Set(lit).size, 1, `for anybody who’d rather, they’re steady: ${lit}`); assert.ok(flash > 0 && lit[0] === flash * 2, `both of each pair: ${lit[0]} against ${flash}`); }
  await page.context().close();
}
{ // Somebody coming the other way stops for it, and goes on once it's over
  const page = await open('#vesper-1', having({})); await settled(page); const got = await page.evaluate(() => {
    const { car } = barn, I = car.inside, { scene } = I, render = scene.render, { path } = I.built.par, out = { near: Infinity, slow: 17, after: 0 }; Math.random = () => 0.5; car.again(); car.setOff(); I.stop();
    scene.render = function (p, o) {
      const train = o.cars.filter(c => c.long); for (const c of o.cars.filter(c => !c.long)) {
        for (const x of train) { const a = x.face * Math.PI / 180, dx = c.x - x.x, dy = c.y - x.y; out.near = Math.min(out.near, Math.hypot(Math.max(0, Math.abs(dx * Math.sin(a) - dy * Math.cos(a)) - x.long / 2), Math.max(0, Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - 1.5))); }
        if (I.rails.shut !== null) out.slow = Math.min(out.slow, c.v); else out.after = Math.max(out.after, c.v);
      } return render.call(this, p, o);
    };
    for (let k = 0; k < 9000 && I.phase === 'drive'; k++) { const { trip } = I; if (trip.ready && !trip.call && trip.node !== trip.to) { const o = trip.ways(); car.call(Object.keys(o).find(x => o[x] === path[path.indexOf(trip.e.id) + 1])); } car.tick(1 / 30); if (I.rails.train) I.draw(); } return out;
  });
  assert.ok(got.slow < 1, `down to ${got.slow.toFixed(1)}`); assert.ok(got.near > 3, `${got.near.toFixed(1)} m from it`); assert.ok(got.after > 8, `off again at ${got.after.toFixed(1)}`); await page.context().close();
}
{ // It's the same for a day's trip
  const page = await open('#day-2027-01-05', { ...having({ days: { '2027-01-05': 3 }, done: { 'barlow-1': 7 } }), at: '2027-01-05T10:00:00' }), c = await card(page, WOKE); assert.deepEqual([c.head, c.stamps], ['That’s all three now.', [NOW, WAS, NOW]]); await page.context().close();
}

// ---- What you feel ----
// The phone's motor is stood in for: `felt` is every pattern it's been asked for. Nobody can feel it here, so this is only that it's asked for the right one at the right moment.
const FEEL = "globalThis.felt = []; Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: p => { felt.push([].concat(p)); return true; } });";
const feel = (kept = {}, o = {}) => ({ ...having(kept), ...o, extra: `${having(kept).extra}; ${o.motor ?? FEEL}` }), felt = page => page.evaluate(() => felt.splice(0));
{ // The tracks, harder the faster they're taken, and not at all at Easy; a plank bridge, a honk and each stamp; and never a button
  const page = await open('#percolator-1', feel()); await settled(page);
  const drive = (pace, until) => page.evaluate(([pace, until]) => { const { car } = barn, I = car.inside, { path } = I.built.par, done = Function('I', 'return ' + until); I.stop(); if (pace) car.pace(pace); for (let k = 0; k < 9000 && I.phase !== 'end' && !done(I); k++) { const t = I.trip; if (t.ready && !t.call && t.node !== t.to) { const o = t.ways(); car.call(Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1])); } car.tick(1 / 30); } }, [pace, until]);
  const over = async pace => { await page.evaluate(() => barn.car.again()); await felt(page); await settled(page); await page.click('#go'); await drive(pace, 'I.trip.tracks > 0'); return felt(page); };
  const [[cruise], [step], easy] = [await over('cruise'), await over('step'), await over('easy')]; for (const p of [cruise, step]) assert.ok(p.length === 3 && p[0] === p[2] && p[0] + p[1] === 160 && p[0] > 20 && p[0] < 80, `${p}`); assert.ok(step[0] > cruise[0] + 3, `${step} against ${cruise}`); assert.deepEqual(easy, [], 'none at Easy');
  await drive('cruise', "I.phase === 'there'"); const rest = await felt(page), planks = rest.find(p => p.length > 10); assert.ok(planks?.every((ms, i) => ms === (i % 2 ? 88 : 12)), 'a patter over the bridge'); assert.ok(rest.every(p => p === planks || p.length === 3), JSON.stringify(rest));
  await drive('', "I.phase === 'end'"); await page.waitForTimeout(1500); const stamps = await page.evaluate(() => document.querySelectorAll('#end .book > .has').length); assert.ok(stamps > 0); assert.deepEqual(await felt(page), Array(stamps).fill([30]), 'a tap for each stamp');
  await page.evaluate(() => barn.car.again()); await felt(page); await settled(page); for (const b of ['[data-tool=near]', '[data-tool=turn]', '#go']) await page.click(b); await settled(page); for (const b of ['[data-pace=step]', '[data-pace=cruise]', '[data-way=left]', '[data-way=left]', '#over', '#over']) await page.click(b); assert.deepEqual(await felt(page), [], 'nothing for a button'); await page.context().close();
}
{ // Somebody honks if nothing's said, and that's one long one. It stops if they stop
  const page = await open('#percolator-1', feel()); await settled(page); await page.click('#go'); await page.evaluate(() => { const { car } = barn, I = car.inside; I.stop(); for (let k = 0; k < 9000 && !felt.some(p => p.length === 1); k++) { if (I.trip.tracks && I.trip.state === 'drive') car.pace('step'); car.tick(1 / 30); } }); const all = await felt(page); assert.deepEqual(all.at(-1), [600]);
  await page.evaluate(() => barn.car.pause(true)); assert.deepEqual(await felt(page), [[0]], 'it stops when they do'); await page.evaluate(() => { barn.car.pause(false); barn.car.pause(true); }); assert.deepEqual(await felt(page), [], 'and there’s nothing to stop the next time'); await page.context().close();
}
{ // It has a switch of its own, on phones that can do it. It's on till they say, unless they've asked for less motion, and what they say is kept
  const menu = async page => { await settled(page); await page.click('#menu'); const b = page.getByLabel('Buzz'); return await b.count() ? b.isChecked() : null; }, saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('left-at-the-barn.v1')).buzz);
  let page = await open('#barlow-1', feel({ done: { 'barlow-1': 5 } })); assert.equal(await menu(page), true); await page.getByLabel('Buzz').tap(); assert.equal(await saved(page), false); assert.deepEqual(await felt(page), []); assert.equal(await page.evaluate(() => barn.kept.done['barlow-1']), 5);
  await page.keyboard.press('Escape'); await settled(page); await page.click('#go'); await driveOn(page, 400); await page.waitForTimeout(1500); assert.deepEqual(await felt(page), [], 'switched off, there’s nothing'); await page.reload(); await page.waitForFunction(() => globalThis.barn?.car.inside.trip); assert.equal(await menu(page), false, 'and it’s off the next time'); await page.getByLabel('Buzz').tap(); assert.equal(await saved(page), true); assert.deepEqual(await felt(page), [[30]], 'switched on, it says so'); await page.context().close();
  page = await open('#barlow-1', feel({}, { reducedMotion: 'reduce' })); await settled(page); await page.click('#go'); await driveOn(page, 400); await page.waitForTimeout(1500); assert.deepEqual(await felt(page), []); await page.context().close(); page = await open('#barlow-1', feel({}, { reducedMotion: 'reduce' })); assert.equal(await menu(page), false, 'off for them, and there to switch on'); await page.context().close();
  page = await open('#barlow-1', feel({}, { motor: 'delete Navigator.prototype.vibrate;' })); assert.equal(await menu(page), null, 'an iPhone can’t'); await page.keyboard.press('Escape'); await settled(page); await page.click('#go'); await driveOn(page, 400); await page.context().close();
  page = await open('#barlow-1', feel({}, { userAgent: 'Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0' })); assert.equal(await menu(page), null, 'Firefox says it can, and has it switched off'); await page.context().close();
  page = await open('#barlow-1', { ...feel(), viewport: { width: 1280, height: 800 }, hasTouch: false }); assert.equal(await menu(page), null, 'nor can a computer, whatever it says'); await page.context().close();
}

// An old day's trip says which day it was, and at the end there's today's, until that's been driven. Tomorrow's, from a friend it's already tomorrow for, has its own day as well.
for (const [day, title, end, days] of [['2027-02-10', 'Today’s trip', 'Next trip', {}], ['2027-02-06', 'Saturday’s trip', 'Today’s trip', {}], ['2027-02-04', 'Thursday’s trip', 'Next trip', { '2027-02-10': 0 }], ['2027-02-03', 'The trip for February 3', 'Today’s trip', { '2027-02-03': 7 }], ['2027-02-11', 'Thursday’s trip', 'Today’s trip', {}]]) {
  const page = await open('#day-' + day, { ...having({ days }), at: '2027-02-10T10:00:00Z', timezoneId: 'UTC' }); assert.deepEqual([await page.innerText('#note-title'), await page.title()], [title, title + ' · Left at the Barn']);
  if (day === '2027-02-06') { await page.tap('#menu'); assert.equal(await page.innerText('#sheet-title'), title); await page.keyboard.press('Escape'); await page.waitForTimeout(100); }
  assert.equal((await card(page)).next, end, `after ${title}`); await settled(page); if (end === 'Today’s trip') { await page.tap('#after .big'); assert.deepEqual([await page.innerText('#note-title'), await page.evaluate(() => location.hash)], [end, '#day-2027-02-10']); assert.equal((await card(page)).next, 'Next trip', 'and then it has been'); }
  await page.context().close();
}
{ // With nothing said for a while on a long road the driver says something, twice a trip at most and never twice on one road. It's nothing that helps, and it's never near a junction, or over gravel, or with anybody stirring
  const page = await open('', having()), drive = (id, how, cows) => page.evaluate(async ([id, how, cows]) => {
    const { LINES } = await import('./js/lines.js'), { car } = barn; barn.go(id, true); car.setOff(); const I = car.inside, t = I.trip, { path } = I.built.par, w = I.built.w, said = [], look = I.scene.cows; I.stop(); I.scene.cows = p => cows ?? look.call(I.scene, p); let hush = 0;
    for (let k = 0; k < 20000 && I.phase === 'drive'; k++) {
      if (t.ready && !t.call && t.node !== t.to && (how === 'early' || t.asked)) { const o = t.ways(); car.call(Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1])); hush = 0; }
      const up = !document.getElementById('bubble').hidden; hush = up ? 0 : hush + 1 / 30; const was = hush; car.tick(1 / 30); const b = document.getElementById('bubble'); if (up || b.hidden || ![...LINES.chat, ...LINES.cows].includes(b.textContent)) continue;
      const e = t.e, from = w.nodes[e.a === t.node ? e.b : e.a]; said.push({ text: b.textContent, hush: was, road: e.id, asked: t.asked, soon: t.ready && t.node !== t.to ? (t.left - t.asksAt) / t.v : 99, end: t.node === t.to ? t.left : 999, past: from.arms.length > 2 ? e.len * 135 - t.left : 999, gravel: t.rough, nap: t.awake ? 0 : t.nap, v: t.v });
    } I.scene.cows = look; return said;
  }, [id, how, cows]);
  const all = []; for (const id of ['lakes-1', 'ridge-3', 'vesper-3', 'pickett-3', 'percolator-3', 'any-2-chatty2abcde']) for (const how of ['early', 'asked']) { const said = await drive(id, how, false); assert.ok(said.length < 3, `${id}: ${said.length} in one trip`); assert.equal(new Set(said.map(s => s.road)).size, said.length, id); all.push(...said); }
  assert.ok(all.length > 5, `${all.length} in twelve drives`); assert.ok(!all.some(s => s.text === 'Cows.')); for (const s of all) { assert.ok(s.hush > 21 && !s.asked && s.soon > 4.9 && s.end > 110 && s.past > 44 && !s.gravel && s.nap > 40 && s.v > 5, JSON.stringify(s)); assert.doesNotMatch(s.text, /left|right|north|south|east|west|town|road|barn|church|sign|route|lost|late/i); }
  // If there are cows to look at, it's cows, and once is enough
  const cows = await drive('ridge-3', 'early', true); assert.equal(cows.length, 2); assert.deepEqual(cows.map(s => s.text === 'Cows.'), [true, false]);
  // Nor is there any more of it for somebody who's all over the county at Easy, and turns round to go back down the road they were spoken to on
  for (const id of ['percolator-3', 'vesper-3', 'ridge-3']) {
    const said = await page.evaluate(async id => {
      const { LINES } = await import('./js/lines.js'), { car } = barn; barn.go(id, true); car.setOff(); car.pace('easy'); const I = car.inside, t = I.trip, { w } = I.built, said = [], b = document.getElementById('bubble'); I.stop(); let n = 0, back = null;
      for (let k = 0; k < 30 * 900 && I.phase === 'drive'; k++) {
        if (t.ready && !t.call) { const o = t.open(), on = Object.keys(o).filter(x => { const e = w.edges[o[x]]; return (e.a === t.node ? e.b : e.a) !== t.to; }); car.call(on[n++ % on.length] ?? Object.keys(o)[0]); }
        if (back === t.e.id && t.left < 60 && t.canTurn()) { back = null; car.round(); } const up = !b.hidden; car.tick(1 / 30); if (!up && !b.hidden && [...LINES.chat, ...LINES.cows].includes(b.textContent)) { said.push(t.e.id); back = t.e.id; }
      } return [said, t.t, back];
    }, id); assert.ok(said[1] > 300 && said[2] === null, `${id}: ${said}`); assert.equal(said[0].length, 2, id); assert.notEqual(said[0][0], said[0][1], id);
  }
  await page.context().close();
}
{ // What's shared is what the card said, and nothing about the way: no towns, no roads, no turns, no miles
  const page = await open('#day-2027-02-10', { ...having({ days: { '2027-02-10': 6 } }), at: '2027-02-10T10:00:00Z', timezoneId: 'UTC' }); await page.evaluate(() => { navigator.share = async d => { window.sent = d.text; }; navigator.clipboard.writeText = async t => { window.sent = t; }; });
  const send = async () => { await settled(page); await page.tap('#after .plain:last-child'); await page.waitForFunction(() => window.sent); return page.evaluate(() => { const s = window.sent, { w } = barn.car.inside.built, words = [...w.towns.map(i => w.nodes[i].town.name), w.river?.name, 'left', 'right', 'straight', 'mile', 'north', 'south', 'east', 'west', 'Route'].filter(x => x && new RegExp(`\\b${x}\\b`, 'i').test(s.split('\n').slice(1, -1).join(' '))); window.sent = null; return [s.replace(/\d+ minutes?/, 'N minutes'), words]; }); };
  await card(page); assert.deepEqual(await send(), ['Left at the Barn, February 10\n🕰️ On time, with N minutes to spare\n💤 The baby slept the whole way\n🧭 Never lost\nhttps://left-at-the-barn.junkdrawer.works/#day-2027-02-10', []]);
  await page.tap('#after .plain'); await card(page, { ...LATE, woke: 2, woken: ['gravel', 'gravel'], uturns: 1, asks: 2 }); assert.deepEqual(await send(), ['Left at the Barn, February 10\n✖️ Late by N minutes\n✖️ The baby woke up twice, on the gravel\n✖️ Turned round once, asked twice\nhttps://left-at-the-barn.junkdrawer.works/#day-2027-02-10', []], 'and what was earned another time isn’t in it');
  await page.tap('#after .plain'); await card(page, { picks: 1 }); assert.match((await send())[0], /\n✖️ The driver picked, once\n/, 'and the driver having to pick is what lost it');
  await page.context().close();
}
{ // A year on there's been another February
  const page = await open('#day-2027-02-10', { ...PHONE, at: '2028-02-10T10:00:00Z', timezoneId: 'UTC' }); assert.equal(await page.innerText('#note-title'), 'The trip for February 10, 2027'); await page.context().close();
}

// Getting out halfway leaves it as the next one.
await page.evaluate(() => barn.go('barlow-3')); await page.tap('#go'); await drive(3); await out(); assert.ok(await page.isVisible('#home'));
assert.match(await page.locator('.map .next').innerText(), /A pie in Eastwick/);
await page.setViewportSize({ width: 390, height: 844 });
assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorX), 'none');
assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('map')).touchAction), 'none');

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
