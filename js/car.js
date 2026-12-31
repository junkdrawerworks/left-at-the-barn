// The inside of the car: the windshield, the dashboard, the map in your lap and the buttons, for one trip at a time.
import { Trip, M } from './trip.js';
import { Scene, signFor, LOOKS, WIPERS, FIREWORKS, LAST } from './scene.js';
import { PaperMap, FACES } from './map.js';
import { bearing, norm, other } from './world.js';
import { mesh } from './things.js';
import { drawMirror } from './mirror.js';
import { LINES, BACK, line, mapless, overTracks, verdict, wokeUp, lost } from './lines.js';
import { sinceThen, inWords, square } from './paper.js';
import { whereabouts } from './trips.js';
import { Passing } from './words.js';
import { Rails } from './train.js';
import { STAMPS, stamp, bits, kept, keep, keepDrive, dropDrive, keepMap, keptMap, dropMap, lentOn, lendOn } from './store.js';
import * as buzz from './buzz.js';
import * as paper from './print.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id), car = $('car'), hex = c => (Array.isArray(c) ? `rgb(${c.map(v => Math.round(v)).join()})` : c);
export const clockText = m => { const t = ((Math.floor(m) % 1440) + 1440) % 1440, h = Math.floor(t / 60) % 12 || 12; return `${h}:${String(t % 60).padStart(2, '0')}`; };
const some = (n, one, many = one + 's') => (n === 1 ? `1 ${one}` : `${n} ${many}`);

const scene = new Scene($('view')), map = new PaperMap($('map'), tapped);
export { map };
let on = {}, trip = null, built = null, phase = 'plan', zero = 0, was = 0, raf = 0, paused = false, cars = [], jolt = 0, spoke = null, nagAt = 0, breathAt = 0, tickAt = 0, tickHi = false, carAt = 3, idle = 0, told = new Set(), sureT = 0, asking = 0, bestShown = false, first = false, tips = new Set(), under = false, tail = 0, flashAt = -9, swept = 0, stopped = null, changed = -Infinity, last = '', quiet = 0, chats = [];
let lent = false; // somebody else has the map, on another phone or on paper, so there's only the road here till they're there
export const setHandlers = h => { on = h; };
// The page's own words are all in one face, so nothing asks for the map's other two till there's a map, and that's too late for the first one.
export const lettering = () => Promise.allSettled(FACES.map(f => document.fonts.load(f))).then(() => { if (inCar()) { map.letter(); resize(); } });
export const inCar = () => !!built && !car.hidden;
export const driving = () => inCar() && phase === 'drive';
// The buttons change places with others when you get in, set off and get there. For a moment after that a press isn't meant for the new ones:
// it's the second half of a double tap, or somebody slowing down just as they arrive. `at` is when it began.
export const settled = (at = performance.now()) => at - changed > 450;

// ---- Getting in ----
export function openTrip(b, opts = {}) { // -> whether they're back in the drive there `was`
  forget(); built = b; first = !!opts.first; without(lentOn() === b.id); car.hidden = false; car.classList.remove('done', 'only');
  setup(); scene.show(b.w, b.look);
  map.resize(); map.show(b.w, copy());
  car.dataset.look = b.look;
  const { was } = opts, back = !!was && resume(was); if (!back) dropDrive(b.id);
  resize(); if (back) map.put(was.view, was.lying); start();
  sound.paper(); return back;
}
// This trip's copy of the map, opened to show where you're leaving from, if you know, and where you're going. If the note says how to find that, there's no circle and it's opened no differently for it.
const ends = found => [...(built.nod ? [] : [built.setup.from]), ...(found ? [built.setup.to] : [])].map(n => built.w.nodes[n]);
const copy = (strokes = []) => ({ ...built.copy, strokes, see: ends(!built.where), ...(built.where && { circle: null }) });
export function again() { dropDrive(built.id); const { strokes } = map.copy; if (phase === 'end' || phase === 'there') first = false; setup(); map.show(built.w, copy(strokes)); resize(); start(); $('go').focus({ preventScroll: true }); }
const forget = () => { if (built) (phase === 'map' ? dropMap : dropDrive)(built.id); };
export function closeTrip() { forget(); without(false); car.classList.remove('only'); stop(); tidy(); car.hidden = true; built = null; trip = null; phase = 'plan'; sound.rest(); }
function tidy() { clearTimeout(sureT); unsure(); screenOn(false); sound.quiet(); buzz.still(); map.dry(); later = []; tickAt = tail = 0; tickHi = under = false; flashAt = -9; car.dataset.blink = ''; car.classList.remove('lit'); } // nothing half done goes on into the next trip
function setup() {
  tidy(); changed = performance.now(); last = ''; sharp = full(); slow = 0; tried = false;
  trip = new Trip(built.w, { ...built.setup, relaxed: kept.relaxed });
  phase = 'plan'; car.classList.add('plan'); car.classList.remove('done', 'amended'); cars = []; rails = new Rails(built.w, built.id); jolt = 0; carAt = 3 + Math.random() * 5; told = new Set(); tips = new Set(first ? ['watch', 'which', 'gravel', 'tracks'] : []); bestShown = false; aside = nagAt = breathAt = lookAt = quiet = 0; chats = []; posted = scene.theirs = null; tool('hand'); count(built.nod ? 'you woke' : 'the junction');
  hush(); aired = []; $('heard').textContent = ''; $('end').hidden = true; $('sign').hidden = true; $('sign').dataset.k = ''; room(0, 0);
  $('note').hidden = false; $('go').hidden = false; $('calls').hidden = $('gears').hidden = true; $('after').hidden = true; turnable();
  jot(); $('due').textContent = 'there by ' + clockText(built.setup.due); $('ball').classList.toggle('none', !built.compass);
  dials(true); calls(); paces(); worded();
}
// What's on the note, whoever has it.
const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function jot() {
  const only = phase === 'map', { where, nod } = built;
  $('note').classList.remove('folded'); $('note').innerHTML = `<button id="fold" type="button" aria-expanded="true"><span>The note</span>${DOWN}</button><h2 id="note-title" tabindex="-1"></h2><p class="what"></p><p class="where"><b>From</b> <span></span></p><p class="by"><b>To</b> <span></span></p>${where && !only ? '<button id="ring" type="button"><b></b> <small>It costs <i>the</i> <q>never lost</q><i> stamp</i>.</small></button>' : ''}<p class="also">${only ? '' : '<button id="two" type="button" aria-haspopup="dialog">Somebody else has the map</button>'}${paper.can() ? '<button id="print" type="button">Print this map</button>' : ''}</p>`;
  $('note-title').textContent = built.title; $('note').querySelector('.what').textContent = built.note;
  $('note').querySelector('.where span').textContent = nod ? 'wherever this is. You nodded off.' : built.leaving + '.';
  if (only) { const p = document.createElement('p'); p.className = 'yours'; p.textContent = 'You’ve got the map and they’ve got the road. They say what goes by, and you say which way.'; $('fold').after(p); }
  going();
}
const seeking = () => !!built.where && !trip?.circled; // it hasn't been circled, so there's only what the note says
const inSquare = () => (lent && trip?.circled ? `, in square ${square(built.w, built.w.nodes[built.setup.to])}` : ''); // there's no map here to circle it on, so they've been told
export const bound = () => (seeking() ? `${built.where}. Be there by ${clockText(built.setup.due)}.` : `${built.place}${inSquare()}, by ${clockText(built.setup.due)}.`);
function going() { car.classList.toggle('seek', seeking()); if ($('ring')) $('ring').firstChild.textContent = lent ? 'Tell us the square' : 'Circle it for me'; $('note').querySelector('.by span').textContent = `${bound()}${built.compass ? '' : ' The compass is stuck.'}${built.old ? ' The map’s from 1958.' : ''}`; }
// Somebody circles it for you after all, before you go or on the way, and then the note's like any other.
export const canRing = () => seeking() && (phase === 'plan' || phase === 'drive');
export function ring() {
  if (!canRing()) return; nevermind(); trip.circled = true; map.copy.circle = built.copy.circle; map.copy.see = ends(true); going();
  if (phase === 'plan') { $('ring').remove(); resize(); $('go').focus({ preventScroll: true }); }
  const text = `${built.place}${inSquare()}.`; if (!lent) { sound.pencil(); map.open(); aloud(`Circled on the map: ${text}`); } else if (phase === 'drive') say(`We’re going to ${text}`, { secs: 6 }); else aloud(`To ${text}`);
}
export function fold() { $('fold').setAttribute('aria-expanded', !$('note').classList.toggle('folded')); sound.paper(); if (phase === 'map') resize(); } // out of the way, for a look at the road before you go, or for more room for the map
function away() { phase = 'drive'; changed = performance.now(); car.classList.remove('plan'); $('note').hidden = true; $('go').hidden = true; $('calls').hidden = $('gears').hidden = false; worded(); }
export function setOff() {
  if (phase !== 'plan') return;
  away(); sound.wake(); sound.door(); screenOn(true); trip.go(); resize(); calls();
  if (lent) { tips.delete('watch'); say(`${built.nod ? 'You’re up. ' : ''}${line(LINES.pair)}`, { secs: 5 }); } else if (tips.delete('watch')) say(`${built.nod ? 'You’re up. ' : ''}Watch for things that are on the map. Barns, churches, bridges.`, { tip: 'watch', secs: 5 }); else say(line(built.nod ? LINES.up : BACK[built.sleeper].off));
  $('calls').focus({ preventScroll: true }); // the three of them, and not any one: Space still pulls over
}

