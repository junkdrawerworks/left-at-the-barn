// Everybody can play it: taking your time, by keyboard, by ear, and leaning in to read the small print:  node test/access.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, problems, done, driveOn, settled } from './site.mjs';

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const having = kept => ({ extra: `localStorage.getItem('left-at-the-barn.v1') ?? localStorage.setItem('left-at-the-barn.v1', ${JSON.stringify(JSON.stringify({ drove: 3, ...kept }))})` }); // somebody who's driven before, unless it says so
const said = page => page.evaluate(() => { const b = document.getElementById('bubble'); return b.hidden || b.classList.contains('tucked') ? '' : b.textContent; }), tag = page => page.evaluate(() => !document.getElementById('chip').hidden);
const tick = (page, secs) => page.evaluate(secs => { barn.car.inside.stop(); for (let i = 0; i < secs * 30; i++) barn.car.tick(1 / 30); }, secs);

// ---- Taking your time ----
{ // Asking takes two taps, and there's time to read what the first one says. With No hurry on there's as long as you like, till you press something else.
  const page = await open('#barlow-1', { ...PHONE, ...having(), at: '2027-01-05T10:00:00' }), ask = () => page.innerText('#ask'); await page.tap('#go'); await driveOn(page, 3, false);
  await page.tap('#ask'); assert.match(await said(page), /six minutes.*Press again if you mean it\.$/i); await page.clock.fastForward(6000); assert.equal(await ask(), 'Sure? 6 min'); await page.tap('#ask'); await driveOn(page, 5, false); assert.equal(await page.evaluate(() => barn.car.inside.trip.asks), 1, 'pressed again six seconds on, they ask');
  await page.tap('#ask'); await page.clock.fastForward(8500); assert.equal(await ask(), 'Ask', 'and left alone it’s forgotten');
  for (const other of ['[data-pace=easy]', '#trip', '[data-way=left]', '#over', '[data-tool=pencil]', '#menu']) { await page.evaluate(() => { barn.kept.relaxed = true; barn.car.again(); }); await page.tap('#go'); await page.tap('#ask'); await page.clock.fastForward(60000); assert.equal(await ask(), 'Sure? 6 min', 'a minute on'); await page.tap(other); assert.equal(await ask(), 'Ask', `then ${other}`); if (other === '#menu') await page.keyboard.press('Escape'); }
  await page.context().close();
}
{ // Stopped, with No hurry on, whoever's awake in the back lets you read the map, and what's said stays up twice as long
  const quiet = async relaxed => {
    const page = await open('#percolator-2', { ...PHONE, ...having({ relaxed }) }); await page.tap('#go'); const out = await page.evaluate(() => {
      const { car } = barn, t = car.inside.trip, b = document.getElementById('bubble'), heard = secs => { const seen = []; for (let i = 0; i < 30 * secs; i++) { car.tick(1 / 30); const text = b.hidden ? '' : b.textContent; if (text && text !== seen.at(-1)) seen.push(text); } return seen.length; };
      car.inside.stop(); for (let i = 0; i < 60; i++) car.tick(1 / 30); car.inside.say('Eighteen letters, OK'); let secs = 0; while (!b.hidden) { car.tick(1 / 30); secs += 1 / 30; } car.over(); t.lose(200); heard(4); while (!b.hidden) car.tick(1 / 30); const parked = heard(300); car.over(); return { secs: +secs.toFixed(1), parked, off: heard(12) };
    }); await page.context().close(); return out;
  };
  const now = await quiet(true), hurried = await quiet(false); assert.deepEqual([now.parked, hurried.parked > 15], [0, true], 'five minutes parked'); assert.ok(now.off > 0, 'and they’re heard again on the way'); assert.ok(Math.abs(now.secs - hurried.secs * 2) < 0.2, `${now.secs} and ${hurried.secs} seconds`);
}
{ // Asked which way, that's still up by the mirror whatever else is said, till it's answered
  const page = await open('#barlow-1', { ...PHONE, ...having() }); await page.tap('#go'); await page.evaluate(() => { const { car } = barn, t = car.inside.trip; car.inside.stop(); while (!t.asked) car.tick(1 / 30); }); const question = await said(page); assert.match(question, /\w/); assert.equal(await tag(page), false, 'the question’s up');
  await page.evaluate(() => { const t = barn.car.inside.trip; t.lose(t.nap - 38); }); await tick(page, 0.1); assert.match(await said(page), /baby|Little noises|One eye/); assert.equal(await tag(page), true, 'and still there while the baby stirs'); await tick(page, 2.2); assert.equal(await said(page), question, 'and then it’s asked again'); await page.evaluate(() => { while (document.getElementById('chip').hidden) barn.car.tick(1 / 30); }); assert.equal(await said(page), '');
  await page.evaluate(() => { const t = barn.car.inside.trip; t.due = t.clock - 5; }); await tick(page, 0.1); assert.match(await said(page), /late now|time gone/); assert.equal(await tag(page), true); await page.tap('#ask'); assert.equal(await tag(page), true); await page.tap('[data-way=left]'); assert.equal(await tag(page), false, 'answered'); await tick(page, 0.1); assert.equal(await tag(page), false);
  // And the last thing the driver said is in the menu, in case it went by too fast.
  const last = await page.evaluate(() => { barn.car.inside.say('Woof.', { back: true }); return barn.car.lastSaid(); }); assert.match(last, /\w/); assert.notEqual(last, 'Woof.'); await page.tap('#menu'); assert.ok((await page.locator('#page .said').innerText()).endsWith(last)); await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  await page.evaluate(() => barn.car.again()); await page.tap('#menu'); assert.equal(await page.locator('#page .said').count(), 0, 'nothing yet'); await page.context().close();
}
{ // The first time there's ever a honk, it's mentioned that there needn't be
  const page = await open('#barlow-1', { ...PHONE, ...having() }), honk = () => page.evaluate(() => { const { car } = barn, t = car.inside.trip; car.setOff(); car.inside.stop(); const seen = new Set(), b = document.getElementById('bubble'); while (!t.call) { car.tick(1 / 30); if (!b.hidden) seen.add(b.textContent); } return [...seen].join(' / '); }), tip = /There’s No hurry in the menu, if you’d like longer\./;
  assert.match(await honk(), tip); await page.evaluate(() => barn.car.again()); assert.doesNotMatch(await honk(), tip); await page.reload(); await page.waitForFunction(() => window.barn); assert.doesNotMatch(await honk(), tip, 'nor another day'); await page.context().close();
}
{ // What woke them is the first thing said, and then who's up. Anything else there was to know comes after it, and the card says how often and at what
  const page = await open('#barlow-1', { ...PHONE, ...having({ honked: false }) }), hear = (way, nap) => page.evaluate(([way, nap]) => {
    const { car } = barn, seen = [], b = document.getElementById('bubble'), look = () => { if (!b.hidden && !b.classList.contains('tucked') && b.textContent !== seen.at(-1)) seen.push(b.textContent); }, go = ok => { while (!ok()) { car.tick(1 / 30); look(); } }; let t = car.inside.trip; if (car.inside.phase !== 'drive') { car.setOff(); car.inside.stop(); t = car.inside.trip; }
    if (way === 'honk') { go(() => t.waited > 1); t.nap = nap; go(() => t.call); } else if (way === 'ask') { go(() => t.v > 9 && t.canTurn()); car.ask(); car.ask(); go(() => t.v < 1); t.nap = nap; go(() => t.asks); for (let i = 0; i < 330; i++) { car.tick(1 / 30); look(); } }
    else { go(() => t.v > 9 && t.canTurn()); t.nap = nap; car.round(); go(() => t.awake); for (let i = 0; i < 60; i++) { car.tick(1 / 30); look(); } } return seen;
  }, [way, nap]);
  const honk = await hear('honk', 20), up = honk.findIndex(s => /^(That was somebody honking at us|Somebody had to honk)\. .*baby/.test(s)); assert.ok(up > 0 && /No hurry in the menu/.test(honk[up + 1]), 'the horn: ' + honk.join(' / '));
  await page.evaluate(() => barn.car.again()); const ask = await hear('ask', 8), hush = ask.findIndex(s => /^(That was all the talking|We should’ve whispered)\. .*baby/.test(s)); assert.ok(hush > 0 && /X|marked/.test(ask[hush + 1]), 'asking: ' + ask.join(' / '));
  await page.evaluate(() => barn.car.again()); const turn = await hear('turn', 7); assert.match(turn.at(-1), /^(That was the U-turn|That’s turning round for you)\. .*baby/, turn.join(' / '));
  await page.evaluate(() => { const t = barn.car.inside.trip; t.to = t.node; }); await driveOn(page, 200, false); assert.match(await page.locator('#end .book').innerText(), /The baby woke up once, at the U-turn/); await page.context().close();
}
{ // That's kept beside everything else, and what was kept before there was any such thing is all still there
  const was = { done: { 'barlow-1': 7, 'lakes-2': 3 }, days: { '2026-12-28': 5 }, sound: false, relaxed: false, last: 'lakes-2', drove: 9 }, page = await open('#barlow-1', { ...PHONE, ...having(was) }), now = () => page.evaluate(() => JSON.parse(localStorage.getItem('left-at-the-barn.v1')));
  const whole = { ...was, last: 'barlow-1', best: {} }; assert.deepEqual(await page.evaluate(() => ({ ...barn.kept })), { ...whole, honked: false }); // the last trip's the one that's open now
  await page.evaluate(() => { const { car } = barn, t = car.inside.trip; car.setOff(); car.inside.stop(); while (!t.call) car.tick(1 / 30); }); assert.deepEqual(await now(), { ...whole, honked: true }); await page.context().close();
}

