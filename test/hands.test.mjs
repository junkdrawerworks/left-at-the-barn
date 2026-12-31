// Driving it by keyboard, by mouse and by thumb:  node test/hands.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, problems, done, driveOn, settled } from './site.mjs';

const trip = page => page.evaluate(() => { const { trip: t, phase } = barn.car.inside; return { phase, state: t.state, call: t.call, pace: t.pace, uturns: t.uturns, nap: Math.round(t.nap) }; });
const ring = page => page.evaluate(() => { const b = document.activeElement; return b.matches('button') && getComputedStyle(b).outlineStyle !== 'none'; });

// ---- A computer ----
const DESK = { viewport: { width: 1280, height: 800 } };
for (const how of ['click', 'Enter']) { // Space pulls over from the moment you set off, however you did
  const page = await open('#barlow-1', DESK), key = k => page.keyboard.press(k), now = () => trip(page);
  if (how === 'click') await page.click('#go'); else { await settled(page); await key('Enter'); }
  assert.equal((await now()).phase, 'drive'); await key('Space'); assert.deepEqual(await now().then(t => [t.state, t.call]), ['over', null], `Space, after setting off by ${how}`); await key('Space'); assert.deepEqual(await now().then(t => [t.state, t.call]), ['drive', null]);
  // And after anything's been clicked, a button or the menu.
  for (const sel of ['[data-pace=easy]', '[data-way=left]', '#over', '[data-tool=turn]']) { const { state } = await now(); await page.click(sel); const then = await now(); await key('Space'); const t = await now(); assert.equal(t.state, then.state === 'over' ? 'drive' : 'over', `Space, after clicking ${sel} (${state})`); assert.equal(t.call, then.call); if (t.state === 'over') await key('Space'); }
  await page.click('#menu'); await page.getByText('Drive on').click(); await page.waitForTimeout(100); await key('Space'); assert.equal((await now()).state, 'over', 'Space, after the menu'); assert.equal(await page.isVisible('#sheet'), false); await key('Space');
  // The rest of the keys the README has.
  await key('2'); assert.equal((await now()).pace, 'cruise'); await key('3'); assert.equal((await now()).pace, 'step'); await key('1'); assert.equal((await now()).pace, 'easy');
  for (const [k, way] of [['ArrowUp', 'straight'], ['ArrowRight', 'right'], ['ArrowLeft', 'left']]) { await key(k); assert.equal((await now()).call, way); }
  // Held down, a key counts once.
  await key('ArrowLeft'); for (let i = 0; i < 8; i++) await page.keyboard.down('ArrowLeft'); await page.keyboard.up('ArrowLeft'); assert.equal((await now()).call, 'left', 'a held arrow leaves the call made');
  await driveOn(page, 3); for (let i = 0; i < 8; i++) await page.keyboard.down('u'); await page.keyboard.up('u'); assert.equal((await now()).uturns, 1, 'a held U turns round once');
  for (let i = 0; i < 5; i++) await page.keyboard.down('Escape'); await page.keyboard.up('Escape'); assert.equal(await page.isVisible('#sheet'), true, 'a held Esc opens the menu and leaves it open'); await key('Escape'); await page.waitForTimeout(100); assert.equal(await page.isVisible('#sheet'), false);
  // A button that's been tabbed to is still pressed by Space or Enter.
  await page.evaluate(() => { barn.car.inside.trip.call = null; document.getElementById('calls').focus(); }); await key('Tab'); assert.equal(await page.evaluate(() => document.activeElement.dataset.way), 'left'); assert.equal(await ring(page), true, 'and says where it is');
  await key('Space'); assert.deepEqual(await now().then(t => [t.call, t.state]), ['left', 'drive']); await key('Tab'); await key('Enter'); assert.equal((await now()).call, 'straight'); await page.context().close();
}
{ // Turn round, clicked twice in a hurry, is once
  const page = await open('#barlow-1', DESK); await page.click('#go'); await driveOn(page, 4); await page.dblclick('#round'); assert.deepEqual(await trip(page).then(t => [t.uturns, t.nap]), [1, 92]); assert.equal(await page.isDisabled('#round'), true, 'and it’s greyed out until they’re round'); await driveOn(page, 4); assert.equal(await page.isDisabled('#round'), false); await page.context().close();
}