// ---- Two in the car ----
// One has the road and the other has the map, on another phone or on paper, and they have to tell each other. So there's no map here, and all there is to see is out of the windshield, till they're there and
// it doesn't matter any more. It's the same trip either way, and the stamps are kept here.
export const canLend = () => inCar() && (phase === 'plan' || phase === 'drive');
export const mapAway = () => lent && canLend();
function without(v) { lent = v; mapless(v); lendOn(v ? built.id : null); car.classList.toggle('lent', v); }
export function lend(v = true) {
  if (!canLend() || lent === v) return; nevermind(); without(v); tool('hand'); map.letGo(); going(); if (phase === 'drive') turnable();
  sound.paper(); resize(); if (!v) map.open();
}
// And here's the other one of the two: the note and the map, with the pencil and the penny, and nothing at all about the road. There's no trip under way here, so nothing's counted. The pencil lines and the
// penny are kept, since whoever's on the phone will be going back and forth to it.
let nap = 0;
export function openMap(b) {
  forget(); built = b; trip = null; first = false; without(false); phase = 'map'; car.hidden = false; car.classList.remove('done', 'plan', 'seek', 'amended'); car.classList.add('only'); stop(); tidy(); paused = false; changed = performance.now();
  $('end').hidden = $('sign').hidden = true; $('sign').dataset.k = ''; hush(); aired = []; $('heard').textContent = ''; $('note').hidden = false; jot(); worded();
  map.enabled = true; map.resize(); map.show(b.w, copy()); tool('hand'); resize();
  const d = keptMap(b.id); if (d && drawnOn(d.copy) && lies(d)) { Object.assign(map.copy, d.copy); map.put(d.view, d.lying); } stayUp(); sound.paper();
}
function stayUp() { clearTimeout(nap); if (phase !== 'map' || !inCar()) return; screenOn(true); nap = setTimeout(() => { if (phase === 'map') screenOn(false); }, 6e5); } // the screen stays on while they're listening, but not all night: ten minutes after they last touched it
car.addEventListener('pointerdown', () => { if (phase === 'map') stayUp(); });

// ---- Keeping their place ----
// The drive's put away every second as they go, and when the page is on its way out, so if it's loaded again they're back where they were. It's gone once they're there, or they start again, or they
// go to the glovebox. `of` is the trip and the length of every road, in case they've moved in a new version of the game.
const of = () => JSON.stringify([built.setup, built.w.edges.map(e => +e.len.toFixed(3))]); let savedAt = 0;
export function save() {
  if (inCar() && phase === 'map') keepMap({ id: built.id, copy: { strokes: map.copy.strokes, penny: map.copy.penny, xs: [] }, view: map.going ?? map.view, lying: map.lying });
  if (!driving()) return; const { strokes, penny, xs } = map.copy; savedAt = performance.now();
  keepDrive({ id: built.id, of: of(), trip: trip.pack(), copy: { strokes, penny, xs }, view: map.going ?? map.view, lying: map.lying, zero, since: $('since').textContent, first, told: [...told], tips: [...tips], chats, last, nagAt, coming: !!rails.coming, over: rails.over });
}
addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (phase === 'map' && document.hidden) save(); else stayUp(); }); // a drive's saved by the menu, which opens then
const num = Number.isFinite, all = (l, ok) => Array.isArray(l) && l.every(ok), spot = p => all(p, num) && p.length === 2;
const drawnOn = c => !!c && all(c.strokes, s => all(s, spot) && s.length > 1) && (c.penny === null || spot(c.penny)) && all(c.xs, x => [x?.x, x?.y, x?.h].every(num)), lies = ({ view: v, lying }) => !!v && [v.x, v.y, v.k, v.rot].every(num) && [null, 'open', 'flat'].includes(lying);
function resume(d) { // -> false if there's anything about it that can't be right, and then it's as if there'd been nothing kept
  const words = l => all(l, s => typeof s === 'string'), { copy: c } = d;
  if (d.of !== of() || !drawnOn(c) || !lies(d) || ![d.zero, d.nagAt].every(num)) return false;
  if (!words(d.told) || !words(d.tips) || !words([d.last, d.since]) || !all(d.chats, num) || !(d.over === null || [d.over?.id, d.over?.s].every(num)) || !trip.unpack(d.trip)) return false;
  first = !!d.first; told = new Set(d.told); tips = new Set(d.tips); chats = d.chats; nagAt = d.nagAt; if (!d.coming) rails.coming = null; rails.over = d.over; // a train that was going over has gone
  Object.assign(map.copy, { strokes: c.strokes, penny: c.penny, xs: c.xs }, trip.circled && { circle: built.copy.circle, see: ends(true) });
  away(); zero = d.zero; $('since').textContent = d.since; signs(); calls(); paces(); turnable(); dials(true); if (unanswered()) { $('calls').classList.add('asking'); say(line(LINES.junction), { hold: true }); } else last = d.last;
  return true;
}

// A phone's screen goes dark after half a minute with nobody touching it, and there's plenty of road with nothing to touch.
let lock = null, wants = 0;
async function screenOn(v) {
  const n = ++wants; if (!v) { lock?.release().catch(() => {}); lock = null; return; }
  if (lock && !lock.released) return;
  try { const l = await navigator.wakeLock.request('screen'); if (n === wants) lock = l; else l.release().catch(() => {}); } catch { /* there isn't one, or the battery's low: it goes dark when it likes */ }
}