// ---- How it works says what there is ----
{ // On the smallest phone: the miles, No hurry, with its switch, and a way out at the bottom
  const page = await open('', { ...PHONE, viewport: { width: 320, height: 568 }, ...having() }); await page.tap('#how'); const text = await page.innerText('#page'); assert.match(text, /The miles.*Tap them to count from here/); assert.match(text, /No hurry\s+While you’re stopped the clock waits and nobody honks/); assert.doesNotMatch(text, /keyboard/);
  await page.getByLabel('No hurry').tap(); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('left-at-the-barn.v1')).relaxed), true); await page.evaluate(() => { const p = document.getElementById('page'); p.scrollTop = p.scrollHeight; }); const b = await page.getByText('Close', { exact: true }).boundingBox(); assert.ok(b.y > 0 && b.y + b.height <= 568 - 16, `Close is at ${b.y}`); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(150); assert.equal(await page.isVisible('#sheet'), false);
  await page.tap('.map .next'); assert.equal(await page.evaluate(() => barn.car.inside.trip.relaxed), true, 'before a trip’s even begun'); await page.context().close();
}
{ // With a keyboard, the keys too, and every one of them does what it says
  const page = await open('', { viewport: { width: 1280, height: 800 }, ...having() }); await page.click('#how'); assert.match(await page.innerText('#page'), /arrows call the turns, 1, 2 and 3 set the pace, Space pulls over and U turns round\. R turns the map, \+ and − go closer and further off, Shift and the arrows move it, P is the pencil, K is the key to the map and Esc is the menu/); await page.keyboard.press('Escape');
  await page.click('.map .next'); await page.click('#go'); await driveOn(page, 3, false); const now = () => page.evaluate(() => { const { map, trip: t } = barn.car.inside; return [t.call, t.pace, t.state, t.uturns, (map.going ?? map.view).rot, map.mode, document.getElementById('sheet-title')?.isConnected && !document.getElementById('sheet').hidden ? document.getElementById('sheet-title').textContent : '']; });
  const does = async (key, i, want) => { await page.keyboard.press(key); assert.equal((await now())[i], want, `${key} does as it says`); }; await does('ArrowLeft', 0, 'left'); await does('ArrowUp', 0, 'straight'); await does('ArrowRight', 0, 'right'); await does('1', 1, 'easy'); await does('2', 1, 'cruise'); await does('3', 1, 'step'); await does(' ', 2, 'over'); await does('u', 3, 1); await does('r', 4, 90); await does('p', 5, 'pencil'); await does('k', 6, 'On the map'); await page.keyboard.press('Escape'); await page.waitForTimeout(100); await does('Escape', 6, 'You have the rings'); await page.context().close();
}

