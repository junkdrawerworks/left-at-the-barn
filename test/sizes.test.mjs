// Every phone it's likely to be held on: notches, home bars, and the short screens a browser's own bars leave.
//   node test/sizes.test.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { open, problems, done, driveOn, settled } from './site.mjs';

const phone = async (width, height, insets, hash = '#barlow-1') => { // `insets` is what a notch and a home bar take
  const page = await open(hash, { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); page.cdp = await page.context().newCDPSession(page);
  if (insets) await page.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets }); await page.evaluate(() => document.fonts.ready); return page;
};
const set = page => page.evaluate(async () => (await import('./js/trips.js')).MAPS.flatMap(m => [...m.trips.map((_, i) => `${m.id}-${i + 1}`), m.id + '-home']));
const go = async (page, id) => { await page.evaluate(id => barn.go(id), id); await page.waitForTimeout(40); };

// ---- The glovebox ----
{ // Each map's name has as much room after it as before, and the day it is goes on the end of Today's trip, and not under it, wherever there's the width
  const page = await open('', { viewport: { width: 390, height: 844 }, at: '2027-01-06T10:00:00Z', timezoneId: 'UTC' }); await page.evaluate(() => document.fonts.ready);
  for (const [width, lines] of [[1280, 1], [440, 1], [430, 1], [390, 1], [360, 1], [320, 2]]) {
    await page.setViewportSize({ width, height: 844 }); const { room, high } = await page.evaluate(() => {
      const room = [...document.querySelectorAll('.cover h3')].map(h => { const r = document.createRange(); r.selectNodeContents(h); return [h.textContent, h.closest('.cover').getBoundingClientRect().right - Math.max(...[...r.getClientRects()].map(x => x.right))]; }), b = document.querySelector('#today b');
      return { room, high: Math.round(b.getBoundingClientRect().height / parseFloat(getComputedStyle(b).lineHeight)) };
    });
    assert.deepEqual(room.filter(([, px]) => px < 7), [], `at ${width}, a name runs up to the edge of its cover`); assert.equal(room.length, 6); assert.equal(high, lines, `Today’s trip, Wednesday, at ${width}`);
  }
  await page.context().close();
}

// ---- Notches ----
{ // Upright, all of the note can be read: where you're going is its last line
  const page = await phone(393, 852, { top: 59, bottom: 34, left: 0, right: 0 }), cut = []; assert.equal((await set(page)).length, 30);
  for (const id of await set(page)) { await go(page, id); const [all, seen, top] = await page.evaluate(() => { const n = document.getElementById('note'); return [n.scrollHeight, n.clientHeight, n.getBoundingClientRect().top]; }); if (all > seen || top < 59) cut.push([id, all, seen, top]); }
  assert.deepEqual(cut, [], 'notes cut off'); await page.context().close();
}
{ // Sideways, nothing you read or press is under either end, and the map's laid out in the part that shows (or a button's width to the left or up, to clear the buttons)
  const page = await phone(852, 393, { top: 0, bottom: 21, left: 59, right: 59 });
  const under = () => page.evaluate(() => {
    const over = [...document.querySelectorAll('#car button, #note, #end, #bubble, #clock, #sign')].filter(b => b.offsetParent && !b.closest('[hidden]')).map(b => [b.id || Object.values(b.dataset)[0] || b.textContent, b.getBoundingClientRect()]).filter(([, r]) => r.left < 58 || r.right > 794 || r.bottom > 373).map(([k, r]) => `${k} ${Math.round(r.left)}-${Math.round(r.right)}, down to ${Math.round(r.bottom)}`);
    const { map } = barn.car.inside, p = map.paper, lap = document.getElementById('map').getBoundingClientRect(); for (const [x, y] of [[p.x, p.y], [p.x + p.w, p.y + p.h]]) { const [a, b] = map.toScreen(x, y); if (a + lap.left > 794 || a < -57 || b < -57 || b + lap.top > 373) over.push(`the map's corner at ${Math.round(a + lap.left)}, ${Math.round(b + lap.top)}`); } return over;
  });
  await go(page, 'barlow-2'); assert.deepEqual(await under(), [], 'planning'); await page.tap('#go'); await driveOn(page, 9, false); assert.equal(await page.isVisible('#bubble'), true); assert.deepEqual(await under(), [], 'driving');
  // A finger still lands where it looks like it does.
  const box = await page.locator('#map').boundingBox(); await settled(page); await page.touchscreen.tap(box.x + 120, box.y + 90); const [x, y] = await page.evaluate(() => { const { map } = barn.car.inside; return map.toScreen(...map.copy.penny); }); assert.ok(Math.abs(x - 120) < 1 && Math.abs(y - 90) < 1, `the penny's at ${x}, ${y}`);
  await driveOn(page, 300); await page.waitForTimeout(400); assert.deepEqual(await under(), [], 'at the end'); await page.context().close();
}