// ---- The driver, and the back seat ----
function say(text, o = {}) { // and `then`, once it's been read
  const { back = false, hold = false, tip = '', secs = 0, news = false } = o, b = $('bubble'), slow = trip.relaxed ? 2 : 1; if (news) recall();
  b.hidden = true; b.textContent = text; b.className = back ? 'back' : ''; void b.offsetWidth; b.hidden = false; seat(); $('chip').hidden = hold || !unanswered(); if (!back) last = text; if (!o.again) aloud((back ? 'From the back: ' : '') + text);
  o.said?.(); spoke = { text, o, hold, tip, then: o.then, read: news ? (0.9 + text.length * 0.035) * slow : 0, left: (secs || (hold ? 1.2 : 2.2) + text.length * 0.045) * slow };
}
// Somebody stirring, waking or going off again is news, and it's up for as long as it takes to read. Small talk's dropped
// meanwhile, and what matters waits: a question, if nobody's answered it by then, or anything else that's still so (`ok`).
let later = [];
const unread = () => spoke?.read > 0, posed = () => spoke?.hold && unanswered() && !$('bubble').classList.contains('tucked'), queue = l => later.splice(later.filter(x => x.o.news).length, 0, l); // news first
function tell(text, o = {}, ok = () => !o.hold || unanswered()) {
  if (o.hold) later = later.filter(l => !l.o.hold); later.push({ text, o, ok }); if (unread()) $('chip').hidden = !unanswered(); else next();
}
function news(text, ok, now = false) { // it doesn't cut off other news, or something there is to know on a first trip, unless they're wide awake
  queue({ text, o: { news: true }, ok }); if (!unread() && (now || !spoke?.tip)) next();
}
function next() { while (later.length) { const { text, o, ok } = later.shift(); if (ok()) { say(text, o); return; } } }
function recall() { // what the news has cut off comes back after it: a question that's still to be answered, or an answer
  if (!(posed() ? !later.some(l => l.o.hold) : spoke?.o.keep)) return;
  const { text, o } = spoke; queue({ text, o: { ...o, again: true }, ok: () => !o.hold || unanswered() });
}
export const lastSaid = () => last;
const unanswered = () => phase === 'drive' && trip.asked && !trip.call; // the driver's asked which way, and still doesn't know: whatever else is said, that's still up by the mirror
// For anybody who's listening to the page: one line that's always there, with what's said and what the signpost says. Whatever comes at the same moment goes in together, so none of it's lost.
let aired = [];
function aloud(text) { if (aired.push(text) === 1) queueMicrotask(air); }
function air() { if (!aired.length) return; const text = aired.join(' '); aired = []; $('heard').textContent = text + (text === $('heard').textContent ? '\u00a0' : ''); } // said again, it's news again
// Asked, and long enough ago to have been read: it gets out of the road's way, up by the mirror.
function tuck() { $('bubble').classList.add('tucked'); $('chip').hidden = false; }
// On a phone it's just above the dash, and as wide as the glass if that's clear of the signpost, or else beside it. On anything bigger it's
// up beside the signpost, and clear of the dash, or under the sign. When there isn't the room, it's in smaller writing.
function seat() {
  const b = $('bubble'), post = $('sign'), foot = el => el.offsetTop + el.offsetHeight; if (b.hidden) return;
  const at = getComputedStyle(b), low = +at.getPropertyValue('--low'), dash = ($('words').offsetHeight ? $('words') : $('dash')).offsetTop, roof = foot($('mirror')) + 4, tight = !post.hidden && $('glass').offsetWidth - post.offsetWidth < 160; b.style.width = '';
  const ways = low ? [['wide'], [], ['wide', 'small'], ['small'], ['wide', 'alone']] : tight ? [['under'], [], ['under', 'small'], ['small']] : [[], ['small'], ['under', 'small']], fits = low ? how => b.offsetTop >= (how[0] === 'wide' && !post.hidden ? foot(post) + 3 : roof) : () => foot(b) <= dash;
  for (const how of ways) { b.classList.remove('wide', 'under', 'small', 'alone'); b.classList.add(...how); if (fits(how)) break; }
  // The box is only as wide as its longest line: the lines are evened out, and the box doesn't follow them by itself.
  const words = document.createRange(), k = b.getBoundingClientRect().width / b.offsetWidth || 1; words.selectNodeContents(b);
  b.style.width = `${Math.ceil(Math.max(...[...words.getClientRects()].map(r => r.width / k)) + parseFloat(at.paddingLeft) + parseFloat(at.paddingRight)) + 1}px`;
}
function hush() { spoke = null; $('bubble').hidden = true; $('chip').hidden = !unanswered(); }
const once = k => !told.has(k) && told.add(k);
const free = () => !unanswered() && !spoke?.tip && !unread() && !later.length; // nothing small talk oughtn't to cut across: a question, something there is to know, or news
// The first time out there are a few things to know, each said once, when there's one to look at, and one at a time.
function teach() {
  const rail = trip.far('rail'), tell = (tip, text, secs) => { tips.delete(tip); say(text, { tip, secs }); }; if (!tips.size || !free() || trip.spin) return;
  if (tips.has('tracks') && rail < 160 && trip.pace !== 'easy') { if (rail > 30 && rail < sight()) tell('tracks', 'Tracks ahead. Tap Easy.', 4); } // the others wait for it
  else if (tips.has('gravel') && trip.e.cls === 'gravel' && !trip.asked) { tell('gravel', 'Gravel. That’s the dashed line on the map. Easy keeps it quiet.', 5); once('gravel' + trip.e.id); }
  else if (tips.has('next') && !trip.asked) tell('next', 'You can call the next one now, if you know what’s coming.', 5);
}

// With nothing said for twenty seconds or so, by either of them, the driver says something. It's twice a trip at most, never twice on one road, and only out on the open road with nothing coming up: not
// near a junction or the end of the trip, nor over gravel or by the tracks, and not with anybody stirring in the back.
const open = () => {
  const { e, left } = trip, from = built.w.nodes[other(e, trip.node)], clear = trip.node === trip.to ? left > 120 : trip.ready ? trip.soon > 5 : left > 40; if (!clear || (from.arms.length > 2 && e.len * M - left < 45)) return false;
  return trip.state === 'drive' && !trip.spin && trip.v > 5 && !trip.rough && !trip.awake && trip.nap > 40 && !rails.train && trip.far('rail') > 130 && Math.abs(trip.bridge) > 60;
};
function chat() {
  if (quiet < 16 || chats.length > 1 || chats.includes(trip.e.id) || !free() || !open()) return;
  const cows = !told.has('cows') && scene.cows(trip.pose()); if (!cows && quiet < 22) return; // if there are cows, it's cows
  if (cows) told.add('cows'); chats.push(trip.e.id); say(line(cows ? LINES.cows : LINES.chat));
}