// ---- By keyboard, you never lose your place ----
{
  const page = await open('', { viewport: { width: 1280, height: 800 }, ...having() }), press = async key => { await page.keyboard.press(key); await page.waitForTimeout(120); }, on = () => page.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(); return a === document.body ? 'nothing' : r.bottom < 0 || r.top > innerHeight ? 'something off the screen' : a.id || Object.values(a.dataset)[0] || a.className || a.textContent; }), home = () => page.waitForFunction(() => !document.getElementById('home').hidden);
  // Home again, it's on the trip you've left, or today's.
  for (const [id, leave] of [['barlow-2', 'Back'], ['vesper-3', 'the menu'], ['any-1', 'Back'], ['today', 'the menu']]) {
    await page.focus(id === 'today' ? '#today' : `[data-id=${id}]`); await press('Enter'); await page.waitForFunction(() => document.activeElement.id === 'go'); if (leave === 'Back') await page.goBack(); else { await press('Escape'); await page.focus('#page .list button:last-child'); await press('Enter'); } await home(); await page.waitForTimeout(150); assert.equal(await on(), id, `home from ${id} by ${leave}`);
  }
  await page.focus('[data-id=barlow-1]'); await press('Enter'); await page.evaluate(() => barn.go('vesper-4', true)); await page.goBack(); await home(); await page.waitForTimeout(150); assert.equal(await on(), 'vesper-4', 'having gone on to others');
  // What's for reading opens at its top, and Tab goes round it.
  await page.focus('#how'); await press('Enter'); assert.equal(await on(), 'sheet-title'); await press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.type), 'checkbox'); await press('Shift+Tab'); assert.equal(await on(), 'Close'); await press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.type), 'checkbox'); await press('Escape'); assert.equal(await on(), 'how');
  await page.focus('[data-id=barlow-1]'); await press('Enter'); await settled(page); await press('k'); assert.equal(await on(), 'sheet-title'); await press('Escape'); assert.equal(await on(), 'go'); await press('Enter'); await settled(page);
  // Turning round greys out its own button for a moment, and rubbing out the last line takes its button away.
  await driveOn(page, 4, false); await page.focus('#round'); await press('Enter'); assert.deepEqual(await page.evaluate(() => [barn.car.inside.trip.uturns, document.getElementById('round').getAttribute('aria-disabled')]), [1, 'true']); assert.equal(await on(), 'round');
  await press('p'); const map = await page.locator('#map').boundingBox(); await page.mouse.move(map.x + 90, map.y + 90); await page.mouse.down(); await page.mouse.move(map.x + 190, map.y + 120, { steps: 5 }); await page.mouse.up(); await page.focus('[data-tool=rub]'); await press('Enter'); assert.equal(await page.evaluate(() => barn.car.inside.map.copy.strokes.length), 0); assert.equal(await on(), 'pencil');
  // And so does being shown a good way: it's on what's come up instead.
  await driveOn(page, 300); assert.equal(await on(), 'end-title'); await settled(page); await press('Tab'); assert.equal(await on(), 'best'); await press('Enter'); assert.equal(await on(), 'key'); assert.match(await page.evaluate(() => document.activeElement.textContent), /A good way/); await press('Tab'); assert.equal(await on(), 'map'); await page.context().close();
}