// ---- Short screens: what a browser's own bars leave, and small phones ----
// On all thirty trips the map opens big enough to read, with both ends of the trip on it (only the far one if you nodded off). The note and
// the card at the end show all they have to say, however the trip went, and the end map's the whole sheet.
for (const [w, h, least] of [[390, 664, 10.7], [375, 553, 9], [360, 640, 10], [320, 568, 8.9]]) {
  const page = await phone(w, h), wrong = []; await page.emulateMedia({ reducedMotion: 'reduce' });
  const look = when => page.evaluate(when => {
    const out = [], { map, built } = barn.car.inside, { w, setup } = built, k = map.view.k, names = Math.min(...map.labels.filter(l => /^[78]00/.test(l.font) && !l.space).map(l => l.size)) * Math.pow(k / 30, 0.62), dash = document.getElementById('dash').getBoundingClientRect(), whole = (id, what) => { const n = document.getElementById(id); if (n.scrollHeight > n.clientHeight) out.push(`${what} is cut off: ${n.scrollHeight} in ${n.clientHeight}`); };
    for (const id of built.nod ? [setup.to] : [setup.from, setup.to]) { const [x, y] = map.toScreen(w.nodes[id].x, w.nodes[id].y); if (x < 15 || y < 15 || x > map.cw - 15 || y > map.ch - 15) out.push(`${id === setup.to ? 'the finish' : 'the start'} is at ${Math.round(x)}, ${Math.round(y)} of ${map.cw} by ${map.ch}`); }
    if (when === 'plan') whole('note', 'the note'); else if (when === 'end') { whole('end', 'the card'); for (const x of document.querySelectorAll('#end .book span')) { const n = Math.round(x.getBoundingClientRect().height / parseFloat(getComputedStyle(x).lineHeight)); if (n > 3) out.push(`“${x.textContent}” takes ${n} lines`); } if (Math.abs(k / map.fitK - 1) > 0.02) out.push(`the end map is ${k / map.fitK} of the sheet`); }
    if (when !== 'end') out.push(...names < window.least ? [`names are ${names.toFixed(1)}px`] : []); if (map.ch < 150) out.push(`the map has ${map.ch}px`); if (dash.top < 90) out.push('no road'); return out;
  }, when);
  await page.evaluate(least => { window.least = least; }, least);
  for (const id of await set(page)) for (const how of ['well', 'badly']) {
    const note = async when => { for (const x of await look(when)) wrong.push(`${id}, ${when}${when === 'end' ? `, driven ${how}` : ''}: ${x}`); };
    await go(page, id); await page.evaluate(id => { barn.kept.best[id] = 0; }, id); if (how === 'well') await note('plan'); await page.evaluate(() => barn.car.setOff()); if (how === 'well') await note('drive');
    if (how === 'badly') await page.evaluate(id => { const { trip } = barn.car.inside; Object.assign(trip, { uturns: 2, asks: id.at(-1) % 2 ? 2 : 0, picks: 2, woke: 3, woken: ['still', 'ask', 'honk'], clock: trip.due + 11, to: trip.node }); }, id);
    await driveOn(page, 600); await note('end'); if (how === 'badly') { await settled(page); await page.evaluate(() => document.getElementById('best').click()); assert.ok(await page.evaluate(() => barn.car.inside.map.copy.best), 'the good way’s on it'); await note('end'); }
  }
  for (const id of ['day-2026-12-30', 'any-2-oldroad184']) { // and the most there is to say about an old map
    await go(page, id); await page.evaluate(async () => { const { specs } = await import('./test/prints.mjs'), { built, trip } = barn.car.inside; built.news = [0, 1].map(i => specs().map(s => s.news[i]).sort((a, b) => b.length - a.length)[0]); Object.assign(trip, { uturns: 2, asks: 1, woke: 2, woken: ['still', 'ask'], clock: trip.due + 11, ...(built.old ? {} : { to: trip.node }) }); barn.car.setOff(); });
    await driveOn(page, 600); await settled(page); await page.evaluate(() => document.getElementById('best').click()); for (const x of await look('end')) wrong.push(`the longest news there is, on ${id}: ${x}`);
  }
  assert.deepEqual(wrong, [], `at ${w}x${h}`); await page.context().close();
}
for (const [w, h, ids] of [[1280, 800], [390, 844, /barlow|lakes|vesper/]]) { // Where the round buttons aren't over a town, the whole sheet shows, whichever side of it the trip's on
  const page = await phone(w, h), off = await page.evaluate(ids => ids.filter(id => { barn.go(id); const { map } = barn.car.inside, p = map.paper, [l, t] = map.toScreen(p.x, p.y), [r, b] = map.toScreen(p.x + p.w, p.y + p.h); return map.view.k === map.fitK && (l < 0 || t < 0 || r > map.cw || b > map.ch); }), (await set(page)).filter(id => !ids || ids.test(id)));
  assert.deepEqual(off, [], `off the edge at ${w}x${h}`); await page.context().close();
}
{ // On a tablet all of the sheet can be read, so all of it shows
  const page = await phone(768, 1024); assert.equal(await page.evaluate(() => { const { map } = barn.car.inside; return map.view.k === map.fitK; }), true); await page.context().close();
}
// Half a mile of road on a phone, with the widest signposts and the longest things there are to say: what's said keeps off the sign, the dash, the mirror and the buttons. It's
// just above the dash, clear of the skyline, and it's the signpost that gives way when there isn't the room for both, though never for a question.
for (const [w, h, which] of [[320, 568, /-[12]$/], [360, 640, /-1$/], [390, 844, /-1$/], [667, 375, /-1$/], [844, 390, /-1$/]]) {
  const page = await phone(w, h); await page.addStyleTag({ content: '#bubble { animation: none !important; }' }); const wrong = await page.evaluate(async ids => {
    const { LINES, BACK } = await import('./js/lines.js'), { M } = await import('./js/trip.js'), $ = id => document.getElementById(id), box = id => $(id).getBoundingClientRect(), out = new Set(), seen = new Set();
    const long = (n, ...lists) => lists.flat().sort((a, b) => b.length - a.length).slice(0, n), asks = long(5, LINES.junction, LINES.noway.left, LINES.closed, LINES.honk, LINES.longer, LINES.wait, 'Junction. Which way? Left, straight or right, down there.'), lines = [...asks, ...long(3, LINES.ask, ...Object.values(LINES.woke).flatMap(l => l.flatMap(a => Object.values(BACK).map(b => b.woke.map(w => `${a} ${w}`))))), 'River.'];
    for (const id of ids) {
      barn.go(id); barn.car.setOff(); const I = barn.car.inside, t = I.trip, { w } = I.built; I.stop();
      for (const n of w.nodes) for (const a of n.arms) {
        if (n.id === t.to) continue; const e = w.edges[a.edge]; t.e = e; t.dir = e.b === n.id ? 1 : -1; t.s = e.len - 50 / M; t.asked = true; I.signs(); const post = $('sign'), says = post.innerText; if (post.hidden || seen.has(says)) continue; seen.add(says);
        const s = box('sign'), dash = box('dash').top; if (s.bottom > dash || s.width > innerWidth * 0.58 || [...post.querySelectorAll('div')].some(row => row.scrollWidth > row.clientWidth)) out.add(`the sign: ${says}`);
        for (const text of lines) for (const back of text === 'River.' ? [false, true] : [false]) {
          I.say(text, { back }); const b = box('bubble'), at = `${text} beside ${says}`, up = getComputedStyle(post).visibility === 'visible', gap = dash - b.bottom; if (!up && asks.includes(text)) out.add(`no sign: ${at}`);
          if (gap < 5 || gap > 12 || b.left < 0 || b.right > box('glass').right || (back ? b.left < 30 : b.left > 13)) out.add(`where it is: ${at}`);
          for (const id of ['sign', 'mirror', 'menu', 'sound']) { const s = box(id); if ((id !== 'sign' || up) && b.right > s.left && b.left < s.right && b.bottom > s.top && b.top < s.bottom) out.add(`${id}: ${at}`); }
        }
      }
    }
    return [seen.size > 20, [...out]];
  }, (await set(page)).filter(id => which.test(id)));
  assert.deepEqual(wrong, [true, []], `at ${w}x${h}`); await page.context().close();
}
// A signpost with a heading on it, two numbers and as long a name as there is to every town: it all fits, and the heading's a letter and not a word only where there's no room for the word.
for (const [w, h] of [[320, 568], [360, 640], [390, 844], [430, 932]]) {
  const page = await phone(w, h), got = await page.evaluate(async () => {
    const { TOWNS } = await import('./js/names.js'), $ = id => document.getElementById(id), c = document.createElement('canvas').getContext('2d'), out = new Set(); c.font = '800 15px Overpass'; const long = [...TOWNS].sort((a, b) => c.measureText(b).width - c.measureText(a).width)[0]; let words = 0, letters = 0;
    for (const id of ['barlow-1', 'lakes-1', 'pickett-1']) {
      barn.go(id); barn.car.setOff(); const I = barn.car.inside, t = I.trip, { w } = I.built; I.stop(); w.signs = 2;
      for (const name of [null, long]) { if (name) for (const n of w.towns) w.nodes[n].town.name = name; for (const n of w.nodes) for (const a of n.arms) {
        if (n.id === t.to || n.arms.length < 3) continue; const e = w.edges[a.edge]; t.e = e; t.dir = e.b === n.id ? 1 : -1; t.s = e.len - 50 / 135; t.asked = true; $('bubble').hidden = true; $('sign').dataset.k = ''; I.signs(); const post = $('sign'), heads = [...post.querySelectorAll('.h')], tight = post.classList.contains('tight'); if (!heads.length) continue;
        for (const x of heads) { const said = x.innerText.trim(); if (tight) letters++; else words++; if (!(tight ? /^[NESW]$/ : /^(North|East|South|West)$/).test(said)) out.add(`“${said}”`); }
        if (post.offsetWidth > innerWidth * 0.58 + 1 || [...post.querySelectorAll('div')].some(row => row.scrollWidth > row.clientWidth)) out.add(post.innerText); const says = post.getAttribute('aria-label'); if (!/Route \d+ (North|East|South|West)/.test(says)) out.add(says);
      } }
    }
    return { words, letters, out: [...out] };
  });
  assert.deepEqual(got.out, [], `at ${w}x${h}`); assert.ok(got.words > 9 && (w > 390 || got.letters > 0), `at ${w}x${h}: ${got.words} words, ${got.letters} letters`); await page.context().close();
}
{ // On the trip where you've both been asleep, the first thing there is to go by is there to be seen while the driver's still saying so. And turned over with something being said, it finds its place again.
  const page = await phone(390, 844, null, '#pickett-4'); await page.addStyleTag({ content: '#bubble { animation: none !important; }' }); const got = await page.evaluate(() => {
    const { car } = barn, I = car.inside, $ = id => document.getElementById(id), light = [...I.scene.set.grid.values()].flat().find(i => I.built.w.marks[i.mark]?.kind === 'light'), view = $('view').getBoundingClientRect(); car.setOff(); I.stop(); let up = 0, seen = 0, hid = 0;
    for (let k = 0; k < 120; k++) { car.tick(1 / 30); I.draw(); const b = $('bubble').getBoundingClientRect(), [x, y, d] = I.scene.at(light.x, light.y, 0) ?? [], px = I.scene.f / d; if (!(x > 0 && x < view.width)) continue; seen++; if ($('bubble').hidden) continue; up++; if (b.left - view.left < x + 4 * px && b.right - view.left > x - 4 * px && b.top - view.top < y - 2 * px) hid++; }
    return [seen > 100, up > 50, hid];
  });
  assert.deepEqual(got, [true, true, 0]); const gap = () => page.evaluate(() => { barn.car.inside.say('You’re up. Watch for things that are on the map. Barns, churches, bridges.', { hold: true }); }); await gap();
  await page.setViewportSize({ width: 320, height: 568 }); await page.waitForFunction(() => document.getElementById('glass').clientHeight < 210); await page.evaluate(() => { barn.car.resize(); }); const [low, right, top] = await page.evaluate(() => { const [b, d, m] = ['bubble', 'dash', 'mirror'].map(id => document.getElementById(id).getBoundingClientRect()); return [d.top - b.bottom, b.right, b.top - m.bottom]; }); assert.ok(low > 5 && low < 12 && right < 320 && top > 3, JSON.stringify([low, right, top])); await page.context().close();
}