const longer = () => { if (!kept.honked) tell(line(LINES.longer), { hold: true, said: () => keep({ honked: true }) }); }; // after the first honk there's ever been
function heard(e, all) {
  const back = BACK[built.sleeper];
  switch (e.type) {
    case 'junction': $('calls').classList.add('asking');
      if (tips.has('which')) tell('Junction. Which way? Left, straight or right, down there.', { hold: true, said: () => tips.delete('which') }); else tell(line(LINES.junction), { hold: true });
      break;
    case 'confirm': { const text = line(LINES.confirm[e.way]); if (unread() || later.length) aloud(text); else say(text, { secs: 2.4 }); break; } // the button and the indicator say it as well
    case 'noway': case 'closed':
      if (e.keep) { tell(`${LINES.tooLate[e.type === 'closed' ? 'closed' : e.way]} ${LINES.going[e.keep]}`); calls(); break; }
      tell(line(e.type === 'closed' ? LINES.closed : LINES.noway[e.way]), { hold: true }); calls(); $('calls').classList.add('asking'); break;
    case 'going': tell(LINES.going[e.way]); break;
    case 'wait': tell(kept.relaxed ? 'No hurry. Which way?' : line(LINES.wait), { hold: true }); break;
    case 'honk': sound.honk(); buzz.honk(); flashAt = trip.t; if (!all.some(e => e.why === 'honk')) tell(line(LINES.honk), { hold: true, then: longer }); break; // if it's woken them, that's what's said
    case 'picked': tell(LINES.picked[e.way]); calls(); break;
    case 'turned': {
      count('the junction'); calls(); turned();
      const n = built.w.nodes[e.node];
      if (first && once('turned')) tips.add('next'); if (trip.repeat && !spoke?.tip && once('same')) tell(line(LINES.same)); else if (free() && n.town) hush();
      break; }
    case 'rail': rails.passed(trip); jolt = Math.min(1.6, e.hit / 14); sound.thump(Math.min(1, 0.3 + e.hit / 30)); buzz.tracks(e); if (!trip.awake) { const lines = overTracks(e); if (lines === LINES.railHard ? !spoke?.tip && !unread() && !posed() : free()) say(line(lines)); } break;
    case 'bridge': if (!e.covered) { sound.planks(); buzz.planks(); if (free() && trip.soon > 2.2) say(line(LINES.bridge)); } break; // a covered one's there to be seen, and heard, before its middle
    case 'gravel': if (free() && !tips.has('gravel') && once('gravel' + trip.e.id)) say(line(LINES.gravel)); break;
    case 'smooth': if (free() && trip.nap < 80) say(line(LINES.smooth)); break;
    case 'stir': news(line(back.stir), () => !trip.awake && trip.nap <= 40 && trip.nap > 16); break;
    case 'close': news(line(back.close), () => !trip.awake && trip.nap <= 16); break;
    case 'woke': sound.upset(built.sleeper); jolt = Math.max(jolt, 0.3); nagAt = trip.t + (e.why === 'ask' ? 14 : 7); news((e.why ? line(LINES.woke[e.why]) + ' ' : '') + line(back.woke), () => true, true); if (e.why === 'honk') longer(); break; // what did it, and who's up
    case 'asleep': news(line(back.asleep), () => !trip.awake); break;
    case 'uturn': if (!unread()) say(line(LINES.uturn)); count('the U-turn'); calls(); break;
    case 'asked': stopped = Infinity; map.copy.xs.push({ x: e.x, y: e.y, h: e.h }); if (!lent) { map.zoomTo(e.x, e.y, map.fitK * 1.7); sound.pencil(); } if (lent || passing) tell(`They say we’re on ${whereabouts(built.w, trip, e.h)}`, { secs: 9, keep: true }); else tell(line(LINES.asked), { secs: 5, keep: true }); break; // with no map, or with everything in words, it's said
    case 'arrived': arrived(); break;
  }
}

// ---- Buttons ----
export function call(way) {
  if (phase !== 'drive') return;
  nevermind(); sound.wake(); quiet = 0; const same = trip.call === way && !trip.asked;
  if (same) trip.call = null; else trip.say(way);
  sound.tick(true); $('calls').classList.remove('asking'); if (spoke?.hold) hush(); calls();
}
function calls() {
  if (asking === 2 && trip.state !== 'over') unsure(); // told to go on, so nobody's stopping to ask
  for (const b of $('calls').children) b.setAttribute('aria-pressed', trip.call === b.dataset.way); $('over').textContent = trip.state === 'over' ? 'Drive on' : 'Pull over'; $('over').setAttribute('aria-pressed', trip.state === 'over'); if (!unanswered()) { $('calls').classList.remove('asking'); $('chip').hidden = true; }
}
export function pace(p) { if (phase === 'there') return; nevermind(); trip.setPace(p); if (p === 'easy' && spoke?.tip === 'tracks') hush(); if (p === 'step' && phase === 'drive' && trip.state === 'drive' && once('step') && free()) say(line(LINES.step)); paces(); sound.tick(false); }
function paces() { for (const b of $('pace').children) b.setAttribute('aria-pressed', trip.pace === b.dataset.pace); }
export function over() { if (phase !== 'drive') return; nevermind(); if (trip.state === 'over') { trip.go(); if (!unread()) hush(); } else { trip.pullOver(); if (!unread()) say(line(kept.relaxed ? LINES.overRelaxed : LINES.over)); } calls(); }
export function round() { if (phase !== 'drive' || trip.spin) return; nevermind(); if (trip.uturn()) { cars = []; sound.scrub(trip.rough); } else tell(line(LINES.cantturn)); // whoever was coming is behind you now
  $('calls').classList.remove('asking'); calls(); turnable(); }
const mark = (id, k, v) => { if ($(id).getAttribute(k) !== v) $(id).setAttribute(k, v); }; // only when it's changed
function turnable() { mark('round', 'aria-disabled', `${!trip.canTurn()}`); } // greyed out when there's no room, and not disabled, which would drop a keyboard that's on it
export function ask() { // it costs six minutes, so it takes two taps
  if (phase !== 'drive' || asking === 2) return;
  if (!asking) { asking = 1; $('ask').textContent = 'Sure? 6 min'; $('ask').classList.add('sure'); tell(line(LINES.ask), {}, () => asking === 1); clearTimeout(sureT); if (!trip.relaxed) sureT = setTimeout(unsure, 8000); return; }
  clearTimeout(sureT); asking = 2; $('ask').textContent = 'Asking…'; if (trip.state !== 'over') trip.pullOver(); calls();
}
const nevermind = () => { if (asking === 1) unsure(); }; // pressed anything else instead
function unsure() { asking = 0; $('ask').textContent = 'Ask'; $('ask').classList.remove('sure'); }
export function zeroMiles() { if (phase === 'drive') { nevermind(); count('you tapped'); sound.tick(false); dials(true); } }
function count(from) { zero = trip.miles; $('since').textContent = 'since ' + from; } // the miles on the dial, from here on
export function tool(mode) {
  const [pencil, rub] = ['pencil', 'rub'].map(t => car.querySelector(`[data-tool=${t}]`)), on = document.activeElement;
  map.mode = mode; $('map').classList.toggle('pencil', mode === 'pencil'); pencil.setAttribute('aria-pressed', mode === 'pencil'); rub.hidden = mode !== 'pencil' || !map.copy?.strokes.length; if (on.dataset.tool && !on.offsetParent) pencil.focus({ preventScroll: true }); // rubbing out the last line takes its own button away
}
// About the penny, if it's showing, or else the middle. With the cross up on the map it's always the middle, which is where the cross is.
function lean(by) {
  const p = map.copy.penny, [x, y] = p ? map.toScreen(...p) : [-1, -1], seen = p && !$('map').matches(':focus-visible') && x > 0 && y > 0 && x < map.ox * 2 && y < map.oy * 2;
  map.lean(by ? (map.going ?? map.view).k * by : map.next * map.fitK, seen ? p : null); sound.paper();
}
map.drawn = () => { const back = map.next === 1, says = back ? 'The whole map' : 'Look closer', b = car.querySelector('[data-tool=near]'); if (b.getAttribute('aria-label') === says) return; b.setAttribute('aria-label', says); b.title = says + (back ? '' : ' (+)'); b.classList.toggle('back', back); };
export const slide = (right, down) => map.pan(right / 4, down / 4);
export function aim() { if (!$('map').matches(':focus-visible')) return false; const at = [map.ox, map.oy]; tapped('spot', map.toMap(...at), at); return true; } // the penny goes down where the cross is, or comes up again
export function useTool(t) { nevermind(); if (t === 'near') lean(); else if (t === 'in') lean(1.5); else if (t === 'out') lean(1 / 1.5); else if (t === 'turn') { map.turn(90); sound.paper(); } else if (t === 'pencil') tool(map.mode === 'pencil' ? 'hand' : 'pencil'); else if (t === 'rub') { map.copy.strokes.pop(); map.draw(); sound.pencil(); tool('pencil'); if (phase === 'map') save(); } }
function tapped(kind, at, px) {
  if (kind === 'stroke') { sound.pencil(); tool(map.mode); }
  else if (kind === 'penny') sound.coin(); // slid along, and let go of
  else { if (!settled()) return; map.copy.penny = map.onPenny(px, 14) ? null : at; sound.coin(); map.draw(); } // on the penny itself it's picked up, and anywhere else that's where it goes
  if (phase === 'map') save();
}
export function setRelaxed() { if (trip) trip.relaxed = kept.relaxed; }