// ---- You can see where you are, and what's pressed ----
{ // In the car the ring's cream with a dark line either side. On paper it's blue.
  const page = await open('#barlow-1', { viewport: { width: 390, height: 844 }, ...having() }), ring = sel => page.evaluate(sel => { const e = document.querySelector(sel); e.focus(); const s = getComputedStyle(e); return [e.matches(':focus-visible') && s.outlineStyle, s.outlineColor, /rgb\(23, 20, 18\) 0px 0px 0px 6\.5px/.test(s.boxShadow)]; }, sel), cream = ['solid', 'rgb(255, 248, 226)', true], blue = ['solid', 'rgb(31, 111, 209)', false];
  await page.keyboard.press('Shift'); for (const s of ['#menu', '#sound', '#go', '[data-tool=turn]', '[data-tool=key]']) assert.deepEqual(await ring(s), cream, s); assert.deepEqual(await ring('#fold'), blue);
  await page.focus('#map'); assert.equal(await page.isVisible('#aim'), true); assert.match(await page.evaluate(() => getComputedStyle(document.getElementById('aim')).boxShadow), /rgb\(23, 20, 18\).*rgb\(255, 248, 226\).*rgb\(23, 20, 18\)/); await page.focus('#go'); assert.equal(await page.isVisible('#aim'), false);
  await settled(page); await page.keyboard.press('Enter'); await settled(page); await page.evaluate(() => { barn.car.call('right'); barn.car.over(); }); for (const s of ['#trip', '[data-way=left]', '[data-way=right]', '[data-pace=easy]', '[data-pace=cruise]', '#over', '#round', '#ask']) assert.deepEqual((await ring(s)).slice(0, s.includes('pace') ? 2 : 3), s.includes('pace') ? cream.slice(0, 2) : cream, s);
  await page.evaluate(() => barn.car.over()); await driveOn(page, 300); assert.deepEqual(await ring('#best'), blue); assert.deepEqual(await ring('#after .big'), cream); await page.context().close();
}
{ // The dark line goes round what's focused and nothing else: not round all three calls, once setting off has put a keyboard among them. A finger never sees one.
  const lined = page => page.evaluate(() => [...document.querySelectorAll('#car button')].filter(b => b.offsetParent && /0px 0px 0px 6\.5px/.test(getComputedStyle(b).boxShadow)).map(b => b.id || b.dataset.way || b.textContent));
  const desk = await open('#barlow-1', { viewport: { width: 1280, height: 800 }, ...having() }); await desk.keyboard.press('Shift'); await settled(desk); assert.deepEqual(await lined(desk), ['go']); await desk.keyboard.press('Enter'); await settled(desk); assert.equal(await desk.evaluate(() => document.activeElement.id), 'calls'); assert.deepEqual(await lined(desk), []); await desk.keyboard.press('Tab'); assert.deepEqual(await lined(desk), ['left']); await desk.context().close();
  const page = await open('#barlow-1', { ...PHONE, ...having() }); await settled(page); assert.deepEqual(await lined(page), []); await page.tap('#go'); await settled(page); assert.deepEqual(await lined(page), []); await driveOn(page, 300); assert.deepEqual(await lined(page), []); await page.context().close();
}
{ // In high contrast a button that's pressed looks it, and every button has an edge
  const page = await open('#barlow-1', { viewport: { width: 390, height: 844 }, forcedColors: 'active', ...having() }); await page.click('#go'); await settled(page); await page.evaluate(() => { barn.car.call('right'); barn.car.over(); barn.car.ask(); });
  const look = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#calls button, #gears button')].map(b => { const s = getComputedStyle(b); return [b.dataset.way ?? b.dataset.pace ?? b.id, [s.backgroundColor, s.color, s.borderTopWidth]]; })));
  for (const [on, off] of [['right', 'left'], ['cruise', 'easy'], ['over', 'left'], ['ask', 'left']]) { assert.notEqual(look[on][0], look[off][0], `${on} and ${off}`); assert.notEqual(look[on][0], look[on][1]); } for (const [k, v] of Object.entries(look)) assert.equal(v[2], '1px', k); await page.context().close();
}