// ---- Narrow roads: a small phone on its side, and a folding one shut ----
// The buttons and the dials are as wide as the road is and no wider, and what's written on each is all on it, clear of the line round a sign.
for (const [w, h] of [[568, 320], [280, 653], [540, 320], [600, 330], [320, 568], [640, 360], [360, 640]]) {
  const page = await phone(w, h), fits = () => page.evaluate(() => {
    const out = [], road = document.getElementById('glass').getBoundingClientRect(), want = innerWidth > innerHeight ? innerWidth * 1.16 / 2.16 : innerWidth; if (Math.abs(road.width - want) > 1) out.push(`the road's ${road.width} wide`);
    for (const b of document.querySelectorAll('#controls button, .dial, #tools button, .knob')) if (b.offsetParent) {
      const box = b.getBoundingClientRect(), r = document.createRange(), what = b.dataset.way ?? b.dataset.pace ?? b.dataset.tool ?? (b.id || b.textContent); r.selectNodeContents(b); const ink = r.getBoundingClientRect(), edge = b.closest('#lap') ? innerWidth : road.right, clear = b.dataset.way ? 4 : 0;
      if (box.left < 0 || box.right > edge) out.push(`${what} goes from ${Math.round(box.left)} to ${Math.round(box.right)} of ${Math.round(edge)}`); if (b.id !== 'ball' && (ink.left < box.left + clear || ink.right > box.right - clear)) out.push(`${what}'s ${ink.width.toFixed(1)} on ${box.width.toFixed(1)}`);
    }
    return out;
  });
  await settled(page); assert.deepEqual(await fits(), [], `planning at ${w}x${h}`); await page.tap('#go'); await driveOn(page, 3, false); assert.deepEqual(await fits(), [], `driving at ${w}x${h}`);
  for (const says of [/Sure/, /Asking/]) { await page.tap('#ask'); assert.match(await page.textContent('#ask'), says); assert.deepEqual(await fits(), [], `${says} at ${w}x${h}`); }
  await driveOn(page, 9, false); await page.tap('#over'); await driveOn(page, 600); assert.deepEqual([await page.evaluate(() => barn.car.inside.phase), await fits()], ['end', []], `at ${w}x${h}`); await page.context().close();
}