// ---- What's drawn ----
export function resize() {
  if (car.hidden || !built) return;
  if (phase === 'plan' || phase === 'end') { // folded or not, the note has its room, so nothing else moves when it folds
    const el = $(phase === 'end' ? 'end' : 'note'), away = el.classList.contains('folded'); el.classList.remove('folded'); const card = `${el.scrollHeight}px`; el.classList.toggle('folded', away);
    if (car.style.getPropertyValue('--card') !== card) car.style.setProperty('--card', card);
  }
  const at = getComputedStyle(car), [top, right, foot, left] = ['--top', '--right', '--foot', '--left'].map(k => parseFloat(at.getPropertyValue(k)) || 0), lap = $('lap').getBoundingClientRect(), all = car.getBoundingClientRect(), under = v => Math.max(0, v);
  map.pad = { l: under(left - lap.left), r: under(right - all.right + lap.right), t: under(top - lap.top), b: under(foot - all.bottom + lap.bottom) };
  const b = $('view').getBoundingClientRect(); sharpen(sharp);
  skyline = 0.47 + 0.53 * top / (b.height || 1); // the road's where it always is in the part you can see
  for (const id of ['mirror', 'compass']) { const cv = $(id), r = cv.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1); cv.width = Math.round((cv.offsetWidth || r.width) * d); cv.height = Math.round((cv.offsetHeight || r.height) * d); cv.d = d; }
  map.buttons = [...car.querySelectorAll('#tools button:not([data-tool=rub])')].map(b => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2 - lap.x, r.y + r.height / 2 - lap.y]; });
  if (!$('sign').hidden) fit(); seat(); // the phone's been turned over with something being said
  map.resize(); for (const [k, v] of [['--x', map.ox], ['--y', map.oy]]) $('aim').style.setProperty(k, `${v}px`); if (trip) draw();
}
let shown = {}, skyline = 0.47;
const put = (id, text) => { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } };
function dials(force) {
  if (force) shown = {};
  put('clock', clockText(trip.clock)); put('miles', Math.max(0, trip.miles - zero).toFixed(1));
  $('clock').parentElement.classList.toggle('late', trip.spare < 0);
}
const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], NAMES = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
function ball(h) { // the little ball compass stuck to the dash
  const cv = $('compass'), c = cv.getContext('2d'), d = cv.d || 1, W = cv.width / d, H = cv.height / d; c.setTransform(d, 0, 0, d, 0, 0);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d0c0c'); g.addColorStop(0.5, '#33302d'); g.addColorStop(1, '#0d0c0c'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (!built.compass) h = 14 + (moving.matches ? 0 : Math.sin(trip.t * 0.7) * 3);
  c.textAlign = 'center'; c.textBaseline = 'middle'; const size = Math.min(21, H * 0.46), R = W * 0.5;
  for (let b = 0; b < 360; b += 15) {
    const a = ((b - h + 540) % 360) - 180; if (Math.abs(a) > 74) continue;
    const x = W / 2 + Math.sin(a * Math.PI / 180) * R * 1.02, fade = Math.cos(a * Math.PI / 180); c.globalAlpha = Math.min(1, fade * 1.15);
    if (b % 45 === 0) { const p = POINTS[b / 45]; c.fillStyle = p === 'N' ? '#ff8f78' : '#fff3d6'; c.font = `${p.length > 1 ? 600 : 800} ${(p.length > 1 ? 0.7 : 1) * size}px Overpass, sans-serif`; c.fillText(p, x, H * 0.42); }
    c.fillStyle = '#cfc4b0'; c.fillRect(x - 0.6, H * (b % 45 ? 0.76 : 0.7), 1.3, H);
  }
  c.globalAlpha = 1; c.fillStyle = '#ffd98a'; c.fillRect(W / 2 - 0.9, 0, 1.8, H * 0.13); c.fillRect(W / 2 - 0.9, H * 0.72, 1.8, H);
}
const ARROW = { left: 'M10 3v6h11v6H10v6L1 12z', straight: 'M3 11h6v11h6V11h6L12 1z', right: 'M14 3v6H3v6h11v6l9-9z' };
const badge = n => `<svg class="r" viewBox="0 0 30 28"><path d="M4 2q5.5 2.4 11 0q5.5 2.4 11 0l2.6 4.4q-1.6 5 .2 9.6Q27 23 15 27Q3 23 1.200 16q1.800-4.6.2-9.6z" fill="#fffdf5" stroke="#2f2a26" stroke-width="1.6"/><text x="15" y="18.5" text-anchor="middle" font-size="${n > 99 ? 11 : 13.5}" font-weight="800" fill="#2f2a26">${n}</text></svg>`;
const sight = () => (LOOKS[built.look].far < 160 ? 62 : 95); // how many metres off a sign can be read, in this weather
function signs() {
  const w = built.w, n = w.nodes[trip.node], d = trip.left, far = sight(), el = $('sign');
  // In clear weather it's up as soon as you're asked, however far off that is, so there's something to answer with.
  const here = trip.node + ':' + trip.e.id, near = phase === 'drive' && !trip.spin && (d < far || (far === 95 && (trip.asked || el.dataset.k === here))) && (n.town || trip.ready), key = near ? here : '';
  if (el.dataset.k === key) return; el.dataset.k = key;
  const list = near && trip.node !== trip.to && w.signs ? signFor(w, n, n.arms.find(a => a.edge === trip.e.id)) : [];
  if (!near || (!list.length && !n.town)) { el.hidden = true; room(0, 0); seat(); return; }
  el.innerHTML = (n.town ? '<b class="t" aria-hidden="true"></b>' : '') + list.map(s => `<div aria-hidden="true"><svg class="a" viewBox="0 0 24 24"><path d="${ARROW[s.way]}" fill="currentColor"/></svg>${s.town ? '<span class="n"></span>' : ''}${s.routes.map(badge).join('')}${s.head && `<span class="h">${s.head[1]}<i>${s.head.slice(2)}</i></span>`}${s.town ? `<span class="m">${s.miles}</span>` : ''}</div>`).join('');
  if (n.town) el.querySelector('.t').textContent = n.town.name; [...el.querySelectorAll('.n')].forEach((x, i) => { x.textContent = list.filter(s => s.town)[i].town; });
  const says = `Signpost: ${[n.town?.name, ...list.map(s => [s.way === 'straight' ? 'Straight on' : s.way[0].toUpperCase() + s.way.slice(1), s.town, ...s.routes.map((r, i) => `Route ${r}${s.routes[i + 1] ? '' : s.head}`), s.town && some(s.miles, 'mile')].filter(Boolean).join(', '))].filter(Boolean).join('. ')}.`;
  el.setAttribute('aria-label', says); aloud(says);
  el.hidden = false; fit(); seat(); // what's said keeps clear of it
}
function fit() { // where there's no room for West, on a small phone, it's W, as it is on the compass
  const el = $('sign'), wide = $('glass').clientWidth; el.classList.remove('tight'); if (el.offsetWidth > Math.min(wide * 0.58, wide - 150) || [...el.querySelectorAll('div')].some(row => row.scrollWidth > row.clientWidth)) el.classList.add('tight');
  room(el.offsetWidth + 6, el.offsetHeight + 5);
}
function room(w, h) { car.style.setProperty('--sign-w', w + 'px'); car.style.setProperty('--sign-h', h + 'px'); } // how much of the windshield the signpost takes
const moving = matchMedia('(prefers-reduced-motion: reduce)');
function draw() {
  // For anybody who'd rather things didn't move, the rain, the z's and a stuck compass keep still, and turning round is the way you were going, a short fade, and the way back.
  const still = moving.matches, t = trip.t + (still ? 0 : idle), swing = !still ? trip.swing : trip.spin > 0.5 ? 180 : 0, p = trip.pose(swing), L = LOOKS[built.look], rough = trip.rough && !still ? Math.min(1, trip.v / 14) : 0;
  const shake = still ? 0 : (Math.sin(trip.t * 47) * 0.6 + Math.sin(trip.t * 31) * 0.5) * rough * 1.3 + Math.sin(trip.t * 38) * jolt * 5;
  const look = phase === 'there' && !still ? ease(there / 0.9) : phase === 'plan' || phase === 'drive' ? 0 : 1; // it's your head that turns to see what you've come for, and not the car
  scene.render({ ...p, h: p.h + aside * look }, { dry: under, still, t, clock: trip.clock, shake, speed: trip.v, cars: [...cars, ...rails.train?.cars ?? []], ringing: rails.shut, horizon: skyline, tall: lent, clear: phase === 'drive' && !trip.spin ? Math.min(trip.soon, (trip.left - 95) / Math.max(1, trip.v)) : 0, read: $('sign').hidden ? '' : $('sign').dataset.k, show: show() }); if (still && trip.spin) scene.fade(1 - Math.abs(trip.spin - 0.5) / 0.12);
  ball(p.h); mark('ball', 'aria-label', built.compass ? `Compass: ${NAMES[Math.round(p.h / 45 + 8) % 8]}` : 'Compass: stuck');
  const { who } = BACK[built.sleeper], z = trip.nap; mark('mirror', 'aria-label', `In the mirror: ${who}, ${trip.awake ? 'awake' : z <= 16 ? 'nearly awake' : z <= 40 ? 'stirring' : z <= 57 ? 'only just asleep' : z <= 75 ? 'asleep' : 'fast asleep'}${tail > 0.5 ? ', and somebody behind you' : ''}`);
  const cv = $('mirror'), c = cv.getContext('2d'), k = cv.width / 132; c.setTransform(k, 0, 0, k, 0, 0);
  drawMirror(c, built.sleeper, { nap: trip.nap, awake: trip.awake, t: still ? 0.5 : t, look: { top: hex(L.top), low: hex(L.low), land: hex(L.land[0]), road: hex(trip.rough ? L.gravel : L.road) }, spin: Math.tan(swing * Math.PI / 180), tail, train: scene.rear(p, rails.train?.cars ?? []), bump: shake * 0.45, flash: still ? trip.t - flashAt < 0.9 : [0, 1, 4, 5].includes(Math.floor((trip.t - flashAt) * 8)) });
}
// A train, now and then. It never gets in the way, so the trip isn't told about it.
let rails = null, dingAt = 0, wheels = 0;
function freight(dt) {
  const where = rails.tick(dt, trip), { train } = rails;
  if (where) { dingAt = 0.2; wheels = 0; sound.horn(); goingBy(`A freight train goes over the tracks ${where === 'ahead' ? 'ahead' : 'behind you'}.`); }
  if (rails.shut !== null && (dingAt -= dt) < 0) { dingAt = 0.5; sound.ding(); }
  while (train?.nose > train?.cars[wheels]?.back) { wheels++; sound.clack(); }
}

