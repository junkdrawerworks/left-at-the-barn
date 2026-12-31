// The glovebox (the first screen), the sheets, and getting from one to the other.
import { MAPS, LEVELS, DAY_ONE, buildTrip, daySpec, randomSpec, tripSpec, homeSpec, markOf } from './trips.js';
import { kept, keep, takeIn, keeping, row, count, DRIVE, MAP, keptDrive } from './store.js';
import { Scene } from './scene.js';
import { Trip } from './trip.js';
import { makeWorld } from './world.js';
import { key, towns } from './key.js';
import { junctions } from './words.js';
import { guardEdges } from './edge-guard.js';
import * as car from './car.js';
import * as sound from './sound.js';
import * as buzz from './buzz.js';
import * as paper from './print.js';

const COPY = false; // tools/build.mjs makes this true in the one-file copy, which isn't at that address
const $ = id => document.getElementById(id), SITE = 'https://left-at-the-barn.junkdrawer.works/';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const button = (text, cls, f) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', f); return b; };

// ---- What day it is, here ----
const pad = n => String(n).padStart(2, '0'), keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => { const k = keyOf(new Date()); return k < DAY_ONE ? DAY_ONE : k; };
// A friend further east can be a day on from here, so a link to any day it already is somewhere on Earth is good.
const latest = () => { const k = new Date(Date.now() + 14 * 36e5).toISOString().slice(0, 10), t = today(); return k > t ? k : t; };
const dayIn = id => { const k = id.match(/^day-(\d{4}-\d\d-\d\d)$/)?.[1], d = k && new Date(k + 'T12:00:00Z'); return k && !isNaN(d) && d.toISOString().startsWith(k) ? k : null; }; // there's no 30th of February
const dayOn = (key, n) => new Date(Date.parse(key + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10); // so many days on from that one, or back
const dayText = (key, how) => new Date(key + 'T12:00:00').toLocaleDateString('en-US', how);
// What a day's trip is called, seen from today: a weekday for as long as there's only one it could mean, and then the date.
const dayTitle = key => { const ago = Math.round((Date.parse(today()) - Date.parse(key)) / 864e5); return !ago ? 'Today’s trip' : ago < 7 ? `${dayText(key, { weekday: 'long' })}’s trip` : `The trip for ${dayText(key, { month: 'long', day: 'numeric', ...(ago > 364 && { year: 'numeric' }) })}`; };

// ---- Which trip is which: an id goes in the address, so a trip can be linked to ----
function specFor(id) {
  let m;
  if (id === 'day') id = 'day-' + today();
  const day = dayIn(id); if (day) return day >= DAY_ONE && day <= latest() ? daySpec(day) : null;
  if ((m = id.match(/^any-([0-2])-([a-z0-9]{1,12})$/))) return randomSpec(m[2], +m[1]);
  if ((m = id.match(/^([a-z]+)-(\d)$/))) { const map = MAPS.find(x => x.id === m[1]); if (map?.trips[m[2] - 1]) return tripSpec(m[1], m[2] - 1); }
  if ((m = id.match(/^([a-z]+)-home$/)) && MAPS.some(x => x.id === m[1])) return homeSpec(m[1]);
  return null;
}
// And the map for a trip by itself, for whoever has it when there are two in the car: the trip it's for, and five letters that say what ought to be on it.
const mapIn = id => { const m = id.match(/^map-(.+)-([a-z0-9]{5})$/); return m && { trip: m[1], mark: m[2] }; }, mapOf = b => `map-${b.id}-${markOf(b)}`;
const inHash = () => { const h = location.hash.slice(1); try { return decodeURIComponent(h); } catch { return h; /* a broken link */ } };
const newSeed = () => Array.from({ length: 12 }, () => Math.floor(Math.random() * 36).toString(36)).join(''); // twelve letters, always: fewer is a road from before something about them was changed (see trips.js)
const order = MAPS.flatMap(m => m.trips.map((_, i) => `${m.id}-${i + 1}`));
const driven = m => m.trips.every((_, i) => kept.done[`${m.id}-${i + 1}`] === 7); // all twelve stamps there are on its four trips, and then there's the drive home
// What's next in the glovebox. If they got out of the last one halfway, it's still that one. Or it's the next one along that nobody's driven, or that hasn't all
// its stamps, and never `just`, the one they've this minute driven. The drives home come after all of those.
function nextTrip(just) {
  const { last, done } = kept, homes = MAPS.filter(driven).map(m => m.id + '-home'), at = order.indexOf(last); if ((at >= 0 || homes.includes(last)) && last !== just && done[last] === undefined) return last;
  for (const ids of [[...order.slice(at + 1), ...order.slice(0, at + 1)], homes]) { const ring = ids.filter(id => id !== just), next = ring.find(id => !done[id]) ?? ring.find(id => done[id] !== 7); if (next) return next; }
  return null;
}

// ---- The first screen ----
const TODAY = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2.500L45.500 24 24 45.500 2.500 24z" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linejoin="round"/><path d="M19 35V25a5 5 0 0 1 5-5h4" fill="none" stroke="currentColor" stroke-width="4.200"/><path d="M27 13.500v13l8-6.500z" fill="currentColor"/></svg>'.replace(/(\.\d)00/g, '$1');
const LEDE = $('lede').textContent, ALL = 'That’s every map driven. For somewhere you’ve never been, there’s Any road, down at the bottom.';
const RINGS = '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round"><circle cx="17" cy="29" r="12.5"/><path d="M25.5 19.8a12.5 12.5 0 1 1-1 17.6"/><path d="M17 16l-6-6.5 3-4h6l3 4z"/></g></svg>';
const begun = () => kept.drove || Object.keys({ ...kept.done, ...kept.days }).length; // they've got to the end of something
let shown = null; // the day the glovebox was laid out for
function home() {
  const t = shown = today(), went = kept.days[t], T = $('today');
  T.innerHTML = `${TODAY}<b></b><span></span>${row(went ?? 0)}`;
  T.querySelector('b').textContent = `Today’s trip, ${dayText(t, { weekday: 'long' })}`; T.querySelector('span').textContent = went === undefined ? daySpec(t).line : `${['You got there.', 'One out of three.', 'Two out of three.', 'All three.'][count(went)]} Tomorrow: ${daySpec(dayOn(t, 1)).next}`; // once it's been driven, how that went, and something to come back for
  // For somebody who's never finished one, there's one to start with above it, and that's the big button.
  const F = $('first'), one = MAPS[0]; F.hidden = !!begun(); F.innerHTML = `${RINGS}<b>First trip: <i></i></b><span></span>`; F.querySelector('i').textContent = one.trips[0].title; F.querySelector('span').textContent = one.blurb;
  // And the last five, for one that got away: not till they've driven something, or it's a row of blanks to somebody who's just arrived. There's nothing
  // from before the first day there was, so for the first few there are fewer.
  const D = $('days'), days = [5, 4, 3, 2, 1].map(n => dayOn(t, -n)).filter(k => k >= DAY_ONE); D.replaceChildren(); D.hidden = !days.length || !begun();
  for (const k of days) { const mask = kept.days[k], b = button('', mask === undefined ? 'missed' : '', e => pick(e, 'day-' + k)), name = el('b'); b.dataset.id = 'day-' + k; name.innerHTML = `<span aria-hidden="true">${dayText(k, { weekday: 'short' })}</span><span class="unseen">${dayTitle(k)}</span>`; b.append(name); b.insertAdjacentHTML('beforeend', mask === undefined ? '<span class="got" role="img" aria-label="Not driven yet"></span>' : row(mask)); D.append(b); }
  $('unkept').hidden = keeping(); $('lede').textContent = MAPS.every(driven) ? ALL : LEDE;
  const next = nextTrip(), box = $('maps'); box.replaceChildren();
  for (const m of MAPS) {
    const card = el('section', 'map'), cover = el('div', 'cover'), inner = el('div', 'in'); card.style.setProperty('--c', m.color); cover.style.backgroundImage = `url(covers/${m.id}.webp)`;
    const h = el('h3', '', m.title); h.id = 'm-' + m.id; card.setAttribute('aria-labelledby', h.id); cover.append(h, el('small', '', m.edition ?? '1971'), ...(driven(m) ? [el('b', 'driven', 'Driven')] : [])); inner.append(el('p', '', driven(m) ? m.driven : m.blurb));
    [...m.trips, ...(driven(m) ? [homeSpec(m.id)] : [])].forEach((x, i) => { const id = x.id ?? `${m.id}-${i + 1}`, b = button('', id === next ? 'next' : '', e => pick(e, id)); b.dataset.id = id; b.append(el('span', '', x.title + (id === next ? '  ' : ''))); /* the spaces are the gap before the tag, and go if it's on a line of its own */ const best = kept.best[id], got = row(kept.done[id] ?? 0); b.insertAdjacentHTML('beforeend', best === undefined ? got : `<span class="best">${got}<small>${best ? best + ' min early' : 'just in time'}</small></span>`); inner.append(b); }); // it's no wider than the stamps are, so the names have as much room as ever
    card.append(cover, inner); box.append(card);
  }
  const L = $('levels'); L.replaceChildren();
  LEVELS.forEach((name, i) => { const b = button('', '', e => pick(e, `any-${i}-${newSeed()}`)); b.dataset.id = 'any-' + i; b.append(el('b', '', name), el('span', '', ['A small county with signs at every junction.', 'More gravel, more junctions. Some signs only give a route number.', 'Might be fog, might be an old map. Don’t count on signs, or on the place being circled.'][i])); L.append(b); });
}
$('today').addEventListener('click', e => pick(e, 'day-' + today())); $('first').addEventListener('click', e => pick(e, order[0]));
const at = id => $('home').querySelector(`[data-id="${id}"]:not([hidden])`) ?? $('today'); // the button for a trip, or today's: a day that's no longer one of the last five has gone, and so's the first trip once it's been driven
function redraw() { // with whatever was picked out in it still picked out
  if ($('home').hidden) return;
  const on = document.activeElement?.dataset.id, top = () => $('maps').getBoundingClientRect().top, was = top(); home();
  if (scrollY && was < innerHeight / 2) scrollBy(0, top() - was); // what's above the maps can come out taller or shorter. If it's the maps you're looking at, they stay where they were
  if (on) at(on).focus({ preventScroll: true });
}
const newDay = () => { if (shown !== today()) redraw(); }; // left open overnight, it moves on to the day it is now
addEventListener('focus', newDay); addEventListener('pageshow', newDay); setInterval(newDay, 60000);
const others = () => { takeIn(); redraw(); }; // and it shows what's been earned in another tab, or while this page was put by for the Back button
addEventListener('storage', e => { if (e.key !== DRIVE && e.key !== MAP) others(); }); addEventListener('pageshow', e => { if (e.persisted) others(); });

// The road above it, with nobody navigating.
const hero = { scene: new Scene($('hero')), trip: null, was: 0, raf: 0, seen: true };
function heroStart() {
  if (!hero.trip) {
    const w = makeWorld(MAPS[0]?.world ?? { seed: 'barlow' }); w.signs = 0; hero.scene.show(w, 'clear'); const from = w.nodes.find(n => n.arms.length > 2);
    hero.trip = new Trip(w, { from: from.id, first: from.arms[0].edge, to: -1, behind: 0.3, relaxed: true }); hero.trip.go();
  }
  const b = $('hero').getBoundingClientRect(); hero.scene.resize(b.width, b.height, Math.min(1.5, devicePixelRatio || 1)); heroDraw(); cancelAnimationFrame(hero.raf); hero.was = performance.now(); hero.raf = requestAnimationFrame(heroFrame);
}
function heroDraw() { hero.scene.render(hero.trip.pose(), { t: hero.trip.t, clock: 640, shake: 0, cars: [], horizon: 0.42 }); }
function heroFrame(now) {
  hero.raf = requestAnimationFrame(heroFrame); const dt = (now - hero.was) / 1000; if (dt < 0.03) return; hero.was = now;
  if (!hero.seen || document.hidden || !$('sheet').hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t = hero.trip; if (t.asked && !t.call) { const o = Object.keys(t.open()); t.say(o[Math.floor(Math.random() * o.length)]); } if (t.events.length) t.take();
  t.step(Math.min(0.1, dt)); if (t.track.length > 50) t.track.splice(0, 40); for (const l of [t.nodes, t.roads]) if (l.length > 30) l.splice(0, 20); heroDraw();
}
new IntersectionObserver(e => { hero.seen = e[0].isIntersecting; }).observe($('hero'));

// ---- Getting about: home, then a trip, then a sheet on top, each one Back from the last ----
// Setting off puts one more in, `on`, so while they're driving the first Back only opens the menu, and it's the next one that leaves. It comes off again when they get there.
let sheet = null, opener = null, here = history.state ?? {}; // `here` is where we are, for when a Back's already gone from it
const guard = guardEdges({ surfaces: [$('map')], history: false });
// A framed copy may not be allowed to change its address. The entry still has to say which trip it is, so then it goes in without one.
const write = (how, state, url) => { for (const u of [url, undefined]) try { history[how](state, '', u); here = state; return; } catch { /* no address, or no history, in here */ } };
const push = (state, url) => write('pushState', state, url), swap = (state, url) => write('replaceState', state, url);
// A Back of the game's own, or `n` of them: `then` runs once it's landed, or in a moment if there was nothing behind to land on.
let mine = null;
function back(then, ms = 1000, n = 1) { const m = mine = { then, wait: setTimeout(() => { if (mine === m) { mine = null; m.then?.(); } }, ms) }; history.go(-n); }
const after = f => { if (!mine) { f(); return; } const { then } = mine; mine.then = () => { then?.(); f(); }; }; // now, or once one that's on its way has landed
function hold() { // they're driving, so there's something for a stray Back to use up. It goes in with the tap that sets off, since a browser skips what's put in by itself
  const s = history.state ?? {}, { built } = car.inside; if (car.driving() && !sheet && !s.on) (s.sheet ? swap : push)({ trip: built.id, on: true }, '#' + built.id);
}
function go(id, replace) { // `first` is a trip opened from a link: there's nothing of ours behind it, and nor is there behind the one that takes its place
  const put = () => swap({ trip: id, first: history.state?.first }, '#' + id);
  if (!replace) push({ trip: id }, '#' + id); else if (!mine && history.state?.on) back(put); else after(put);
  enter(id);
}
// Working a trip out takes a slow phone a second or more, and nothing's drawn meanwhile. So a button for one goes down and is seen to, and then
// it's worked out. Until then nothing else counts, and if you've gone somewhere else first, that's where you are.
let picked = null;
function pick({ currentTarget: b }, id, replace) {
  if (picked) return; picked = b; b.classList.add('down'); sound.setSound(kept.sound); sound.wake(); // a phone only allows sound from the tap itself
  requestAnimationFrame(() => setTimeout(() => { if (picked === b) go(id, replace); }));
}
function unpick() { picked?.classList.remove('down'); picked = null; }
function enter(id, was) { // `was` is the drive that was going on when the page was loaded again
  unpick(); if (id.startsWith('map-')) { theMap(id); return; } const spec = specFor(id); if (!spec) { nowhere(id); return; }
  sound.setSound(kept.sound); sound.again();
  if (!id.startsWith('day') && !id.startsWith('any')) keep({ last: id });
  let b; try { b = buildTrip(spec); } catch { nowhere(id); return; }
  named(b); indoors(); const on = car.openTrip(b, { first: !kept.drove, was }); document.title = `${b.title} · Left at the Barn`;
  if (on) menu(true); else $('go').focus({ preventScroll: true }); // paused, with a button to drive on
}
const named = b => { const day = dayIn(b.id); if (day) b.title = dayTitle(day); return b; }, indoors = () => { $('home').hidden = $('lost').hidden = true; cancelAnimationFrame(hero.raf); };
function theMap(id) { // from a link somebody's sent, who has the road. If it isn't the map they mean, it's worse than none, so then it says so
  const m = mapIn(id), spec = m && specFor(m.trip); let b = null; try { b = spec && buildTrip(spec); } catch { /* there's no such map */ }
  if (!b) { nowhere(m?.trip ?? id, 'There’s no map at that address. Ask them to send it again. If that’s no better, close the game and open it again first, both of you.'); return; }
  if (markOf(b) !== m.mark) { nowhere('', 'That’s a map from another version of the game, so it wouldn’t match their road. Close the game and open it again, both of you, and ask them to send a new link.'); return; }
  sound.setSound(kept.sound); sound.again(); named(b).id = id; indoors(); car.openMap(b); document.title = `${b.title}, the map · Left at the Barn`; $('note-title').focus({ preventScroll: true });
}
function leave() { // and you're at the trip you've come back from, or today's
  const id = car.inside.built?.id.replace(/^map-(.+)-.{5}$/, '$1').replace(/^(any-\d).*/, '$1'); car.closeTrip(); paper.clear(); $('home').hidden = false; document.title = 'Left at the Barn'; home(); heroStart(); if (!id) return;
  const b = id === order[0] && !begun() ? $('first') : at(id); b.focus({ preventScroll: true });
  if (document.documentElement.classList.contains('keyboard')) setTimeout(() => { if (document.activeElement === b) b.scrollIntoView({ block: 'nearest' }); }, 60); // once the page is back where it was scrolled to
}
function nowhere(id, text = 'There’s no trip at that address.') { // a link to nothing: say so, once, and take it out of the address
  swap({}, location.pathname + location.search); leave(); scrollTo(0, 0);
  $('lost').hidden = false; $('lost').textContent = (dayIn(id) ?? '') > latest() ? 'That trip isn’t out yet. Here’s today’s.' : text;
}
function toHome() {
  const out = () => { if (car.inCar()) { swap({}, location.pathname + location.search); leave(); } }; // still in the car: the glovebox wasn't behind us
  after(() => { if (history.state?.trip && !history.state.first) back(out, 400); else out(); });
}
addEventListener('popstate', e => {
  const ours = mine, id = car.inside.built?.id, s = e.state ?? {}, from = here; here = s; mine = null; clearTimeout(ours?.wait); unpick();
  if (!ours) { if (id && guard.slip()) push({ ...from, trip: id }, '#' + id); else land(s, from); return; }
  if (id && !s.trip && !inHash()) leave(); if (ours.then) setTimeout(ours.then);
});
function land(s, from, again) {
  const id = car.inside.built?.id, h = inHash(), to = s.trip ?? specFor(h)?.id ?? h, on = car.driving() && to === id;
  if (!again && ((s.sheet && !sheet) || (s.on && !on))) { back(() => land(history.state ?? {}, {}, true)); return; } // Forward, onto a sheet that's been closed or a drive that's over: there's only what was under it
  if (on && !s.on && !s.sheet) { if (sheet !== 'menu') menu(true); return; }
  if (sheet && !s.sheet) hide();
  if (to) { if (id !== to) enter(to); else if (from.on && !on && !s.sheet) back(); } else if (id) leave();
}
$('note').addEventListener('click', e => { if (e.target.closest('#ring')) car.ring(); else if (e.target.closest('#print')) printMap(); else if (e.target.closest('#two')) two(); else if (getSelection()?.isCollapsed ?? true) car.fold(); }); // its button, or anywhere else on it
$('go').addEventListener('click', () => { sound.setSound(kept.sound); car.setOff(); after(hold); });

// ---- Sheets ----
const READING = ['how', 'key', 'junctions']; // these open at the top, and not at the button at the end
function open(name, fill, bare = false) { // `bare` is the menu that Back opens: that's where they are, so it isn't one more to come back from
  unpick(); const p = $('page'), was = history.state; p.replaceChildren(); fill(p); if (!sheet) opener = document.activeElement;
  if (!bare) (sheet && was?.sheet ? swap : push)({ sheet: name, trip: car.inside.built?.id, ...(was?.on && { on: true }) });
  sheet = name; car.pause(true); $('sheet').classList.toggle('car', car.driving()); $('sheet').hidden = false; $('car').inert = $('home').inert = true; $('sheet').scrollTop = p.scrollTop = 0; (READING.includes(name) ? $('sheet-title') : p.querySelector('button, input'))?.focus({ preventScroll: true });
}
function hide() { sheet = null; $('sheet').hidden = true; $('car').inert = $('home').inert = false; car.pause(false); opener?.focus?.({ preventScroll: true }); }
function shut(then, out) { // and with `out`, to where they were before they set off
  if (!sheet) { then?.(); return; } hide();
  after(() => { const { sheet: was, on } = history.state ?? {}; if (!out && car.driving() && !(was && on)) { hold(); then?.(); } else if (was || out && on) back(then, 1000, was && out && on ? 2 : 1); else then?.(); });
}
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) shut(); });
const toggle = (name, small, key, f, on = kept[key]) => { const l = el('label'), i = el('input'), s = el('span', '', name); i.type = 'checkbox'; i.checked = on; i.addEventListener('change', () => { keep({ [key]: i.checked }); f?.(); }); if (small) s.append(el('small', '', small)); l.append(i, s); return l; };
const noHurry = (more = '') => toggle('No hurry', 'While you’re stopped the clock waits and nobody honks, so take as long as you like over the map. At Easy the clock runs slower, so going gently won’t make you late.' + (Object.keys(kept.best).length ? ' A drive with it on doesn’t count towards your best time.' : '') + more, 'relaxed', car.setRelaxed);
// It's for whoever can't see the road or the map, or can't look from one to the other in time. Nobody who'd need a screen reader has tried it yet, so it says what it does and no more.
const roadInWords = (more = '') => toggle('The road in words', (car.inside.phase === 'map' ? 'The key to the map gets a page of every junction and the roads out of it. A screen reader reads it out.' : 'A line under the windshield says each thing as you go by it, and the key to the map gets a page of every junction and the roads out of it. A screen reader reads both out.') + more, 'words', car.setWords);
const title = text => { const h = el('h2', '', text); h.id = 'sheet-title'; h.tabIndex = -1; return h; };
function menu(bare) {
  open('menu', p => {
    const list = el('div', 'list'), b = car.inside.built, aloud = toggle('Sound', '', 'sound', soundOn), print = paper.can() ? [button('Print this map', 'quiet', printMap)] : [];
    if (car.inside.phase === 'map') { list.append(button('Back to the map', '', () => shut()), button('How it works', 'quiet', how), ...print, button('Go to the glovebox', 'quiet', () => shut(toHome, true))); p.append(title(b.title), list, roadInWords(), aloud); return; }
    list.append(button(car.inside.phase === 'drive' ? 'Drive on' : 'Back to the car', '', () => shut()), button('Start this trip again', 'quiet', () => shut(() => car.again(), true)), button('How it works', 'quiet', how), ...(car.mapAway() ? [button('Somebody else has the map', 'quiet', two)] : []), ...print, button('Back to the glovebox', 'quiet', () => shut(toHome, true)));
    if (car.canRing()) { const r = button(car.mapAway() ? 'Tell us the square' : 'Circle it for me', 'quiet', () => shut(car.ring)); r.append(el('small', '', 'It costs the never lost stamp.')); list.children[0].after(r); }
    p.append(title(b.title)); if (car.canRing()) { const s = el('p', 'said', `To ${car.bound()}`); s.prepend(el('small', '', 'The note says')); p.append(s); }
    if (car.driving() && car.lastSaid()) { const s = el('p', 'said', car.lastSaid()); s.prepend(el('small', '', 'The driver said')); p.append(s); }
    p.append(list, noHurry(), roadInWords(), aloud); if (buzz.can()) p.append(toggle('Buzz', 'The phone knocks at the tracks, patters over a plank bridge, and buzzes if somebody honks. There’s a tap for each stamp.', 'buzz', buzz.stamp, buzz.on())); // switched on, it says so
  }, bare);
}
function how() {
  open('how', p => {
    const u = el('ul'); for (const t of ['The red circle on the map is where you’re going. On Good luck there isn’t one, and the note says how to find the place. Once you set off, nothing shows where you are. That’s your job.', 'Watch the road. Barns, churches, bridges, tracks and bends are all on the map. So are towns and route numbers.', 'Say left, straight or right any time, and the driver does it at the next junction. With nothing dead ahead, Straight takes a road that only bends a little.', 'The miles count from the last junction. Tap them to count from here instead. The map has a scale, and the compass says which way you’re pointing.', 'Where one route number goes two ways, the signpost says which way each road sets off: Route 36 East, Route 36 West.', 'Someone’s asleep in the back. Gravel wears the nap thin, and so does sitting still. Tracks at speed can end it. Go Easy, or find a smoother way.', 'Lost? Pull over and think, turn round, or ask. Asking gets you an X on the map and costs six minutes.', 'Tap the map to put a penny on it, and slide it along as you go. The pencil draws. Look closer, or turn it any way up you like.', 'With two of you, one can have the road and the other the map. Tap Somebody else has the map, on the note, and send them the link.']) u.append(el('li', '', t));
    const done = button(car.inCar() ? 'Got it' : 'Close', '', () => shut()), only = car.inside.phase === 'map', l = el('div', 'list'); l.append(done); p.append(title('How it works'), u, el('p', '', 'There are three stamps on every trip: get there on time, don’t wake anybody, and never get lost. Turning round, asking, leaving the driver to pick and passing the same corner twice all count as lost, and so does having the place circled for you on Good luck. You don’t have to get all three at once.'), ...(only ? [roadInWords(' This is in the menu as well.')] : [noHurry(), roadInWords(' Both of these are in the menu as well.')]));
    if (matchMedia('(hover: hover) and (pointer: fine)').matches || document.documentElement.classList.contains('keyboard')) p.append(el('p', 'byhand', only ? 'On a keyboard, R turns the map, + and − go closer and further off, Shift and the arrows move it, P is the pencil, K is the key to the map and Esc is the menu.' : 'On a keyboard, the arrows call the turns, 1, 2 and 3 set the pace, Space pulls over and U turns round. R turns the map, + and − go closer and further off, Shift and the arrows move it, P is the pencil, K is the key to the map and Esc is the menu.'));
    p.append(l);
  });
}
function mapKey() {
  open('key', p => {
    const g = el('div', 'keys'); g.append(...key(Math.min(3, devicePixelRatio || 1)));
    const l = el('div', 'list foot'); l.append(button('Back to the map', '', () => shut())); p.append(title('On the map'), ...(kept.words ? [inList(button('Every junction, in words', 'quiet', everyJunction))] : []), g, el('h3', '', 'Towns'), el('p', '', 'Letters along the top, numbers down the side.'), towns(car.inside.built.w), l);
  });
}
// Every junction on this copy, for looking up what's gone by. The headings are so a screen reader can go from one to the next.
const inList = (...buttons) => { const l = el('div', 'list'); l.append(...buttons); return l; };
function everyJunction() {
  open('junctions', p => {
    const { map } = car, l = inList(button('Back to the map', '', () => shut())); l.classList.add('foot');
    p.append(title('Every junction'), el('p', '', 'They’re by the square they’re in: letters along the top, numbers down the side. Each road out goes as far as the next one, with what’s beside it in the order you’d come to it.'));
    for (const j of junctions(map.w, map.copy, map.labels)) {
      const u = el('ul', 'ways'); for (const r of j.roads) { const i = el('li'); i.append(el('b', '', r.way), `${r.by.length ? `: ${r.by.join(', ')}` : ''}. ${r.end}.`); u.append(i); }
      p.append(el('h3', '', `${j.square}, ${j.name}`)); if (j.about.length) p.append(el('p', '', j.about.join(' '))); if (j.roads.length) p.append(u);
    }
    p.append(l);
  });
}
// Two in the car. The map goes, there and then, and here's what to do about it: a link to it, for another phone, or a page of real paper.
function two() {
  car.lend(); open('two', p => {
    const b = car.inside.built, l = el('div', 'list'), hand = navigator.share && matchMedia('(pointer: coarse)').matches, link = `${SITE}#${mapOf(b)}`, back = button('I’ll have the map back', 'quiet', () => shut(() => car.lend(false))), print = button('Print it for them', 'quiet', printMap);
    l.append(button(hand ? 'Send them the link' : 'Copy the link', '', e => give(e.currentTarget, `${called(b)}\nYou’ve got the map. I’ve got the road.\n${link}`, link)), ...(paper.can() ? [print] : []), button(car.driving() ? 'Drive on' : 'Back to the car', 'quiet', () => shut()), back);
    p.append(title('Somebody else has the map'), el('p', '', 'So it’s gone from here. The link opens the note and the map on their phone, and nothing about the road. You say what goes by, they work out where you are and which way, and you tap it.'), ...(COPY ? [el('p', '', 'This is a copy of the game, and the link opens the real one, at left-at-the-barn.junkdrawer.works.')] : []), l, noHurry());
  });
}
// The map on a page of real paper, with the note over it and the key under it. The browser's own Print does the same, while there's a trip open. A phone doesn't wait while they pick a printer, so if they're
// driving the car does: whatever they printed it from stays up, and if there was nothing up, that's the menu.
async function printMap() { if (!await paper.print(car.page())) open('print', p => { const l = el('div', 'list'); l.append(button(car.driving() ? 'Drive on' : 'All right', '', () => shut())); p.append(title('Nothing happened?'), el('p', '', 'If nothing came up to print it with, this browser can’t, though it said it could. Open the same page in Safari or Chrome.'), l); }); }
paper.listen(() => { if (car.driving() && !sheet) menu(); return car.inCar() ? car.page() : null; });
function soundOn(tapped = true) { sound.setSound(kept.sound); if (tapped) sound.wake(); $('sound').setAttribute('aria-pressed', kept.sound); }
$('menu').addEventListener('click', () => menu());
$('sound').addEventListener('click', () => { keep({ sound: !kept.sound }); soundOn(); });
$('how').addEventListener('click', how);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (car.driving() && !sheet) menu(); sound.rest(); } else { newDay(); if (car.inCar()) sound.again(); } });