// ---- Nothing in the way of the road, and nothing under the buttons ----
for (const [w, h, insets] of [[390, 844], [320, 568], [360, 640], [667, 375], [852, 393, { top: 0, bottom: 21, left: 59, right: 59 }], [1280, 800]]) {
  const page = await phone(w, h, insets, '#barlow-1'), at = `at ${w}x${h}`, ids = await set(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.addStyleTag({ content: '#chip { animation: none !important; }' }); await page.evaluate(() => barn.car.resize());
  // The note folds to a tab and back, by its button or a tap anywhere on it, and nothing else moves.
  const note = () => page.evaluate(() => { const n = document.getElementById('note').getBoundingClientRect(), v = barn.car.inside.map.view, others = ['menu', 'sound', 'mirror', 'clock', 'go', 'map'].map(id => document.getElementById(id).getBoundingClientRect()); return { size: Math.round(n.width * n.height / 1000), over: others.filter(b => b.right > n.left + 1 && b.left < n.right - 1 && b.bottom > n.top + 1 && b.top < n.bottom - 1).length, open: document.getElementById('fold').getAttribute('aria-expanded'), rest: JSON.stringify([v, others]) }; });
  await settled(page); const open = await note(); await page.getByRole('button', { name: 'The note' }).tap(); const away = await note(); assert.deepEqual([open.open, away.open, away.over, away.rest], ['true', 'false', 0, open.rest], at); assert.ok(away.size < 7 && away.size < open.size / 4, `the tab's small ${at}`);
  await page.getByRole('button', { name: 'The note' }).tap(); await page.tap('#note .what'); await page.evaluate(() => barn.car.resize()); assert.deepEqual(await note(), away); await page.evaluate(() => { barn.car.again(); }); assert.deepEqual([(await note()).open, (await note()).size], ['true', open.size], 'and it opens unfolded');
  // Asked: the signpost's up at once in clear weather. The question's only as wide as its words, and before long it's a small thing by the mirror, though it isn't said twice.
  const asked = await page.evaluate(() => {
    const { car } = barn, I = car.inside, $ = id => document.getElementById(id), rect = id => $(id).getBoundingClientRect(), hits = (a, b) => a.right > b.left && b.right > a.left && a.bottom > b.top && b.bottom > a.top; car.setOff(); I.stop(); let n = 0; while (!I.trip.asked && n++ < 9000) car.tick(1 / 30);
    const b = $('bubble'), r = document.createRange(); r.selectNodeContents(b); const wide = Math.max(...[...r.getClientRects()].map(x => x.width)) * b.offsetWidth / rect('bubble').width, slack = b.clientWidth - wide - 2 * parseFloat(getComputedStyle(b).paddingLeft), sign = !$('sign').hidden, left = I.trip.left, text = b.textContent; let said = 0; const seen = new MutationObserver(l => { said += l.length; }); seen.observe(b, { childList: true, characterData: true, subtree: true });
    let secs = 0; while ($('chip').hidden && secs < 9) { car.tick(1 / 30); secs += 1 / 30; } said += seen.takeRecords().length; const chip = rect('chip'), over = ['menu', 'mirror', 'sound', 'sign', 'dash'].filter(id => !$(id).hidden && hits({ left: chip.left - (id === 'menu' ? 4 : 0), right: chip.right, top: chip.top, bottom: chip.bottom }, rect(id))), shown = getComputedStyle(b).clipPath;
    const out = { sign: sign && left > 62, slack: slack < 4 && slack >= 0, soon: secs > 1.5 && secs < 4.2, said, over, tucked: shown !== 'none', still: !b.hidden && b.textContent === text, quiet: $('chip').getAttribute('aria-hidden') };
    n = 0; while (b.textContent === text && n++ < 1800) car.tick(1 / 30); out.again = [b.classList.contains('tucked'), $('chip').hidden]; n = 0; while ($('chip').hidden && n++ < 300) car.tick(1 / 30); car.call(Object.keys(I.trip.ways())[0]); out.called = [$('chip').hidden]; return out;
  });
  assert.deepEqual(asked, { sign: true, slack: true, soon: true, said: 0, over: [], tucked: true, still: true, quiet: 'true', again: [false, true], called: [true] }, at);
  // Laid down, whichever way round, no town and neither circle is under a button. And anything on the sheet can be slid out from under them.
  const under = await page.evaluate(ids => {
    const out = [], { car } = barn, { map } = car.inside, lap = document.getElementById('lap').getBoundingClientRect();
    for (const id of ids) for (const drive of [false, true]) {
      barn.go(id); if (drive) car.setOff(); const buttons = [...document.querySelectorAll('#tools button:not([hidden])')].map(b => b.getBoundingClientRect()).map(b => [b.x + b.width / 2 - lap.x, b.y + b.height / 2 - document.getElementById('lap').getBoundingClientRect().y, b.width / 2]);
      for (let i = 0; i < 4; i++) {
        const g = Math.pow(map.view.k / 30, 0.62); for (const [o, r, what] of [...car.inside.built.w.nodes.filter(n => n.town).map(n => [n, 5 * g, n.town.name]), [map.copy.circle, 14 * g, 'the circle'], [map.copy.start, 14 * g, 'the start']]) if (o) { const [x, y] = map.toScreen(o.x, o.y); if (buttons.some(([bx, by, br]) => Math.hypot(bx - x, by - y) < br + r)) out.push(`${id}${drive ? ', driving' : ''}, turned ${i * 90}: ${what}`); }
        map.turn(90);
      }
    }
    return out;
  }, ids);
  assert.deepEqual(under, [], at); await page.context().close();
}
{ // In fog and at night the signpost's still only there when you're close, and the corner of the sheet comes out from under the buttons
  const page = await phone(390, 844), far = await page.evaluate(() => ['ridge', 'lakes', 'vesper', 'percolator', 'pickett', 'barlow'].flatMap(m => [1, 2, 3, 4].map(i => { barn.go(`${m}-${i}`); const { car } = barn, I = car.inside; car.setOff(); I.stop(); let n = 0; while (!I.trip.asked && n++ < 9000) car.tick(1 / 30); const clear = !document.getElementById('sign').hidden && I.trip.left > 62; n = 0; while (document.getElementById('sign').hidden && n++ < 900) car.tick(1 / 30); return [I.built.look, clear, I.trip.left < 63 || document.getElementById('sign').hidden]; }))); // some crossroads have no signpost
  for (const [look, clear, close] of far) if (/fog|night|snow/.test(look)) assert.deepEqual([clear, close], [false, true], look);
  assert.ok(far.some(([look]) => /fog/.test(look)) && far.some(([look]) => /night/.test(look))); assert.ok(far.filter(f => f[1]).length > 8);
  const corner = await page.evaluate(() => { barn.go('pickett-1'); const { map } = barn.car.inside, p = map.paper; map.zoomTo(p.x + p.w + 9, p.y + p.h + 9, map.fitK * 2); return new Promise(r => setTimeout(() => { const [x, y] = map.toScreen(p.x + p.w, p.y + p.h); r(map.buttons.every(([bx, by]) => bx - 22 > x || by - 22 > y)); }, 700)); });
  assert.equal(corner, true); await page.context().close();
}
// ---- Sheets ----
{ // Everything you can open, on the narrowest phone: nothing runs off the side of its sheet
  const page = await phone(320, 568), wide = () => page.evaluate(() => { const p = document.getElementById('page'), r = p.getBoundingClientRect(), s = getComputedStyle(p), most = r.right - parseFloat(s.paddingRight); return [p.scrollWidth <= p.clientWidth, document.documentElement.scrollWidth, ...[...p.querySelectorAll('*')].filter(e => { const w = document.createRange(); w.selectNodeContents(e); return Math.max(e.getBoundingClientRect().right, w.getBoundingClientRect().right) > most + 1; }).map(e => e.textContent.slice(0, 30))]; });
  await page.tap('[data-tool=key]'); assert.deepEqual(await wide(), [true, 320], 'the key'); await page.keyboard.press('Escape'); await page.tap('#menu'); assert.deepEqual(await wide(), [true, 320], 'the menu');
  await page.keyboard.press('Escape'); await page.evaluate(() => { location.hash = ''; }); await page.waitForTimeout(200); await page.tap('#how'); assert.deepEqual(await wide(), [true, 320], 'how it goes'); await page.context().close();
}

// ---- Slow phones ----
{ // Slow frames make the windshield less sharp, once a trip, and only if that makes them quicker. Changing it never leaves it blank. The clock's ours: each frame takes as long as `lap` says, going by how sharp it is
  const page = await phone(360, 740); await page.evaluate(() => {
    const waiting = new Map(), cancel = cancelAnimationFrame, view = document.getElementById('view'), c = view.getContext('2d'); let clock = 1e6, id = 1e9;
    performance.now = () => clock; window.requestAnimationFrame = f => { waiting.set(++id, f); return id; }; window.cancelAnimationFrame = i => { if (!waiting.delete(i)) cancel.call(window, i); };
    window.drive = (trip, lap, act = () => {}) => {
      const { car } = barn, wide = []; let blank = 0; if (trip) barn.go(trip); else car.again(); car.setOff();
      for (let n = 0; n < 900; n++) {
        const t = car.inside.trip, { path } = car.inside.built.par; if (t.ready && !t.call) { const o = t.ways(), way = Object.keys(o).find(w => o[w] === path[path.indexOf(t.e.id) + 1]); if (way) car.call(way); }
        act(n); clock += lap(view.width / 360, n, t); for (const i of [...waiting.keys()]) { const f = waiting.get(i); waiting.delete(i); f?.(clock); }
        if (wide.at(-1) !== view.width) wide.push(view.width); if (!c.getImageData(view.width >> 1, view.height >> 1, 1, 1).data[3]) blank++;
      }
      return [...wide, blank];
    };
  });
  const drives = await page.evaluate(() => { const { drive } = window, over = n => { if (n === 60 || n === 160) document.getElementById('over').click(); }; return {
    'a phone that can’t keep up': drive('barlow-1', d => d * 25), 'the next trip': drive('barlow-2', d => d * 25), 'and again, once it can': drive(null, () => 16.7),
    'when it’s no quicker for it': drive('barlow-1', d => 48 + d), 'thirty a second, to save the battery': drive('barlow-1', () => 33.4), 'one that keeps up': drive('barlow-1', () => 16.7),
    'the odd hitch, and a minute away': drive('barlow-1', (d, n) => (n === 200 ? 60000 : n % 20 === 7 ? 180 : 16.7)), 'slow only when it’s stopped': drive('barlow-1', (d, n, t) => (t.v ? 16.7 : 50), over),
  }; });
  assert.deepEqual(drives, { 'a phone that can’t keep up': [720, 432, 0], 'the next trip': [720, 432, 0], 'and again, once it can': [720, 0], 'when it’s no quicker for it': [720, 432, 720, 0], 'thirty a second, to save the battery': [720, 514, 720, 0], 'one that keeps up': [720, 0], 'the odd hitch, and a minute away': [720, 0], 'slow only when it’s stopped': [720, 0] });
  await page.context().close();
}
{ // On the move the road's drawn every frame. Stopped, with nobody coming, it's about twenty times a second, and it's every frame again as soon as they've set off
  const page = await phone(360, 740); await page.evaluate(() => { Math.random = () => 0.99; barn.go('barlow-1'); const { scene } = barn.car.inside, draws = scene.render; window.drawn = 0; scene.render = function (...a) { window.drawn++; draws.apply(this, a); }; });
  const count = secs => page.evaluate(secs => new Promise(done => { const from = performance.now(), was = window.drawn; let frames = 0; const go = now => { if (now - from < secs * 1000) { frames++; requestAnimationFrame(go); } else done([window.drawn - was, frames]); }; requestAnimationFrame(go); }), secs), moving = going => page.waitForFunction(going => !!barn.car.inside.trip.v === going, going);
  await page.tap('#go'); await moving(true); let [n, frames] = await count(0.5); assert.ok(n >= frames - 2, `on the move, ${n} of ${frames}`);
  await page.tap('#over'); await moving(false); await page.waitForTimeout(700); [n, frames] = await count(1); assert.ok(n > 5 && n < 26 && n < frames * 0.75, `stopped, ${n} of ${frames}`);
  await page.tap('#over'); await moving(true); [n, frames] = await count(0.5); assert.ok(n >= frames - 2, `off again, ${n} of ${frames}`); await page.context().close();
}
{ // What the haze has hidden isn't drawn, but a landmark always is, and so is anything with a light on it
  const page = await phone(390, 844), faded = await page.evaluate(() => { const { car } = barn, { scene } = car.inside, draws = scene.mesh, seen = { landmark: 0, light: 0, neither: 0 }; scene.mesh = function (it, haze, f) { if (haze >= 0.97) seen[it.mark !== undefined || it.town ? 'landmark' : it.m.lamps || it.m.beam ? 'light' : 'neither']++; draws.call(this, it, haze, f); }; for (const id of ['ridge-2', 'lakes-1']) { barn.go(id); car.setOff(); car.inside.stop(); for (let i = 0; i < 1800; i++) { if (car.inside.trip.asked && !car.inside.trip.call) car.call(Object.keys(car.inside.trip.open())[0]); car.tick(1 / 30); if (i % 30 === 0) car.inside.draw(); } } scene.mesh = draws; return [seen.landmark > 5, seen.neither]; });
  assert.deepEqual(faded, [true, 0]); await page.context().close();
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