// ---- The road in words ----
// With that switched on in the menu, there's a strip under the windshield with whatever they're going by on it, and it's read out as well. Each thing's up for long enough to read, and what comes
// meanwhile goes up after it, two at a time if they'll fit. While they're stopped at a junction over the map it stays up, and once they've turned what there was to know about it is no use.
let passing = null, coming = [], up = null; // `up` is what's on it now
function worded() {
  passing = kept.words && phase === 'drive' ? new Passing(built.w, { heading: built.compass, mountains: built.look !== 'fog', lakes: !['fog', 'night'].includes(built.look), seen: d => scene.hazeAt(d) < 0.85, sight: sight() }) : null;
  coming = []; up = null; $('words').textContent = ''; car.classList.toggle('worded', !!passing);
}
export function setWords() { if (inCar()) { worded(); resize(); } }
function goingBy(text, gone = false) { aloud(text); if (passing) coming.push({ text, gone }); }
function turned() { coming = coming.filter(l => !l.gone); if (up?.gone) up.read = 0; }
function strip(dt) {
  const el = $('words'); if (up) { up.read -= dt; if (trip.v || !unanswered()) up.left -= dt; if (up.left < 0) { up = null; el.textContent = ''; } } if (!coming.length || up?.read > 0) return;
  const { text, gone } = coming.shift(), [then] = coming; el.textContent = text; up = { gone }; if (then) { el.textContent = `${text} ${then.text}`; if (el.scrollHeight > el.clientHeight) el.textContent = text; else { coming.shift(); up.gone ||= then.gone; } }
  const n = el.textContent.length, slow = trip.relaxed ? 2 : 1; up.read = (0.6 + n * 0.03) * slow; up.left = (6 + n * 0.05) * slow;
}
function traffic(dt) { // somebody coming the other way
  for (const o of cars) {
    const shut = rails.shut === trip.e.id, gap = o.u - trip.far('rail') - 10; if (!shut) o.waits = undefined; else o.waits ??= gap > 16; // they wait for a train, unless they're too near the tracks to stop and there's time to be over them
    o.v = Math.min((o.v ?? 17) + 5 * dt, 17, o.waits ? Math.sqrt(18 * Math.max(0, gap)) : 17); o.u -= (trip.v + o.v) * dt;
    if (o.u > trip.left - 14) { o.gone = true; continue; } if (!o.by && o.u < 5) { o.by = true; sound.pass(under); } place(o);
  }
  cars = cars.filter(o => !o.gone && o.u > -12);
  if ((carAt -= dt) > 0) return; carAt = 7 + Math.random() * 14;
  if (trip.e.cls === 'gravel' || trip.left < 150 || trip.v < 5 || cars.length || rails.train) return;
  const o = { u: Math.min(trip.left - 30, 280), m: mesh('car', Math.floor(Math.random() * 5)) }; if (o.u < 110) return; place(o); cars.push(o);
}
function place(o) { const [x, y] = trip.spot(o.u), h = trip.headingAt(o.u), a = h * Math.PI / 180; o.x = x * M - Math.cos(a) * 2.1; o.y = y * M - Math.sin(a) * 2.1; o.face = h + 180; }