// ---- What a screen reader gets ----
{
  const page = await open('#barlow-1', { viewport: { width: 390, height: 844 } }), cdp = await page.context().newCDPSession(page); await page.evaluate(() => barn.car.inside.stop());
  const tree = async () => { // everything it's told, in the order it comes to it
    const { nodes } = await cdp.send('Accessibility.getFullAXTree'), by = new Map(nodes.map(n => [n.nodeId, n])), walk = n => [n, ...(n.childIds ?? []).flatMap(i => (by.has(i) ? walk(by.get(i)) : []))];
    return walk(nodes[0]).filter(n => !n.ignored && !['generic', 'none', 'InlineTextBox'].includes(n.role?.value)).map(n => ({ role: n.role.value, name: n.name?.value ?? '', about: n.description?.value ?? '', on: n.properties?.some(p => p.name === 'focused' && p.value.value) }));
  }, heard = () => page.textContent('#heard'), frames = n => page.evaluate(n => { for (let i = 0; i < n; i++) barn.car.tick(1 / 30); barn.car.inside.draw(); }, n);
  // Before you go: the note, all of it, on the button that's waiting to be pressed.
  let t = await tree(); const go = t.find(n => n.name === 'Set off'); assert.ok(go.on); assert.match(go.about, /You have the rings The wedding can’t start without them\. From the corner by the red barn, heading north on the county road\. To the corner by the church, by 3:00/); assert.ok(t.some(n => n.role === 'heading' && n.name === 'You have the rings')); assert.ok(t.some(n => n.name === 'Compass: north')); assert.ok(t.some(n => n.name === 'In the mirror: the baby, fast asleep')); assert.equal(await heard(), '');
  // At the junction: the question, and the signpost as a sentence, each once and in the one place that's read out.
  await page.click('#go'); assert.match(await heard(), /Watch for things that are on the map/); await page.evaluate(() => { window.read = []; new MutationObserver(() => window.read.push(document.getElementById('heard').textContent)).observe(document.getElementById('heard'), { childList: true }); }); await page.evaluate(async () => { const { car } = barn, t = car.inside.trip; while (!t.asked) { car.tick(1 / 30); await null; } car.inside.draw(); });
  const sign = 'Signpost: Left, Ember, Route 24 West, 5 miles. Straight on, Rushlight, 7 miles. Right, Satchel, Route 24 East, 2 miles.', read = await page.evaluate(() => window.read); assert.equal(read.filter(x => x.includes(sign)).length, 1, read.join(' / ')); assert.equal(read.filter(x => /Which way\?/.test(x)).length, 1, read.join(' / '));
  t = await tree(); assert.equal(t.filter(n => n.role === 'image' && n.name === sign).length, 1); assert.equal(t.filter(n => n.role === 'status').length, 1); assert.ok(!t.some(n => n.role === 'StaticText' && /^(Ember|Rushlight|Which way\?)$/.test(n.name)), 'and not in bits as well'); assert.equal(t.filter(n => n.role === 'StaticText' && /Which way\?/.test(n.name)).length, 1);
  // Said again, it's news again. Said together, it's all there. From the back, it says so.
  await page.evaluate(async () => { const { say } = barn.car.inside; window.read = []; say('Left it is.'); await null; await null; say('Left it is.'); await null; await null; say('One.'); say('Two.', { back: true }); }); const again = await page.evaluate(() => window.read); assert.deepEqual([again.length, new Set(again).size, again[0].trim(), again[1].trim(), again[2]], [3, 3, 'Left it is.', 'Left it is.', 'One. From the back: Two.']);
  // The mirror and the compass say what they show, and only change when that does.
  await page.evaluate(() => { window.marks = []; new MutationObserver(l => window.marks.push(...l.map(m => m.target.id))).observe(document.getElementById('car'), { subtree: true, attributeFilter: ['aria-label'] }); }); await frames(90); assert.deepEqual(await page.evaluate(() => window.marks), []);
  for (const [nap, says] of [[70, 'asleep'], [50, 'only just asleep'], [35, 'stirring'], [17, 'stirring'], [16, 'nearly awake'], [0, 'awake']]) { await page.evaluate(nap => { const { trip: t, draw } = barn.car.inside; t.lose(t.nap - nap); draw(); }, nap); assert.equal((await page.getAttribute('#mirror', 'aria-label')).replace(', and somebody behind you', ''), `In the mirror: the baby, ${says}`); }
  await page.evaluate(() => { barn.car.call('right'); for (let i = 0; i < 300; i++) barn.car.tick(1 / 30); barn.car.inside.draw(); }); assert.match(await page.getAttribute('#ball', 'aria-label'), /^Compass: (south-|north-)?east$/);
  // And at the end the result comes straight after the heading it's on, and there's nothing left over from the road.
  await page.evaluate(() => barn.go('barlow-1', true)); await settled(page); await page.click('#go'); await driveOn(page, 300); t = await tree(); const i = t.findIndex(n => n.role === 'heading'); assert.ok(t[i].on); assert.match(t[i].about, /^They’re all out on the steps\. Go\. On time, with \d+ minutes to spare The baby slept the whole way Never lost$/); assert.match(t.slice(i + 1).filter(n => n.role === 'StaticText' && n.name !== t[i].name).slice(0, 3).map(n => n.name).join('/'), /^On time, with \d+ minutes to spare\/The baby slept the whole way\/Never lost$/); assert.equal(await heard(), '');
  await page.evaluate(() => barn.go('vesper-3', true)); assert.equal(await page.getAttribute('#ball', 'aria-label'), 'Compass: stuck'); await page.context().close();
}