// ---- What's under a finger looks pressed, until it lifts or slides off ----
const under = new Map(), up = e => { const b = under.get(e.pointerId); under.delete(e.pointerId); if (b && b !== picked) b.classList.remove('down'); };
addEventListener('pointerdown', e => { const b = e.target.closest?.('button'); if (b && !e.button) { under.set(e.pointerId, b); b.classList.add('down'); } });
addEventListener('pointermove', e => { const b = under.get(e.pointerId), r = b?.getBoundingClientRect(); if (r && b !== picked) b.classList.toggle('down', e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom); });
addEventListener('pointerup', up); addEventListener('pointercancel', up);

// ---- The car's buttons ----
// Just after they've changed for others, a press doesn't count. One that takes a while goes by when it began, so a finger that went down on Easy can't come up on Next trip.
let began = 0, ended = -Infinity;
addEventListener('pointerdown', () => { began = performance.now(); }, true); addEventListener('pointerup', () => { ended = performance.now(); }, true);
$('car').addEventListener('click', e => { const now = performance.now(); if (!car.settled(e.detail && now - ended < 500 ? began : now)) e.stopPropagation(); }, true);
// With a finger already on the map, Chromium sends no click for another one that taps a button. So taps are followed by hand: `f` gets the button that a finger or a pen has just lifted off.
function lifts(el, f) {
  const down = new Map();
  el.addEventListener('pointerdown', e => { const b = e.target === $('sheet') ? e.target : e.target.closest('button, label'); if (b && e.pointerType !== 'mouse' && (car.settled() || sheet)) down.set(e.pointerId, b); });
  el.addEventListener('pointercancel', e => { down.delete(e.pointerId); });
  el.addEventListener('pointerup', e => { const b = down.get(e.pointerId), r = b?.getBoundingClientRect(); down.delete(e.pointerId); if (r && !b.disabled && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) f(b, e); });
}
// The buttons you drive with work as it lifts, and the click that comes after most taps isn't counted again. A mouse and a keyboard click.
function press(el, f) {
  let last = null, at = 0; lifts(el, b => { last = b; at = performance.now(); f(b); });
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !(b === last && performance.now() - at < 600)) f(b); });
}
press($('calls'), b => car.call(b.dataset.way)); press($('pace'), b => car.pace(b.dataset.pace)); press($('over'), car.over); press($('round'), car.round);
// The rest are left to their clicks, since some of them put something else where they were, and the click would land on that. With another finger down
// there's no click coming, so they're given one, and if some browser sends its own as well, that one's dropped.
let given = null;
for (const id of ['car', 'sheet']) lifts($(id), (b, e) => { if (e.isPrimary && !car.map.hands.size) return; car.map.rest(); if (!b.closest('#calls, #pace, #over, #round')) { given = { at: performance.now(), x: e.clientX, y: e.clientY }; b.click(); } });
addEventListener('click', e => { if (given && e.isTrusted && performance.now() - given.at < 400 && Math.hypot(e.clientX - given.x, e.clientY - given.y) < 24) { e.stopPropagation(); e.preventDefault(); } }, true);
$('ask').addEventListener('click', car.ask); $('trip').addEventListener('click', car.zeroMiles);
$('tools').addEventListener('click', e => { const t = e.target.closest('[data-tool]')?.dataset.tool; if (t === 'key') mapKey(); else if (t) car.useTool(t); });
const closer = () => car.useTool('in'), off = () => car.useTool('out'), KEYS = { Escape: () => menu(), r: () => car.useTool('turn'), p: () => car.useTool('pencil'), k: mapKey, '+': closer, '=': closer, '-': off, _: off }, MOVE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const left = () => car.call('left'), straight = () => car.call('straight'), right = () => car.call('right');
const DRIVING = { ArrowLeft: left, a: left, ArrowUp: straight, w: straight, ArrowRight: right, d: right, 1: () => car.pace('easy'), 2: () => car.pace('cruise'), 3: () => car.pace('step'), ' ': car.over, u: car.round };
addEventListener('keydown', e => {
  document.documentElement.classList.add('keyboard'); // there's a keyboard, so what it's on is shown
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (sheet) { if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) shut(); } else if (e.key === 'Tab') trap(e); return; }
  if (!car.inCar()) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (car.looking() && !e.repeat && !['Escape', 'Shift', 'Tab'].includes(k) && !(e.target.closest?.('button') && !$('controls').contains(e.target))) { e.preventDefault(); car.card(); return; } // seen it
  if ((k === ' ' || k === 'Enter') && e.target.closest?.('button')) { if (e.repeat && k === 'Enter') e.preventDefault(); return; } // somebody has tabbed to a button: it's that one's
  if (e.shiftKey && MOVE[k]) { e.preventDefault(); if (!car.mapAway()) car.slide(...MOVE[k]); return; } // the map's: by themselves the arrows are the calls, wherever you've tabbed to
  if (k === 'Enter' && !e.repeat && car.aim()) { e.preventDefault(); return; }
  const f = (car.mapAway() && k !== 'Escape' ? null : KEYS[k]) ?? (car.driving() ? DRIVING[k] : null); if (!f) return;
  e.preventDefault(); if (!e.repeat || f === closer || f === off) f(); // held down, a key counts once, unless it's to go on looking closer
});
$('glass').addEventListener('click', e => { if (car.looking() && !e.target.closest('.knob')) car.card(); });
// A click or a tap doesn't leave a button waiting for the next Space, which pulls over. One that's been tabbed to keeps it.
$('car').addEventListener('click', e => { if (e.detail) e.target.closest('button')?.blur(); }, true);
function trap(e) { const f = [...$('page').querySelectorAll('button, input, a')]; if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
const near = () => $('car').classList.toggle('zoomed', visualViewport.scale > 1.01); globalThis.visualViewport?.addEventListener('resize', near);
addEventListener('resize', () => { car.resize(); if (!$('home').hidden) heroStart(); });

// ---- The end of a trip ----
const dayOf = b => (b.id.startsWith('day-') ? b.id.slice(4) : null);
car.setHandlers({
  arrived(b, mask, spare) { // the moment they pull up, with this long to spare, or null if No hurry was on for any of it
    after(() => { if (history.state?.on) back(); }); // from here it's one Back to the glovebox again. A menu they'd only just put away may still be on its way out
    const day = dayOf(b); if (day) keep({ drove: kept.drove + 1, days: { ...kept.days, [day]: (kept.days[day] ?? 0) | mask } }); else keep({ drove: kept.drove + 1, ...(b.id.startsWith('any-') ? {} : { done: { ...kept.done, [b.id]: (kept.done[b.id] ?? 0) | mask }, ...(mask === 7 && spare !== null && { best: { [b.id]: spare } }) }) });
  },
  card(b, mask, why) { // and the buttons that come with the card, by what's kept now
    const day = dayOf(b), any = b.id.match(/^any-(\d)/);
    const box = $('after'), now = today(), missed = day && day !== now && kept.days[now] === undefined, next = missed ? 'day-' + now : any ? `any-${any[1]}-${newSeed()}` : nextTrip(b.id); box.replaceChildren(); // after another day's, today's, if it's still to be driven
    if (next) box.append(button(missed ? 'Today’s trip' : any ? 'Another one' : 'Next trip', 'big', e => pick(e, next, true))); else box.append(button('Glovebox', 'big', toHome));
    box.append(button('Again', 'plain', car.again), button('Share', 'plain', e => share(e.currentTarget, b, mask, why)));
  },
});
const called = b => { const day = dayOf(b); return `Left at the Barn, ${day ? dayText(day, { month: 'long', day: 'numeric' }) : b.id.endsWith('-home') ? `${b.title}, ${b.sheet}` : b.title}`; }; // to somebody else, on whatever day it is there
let copied = 0;
async function share(btn, b, mask, why) { // what the card says, which is how it went and not which way
  const said = ['🕰️', '💤', '🧭'].map((i, k) => `${mask >> k & 1 ? i : '✖️'} ${why[k]}`).join('\n');
  const text = `${called(b)}\n${said}\n${SITE}#${b.id}`;
  give(btn, text);
}
async function give(btn, text, copy = text) { // to a friend, by whatever the phone does that with, or else to be pasted. A computer's asked for less, if there's less that'll do
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ text }); return; } catch (err) { if (err.name === 'AbortError') return; } }
  const was = btn.dataset.says ??= btn.textContent; try { await navigator.clipboard.writeText(copy); clearTimeout(copied); btn.textContent = 'Copied'; copied = setTimeout(() => { btn.textContent = was; }, 1500); } catch { const t = el('textarea'); t.readOnly = true; t.value = copy; open('share', p => { const l = el('div', 'list'); l.append(button('Done', '', () => shut())); p.append(title('Copy this'), t, l); }); t.style.height = t.scrollHeight + t.offsetHeight - t.clientHeight + 'px'; t.select(); } // as tall as what's in it: the link is the last line
}

// ---- Off we go ----
soundOn(false);
const link = inHash(), first = link.startsWith('map-') ? link : specFor(link)?.id, was = here; // a reload is still where it was
if (first) { if (was.trip !== first) swap({ trip: first, first: true }, '#' + first); enter(first, was.trip === first ? keptDrive(first) : null); } else if (link) nowhere(link); else { home(); heroStart(); }
if (was.sheet || was.on) back(null, 1000, was.sheet && was.on ? 2 : 1); // but the sheet it had open is gone, and if they were driving it's as if Back had stopped them
car.lettering();
if (location.protocol === 'https:' || location.hostname === 'localhost') { try { navigator.serviceWorker?.register('sw.js').catch(() => {}); } catch { /* a framed copy: no offline there */ } }
globalThis.barn = { car, go, specFor, kept }; // for the tests, and the tools that take the pictures