// ---- The loop ----
function start() { stop(); was = performance.now(); paused = false; map.enabled = true; raf = requestAnimationFrame(frame); }
function stop() { cancelAnimationFrame(raf); raf = 0; }
export function pause(v) { if (!built || paused === v) return; paused = v; nevermind(); if (v) { save(); sound.quiet(); buzz.still(); } else if (phase === 'drive') sound.wake(); screenOn(!v && (phase === 'drive' || phase === 'map')); was = performance.now(); }
let beat = 0;
function frame(now) {
  raf = requestAnimationFrame(frame);
  const lap = now - was, dt = Math.min(0.1, Math.max(0, lap / 1000)); was = now;
  if (paused || document.hidden) { skip = 5; return; }
  if (now - savedAt > 1000) save();
  const live = phase === 'drive' || phase === 'there', up = (show() >= 0 && !moving.matches) || (!!rails.train && phase === 'end');
  if (live) tick(dt); else { idle += dt; if (phase === 'end') freight(dt); } if (show() >= 0 && !moving.matches) bangs();
  // Parked, the view hardly changes, so it's drawn a few times a second. Stopped on the way it's about twenty, unless there's somebody coming, and on the move it's every frame.
  const still = phase === 'drive' && !trip.v && !trip.spin && !jolt && !cars.length && !rails.train; beat += dt; if (beat < (!live && !up ? 0.08 : still ? 0.045 : 0)) return; beat = 0;
  if (phase !== 'drive' || still || lap > 250) skip = 5; else if (skip) skip--; else timed(lap); // before it's drawn and not after: changing the size wipes the glass
  draw(); if (live) dials();
}
// How sharp the windshield is. Most of the work of drawing it is done after draw() has finished, so what tells is the time from one frame to the next, on the move, leaving out the
// first few after anything that's held it up. If they're slow it's drawn less sharp, once. If that hasn't made them quicker then it's something else, like a phone that's saving its
// battery by drawing thirty a second, and it goes back to how it was. Each trip starts out as sharp as it can be.
const full = () => Math.min(2, devicePixelRatio || 1); let sharp = full(), laps = [], skip = 5, slow = 0, tried = false; // `slow` is how long a frame took before it was less sharp
function sharpen(v) { sharp = v; laps = []; skip = 5; const b = $('view').getBoundingClientRect(); if (b.width) scene.resize(b.width, b.height, sharp); }
function timed(lap) {
  if (tried || laps.push(lap) < 30) return;
  const each = laps.sort((a, b) => a - b).slice(0, 27).reduce((a, b) => a + b) / 27; laps = []; // but for the odd hitch
  if (slow) { tried = true; if (each > slow * 0.9) sharpen(full()); } else if (each > 21 && sharp > 1) { slow = each; sharpen(Math.max(1, sharp * Math.max(0.6, Math.sqrt(17 / each)))); }
}
let hum = 0;
function hear() { const all = trip.take(), when = e => (e.type === 'arrived' ? 2 : e.type === 'woke' ? 1 : 0); for (const e of all.sort((a, b) => when(a) - when(b))) heard(e, all); } // whoever's woken up comes after what woke them
export function tick(dt) { // one frame's worth of driving (the tests call this too)
  if (phase === 'there') { idle += dt; freight(dt); traffic(dt); strip(dt); jolt = Math.max(0, jolt - dt * 2.4); if ((there += dt) > (moving.matches ? 0.8 : 1.9) * (show() >= 0 ? 2.2 : 1)) card(); return; }
  trip.step(dt);
  hear();
  if (phase !== 'drive') return;
  jolt = Math.max(0, jolt - dt * 2.4); freight(dt); traffic(dt); signs(); board(); if (passing) for (const { text, gone } of passing.tick(trip)) goingBy(text, gone); strip(dt);
  if (asking === 2 && trip.state === 'over' && trip.v === 0 && !trip.spin) { trip.ask(); hear(); unsure(); }
  if (spoke) spoke.read -= dt; if (later.length && !unread() && !spoke?.tip) next();
  if (spoke && (spoke.left -= dt) < 0) { const { then } = spoke; spoke.then = null; if (then) then(); else if (!spoke.hold || !unanswered()) hush(); else if ($('chip').hidden) tuck(); }
  teach();
  if (trip.rough && trip.e.id === built.setup.first && trip.t > 4 && !spoke && !tips.has('gravel') && trip.v > 5 && once('gravel' + trip.e.id)) say(line(LINES.gravel)); // it was gravel from the start
  if (trip.spare < 0 && !spoke?.tip && !unread() && !posed() && once('late')) say(line(LINES.late));
  if (trip.state !== 'over' || trip.v) stopped = null; else if ((stopped ??= Math.floor(trip.clock)) + 2 <= Math.floor(trip.clock) && !trip.relaxed && free()) { stopped = Infinity; say(line(LINES.two)); } // once a stop
  quiet = spoke || unanswered() || !trip.v ? 0 : quiet + dt; chat();
  if (trip.awake && trip.relaxed && !trip.v) nagAt = Math.max(nagAt, trip.t + 3); // stopped, with no hurry: they let you read
  else if (trip.awake && trip.t > nagAt) { nagAt = trip.t + 9 + Math.random() * 5; sound.upset(built.sleeper); if (free()) say(line(BACK[built.sleeper].nag), { back: true, secs: 2.6 }); }
  if (!trip.awake && trip.nap > 40 && trip.t > breathAt) { breathAt = trip.t + 3.6; sound.breath(built.sleeper); } // when they're stirring it stops, and it's worth hearing that it has
  const turns = Math.floor((trip.t + idle) * WIPERS / Math.PI); if (turns !== swept) { swept = turns; if (LOOKS[built.look].rain && !moving.matches) sound.wipe(); }
  const blink = (trip.call === 'left' || trip.call === 'right') && trip.asked && !trip.spin; car.dataset.blink = blink ? trip.call : '';
  if (!blink) { tickAt = 0; tickHi = false; } else if (trip.t > tickAt) { tickAt = trip.t + 0.36; tickHi = !tickHi; sound.tick(tickHi); }
  car.classList.toggle('lit', tickHi); // the arrow on the call goes on and off with it
  const roof = trip.bridge, was = under; under = Math.abs(roof) < 12; if (under && !was) { const secs = 24 / Math.max(5, trip.v); sound.planks(secs); buzz.planks(secs); }
  if (roof < 45 && roof > 12 && free() && once('covered' + trip.e.id)) say(line(LINES.covered));
  tail = Math.min(1, Math.max(0, tail + dt * (trip.waited > 4 ? 0.9 : -1.4))); // somebody's come up behind, a while before they honk
  turnable(); air(); hum -= dt; if (hum < 0) { hum = 0.12; sound.drive({ v: trip.v, gravel: trip.rough, rain: LOOKS[built.look].rain && !under }); }
}