// ---- A phone ----
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
{ // From a link, no button wears a ring, until there's a keyboard
  const page = await open('#barlow-1', PHONE); assert.equal(await ring(page), false, 'Set off'); await page.tap('#go'); await page.waitForTimeout(100); assert.equal(await ring(page), false, 'on the way');
  await driveOn(page, 300); assert.equal(await page.evaluate(() => document.activeElement.id), 'end-title', 'how it went comes first'); await page.tap('#menu'); assert.equal(await ring(page), false, 'the menu'); await page.keyboard.press('Tab'); assert.equal(await ring(page), true, 'with a keyboard'); await page.context().close();
}
{ // A tap that comes just after the buttons have changed for others was meant for what was there before. The page's clock is stopped, so it's never any later than it says
  const page = await open('#barlow-1', { ...PHONE, at: '2027-01-05T10:00:00' }), cdp = await page.context().newCDPSession(page), finger = (type, ...at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y]) => ({ x, y })) }), id = () => page.evaluate(() => barn.car.inside.built.id); await page.clock.pauseAt(new Date('2027-01-05T10:01:00'));
  const later = ms => page.clock.runFor(ms), again = async () => { await page.evaluate(() => barn.car.again()); await later(500); }, go = await page.locator('#go').boundingBox(), twice = async (x, y) => { await page.touchscreen.tap(x, y); await later(130); await page.touchscreen.tap(x, y); await page.waitForTimeout(60); };
  for (const [x, y] of [[0.5, 0.5], [0.2, 0.3], [0.7, 0.8], [0.9, 0.8]]) { // where the middle, Left, Turn round and Ask come up
    await again(); await twice(go.x + go.width * x, go.y + go.height * y); assert.deepEqual(await trip(page).then(t => [t.phase, t.state, t.call, t.uturns]), ['drive', 'drive', null, 0], `Set off, tapped twice at ${x}, ${y}`); assert.equal(await page.innerText('#ask'), 'Ask'); assert.equal(await page.isVisible('#sheet'), false);
  }
  const easy = await page.locator('[data-pace=easy]').boundingBox(), right = await page.locator('[data-way=right]').boundingBox(), there = () => driveOn(page, 300), stays = async how => { await page.waitForTimeout(100); assert.deepEqual([await id(), (await trip(page)).phase, await page.isVisible('#sheet')], ['barlow-1', 'end', false], how); };
  await there(); await later(300); await page.touchscreen.tap(easy.x + easy.width / 2, easy.y + easy.height / 2); await stays('Easy, just as you get there'); await page.touchscreen.tap(right.x + right.width - 20, right.y + right.height / 2); await stays('Right, just as you get there'); assert.equal(await page.evaluate(() => barn.car.inside.map.copy.penny), null);
  // A finger that went down on Easy before, and comes up a good while after.
  await again(); await page.tap('#go'); await later(500); await finger('touchStart', [easy.x + easy.width / 2, easy.y + easy.height / 2]); await there(); await later(600); await finger('touchEnd'); await stays('a slow press on Easy');
  // A keyboard, the same. And once you've had time to look, it's what it says.
  await again(); await page.tap('#go'); await later(500); await page.focus('[data-way=left]'); await there(); assert.equal(await page.evaluate(() => document.activeElement.id), 'end-title'); await page.keyboard.press('Enter'); await stays('Enter, just as you get there'); await page.focus('#after .big'); await page.keyboard.press('Enter'); await stays('Enter on Next trip, too soon');
  await later(500); const next = await page.locator('#after .big').boundingBox(); await twice(next.x + next.width / 2, next.y + next.height / 2); assert.deepEqual([await id(), (await trip(page)).phase], ['barlow-2', 'plan'], 'Next trip, tapped twice, leaves you with the note'); await page.context().close();
}
{ // One hand on the map, and the other thumb on the buttons
  const page = await open('#barlow-1', PHONE), cdp = await page.context().newCDPSession(page), now = () => trip(page), points = [], send = (type, touchPoints = points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints }), pause = () => page.waitForTimeout(60);
  const spot = async sel => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const tap = async (sel, { slideTo } = {}) => { points.push({ ...await spot(sel), id: 1 }); await send('touchStart'); await pause(); if (slideTo) { Object.assign(points.at(-1), await spot(slideTo)); await send('touchMove'); await pause(); } await send('touchEnd', [points.pop()]); await pause(); }; // for an end, it's the ones that lift
  await page.tap('#go'); await driveOn(page, 3, false); await settled(page);
  for (const holding of [true, false]) {
    if (holding) { points.push({ x: 180, y: 480, id: 0 }); await send('touchStart'); points[0].x += 30; await send('touchMove'); await pause(); }
    const said = holding ? 'with a finger on the map' : 'by itself';
    await tap('[data-way=left]'); assert.equal((await now()).call, 'left', `a tap on Left ${said}`); await tap('[data-way=left]'); assert.equal((await now()).call, null, `the same again takes it back, ${said}`);
    await page.waitForTimeout(700); await tap('[data-way=right]'); assert.equal((await now()).call, 'right'); await tap('[data-way=straight]', { slideTo: '[data-way=left]' }); assert.equal((await now()).call, 'right', `a finger that slides off before it lifts, ${said}`);
    await tap('[data-pace=easy]'); assert.equal((await now()).pace, 'easy'); await tap('[data-pace=cruise]'); await tap('#over'); assert.equal((await now()).state, 'over', `Pull over, ${said}`); await tap('#over'); assert.equal((await now()).state, 'drive');
    const { uturns } = await now(); await driveOn(page, 3, false); await tap('#round'); assert.equal((await now()).uturns, uturns + 1, `Turn round, ${said}`); await driveOn(page, 3, false);
    // And everything else you can press, once for each tap. What opens stays open: nothing lands on what's come up under the finger.
    const look = f => page.evaluate(f), text = sel => page.innerText(sel); await tap('#trip'); assert.equal(await text('#since'), 'since you tapped', `the miles, ${said}`);
    await tap('#ask'); assert.deepEqual([await text('#ask'), (await now()).state], ['Sure? 6 min', 'drive'], `Ask, once, ${said}`); await pause(); assert.equal(await text('#ask'), 'Sure? 6 min'); await tap('#ask'); assert.deepEqual([await text('#ask'), (await now()).state], ['Asking…', 'over'], `and twice, ${said}`); await tap('#over'); assert.equal(await text('#ask'), 'Ask');
    const rot = await look(() => barn.car.map.view.rot); await tap('[data-tool=turn]'); await page.waitForTimeout(400); assert.equal(await look(() => barn.car.map.view.rot), (rot + 90) % 360, `Turn the map, ${said}`);
    const was = await look(() => barn.kept.sound); await tap('#sound'); assert.equal(await look(() => barn.kept.sound), !was, `Sound, ${said}`); await tap('#sound');
    for (const [sel, back] of [['[data-tool=key]', '.list button:first-child'], ['#menu', '.list button:first-child'], ['#menu', null]]) { await tap(sel); await page.waitForTimeout(450); assert.equal(await page.isVisible('#sheet'), true, `${sel}, ${said}`); if (back) await tap(`#page ${back}`); else { points.push({ x: 5, y: 5, id: 1 }); await send('touchStart'); await pause(); await send('touchEnd', [points.pop()]); } await page.waitForTimeout(100); assert.equal(await page.isVisible('#sheet'), false, `and out of it, ${said}`); }
    await look(() => { const { map } = barn.car; map.zoomTo(3, 3, map.fitK * 3); }); await page.waitForTimeout(400); const [x, y] = await look(() => barn.car.map.toMap(180, 200)); await tap('[data-tool=pencil]'); assert.equal(await look(() => barn.car.map.mode), 'pencil', `Pencil, ${said}`);
    if (holding) { for (let i = 0; i < 5; i++) { points[0].x -= 12; await send('touchMove'); } await pause(); const [a, b] = await look(() => barn.car.map.toMap(180, 200)); assert.ok(Math.hypot(a - x, b - y) > 0.2, 'the finger that was holding the map goes on moving it'); await send('touchEnd', [points.pop()]); await pause(); assert.deepEqual(await look(() => { const { map } = barn.car; return [map.copy.strokes.length, map.stroke, map.copy.penny, map.hands.size]; }), [0, null, null, 0], 'and hasn’t drawn a line'); }
    await tap('[data-tool=pencil]');
  }
  // A thumb that's only been holding the map while the other one pressed something doesn't put the penny down when it lifts.
  points.push({ x: 180, y: 480, id: 0 }); await send('touchStart'); await tap('[data-way=left]'); await send('touchEnd', [points.pop()]); await pause(); assert.equal(await page.evaluate(() => barn.car.map.copy.penny), null);
  // Setting off, and going on to the next one.
  for (const holding of [true, false]) {
    await page.evaluate(() => { barn.go('barlow-1'); }); await settled(page); const hold = async () => { if (holding) { points.push({ x: 180, y: 480, id: 0 }); await send('touchStart'); await pause(); } }, off = async () => { if (holding) { await send('touchEnd', [points.pop()]); await pause(); } };
    await hold(); await tap('#go'); assert.deepEqual([(await now()).phase, (await now()).call, (await now()).state], ['drive', null, 'drive'], 'Set off'); await off(); await driveOn(page, 300); await settled(page); await hold(); await tap('#after .big'); await page.waitForFunction(() => barn.car.inside.built.id === 'barlow-2'); await page.waitForTimeout(450); assert.equal((await now()).phase, 'plan', 'Next trip'); await off();
  }
  await page.context().close();
}
{ // The penny: a tap puts it down, or moves it to there, however near. A tap on the penny itself picks it up, and a finger that goes down on it and moves slides it along
  const page = await open('#barlow-1', { ...PHONE, extra: () => { window.gains = 0; const make = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { gains++; return make.call(this); }; } }), cdp = await page.context().newCDPSession(page); let box;
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id = 1]) => ({ x: x + box.x, y: y + box.y, id })) }), tap = async (x, y) => { await touch('touchStart', [x, y]); await touch('touchEnd'); }, near = (a, b, d = 1) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= d;
  const at = () => page.evaluate(async () => { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const { map } = barn.car, p = map.copy.penny; return p && map.toScreen(...p); }), view = () => page.evaluate(() => ({ ...barn.car.map.view })), slide = async (from, to, n = 10) => { await touch('touchStart', from); for (let i = 1; i <= n; i++) await touch('touchMove', from.map((v, k) => v + (to[k] - v) * i / n)); }, clear = () => page.evaluate(() => { barn.car.map.copy.penny = null; });
  await page.tap('#go'); await settled(page); await page.evaluate(() => { barn.car.pause(true); }); box = await page.locator('#map').boundingBox(); const road = await page.evaluate(() => { const { map } = barn.car, e = barn.car.inside.trip.e, out = []; let last = null; for (const p of e.pts) if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= 0.5) { out.push(map.toScreen(...p)); last = p; } return out; }), [x, y] = road.at(-1); assert.ok(road.length > 2);
  for (const p of road) { await tap(...p); assert.ok(near(await at() ?? [0, 0], p), 'half a mile on, it’s moved'); } await tap(x + 6, y - 5); assert.equal(await at(), null, 'picked up'); await tap(150, 150); await tap(150 + 17, 150); assert.ok(near(await at(), [167, 150]), 'and near it isn’t on it');
  // Slid, it's up clear of the finger, the map stays where it is, and it's put down where it's got to.
  const was = await view(), heard = () => page.evaluate(() => gains); await clear(); await tap(150, 200); const n = await heard(); await slide([158, 206], [230, 260]); assert.ok(near(await at(), [230, 226]), `held at ${await at()}`); assert.equal(await heard(), n); await touch('touchEnd'); assert.ok(near(await at(), [230, 226])); assert.deepEqual(await view(), was); assert.ok(await heard() > n, 'and it clinks');
  await slide([230, 226], [330, -90]); assert.ok(near(await at(), [330, 0], 12) && (await at())[1] > 5, `off the top, it stops at the edge: ${await at()}`); await touch('touchEnd'); await clear(); await slide([200, 200], [120, 110]); await touch('touchEnd'); assert.notDeepEqual(await view(), was, 'with no penny there, it’s the map that moves'); assert.equal(await at(), null);
  // A second finger: it's down where it had got to, and they pinch. If it had hardly moved it's back where it was.
  for (const [far, there] of [[60, [200, 226]], [12, [140, 200]]]) {
    await page.evaluate(() => { const { map } = barn.car; map.copy.penny = null; map.zoomTo(3.4, 3.4, map.fitK * 1.6); }); await page.waitForTimeout(400); await tap(140, 200); await slide([140, 200], [140 + far, 200 + far]); const { k } = await view(), [a, b] = [140 + far, 200 + far], p = await at();
    if (far > 24) assert.ok(near(p, there), `at ${p}`); await touch('touchStart', [a, b], [a + 60, b + 40, 2]); const put = await page.evaluate(() => barn.car.map.copy.penny); assert.ok(near(await at(), there), `slid ${far}, and then a second finger`); for (let i = 1; i <= 8; i++) await touch('touchMove', [a - i * 4, b], [a + 60 + i * 4, b + 40, 2]); await touch('touchEnd'); assert.ok((await view()).k > k * 1.3, 'they pinch'); assert.deepEqual(await page.evaluate(() => barn.car.map.copy.penny), put);
  }
  // A finger that's taken away leaves it on the paper, and the next one starts fresh.
  await page.evaluate(() => { const { map } = barn.car; map.copy.penny = null; map.flat(); }); await page.waitForTimeout(400); await tap(150, 200); await slide([150, 200], [200, 250]); await touch('touchCancel'); assert.ok(near(await at(), [200, 216])); assert.equal(await page.evaluate(() => barn.car.map.hands.size), 0); await tap(200, 216); assert.equal(await at(), null, 'and can be picked up');
  // A pencil draws over it.
  await tap(150, 200); await page.tap('[data-tool=pencil]'); await slide([150, 200], [220, 260]); await touch('touchEnd'); assert.ok(near(await at(), [150, 200])); assert.equal(await page.evaluate(() => barn.car.map.copy.strokes.length), 1); await page.tap('[data-tool=pencil]'); await clear();
  // By keyboard, it goes down where the cross is and comes up again.
  await page.focus('#map'); await page.keyboard.press('Shift'); await page.keyboard.press('Enter'); assert.ok(near(await at(), await page.evaluate(() => [barn.car.map.ox, barn.car.map.oy]))); await page.keyboard.press('Enter'); assert.equal(await at(), null); await page.context().close();
}
{ // However often fingers say where they are, the map's drawn once a frame, and by the time they've let go it's where they left it
  const page = await open('#barlow-1', PHONE), { each, caught } = await page.evaluate(async () => {
    const { map, stop } = barn.car.inside, cv = document.getElementById('map'), b = cv.getBoundingClientRect(), draw = map.draw, frame = () => new Promise(requestAnimationFrame), each = {}; let n = 0; stop(); map.draw = function () { n++; draw.call(this); };
    const send = (type, id, x, y) => cv.dispatchEvent(new PointerEvent('pointer' + type, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, bubbles: true, clientX: b.left + x, clientY: b.top + y })), run = async (what, move) => { await frame(); await frame(); each[what] = new Set(); for (let i = 1; i <= 12; i++) { n = 0; move(i); await frame(); each[what].add(n); } };
    send('down', 1, 170, 200); send('down', 2, 220, 260); await run('two fingers', i => { send('move', 1, 170 - i * 2, 200 - i * 3); send('move', 2, 220 + i * 2, 260 + i * 3); });
    send('move', 1, 60, 90); send('move', 2, 300, 330); send('up', 1, 60, 90); send('up', 2, 300, 330); const left = cv.toDataURL(); draw.call(map); const caught = [left === cv.toDataURL(), map.view.k > map.fitK * 2];
    send('down', 1, 170, 200); await run('one', i => { for (let k = 0; k < 4; k++) send('move', 1, 170 + i * 8 + k * 2, 200); }); send('up', 1, 280, 200);
    await run('a wheel', () => { for (let k = 0; k < 3; k++) cv.dispatchEvent(new WheelEvent('wheel', { deltaY: 20, clientX: b.left + 150, clientY: b.top + 150, bubbles: true, cancelable: true })); });
    barn.car.useTool('pencil'); send('down', 1, 100, 200); await run('the pencil', i => { for (let k = 0; k < 4; k++) send('move', 1, 100 + i * 12 + k * 3, 200); }); send('up', 1, 260, 200);
    return { each: Object.fromEntries(Object.entries(each).map(([k, v]) => [k, [...v]])), caught };
  });
  assert.deepEqual(each, { 'two fingers': [1], one: [1], 'a wheel': [1], 'the pencil': [1] }); assert.deepEqual(caught, [true, true]); await page.context().close();
}
{ // A button for a trip goes down before the trip's worked out, however long that takes, and it's only opened once. `held` keeps the next frame from coming
  const page = await open('', { ...PHONE, extra: () => { window.held = null; const next = requestAnimationFrame, drop = cancelAnimationFrame, ids = new Map(); let n = 0; window.requestAnimationFrame = f => { if (!held) return next(f); held.set(--n, f); return n; }; window.cancelAnimationFrame = id => { held?.delete(id); drop(ids.get(id) ?? id); }; window.release = () => { const l = held; held = null; for (const [id, f] of l) ids.set(id, next(f)); }; window.ears = 0; window.AudioContext = class extends AudioContext { constructor(...a) { super(...a); ears++; } }; } });
  const look = sel => page.evaluate(sel => { const b = document.querySelector(sel), s = getComputedStyle(b); return [b.classList.contains('down'), s.transform !== 'none', s.filter !== 'none' || s.backgroundColor !== 'rgba(0, 0, 0, 0)']; }, sel), at = () => page.evaluate(() => [barn.car.inside.built?.id ?? null, history.length, document.querySelectorAll('.down').length]), hold = () => page.evaluate(() => { window.held = new Map(); }), release = async id => { await page.evaluate(() => { release(); }); await page.waitForFunction(id => barn.car.inside.built?.id === id, id); await page.waitForTimeout(100); };
  const press = sel => page.locator(sel).tap(), [, n] = await at(), row = '[data-id=lakes-2]', today = await page.evaluate(() => barn.specFor('day').id); await hold(); await page.locator(row).scrollIntoViewIfNeeded(); await press(row); assert.deepEqual([await look(row), await at()], [[true, false, true], [null, n, 1]], 'a trip, pressed'); assert.equal(await page.evaluate(() => ears), 1, 'and the sound’s asked for by the tap itself');
  await press(row); await press('[data-id=lakes-3]'); await release('lakes-2'); assert.deepEqual(await at(), ['lakes-2', n + 1, 0], 'one trip, once'); await page.goBack(); await page.waitForFunction(() => !barn.car.inside.built); assert.deepEqual(await look(row), [false, false, false]);
  // Somewhere else first, by an address or by Back, and that's where you are.
  await hold(); await page.evaluate(() => scrollTo(0, 0)); await press('#today'); assert.deepEqual(await look('#today'), [true, true, true]); await page.evaluate(() => { location.hash = 'barlow-2'; }); await release('barlow-2'); assert.deepEqual(await at(), ['barlow-2', n + 1, 0]);
  await driveOn(page, 0); await page.evaluate(() => barn.car.setOff()); await driveOn(page, 300); await settled(page); await hold(); await press('#after .big'); assert.deepEqual([await look('#after .big'), (await at())[0]], [[true, true, true], 'barlow-2']); await page.goBack(); await page.evaluate(() => { release(); }); await page.waitForTimeout(200); assert.deepEqual(await at().then(a => a[0]), null, 'back in the glovebox');
  await page.evaluate(() => scrollTo(0, 0)); await page.tap('#today'); await page.waitForFunction(id => barn.car.inside.built?.id === id, today); await page.evaluate(() => { location.hash = ''; }); await page.waitForTimeout(150); assert.equal((await at())[2], 0);
  // A finger that slides off lets it up. And with things kept still, only the colour changes.
  const cdp = await page.context().newCDPSession(page), b = await page.locator('#today').boundingBox(), touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y]) => ({ x, y })) }).then(() => page.waitForTimeout(60)); await page.evaluate(() => { document.getElementById('home').style.touchAction = document.getElementById('today').style.touchAction = 'none'; });
  await touch('touchStart', [b.x + 90, b.y + 20]); assert.equal((await look('#today'))[0], true); await touch('touchMove', [b.x + 90, b.y + b.height + 40]); assert.equal((await look('#today'))[0], false); await touch('touchMove', [b.x + 90, b.y + 20]); await page.emulateMedia({ reducedMotion: 'reduce' }); assert.deepEqual(await look('#today'), [true, false, true]); await touch('touchCancel'); assert.deepEqual(await at().then(a => [a[0], a[2]]), [null, 0]); await page.context().close();
}
{ // The screen stays on while there's a road to watch, and only then
  const page = await open('#barlow-1', { ...PHONE, extra: () => {
    window.locks = 0; Object.defineProperty(navigator, 'wakeLock', { value: { request: async type => { if (window.refuse || type !== 'screen') throw new DOMException('no', 'NotAllowedError'); await 0; locks++; return { released: false, async release() { if (!this.released) locks--; this.released = true; } }; } } });
    window.AudioContext = class extends AudioContext { constructor(...a) { super(...a); window.ac = this; } get state() { return window.interrupted ? 'interrupted' : super.state; } async resume() { window.interrupted = false; return super.resume(); } };
    Object.defineProperty(document, 'hidden', { get: () => !!window.away });
  } });
  const locks = async () => { await page.waitForTimeout(80); return page.evaluate(() => locks); }, menu = async n => { await page.tap('#menu'); if (n !== undefined) await page.locator('#page .list button').nth(n).tap(); };
  const hear = (what, said) => page.waitForFunction(what => ac.state === what, what, { timeout: 3000 }).catch(() => assert.fail(`${said}: the sound's not ${what}`));
  assert.equal(await locks(), 0); await page.tap('#go'); assert.equal(await locks(), 1, 'off we go'); await hear('running', 'setting off');
  await page.tap('#over'); assert.equal(await locks(), 1, 'pulled over with the map'); await page.tap('#over'); await menu(); assert.equal(await locks(), 0, 'the menu'); await page.locator('#page .list button').nth(2).tap(); assert.equal(await locks(), 0); await page.getByText('Got it').tap(); assert.equal(await locks(), 1, 'and on again');
  // A phone call comes in: iOS stops the sound and calls it interrupted. The next tap that means go on brings it back.
  for (const go of ['[data-way=left]', 'menu']) { await page.evaluate(() => { window.interrupted = true; }); if (go === 'menu') await menu(0); else await page.tap(go); await hear('running', `interrupted, then ${go}`); }
  // Another app for a minute: the car's stopped, the sound's put away, and both come back.
  const away = v => page.evaluate(v => { window.away = v; document.dispatchEvent(new Event('visibilitychange')); }, v); await away(true); assert.equal(await locks(), 0, 'out of sight'); await hear('suspended', 'out of sight'); await away(false); await page.getByText('Drive on').tap(); assert.equal(await locks(), 1); await hear('running', 'back again');
  await menu(1); assert.equal(await locks(), 0, 'starting again, it’s parked'); await page.tap('#go'); assert.equal(await locks(), 1); await driveOn(page, 300); assert.equal(await locks(), 0, 'there'); await settled(page); await page.locator('#after button').nth(1).tap(); await page.tap('#go'); assert.equal(await locks(), 1);
  await page.waitForTimeout(1200); await hear('running', 'on the way'); await menu(3); await page.waitForTimeout(500); assert.equal(await page.isVisible('#home'), true); assert.equal(await locks(), 0, 'home'); await hear('suspended', 'home');
  await page.evaluate(() => { window.refuse = true; barn.go('barlow-1'); }); await page.tap('#go'); assert.equal(await locks(), 0); await driveOn(page, 2); assert.equal((await trip(page)).phase, 'drive', 'a phone that won’t is driven just the same'); await page.context().close();
}
{ // Opened from a link, or from somewhere else and back, nobody's tapped anything yet, so it doesn't ask for sound, which a browser would only refuse and complain about. Set off, and there's the car, and a call
  const page = await open('#barlow-1', { ...PHONE, extra: () => { window.ears = window.puffs = 0; window.falls = []; const fall = AudioParam.prototype.exponentialRampToValueAtTime; AudioParam.prototype.exponentialRampToValueAtTime = function (v, t) { falls.push(v); return fall.call(this, v, t); }; window.AudioContext = class extends AudioContext { constructor(...a) { super(...a); ears++; window.ac = this; } createBiquadFilter() { puffs++; return super.createBiquadFilter(); } }; } }), grumbles = []; page.on('console', m => { if (/audio/i.test(m.text())) grumbles.push(m.text()); });
  await page.reload(); await page.waitForFunction(() => window.barn); await page.evaluate(() => { location.hash = 'barlow-2'; }); await page.waitForFunction(() => barn.car.inside.built?.id === 'barlow-2'); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(300);
  assert.deepEqual([await page.evaluate(() => ears), grumbles], [0, []], 'on a link');
  await page.tap('#go'); await page.waitForFunction(() => ac.state === 'running'); await driveOn(page, 6, false); const before = await page.evaluate(() => puffs); await page.tap('[data-way=left]'); assert.ok(await page.evaluate(() => puffs) > before, 'a call you can hear'); assert.equal(await page.evaluate(() => ears), 1); assert.deepEqual(grumbles, [], 'all the way');
  // Somebody goes by the other way, and the tyres scrub as you turn round.
  await page.evaluate(() => { Math.random = () => 0.4; }); await driveOn(page, 60); assert.ok(await page.evaluate(() => falls.includes(350)), 'a car goes by'); await page.evaluate(() => { falls = []; const { car } = barn, t = car.inside.trip; for (let k = 0; k < 900 && !(t.canTurn() && !t.rough); k++) car.tick(1 / 30); car.round(); }); assert.ok(await page.evaluate(() => falls.includes(500)), 'turning round');
  // Loaded again halfway, it's quiet until they drive on. With the sound off there's none, and none's asked for: switched back on, by the button or in the menu, it's there from then on.
  const again = async () => { await page.reload(); await page.waitForFunction(() => window.barn?.car.inCar()); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => ears), 0, 'loaded again'); await page.locator('#page').getByText('Drive on').tap(); };
  await again(); await page.waitForFunction(() => window.ac?.state === 'running');
  for (const on of ['the button', 'the menu']) {
    if (await page.getAttribute('#sound', 'aria-pressed') === 'true') await page.tap('#sound'); await again(); await driveOn(page, 2, false); assert.equal(await page.evaluate(() => ears), 0, 'switched off');
    if (on === 'the button') await page.tap('#sound'); else { await page.tap('#menu'); await page.getByText('Sound', { exact: true }).tap(); } await page.waitForFunction(() => window.ac?.state === 'running', null, { timeout: 3000 }).catch(() => assert.fail(`${on} didn’t bring the sound back`));
  }
  assert.deepEqual(grumbles, [], 'switching it off and on'); await page.context().close();
}
{ // Straight from one trip to another, by a link or by Back: the engine isn't left running while the note's being read
  const page = await open('#barlow-1', { ...PHONE, extra: () => { window.gains = []; const make = AudioContext.prototype.createGain; AudioContext.prototype.createGain = function () { const g = make.call(this), aim = g.gain.setTargetAtTime; g.gain.setTargetAtTime = function (v, ...when) { g.aim = v; return aim.call(this, v, ...when); }; gains.push(g); return g; }; } });
  const running = () => page.evaluate(() => gains.some(g => g.aim > 0)), on = id => page.waitForFunction(id => barn.car.inside.built?.id === id, id);
  for (const [id, go] of [['barlow-2', () => page.evaluate(() => { location.hash = 'barlow-2'; })], ['barlow-1', async () => { await page.goBack(); await page.waitForTimeout(150); await page.goBack(); }]]) { await page.tap('#go'); await driveOn(page, 4); assert.equal(await running(), true, 'under way'); await go(); await on(id); assert.deepEqual([await running(), (await trip(page)).phase], [false, 'plan'], `parked, on ${id}`); }
  await page.context().close();
}
assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