// ---- Looking closer, without two fingers or a wheel ----
const view = page => page.evaluate(() => { const { map: m, trip: t } = barn.car.inside, v = m.going ?? m.view, b = document.querySelector('[data-tool=near]'), p = m.copy.penny; return { k: Math.round(v.k / m.fitK * 100) / 100, x: v.x, y: v.y, rot: v.rot, lying: m.lying, says: b.getAttribute('aria-label'), penny: p, seen: p && m.toScreen(...p), mid: [m.ox, m.oy], call: t.call }; }), still = page => page.waitForFunction(() => !barn.car.inside.map.going), about = (a, b, by, what) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < by, `${what}: ${a} and ${b}`);
{ // The button goes round: the whole sheet, near enough to read, right up close, and back
  const page = await open('#barlow-1', { ...PHONE, ...having() }), near = async () => { await page.tap('[data-tool=near]'); await still(page); return view(page); }; let v = await view(page); assert.deepEqual([v.k, v.says, v.lying], [1, 'Look closer', 'open']); const { x, y } = v;
  v = await near(); assert.deepEqual([v.k, v.says], [1.8, 'Look closer']); about([v.x, v.y], [x, y], 0.2, 'about the middle'); v = await near(); assert.deepEqual([v.k, v.says], [3, 'The whole map']); v = await near(); assert.deepEqual([v.k, v.says, v.lying], [1, 'Look closer', 'flat']);
  // With a penny down, it's the penny you look closer at, and it's the way up you had it.
  await page.tap('[data-tool=turn]'); await still(page); await settled(page); const m = await page.locator('#map').boundingBox(); await page.touchscreen.tap(m.x + 150, m.y + 170); assert.ok((await view(page)).penny); for (const k of [1.8, 3]) { v = await near(); assert.equal(v.k, k); about(v.seen, v.mid, 2, 'the penny in the middle'); assert.equal(v.rot, 90); } v = await near(); assert.deepEqual([v.k, v.rot], [1, 90]);
  // Unless it's nowhere in sight.
  await near(); await page.evaluate(() => { const { map } = barn.car.inside, [a, b] = map.copy.penny; map.zoomTo(a + 5, b, map.fitK * 1.8); }); await still(page); const was = await view(page); v = await near(); about([v.x, v.y], [was.x, was.y], 0.2, 'where you were looking'); assert.equal(v.k, 3);
  await page.tap('#go'); await settled(page); await driveOn(page, 300); v = await view(page); assert.deepEqual([v.k, v.says], [1, 'Look closer']); assert.equal((await near()).k, 1.8, 'and when you’ve got there'); await page.context().close();
}
{ // On the smallest phone, where the map opens a little closer in, the button still gets you closer, and then all of it
  const page = await open('#barlow-1', { ...PHONE, viewport: { width: 320, height: 568 }, ...having() }), seen = [(await view(page)).k]; for (let i = 0; i < 3; i++) { await page.tap('[data-tool=near]'); await still(page); seen.push((await view(page)).k); } assert.ok(seen[0] > 1.2 && seen[1] > seen[0] * 1.3 && seen[2] === 3 && seen[3] === 1, `${seen}`); await page.context().close();
}
{ // With a browser's bars taking their share as well, the round buttons all stay on the map, whatever's above it, and rubbing out takes the place of looking closer and gives it back
  for (const [w, h] of [[320, 480], [320, 568], [375, 553], [360, 640]]) {
    const page = await open('#pickett-1', { ...PHONE, viewport: { width: w, height: h }, ...having({ best: { 'pickett-1': 0 } }) }), off = () => page.evaluate(() => { const lap = document.getElementById('lap').getBoundingClientRect(), all = [...document.querySelectorAll('#tools button')].filter(b => b.offsetParent).map(b => [b.dataset.tool, b.getBoundingClientRect()]); return [all.length, all.filter(([, r]) => r.top < lap.top || r.left < lap.left || r.right > lap.right || r.bottom > lap.bottom).map(x => x[0]), all.flatMap(([a, p], i) => all.slice(i + 1).filter(([, q]) => p.right > q.left && q.right > p.left && p.bottom > q.top && q.bottom > p.top).map(([b]) => `${a} on ${b}`))]; }), at = `${w}x${h}`;
    assert.deepEqual(await off(), [4, [], []], `${at}, planning`); await page.tap('#go'); await driveOn(page, 3, false); assert.deepEqual(await off(), [4, [], []], `${at}, driving`); await page.tap('[data-tool=pencil]'); await page.evaluate(() => { const { map } = barn.car.inside; map.copy.strokes.push([[1, 1], [2, 2]]); barn.car.tool('pencil'); }); assert.deepEqual(await off(), [h > 552 ? 5 : 4, [], []], `${at}, drawing`); assert.equal(await page.isVisible('[data-tool=rub]'), true);
    await page.tap('[data-tool=rub]'); assert.equal(await page.isVisible('[data-tool=near]'), true); await page.evaluate(() => { barn.car.inside.built.news[0] = 'They were waiting at the door. One had brought butter.'; }); await driveOn(page, 400); await settled(page); if (await page.isVisible('#best')) await page.tap('#best'); assert.deepEqual(await off(), [4, [], []], `${at}, there`); await page.context().close();
  }
}
{ // By keyboard: + and - wherever you are, Shift and the arrows to move it, and Enter for the penny
  const page = await open('#barlow-1', { viewport: { width: 1280, height: 800 }, ...having() }), press = async (...keys) => { for (const k of keys) await page.keyboard.press(k); await still(page); return view(page); }; let v = await view(page); assert.equal(v.k, 1);
  v = await press('+'); assert.equal(v.k, 1.5); assert.equal((await press('=')).k, 2.25); assert.equal((await press('-')).k, 1.5); v = await press('-', '-'); assert.deepEqual([v.k, v.lying], [1, 'flat'], 'as far off as it goes is all of it'); assert.equal((await press(...'++++++++')).k, 5); assert.equal((await press(...'--------')).k, 1);
  await page.click('#go'); await settled(page); await driveOn(page, 3, false); await press('+', '+'); const a = await view(page); v = await press('Shift+ArrowRight'); assert.ok(v.x > a.x + 0.3 && Math.abs(v.y - a.y) < 0.01, 'Shift and an arrow move the map'); v = await press('Shift+ArrowUp'); assert.ok(v.y < a.y - 0.3); assert.equal(v.call, null, 'and call nothing'); v = await press('Shift+ArrowDown', 'Shift+ArrowLeft'); about([v.x, v.y], [a.x, a.y], 0.01, 'and back');
  await press('Enter'); assert.equal((await view(page)).penny, null, 'Enter’s only for the map when you’ve gone to it'); await page.focus('[data-tool=near]'); await press('Shift+Tab'); assert.equal(await page.evaluate(() => document.activeElement.id), 'map'); assert.equal(await page.isVisible('#aim'), true);
  v = await press('Enter'); about(v.seen, v.mid, 1, 'the penny’s in the middle'); about(await page.evaluate(() => { const s = getComputedStyle(document.getElementById('aim'), '::before'); return [parseFloat(s.left) + 13, parseFloat(s.top) + 13]; }), v.mid, 1, 'where the cross is'); assert.deepEqual((await press('+')).k, 3.38); v = await press('Enter'); assert.equal(v.penny, null, 'and Enter picks it up again');
  for (const [key, way] of [['ArrowLeft', 'left'], ['ArrowUp', 'straight'], ['ArrowRight', 'right']]) assert.equal((await press(key)).call, way, `${key}, with the map focused, is still a call`); await press(' '); assert.equal(await page.evaluate(() => barn.car.inside.trip.state), 'over'); await page.context().close();
}

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await done();