// ---- Getting there ----
// They've pulled up. It's saved there and then, so nothing that happens next can lose it, and there's a moment to look at what you came
// for before the card's put up over it. As often as not that's round the side, so you turn and look.
let there = 0, aside = 0, got = null; // how long you've been looking, how far round it is, and what's been earned
// On the way to the fireworks, if you're there in time for them, they go up. You get longer to look, and they go on over the card for a bit.
let lit = 0, gone = 0; // when that was, and how many have been heard
function show() { const t = built.fireworks && got?.mask & 1 && (phase === 'there' || phase === 'end') ? idle - lit : -1; return t < LAST || moving.matches ? t : -1; }
function bangs() { while (FIREWORKS[gone]?.[0] + 0.35 < show()) { sound.bang(FIREWORKS[gone][3]); gone++; } } // a moment after you see it
// How far round to look for the landmark that's there, if it's a landmark: a little to one side, and more for something with a top to it, which the mirror would be over.
function facing(p) {
  const w = built.w, m = !w.nodes[trip.to].town && w.marks.find(m => m.node === trip.to && !m.gone && !m.fresh); if (!m) return null;
  const off = norm(bearing(m.x * M - p.x, m.y * M - p.y) - p.h), side = Math.sign(off) || 1; return [off - (TALL.has(m.kind) ? 18 : 12) * side, side];
}
// Once they're on the last road there, whichever that is, there's a board by the end of it. It's too far off to see when it goes up. Whoever's listening hears what it says when it's near enough to read.
let lookAt = 0, posted = null;
function board() {
  if (!built.board || trip.node !== trip.to || trip.spin) return;
  if (posted !== trip.e.id) { const p = trip.poseAt(15); posted = trip.e.id; lookAt = scene.putUp(built.board, p, ...facing(p) ?? []); }
  if (scene.theirs && trip.left < 45 && once('board')) goingBy(`A painted board: ${built.board.replace('|', ' ')}.`);
}
const TALL = new Set(['church', 'pump', 'lookout', 'mast', 'light']);
const ease = k => { k = Math.min(1, k); return k * k * (3 - 2 * k); };
function arrived() {
  dropDrive(built.id);
  phase = 'there'; there = gone = 0; lit = idle; hush(); later = []; aired = []; $('heard').textContent = ''; unsure(); screenOn(false); sound.quiet(); sound.door(); car.dataset.blink = ''; car.classList.remove('lit');
  const mask = bits(trip.stamps), day = built.id.startsWith('day-') && built.id.slice(4), before = (day ? kept.days[day] : kept.done[built.id]) ?? 0; got = { mask, before, all: before !== 7 && (before | mask) === 7, best: mask === 7 && !trip.gentle && trip.spare > kept.best[built.id] }; // the ones it had already, whether that's the set, and whether there's never been as long to spare
  aside = posted === null ? facing(trip.pose())?.[0] ?? 0 : lookAt;
  on.arrived?.(built, mask, trip.gentle ? null : trip.spare); if (show() >= 0) { $('sign').hidden = true; room(0, 0); } // there's more to see up there than what the town's called
}
export const looking = () => inCar() && phase === 'there';
export function card() { // how it went
  if (phase !== 'there') return;
  phase = 'end'; changed = performance.now(); hush(); worded(); car.classList.add('done'); $('sign').hidden = true; room(0, 0); tool('hand');
  const s = trip.stamps, back = BACK[built.sleeper], left = trip.spare, { mask, before, all } = got;
  const why = [s.time ? (left > 0 ? `On time, with ${some(left, 'minute')} to spare` : 'On time, just') : `Late by ${some(-left, 'minute')}`, s.nap ? back.slept : wokeUp(back.awake, trip), s.way ? 'Never lost' : lost(trip, lent)];
  const head = mask === 7 ? line(LINES.perfect) : all ? 'That’s all three now.' : mask === 0 ? 'Well, you got there.' : s.time && s.way ? 'Good navigating.' : s.nap ? 'Quietly done.' : 'You got there.';
  const since = built.old ? sinceThen(built.w, trip.track) : null; // it's somebody's old map, and it's worth putting right, as far as you can say
  car.classList.toggle('amended', !!since);
  $('end').innerHTML = `<p class="news" id="news"></p><h2 id="end-title" tabindex="-1" aria-describedby="news went${since ? ' amended' : ''}"></h2><div class="book${got.best ? ' best' : ''}" id="went">${STAMPS.map((x, i) => `<div class="${mask >> i & 1 ? 'has' : before >> i & 1 ? 'before' : ''}" style="--at:${0.35 + i * 0.32}s">${stamp(i, (mask | before) >> i & 1)}<span></span>${(before & ~mask) >> i & 1 ? '<i class="unseen">(earned before)</i>' : ''}</div>`).join('')}</div>${since ? '<p class="since" id="amended"></p>' : ''}<p class="key" tabindex="-1"><span><i></i>${yours()}</span><button type="button" id="best">Show a good way</button></p>`;
  $('news').textContent = built.news[s.time ? 0 : 1]; if (since) $('amended').textContent = inWords(built.w, since); $('end-title').textContent = head; [...$('end').querySelectorAll('.book span')].forEach((x, i) => { x.textContent = !i && got.best ? `With ${some(left, 'minute')} to spare. Your best yet.` : why[i]; });
  $('end').hidden = false; $('calls').hidden = $('gears').hidden = true; $('after').hidden = false;
  map.finish(24); map.letGo(); map.copy.track = trip.track; map.copy.since = since; map.copy.circle = built.copy.circle; map.copy.penny = null;
  $('best').addEventListener('click', () => { showBest(); map.ink('best', 0.8); $('end').querySelector('.key').focus({ preventScroll: true }); }); if (mask === 7) showBest();
  STAMPS.forEach((_, i) => { if (mask >> i & 1) setTimeout(() => { if (phase === 'end') { sound.stamp(i); buzz.stamp(); } }, 350 + i * 320); }); if (mask === 7 || all) setTimeout(() => { if (phase === 'end') sound.chime(); }, 1500);
  on.card?.(built, mask, why); resize(); map.flat(); $('end-title').focus({ preventScroll: true });
  sound.pencil(0.5); map.ink('track', 1.3); if (bestShown) map.ink('best', 0.8); // your way goes on in pen, and then the good way in highlighter
  if (since) { map.ink('since', 1); setTimeout(() => { if (phase === 'end') sound.pencil(0.6); }, bestShown ? 2100 : 1300); } // and what had changed in pencil
}
const yours = () => `You: ${trip.miles.toFixed(1)} miles, ${Math.floor(trip.clock) - trip.start} min`, theirs = () => `A good way: ${built.par.miles.toFixed(1)} miles, ${Math.floor(built.par.minutes)} min`;
function goodWay() {
  const w = built.w, pts = []; let n = built.setup.from;
  for (const id of built.par.path) { const e = w.edges[id], p = e.a === n ? e.pts : [...e.pts].reverse(); pts.push(...p); n = e.a === n ? e.b : e.a; }
  for (let left = built.setup.behind; left > 0;) { const [a, b] = pts, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > left) { pts[0] = trip.track[0]; break; } left -= d; pts.shift(); } // from where you were, and not the junction behind you
  return pts;
}
function showBest() {
  if (bestShown) return; bestShown = true; map.copy.best = goodWay();
  const b = built.par, key = $('end').querySelector('.key'), said = verdict(b, trip, BACK[built.sleeper].who);
  key.innerHTML = `<span><i></i>${yours()}</span><span><i class="b"></i>${theirs()}</span>`;
  if (said) { const p = document.createElement('span'); p.className = 'cut'; p.textContent = said; key.append(p); }
  resize(); // the card's grown
}
// The page to print: this copy of the map and everything on it, but for the penny, since they'll have one, and the note. Once they've been, it has the good way on it as well as theirs, asked for or not.
export const page = () => ({ w: built.w, labels: map.labels, copy: { ...map.copy, real: true, penny: null, drawn: {}, ...(phase === 'end' && { best: goodWay() }) }, note: [...$('note').querySelectorAll('h2, .what, .where, .by')].map(x => { const n = x.cloneNode(true); n.removeAttribute('id'); return n; }), went: phase === 'end' ? [yours(), theirs()] : null });

// For the tests and the tools that take the pictures.
export const inside = { say, get trip() { return trip; }, get built() { return built; }, get phase() { return phase; }, get rails() { return rails; }, scene, map, draw, dials: () => dials(true), signs, stop };
