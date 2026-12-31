// The glovebox: six maps, with four trips and a drive home on each, one trip a day, and as many random ones as anybody wants.
import { makeWorld, KINDS, along, other, ways, hears, norm, compass, distances } from './world.js';
import { par, route, driven, surprised } from './trip.js';
import { describe, square } from './paper.js';
import { rng, hash } from './rng.js';
import { TOWNS } from './names.js';

export const DAY_ONE = '2026-12-29';
export const LEVELS = ['Sunday drive', 'Back roads', 'Good luck'];
// From this Monday the day's county has a mix of landmarks on its corners and a name of its own, and before it they're as they were when it first went online: a day
// that's been driven keeps its county. It has to be still to come when it goes online, or that week's trips would change under people. If it isn't, move it on to a Monday that is.
export const MIXED = '2027-01-11';
// And from this one on, and on any road with twelve letters, the trip's chosen going by what the driver does now: Straight will do for a bend, and
// fog's slower. Four days of the week have a second version from then as well, and every county has a mix of landmarks of its own. Every day before it,
// and every road somebody's shared already, is the trip it was. Whatever else changes which trip it is can go by the same two.
export const NEWER = '2027-01-18';

// Each map's `trips` give the junction the car leaves, the road it leaves on, and the junction it's going to (found by
// tools/scout.mjs, which checks each can be done on time with everyone asleep). `driven` is what its card says, in place of `blurb`, once they all have
// their three stamps. `board` is what somebody's painted on a board just before you get there, a line at a time (there isn't one at home), and `news` is what the card opens with: how the errand went, on time and late. `fireworks` go up if you're on time. `home` is the drive home that turns up then: most of one of the four the other way round, later on, with somebody else in the back.
export const MAPS = [
  {
    id: 'barlow', title: 'Barlow County', color: '#c8341f', blurb: 'Nice day, dry roads, and signs at every junction.', driven: 'All twelve. You could do it without the map now.',
    world: { seed: 'barlow', cols: 4, rows: 4, routes: 2, towns: 5, gravel: 0.2, woods: 3, put: { 1: 'church', 14: 'barn' } },
    all: { signs: 2, look: 'clear', mark: true, sleeper: 'baby', due: 15 * 60 },
    trips: [
      { title: 'You have the rings', note: 'The wedding can’t start without them.', circle: 'wedding', from: 14, first: 13, to: 1, board: 'WEDDING|AT 3', news: ['They’re all out on the steps. Go.', 'They’ve sung both hymns twice.'] },
      { title: 'The yard sale', note: 'There’s a canoe, and it’s forty dollars.', circle: 'canoe!', from: 11, first: 14, to: 8, due: 14 * 60, board: 'CANOE $40', news: ['It’s still there. It’s green.', 'Somebody’s carrying a canoe. It isn’t us.'] },
      { title: 'A pie in Eastwick', note: 'It comes out of the oven at a quarter past.', circle: 'pie', from: 2, first: 5, to: 13, due: 16 * 60 + 15, board: 'PIE', news: ['It’s on the sill. Mind, it’s hot.', 'One slice left, and they’re all looking at it.'] },
      { title: 'You nodded off', note: 'Only for a minute. The rings are still in your pocket.', circle: 'party', from: 4, first: 19, to: 1, nod: true, due: 18 * 60, board: 'JUST|MARRIED', news: ['They made do with curtain rings. They’ll swap.', 'They’ve cut the cake, and you’ve still got the rings.'] },
    ],
    home: { title: 'The drive home', note: 'The dog caught the bouquet. Nobody’s had the heart to take it off him.', circle: 'home', from: 1, first: 0, to: 7, look: 'gold', sleeper: 'dog', due: 19 * 60 + 15, news: ['Home. He’s carried the bouquet in himself.', 'Home. He’s eaten most of the bouquet.'] },
  },
  {
    id: 'lakes', title: 'Two Lakes', color: '#2b6f86', blurb: 'It’s raining, and nobody can see the lakes.', driven: 'All twelve. It’s stopped raining, and there are the lakes.',
    world: { seed: 'lakes', cols: 4, rows: 5, lake: 2, routes: 2, towns: 6, gravel: 0.2, ridge: 3, put: { 11: 'school' } },
    all: { signs: 2, look: 'rain', sleeper: 'dog', due: 11 * 60 },
    trips: [
      { title: 'The ice for Hominy', note: 'Six bags of it, in the trunk, melting.', circle: 'fish fry', from: 9, first: 9, to: 7, board: 'FISH FRY', news: ['Five bags and a puddle. They’re delighted.', 'Six bags of water. They were very nice about it.'] },
      { title: 'Late for your own talk', note: 'You’re the guest speaker. The subject is maps.', circle: 'your talk', from: 14, first: 14, to: 2, due: 10 * 60, board: 'MAPS!|10 AM', news: ['It’s a full house. That’s both rows.', 'They’ve started without you. It’s going very well.'] },
      { title: 'A piano in Thimble', note: 'It’s free if you can move it.', circle: 'piano', from: 4, first: 6, to: 12, signs: 1, due: 13 * 60, board: 'FREE PIANO', news: ['It’s yours. It’s upstairs.', 'Somebody moved it.'] },
      { title: 'Rained to sleep', note: 'The wipers did it. The boat’s still for sale.', circle: 'boat', from: 5, first: 3, to: 14, signs: 1, nod: true, due: 16 * 60, board: 'BOAT|4 SALE', news: ['It’s full of rain, and it isn’t leaking. Sold.', 'It’s gone, to a man who’d brought a trailer.'] },
    ],
    home: { title: 'The drive home', note: 'You bought the boat. It stopped raining the minute you’d paid.', circle: 'home', from: 14, first: 24, to: 4, signs: 1, look: 'gold', sleeper: 'baby', due: 18 * 60 + 30, news: ['Home. Now, where do you keep a boat?', 'Home late, with a boat. You can explain it.'] },
  },
  {
    id: 'ridge', title: 'Bobcat Ridge', color: '#7a4b2c', blurb: 'Fog and gravel. You can hear the lookout but you can’t see it.', driven: 'All twelve. The fog’s lifted, and there’s the lookout.',
    world: { seed: 'ridge', cols: 5, rows: 4, gravel: 0.32, woods: 8, ridge: 0, towns: 5, put: { 3: 'orchard', 14: 'lookout', 11: 'barn' } },
    all: { signs: 1, look: 'fog', sleeper: 'cat', due: 10 * 60 },
    trips: [
      { title: 'Lunch for the lookout', note: 'He’s been up there since Tuesday.', circle: 'sandwiches', from: 3, first: 6, to: 14, due: 12 * 60, board: 'LOOK UP', news: ['He’s let a basket down on a rope. Send it up.', 'He’s let a basket down, with a note in it: “Lunch?”'] },
      { title: 'Somebody’s kittens', note: 'The cat in the back doesn’t know yet.', circle: 'kittens', from: 5, first: 9, to: 1, board: 'KITTENS', news: ['There are five, all in one boot. Pick one.', 'They’ve all gone. Would you like a rabbit?'] },
      { title: 'The honey man', note: 'He shuts when he feels like it. Four, usually.', circle: 'honey', from: 10, first: 15, to: 3, due: 16 * 60, board: 'HONEY', news: ['He’s open. He says take two.', 'Shut. He felt like it.'] },
      { title: 'Where did the road go', note: 'You shut your eyes in fog. It’s still fog.', circle: 'cabin', from: 4, first: 7, to: 2, nod: true, due: 17 * 60, board: 'CABINS', news: ['The key’s under the mat. We’ve even found the mat.', 'The stove’s gone out. It’s colder in than out.'] },
    ],
    home: { title: 'The drive home', note: 'The fog’s lifted. The dog had most of the lunch.', circle: 'home', from: 14, first: 14, to: 3, look: 'gold', sleeper: 'dog', due: 18 * 60 + 45, news: ['Home. He’d like his supper now.', 'Home. He says nobody’s fed him.'] },
  },
  {
    id: 'pickett', title: 'Pickett County', color: '#8a6a1c', edition: '1958', blurb: 'Your uncle’s map, from 1958. Roads have closed since, they’ve built one, and not everything beside them is still standing.', driven: 'All twelve. You know the roads better than the map.',
    world: { seed: 'pickett', cols: 5, rows: 5, ridge: 1, towns: 7, put: { 7: 'silo', 5: 'church', 9: 'diner' } },
    all: { signs: 1, look: 'gold', old: true, sleeper: 'grandpa', due: 18 * 60, since: { shut: [5, 24], built: 19, gone: [19, 24], fresh: [11, 18] } }, // the radio mast and the orchard are gone, and there's a campground and a giant cow
    trips: [
      { title: 'The class of ’38', note: 'Grandpa’s reunion is at the grain elevator. Don’t ask.', circle: 'reunion', from: 19, first: 20, to: 7, board: 'CLASS|OF ’38', news: ['They all told him he hasn’t changed. He has.', 'He missed the speeches. He says that’s how to do it.'] },
      { title: 'His old house', note: 'He wants to see if the tree’s still there.', circle: 'the house', from: 6, first: 3, to: 13, due: 17 * 60, news: ['The tree’s still there. He’d like a minute.', 'The tree’s still there. It’s used to waiting.'] },
      { title: 'The good diner', note: 'Grandpa says the meatloaf’s worth the drive.', circle: 'supper', from: 6, first: 8, to: 9, due: 18 * 60 + 30, board: 'MEATLOAF', news: ['He was right about the meatloaf. He’ll mention it.', 'They’re out of meatloaf. He’s gone very quiet.'] },
      { title: 'Both of you were asleep', note: 'You and Grandpa. The driver’s been humming.', circle: 'home', from: 11, first: 15, to: 23, nod: true, due: 19 * 60, news: ['Home. He says he wasn’t asleep.', 'Home. He’d have taken the old road.'] },
    ],
    home: { title: 'The drive home', note: 'The tree’s still there, and he’s staying the night. His cat isn’t.', circle: 'your place', from: 13, first: 17, to: 6, look: 'dusk', sleeper: 'cat', due: 20 * 60 + 15, news: ['Your place, and she’s found the good chair.', 'Your place. The whole street knows she’s here.'] },
  },
  {
    id: 'percolator', title: 'Percolator County', color: '#5d6b2f', blurb: 'Early start. The coffee went on the map, right where you need it.', driven: 'All twelve. Have a coffee. Not over the map.',
    world: { seed: 'percolator', cols: 5, rows: 5, ridge: 0, towns: 6, gravel: 0.26, put: { 7: 'barn', 11: 'church', 14: 'pump', 16: 'gas' } },
    all: { signs: 1, look: 'morning', wear: 'coffee', sleeper: 'baby', due: 8 * 60 },
    trips: [
      { title: 'Bread to Crumb', note: 'The bakery van broke down, so it’s you.', circle: 'bread', from: 11, first: 9, to: 15, due: 7 * 60, board: 'NO BREAD|YET', news: ['They were waiting at the door. One had brought butter.', 'They’ve had crackers. They were very brave about it.'] },
      { title: 'The sunrise service', note: 'You’re late already. Sunrise was at six.', circle: 'church', from: 17, first: 25, to: 11, due: 7 * 60 + 30, board: 'SUNRISE|6 AM', news: ['The sermon’s still going. Slip in at the back.', 'They’re all out having coffee. Say you sat at the back.'] },
      { title: 'A tuba in Wicker', note: 'The parade’s at nine and the tuba’s in the trunk.', circle: 'parade', from: 16, first: 22, to: 19, due: 9 * 60, board: 'PARADE|TODAY', news: ['They’re lined up, with a gap the size of a tuba.', 'It’s gone by. Somebody had to say “oompah”.'] },
      { title: 'Not a morning person', note: 'You were up for the coffee, and then you weren’t.', circle: 'puppies', from: 16, first: 20, to: 7, nod: true, due: 9 * 60 + 30, board: 'PUPPIES', news: ['Seven of them, and they’re all awake.', 'One left. He slept in as well.'] },
    ],
    home: { title: 'The drive home', note: 'Grandpa played the tuba for the whole parade, and he’s worn out.', circle: 'home', from: 19, first: 19, to: 16, look: 'clear', sleeper: 'grandpa', due: 13 * 60, news: ['Home. Now he’d like to know where the tuba goes.', 'Home, and lunch is over. He’s still humming the march.'] },
  },
  {
    id: 'vesper', title: 'Vesper County', color: '#3a3f7a', blurb: 'After dark, on a map that’s coming apart at the folds. Hardly any signs.', driven: 'All twelve, and hardly a sign to go by.',
    world: { seed: 'vesper', cols: 5, rows: 5, ridge: 2, towns: 7, put: { 17: 'diner' } },
    all: { signs: 0, look: 'night', wear: 'worn', sleeper: 'dog', due: 21 * 60 },
    trips: [
      { title: 'The late show', note: 'They’re holding two seats in Arrowsmith.', circle: 'the pictures', from: 10, first: 8, to: 23, due: 20 * 60, board: 'PICTURES|AT 8', news: ['Two on the end of row F, and the lights are going down.', 'They let the seats go. There’s room to stand.'] },
      { title: 'The band’s other drummer', note: 'The first one didn’t show. You’re driving the second.', circle: 'the gig', from: 6, first: 3, to: 17, board: 'DRUMMER|WANTED', news: ['He’s on. They’d got as far as a man with spoons.', 'They did a set with a cookie tin. It went over well.'] },
      { title: 'Stuck on north', note: 'The compass gave up at the last bump.', circle: 'fireworks', from: 12, first: 16, to: 10, compass: false, due: 22 * 60, fireworks: true, board: 'FIREWORKS|AT 10', news: ['There goes the first one.', 'That was the last one. They’re folding up the chairs.'] },
      { title: 'The last mile home', note: 'It isn’t the last mile. It’s dark, and you slept through the good part.', circle: 'home', from: 19, first: 25, to: 21, nod: true, due: 23 * 60, news: ['Home. That was the last mile.', 'Home. That was a long last mile.'] },
    ],
    home: { title: 'The drive home', note: 'It was a double feature. The baby slept through both.', circle: 'bed', from: 23, first: 33, to: 6, sleeper: 'baby', due: 23 * 60 + 45, news: ['Home before midnight. Shoes off, everybody.', 'Home. Nobody tell the baby what time it is.'] },
  },
];

const roadName = e => (e.routes.length ? `Route ${e.routes[0]}` : e.cls === 'gravel' ? 'the gravel road' : 'the county road');
// What there is at a junction, for saying where it is: what's there and on the map, or (`printed`) what the map says, there or not.
export function placeName(w, id, printed = false) {
  const n = w.nodes[id]; if (n.town) return n.town.name;
  const m = w.marks.find(m => m.node === id && !m.fresh && (printed || !m.gone)); return m ? `the corner by ${KINDS[m.kind].the}` : null;
}
export function leaving(w, s, printed = false) {
  const e = w.edges[s.first], arm = w.nodes[s.from].arms.find(a => a.edge === s.first);
  return `${placeName(w, s.from, printed) ?? 'the crossroads'}, heading ${compass(arm.bearing)} on ${roadName(e)}`;
}
// Where the car is, as whoever they asked would put it. It's for when somebody else has the map, so there's none here to draw an X on: the road, what they're nearest to on it, and the square.
export function whereabouts(w, { e, dir, s }, h) {
  const at = dir > 0 ? s : e.len - s, things = [...w.marks.filter(m => m.edge === e.id && !m.gone && !m.fresh).map(m => [m.s, KINDS[m.kind].the]), ...e.crossings.map(c => [c.s, c.kind === 'rail' ? 'the tracks' : c.covered ? 'the covered bridge' : 'the bridge'])].map(x => [...x, 'right by']);
  const [far, name, by] = [[0, placeName(w, e.a), 'at'], [e.len, placeName(w, e.b), 'at'], ...things].filter(x => x[1]).reduce((a, b) => (Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a), [Infinity]), off = Math.abs(far - at), q = Math.round(off * 4);
  const long = q > 8 ? `about ${Math.round(q / 4)} miles` : ['just', 'a quarter of a mile', 'half a mile', 'three quarters of a mile', 'a mile', 'a mile and a quarter', 'a mile and a half', 'nearly two miles', 'two miles'][q];
  return `${e.unmapped ? 'a road that’s newer than the map' : roadName(e)}, ${!name ? '' : `${off < 0.06 ? by : `${long} ${(at - far) * dir > 0 ? 'past' : 'short of'}`} ${name}, `}heading ${compass(h)}. That’s square ${square(w, along(e, at))}.`;
}
// What's circled on it in pencil: where you're going, and where you start as well on the easy ones, and wherever the note could mean two places.
function circled(w, t) {
  const at = (id, note) => ({ x: w.nodes[id].x, y: w.nodes[id].y, note }), start = !t.nod && (t.mark || fits(w, leaving(w, t)) > 1);
  return [at(t.to, t.circle ?? ''), ...(start ? [at(t.from, 'start')] : [])];
}
// How many places on the map a note like that could mean.
export const fits = (w, line) => w.nodes.flatMap(n => n.arms.filter(a => !w.edges[a.edge].unmapped && leaving(w, { from: n.id, first: a.edge }, true) === line)).length;

// Five letters that go by everything on the map and where the trip starts and ends. A link to the map has them in it, so if the two phones have different versions of the game, and it's come out as another county on one of them, somebody finds out.
export const markOf = ({ w, setup: { from, first, to } }) => hash(JSON.stringify([from, first, to, w.nodes.map(n => [n.x.toFixed(2), n.y.toFixed(2), n.town?.name]), w.edges.map(e => [e.a, e.b, e.cls, e.routes, e.len.toFixed(2), !!e.unmapped, e.crossings.map(c => [c.kind, !!c.covered, c.s.toFixed(2)])]), w.marks.filter(m => !m.fresh).map(m => [m.kind, m.mx.toFixed(2), m.my.toFixed(2)])])).toString(36).padStart(7, '0').slice(-5);

// Builds a whole trip from a short description of it.
// spec: { id, world: {...}, signs, look, wear, old, since, nod, mark, find, from, first, to, due, title, note, circle, sleeper, compass }
export function buildTrip(spec) {
  for (let k = 0; ; k++) { // a county laid out from a seed may have no good trip in it, so then it's the next county along
    try { return build(k ? { ...spec, world: { ...spec.world, seed: spec.world.seed + '~' + k } } : spec, k > 7); } catch (err) { if (k > 7 || spec.from !== undefined) throw err; }
  }
}
function build(spec, last) { // `last`: there's no more looking, so one that isn't much of a trip will do
  const w = makeWorld(spec.world); w.signs = spec.signs ?? 2; w.routesOn = true;
  const r = rng('trip' + spec.id + w.seed), due = spec.due ?? 15 * 60; let trip = null, spare = null, short = null;
  const leave = (p, met) => due - Math.ceil(Math.max(spec.nod ? p.minutes * 1.3 + 6 : p.minutes * 1.2 + 2.5, met.minutes + 2)); // time to be surprised by a barrier, and a couple of minutes to think
  const fog = spec.look === 'fog', enough = p => p.calls > spec.want.calls - 2 && p.turns > 1; // within a junction of what was asked for, and it isn't straight on all the way
  for (const s of spec.from === undefined ? candidates(w, r, spec.want) : [spec]) {
    const setup = { from: s.from, first: s.first, to: s.to, ...(spec.nod ? { behind: w.edges[s.first].len * 0.3, slept: true } : { behind: 0.12 }), ...(fog && spec.newer && { fog }) }; // woken with most of the road still ahead, and what's on it
    if (!par(w, setup)) continue;
    const since = spec.old ? spec.since ?? age(w, r, setup) : null, back = since && change(w, since), p = par(w, setup), met = since ? surprised(w, setup) : p;
    if (p && met) {
      Object.assign(setup, { start: leave(p, met), due }); trip = { setup, met, since }; if (spec.from !== undefined) break;
      const good = !oneWord(w, setup, spec.newer ? hears : ways) && since?.shut.length !== 0 && (!spec.nod || passes(w, setup)); if (good && enough(par(w, setup, null, true))) break; // and an old map has something shut
      if (good) short ??= trip; spare ??= trip; trip = null;
    }
    back?.();
  }
  if (!trip) { trip = (spec.world.mix ? null : short) ?? (last ? spare : null); if (trip?.since) change(w, trip.since); } // a road somebody may have shared stays in its county, though the only trips in it are short
  if (!trip) throw new Error('nowhere to go: ' + spec.id);
  const { since } = trip, late = fog && !trip.setup.fog, setup = late ? { ...trip.setup, fog } : trip.setup; // a road that's been shared was picked as if you could see, so it still is, and then it's timed for the fog
  const known = path => { const t = driven(w, setup, path); return { minutes: t.clock - t.start }; }; // the tracks are softer that slowly, so the good way can be another one, with no going on from the barrier it comes to. The way past it on a clear day still is one
  const p = [18, 12, 6, 0].reduce((p, least) => p ?? par(w, setup, null, true, least), null), met = !since ? p : late ? surprised(w, setup) ?? known(trip.met.path) : trip.met; setup.start = leave(p, met); // the one trip that's worth being sure about. Now and then the only way there comes a little nearer to waking them in fog than it did, and it still does, or that road would be in another county
  if (spec.from === undefined) spec = { ...spec, ...instead(w, spec, setup.to) };
  const line = spec.nod ? null : leaving(w, setup), circles = (spec.on ?? [{ ...spec, ...setup }]).map(t => circled(w, t)), mine = circles[spec.nth ?? 0]; // a map in the glovebox has four trips on it and the drive home, and it's printed the same for all of them
  const title = spec.sheet ?? w.towns.map(n => w.nodes[n].town.name + ' County').find(name => !MAPS.some(m => m.title === name)); // it isn't the one in the glovebox, so it isn't called that
  const wear = wearFor(w, r, p.path, setup, spec.wear), where = spec.find ? describe(w, setup.to, rng('find' + spec.id), wear, spec.nod ? null : setup.from) : null; // on Good luck, how to find where you're going, if there's a way to say it
  const copy = { title, edition: spec.old ? '1958' : spec.edition ?? '1971', circle: mine[0], start: mine[1] ?? null, circles, wear };
  return { ...spec, w, setup, par: p, copy, nod: !!spec.nod, look: spec.look ?? 'clear', sleeper: spec.sleeper ?? 'baby', compass: spec.compass !== false,
    place: placeName(w, setup.to) ?? 'the crossroads', where, leaving: line };
}
function wearFor(w, r, path, s, kind) {
  if (!kind) return null;
  // Whatever's happened to the map has happened to the part you need.
  const mids = []; let n = s.from; for (const e of path) { n = other(w.edges[e], n); if (n !== s.to && w.nodes[n].arms.length > 2) mids.push(w.nodes[n]); }
  const spot = mids[Math.floor(mids.length / 2)] ?? w.nodes[Math.floor(w.nodes.length / 2)], out = {}, gone = kind.includes('torn') ? 0.72 : kind.includes('coffee') ? 0.57 : 0;
  if (gone) out.spot = { x: spot.x, y: spot.y, r: gone }; // and how far round it there's nothing left to read
  if (kind.includes('coffee')) {
    const R = 1.3, a = r.range(0, 6.28), ox = R * 0.86, oy = 0.1; out.coffee = [{ x: spot.x - (Math.cos(a) * ox - Math.sin(a) * oy), y: spot.y - 0.96 * (Math.sin(a) * ox + Math.cos(a) * oy), r: R, a, spill: 0.38 }];
    out.coffee.push({ x: r.range(1.5, w.W - 1.5), y: r.range(1.5, w.H - 1.5), r: 1.3, a: r.range(0, 6) });
  }
  if (kind.includes('worn')) out.worn = true;
  if (kind.includes('torn')) { const a0 = r.range(0, 6), pts = Array.from({ length: 11 }, (_, i) => { const a = a0 + i / 11 * 6.283, k = r.range(0.42, 0.72); return [spot.x + Math.cos(a) * k, spot.y + Math.sin(a) * k]; }); out.hole = { pts }; }
  return out;
}
// Two roads can meet at a bend, where nobody's asked anything. A road that's shut is shut all the way, from one junction to the next, so the barriers stand where somebody can say so.
function stretch(w, id) {
  const out = [id];
  for (const end of ['a', 'b']) for (let e = w.edges[id], n = e[end]; w.nodes[n].arms.length === 2;) { e = w.edges[w.nodes[n].arms.find(a => a.edge !== e.id).edge]; n = other(e, n); out.push(e.id); }
  return out;
}
// Thirteen years of changes the map knows nothing about: a road shut, a road built, and things put up and taken down. A map in the
// glovebox has its own, the same on every trip (`since`). These are worked out for one trip.
function change(w, { shut, built, gone, fresh }) {
  const road = w.edges[built], cls = road?.cls;
  for (const e of shut) w.edges[e].closed = true; if (road) { road.unmapped = true; if (cls === 'gravel') road.cls = 'road'; }
  for (const m of gone) w.marks[m].gone = true; for (const m of fresh) w.marks[m].fresh = true;
  return () => { for (const e of w.edges) { delete e.closed; delete e.unmapped; } if (road) road.cls = cls; for (const m of w.marks) { delete m.gone; delete m.fresh; } }; // and back, for when it's somebody else's trip
}
function age(w, r, s) {
  // The road that's shut is one the map would have sent you down, a county road if there's one, and never so that it's a long way round, or so that somebody who comes to the barrier has to go back past where they've been.
  const plan = par(w, s), was = plan?.minutes, hwy = id => w.edges[id].cls === 'hwy', ends = id => [w.edges[id].a, w.edges[id].b], real = id => ends(id).every(n => w.nodes[n].arms.length > 2); let shut = [], now = plan, met = plan;
  for (const id of r.shuffle((plan?.path ?? []).slice(1, -1)).sort((a, b) => hwy(a) - hwy(b))) {
    const all = stretch(w, id); if (all.includes(s.first) || (w.nodes[s.to].arms.length === 2 && all.some(e => ends(e).includes(s.to)))) continue; // not the one you're on, and not past the door
    for (const e of all) w.edges[e].closed = true; const p = par(w, s), q = p && p.minutes < was * 1.7 && p.calls > 1 && surprised(w, s); for (const e of all) delete w.edges[e].closed;
    if (q) { shut = all; now = p; met = q; break; }
  }
  const on = new Set(now?.path), nodes = new Set([...on].flatMap(ends)), theirs = [...(plan?.path ?? []), ...(met?.path ?? [])];
  const add = r.shuffle(w.edges.filter(e => !on.has(e.id) && !shut.includes(e.id) && !theirs.includes(e.id) && e.cls !== 'hwy' && e.id !== s.first && ends(e.id).some(n => nodes.has(n))));
  const free = r.shuffle(w.marks.filter(m => m.node !== s.from && m.node !== s.to)).map(m => m.id); // what the note goes by stays where it is
  return { shut, built: add.find(e => real(e.id))?.id, gone: free.slice(0, 2), fresh: free.slice(2, 4) };
}

// A good trip on a map nobody's looked at: a handful of calls, some of them turns, and if there's a short way that would
// wake somebody, all the better. They come best first.
function candidates(w, r, { calls, turns }) {
  const ends = w.nodes.filter(n => n.town || w.marks.some(m => m.node === n.id)), seen = [];
  for (let k = 0; k < 90; k++) {
    const from = r.pick(ends), to = r.pick(ends); if (from === to) continue;
    const first = r.pick(from.arms).edge; if (seen.some(s => s.from === from.id && s.to === to.id && s.first === first)) continue;
    const path = route(w, from.id, first, to.id, 0.08); if (!path || path.length < 3) continue;
    let n = from.id, c = 0, t = 0; const visited = new Set([n]); let loop = false;
    for (let i = 0; i < path.length - 1; i++) { n = other(w.edges[path[i]], n); if (visited.has(n)) loop = true; visited.add(n); const nd = w.nodes[n]; if (nd.arms.length > 2) { c++; const a = nd.arms.find(x => x.edge === path[i]), b = nd.arms.find(x => x.edge === path[i + 1]); if (Math.abs(norm(b.bearing - a.bearing - 180)) > 33) t++; } }
    if (loop) continue;
    const q = route(w, from.id, first, to.id, 0), short = q.join() !== path.join();
    seen.push({ from: from.id, first, to: to.id, score: -Math.abs(c - calls) * 1.4 + Math.min(t, turns + 1) * 1.1 + (short ? 1.4 : 0) + (from.town ? 0.6 : 0) + (to.town ? 0 : 0.5) + r() * 0.8 });
  }
  return seen.sort((a, b) => b.score - a.score);
}
// Is there anything on the map to go by between waking up and the first junction: a landmark that's still there, a bridge, the tracks or a town?
function passes(w, { from, first, behind }) {
  for (let e = w.edges[first], n = other(e, from), at = behind; ; at = 0) {
    const on = s => (e.b === n ? s : e.len - s) > at, there = m => !m.gone && !m.fresh; if (w.nodes[n].town || e.crossings.some(c => on(c.s)) || w.marks.some(m => there(m) && (m.node === n || (m.edge === e.id && on(m.s))))) return true;
    if (w.nodes[n].arms.length > 2) return false; e = w.edges[w.nodes[n].arms.find(a => a.edge !== e.id).edge]; n = other(e, n);
  }
}
// Would the same word at every junction do it, all three stamps, with one of the others where there's no road that way? Then you'd never need the map.
function oneWord(w, setup, means) {
  return ['left', 'straight', 'right'].some(word => [['straight', 'right', 'left'], ['left', 'right', 'straight']].some(others => {
    const path = [setup.first], been = new Set(setup.slept ? [] : [setup.from]);
    for (let e = setup.first, n = other(w.edges[e], setup.from); n !== setup.to; n = other(w.edges[e], n)) {
      if (been.has(n)) return false; been.add(n);
      const o = means(w, n, e), way = [word, ...others].find(k => o[k] !== undefined && !w.edges[o[k]].closed); if (!way) return false; path.push(e = o[way]);
    }
    const t = driven(w, setup, path); return !!t && Object.values(t.stamps).every(Boolean);
  }));
}

// ---- One a day, the same for everybody: easy on Monday, harder every day until Sunday ----
// By getDay(), Sunday first. Four of them have another version of themselves (`or`), that comes up about one week in three. It's
// as big a county with as many signs and as many junctions on the way, so the week still gets harder as it goes. `next` is what's
// said of it the day before, after "Tomorrow:".
const WEEK = [
  { size: [5, 5], signs: 1, look: 'gold', nod: true, want: { calls: 5, turns: 3 }, line: 'You nodded off. Work out where you’ve got to.', next: 'you nod off, and wake up who knows where.',
    or: { look: 'rain', line: 'You nodded off, and now it’s raining. Work out where you’ve got to.', next: 'you nod off, and it’s raining when you wake up.' } },
  { size: [4, 4], signs: 2, look: 'clear', mark: true, want: { calls: 4, turns: 2 }, line: 'Signs at every junction. Nice day for it.', next: 'signs at every junction, and a nice day for it.' },
  { size: [4, 5], signs: 2, look: 'rain', want: { calls: 4, turns: 2 }, line: 'Raining. The signs are up, if you can read them.', next: 'rain. The signs are up, if you can read them.',
    or: { look: 'fog', line: 'Fog. The signs are up, once you’re close enough to see them.', next: 'fog. The signs are up, once you’re close enough to see them.' } },
  { size: [5, 5], signs: 2, look: 'morning', want: { calls: 5, turns: 3 }, gravel: 0.3, line: 'Early start, and a lot of gravel.', next: 'early start, and a lot of gravel.' },
  { size: [5, 5], signs: 1, look: 'clear', wear: 'coffee', want: { calls: 5, turns: 3 }, line: 'Somebody put their cup down on the map.', next: 'somebody puts their cup down on the map.',
    or: { wear: 'torn', line: 'Somebody tore a piece out of the map.', next: 'somebody tears a piece out of the map.' } },
  { size: [5, 5], signs: 1, look: 'gold', old: true, want: { calls: 5, turns: 3 }, line: 'An old map. Things have changed.', next: 'an old map. Things have changed.' },
  { size: [5, 5], signs: 1, look: 'night', wear: 'worn', want: { calls: 6, turns: 3 }, line: 'After dark, on a map that’s wearing out.', next: 'after dark, on a map that’s wearing out.',
    or: { look: 'dusk', line: 'Getting dark, on a map that’s wearing out.', next: 'getting dark, on a map that’s wearing out.' } },
];
const noon = key => Date.parse(key + 'T12:00:00Z'), daysTo = key => Math.max(0, Math.round((noon(key) - noon(DAY_ONE)) / 864e5)); // how many days there had been before that one
// What kind of day it is, that many days on from the first. Which weeks have the other version is dealt out: it's one in every three, and which of the three is a different draw for each day of the week.
function kindOf(day) {
  const at = (new Date(noon(DAY_ONE)).getUTCDay() + day) % 7, { or, ...k } = WEEK[at], week = Math.floor((day + 1) / 7); // the first day was a Tuesday, and a week starts on a Monday
  return or && day >= daysTo(NEWER) && week % 3 === rng(`version${at}/${Math.floor(week / 3)}`).int(0, 2) ? { ...k, ...or } : k;
}
export const SLEEPERS = ['baby', 'dog', 'grandpa', 'cat'];
// What's written on the note, what's written by the circle, and the kinds of day it suits: nobody has a cookout in the rain, or a dance before breakfast. Then what's
// painted on the board by the road, and what the news is when you get there, on time and late. It could be anywhere, and late can be a minute or an hour.
const ERRANDS = [
  ['There’s a pie cooling.', 'pie', 'clear rain fog gold', 'PIE', 'It’s cherry. Somebody find a fork.', 'There’s a plate with some crumbs on it.'],
  ['The casserole’s in your lap. Mind the map.', 'supper', 'gold', 'POTLUCK', 'They’ve made a space for it, by the six others.', 'They’d got as far as dessert. They made room.'],
  ['The birthday girl is eighty.', 'party', 'clear rain fog gold', '80 TODAY', 'She hasn’t blown them out yet. She’s getting her breath.', 'You missed the candles. It took her two goes.'],
  ['Somebody’s selling a canoe.', 'canoe', 'morning clear rain fog', 'CANOE,|CHEAP', 'It’s still here, and it comes with a paddle.', 'It’s sold. You can have the paddle.'],
  ['The reunion started without you.', 'reunion', 'clear rain fog gold dusk', 'REUNION', 'They’ve only got as far as the cousins.', 'They’ve taken the photograph. You aren’t in it.'],
  ['They said to bring ice. It’s melting.', 'cookout', 'clear gold dusk', 'COOKOUT', 'Most of it’s still ice.', 'The lemonade’s warm, and they know whose fault that is.'],
  ['There’s a piano, and it’s free if you can move it.', 'piano', 'morning clear rain fog', 'FREE PIANO', 'It’s still here, and so’s the stool.', 'It’s gone. There are four dents in the floor.'],
  ['The yard sale shuts when it shuts.', 'yard sale', 'morning clear fog', 'YARD SALE', 'It hasn’t shut. There’s a lamp shaped like a duck.', 'It shut.'],
  ['The band goes on whether you’re there or not.', 'dance', 'gold dusk night', 'DANCE', 'They’re tuning up. Or that’s the first number.', 'It’s the last waltz. You’ve got half of it.'],
  ['Somebody has to feed the chickens.', 'chickens', 'morning clear rain fog gold', 'EGGS', 'They’ve lined up.', 'They’ve eaten the petunias.'],
  ['The puppies are ready to go home.', 'puppies', 'morning clear rain fog gold', 'PUPPIES', 'One of them’s got in the car already.', 'They’ve all gone home. You can meet the mother.'],
  ['It’s a christening, so the back seat had better stay clean.', 'christening', 'morning clear rain fog', 'IT’S A BOY', 'Second row, and not a crumb on anybody.', 'It’s done. He’s called Walter.'],
  ['The bake sale can’t open. You’ve got the brownies.', 'bake sale', 'morning clear rain fog', 'BAKE SALE', 'There’s a line already, and it’s for the brownies.', 'They opened with one lemon cake. It didn’t last.'],
  ['The rooster got out. He’s been seen.', 'rooster', 'morning fog', 'LOST|ROOSTER', 'He’s on the roof. He’s been told.', 'He walked home by himself. He’s very pleased about it.'],
  ['They’re pouring the coffee without you.', 'coffee', 'morning rain', 'COFFEE', 'There’s a cup with your name on it.', 'There’s half an inch left. It’s been there a while.'],
  ['There’s a wind up, and a kite in the trunk.', 'kite', 'clear', 'KITE DAY', 'It’s up. Hang on to the string.', 'The wind’s dropped. It’s a very nice kite, though.'],
  ['You left your hat there last time. It’s a good hat.', 'your hat', 'morning clear rain fog gold', 'FOUND:|1 HAT', 'It’s on the peg. Everybody says it’s a good hat.', 'Somebody’s wearing it. It suits him.'],
  ['They’ve got more apples than they know what to do with.', 'apples', 'clear rain fog gold', 'FREE|APPLES', 'They filled the trunk. They’re still at it.', 'They worked out what to do with them. It was pie.'],
  ['The roof’s leaking, and you’ve got the good bucket.', 'bucket', 'rain', 'ROOFER|WANTED', 'It’s right under the drip. You can hear it working.', 'They’ve used the saucepans. All of them.'],
  ['Somebody’s saving you a seat at bingo.', 'bingo', 'rain gold dusk', 'BINGO', 'It’s the seat next to the woman who wins.', 'Somebody’s already shouted.'],
  ['It’s the seventh inning, and they’re out of shortstops.', 'ball game', 'clear gold', 'BALL GAME', 'You’re in. Have you ever played short?', 'They used somebody’s uncle. He was wonderful.'],
  ['The dominoes are out. They only need a fourth.', 'dominoes', 'rain fog gold dusk', 'DOMINOES', 'They kept you a chair. It’s the one that wobbles.', 'They found a fourth. She’s nine, and she’s winning.'],
  ['They’ve got a campfire. You’ve got the marshmallows.', 'campfire', 'gold dusk night', 'FIREWOOD', 'It’s lit, and they’ve all got sticks.', 'It’s down to embers. That’s when it’s best.'],
  ['The second feature’s at ten, and it’s the good one.', 'the movie', 'dusk night', 'MOVIE|TONITE', 'You’re in time for the end of the bad one.', 'The good seats have gone. You’re behind the tall man.'],
  ['The Ferris wheel shuts at eleven.', 'the fair', 'dusk night', 'FAIR|TONITE', 'No line for the wheel. Take the red one.', 'There’s a line for the wheel now. It goes round twice.'],
  ['There’ll be shooting stars, and somebody’s bringing blankets.', 'stars', 'night', 'LIGHTS|OFF', 'Lie down. That’s one already.', 'There was a big one. Everybody saw it but you.'],
  ['The night shift forgot their supper.', 'night shift', 'dusk night', 'OPEN|ALL NITE', 'They’d got as far as sharing an apple.', 'They’ve been living off the vending machine.'],
];
// An errand's given out before anybody knows where it ends. There's no birthday party at a cemetery, and a Ferris wheel's at the fairground or in a town, so there it's one of these instead.
const FLOWERS = ['The flowers are in your lap. Keep them upright.', 'flowers', '', '', 'Still upright. They look nice there.', 'Nobody here minds what time it is.'];
const ROSES = ['Somebody has to water the roses. It’s your week.', 'roses', '', '', 'They’ve had a good drink.', 'They’ve drooped a bit. They’ll come round.'];
const SLIDES = ['They’re showing their slides of the Grand Canyon. All of them.', 'slides', '', 'SLIDE SHOW', 'There’s a seat right at the front.', 'They waited for you. This one’s the parking lot.'];
const asks = ([note, circle, , board, ...news]) => ({ note, circle, board, news }); // what an errand puts on a trip
function instead(w, { id, look, circle }, to) {
  const at = w.nodes[to].town ? 'town' : w.marks.find(m => m.node === to).kind, dry = !['rain', 'night'].includes(look);
  const it = at === 'graves' ? (dry && rng('graves' + id).chance(0.5) ? ROSES : FLOWERS) : circle === 'the fair' && at !== 'ferris' && at !== 'town' ? SLIDES : null; return it && asks(it);
}
const hour = look => ({ night: 21, dusk: 20, gold: 18, morning: 9 }[look] ?? 14); // about when they're due, by the light
const suits = look => ERRANDS.filter(e => e[2].split(' ').includes(look));
// Today's is one that suits, and that nobody's been asked for in the last week: one of the few it's been longest since. That goes
// by every day before it, so they're worked out from the first one on, and it's the same for everybody.
const asked = [], lastAsked = new Map();
function errand(day) {
  for (let d = asked.length; d <= day; d++) {
    const r = rng('errands' + d), { look } = kindOf(d), since = e => d - (lastAsked.get(e) ?? -1e6);
    const fit = r.shuffle(suits(look)).filter(e => since(e) > 7).sort((a, b) => since(b) - since(a)), e = r.pick(fit.slice(0, 3)); asked.push(e); lastAsked.set(e, d);
  }
  return asked[day];
}
// Dealt a day at a time like a pack of cards: all of them go round before any comes up again, and each is more than `apart` days
// after the last time, even when that was at the end of the pack before.
function deal(what, list, day, apart) {
  let pack = [];
  for (let k = 0; k <= Math.floor(day / list.length); k++) {
    const r = rng(what + k), before = pack, left = [...list];
    pack = list.map((_, i) => { const x = r.pick(left.filter(x => before.indexOf(x) < i + list.length - apart)); left.splice(left.indexOf(x), 1); return x; });
  }
  return pack[day % list.length];
}
// What the day's county is called. Named after the first of its towns, two in one week could be the same.
const NAMES = TOWNS.map(t => t + ' County').filter(name => !MAPS.some(m => m.title === name));
export function daySpec(key) {
  const day = daysTo(key), k = kindOf(day), r = rng('day' + key);
  r.pick(ERRANDS); const world = worldFor('day' + key, r, k, key >= NEWER ? 'own' : key >= MIXED); r.pick(SLEEPERS); // these two were how the errand and the passenger were chosen. They're still drawn, or every day would be in another county, at another hour
  return { ...k, id: 'day-' + key, world, newer: key >= NEWER, title: 'Today’s trip', ...(key >= MIXED && { sheet: deal('counties', NAMES, day, 40) }), ...asks(errand(day)), sleeper: deal('passengers', SLEEPERS, day, 1), due: hour(k.look) * 60 + r.int(0, 3) * 15 };
}
export function randomSpec(seed, level) {
  const r = rng('any' + level + seed); r.pick(ERRANDS); // still drawn, for the same reason
  const k = level === 0 ? { size: r.pick([[4, 4], [4, 5]]), signs: 2, look: r.pick(['clear', 'morning', 'gold', 'clear']), mark: true, want: { calls: 4, turns: 2 } }
    : level === 1 ? { size: [5, 5], signs: r.pick([1, 2]), look: r.pick(['clear', 'morning', 'rain', 'gold', 'dusk']), gravel: 0.3, wear: r.chance(0.3) ? 'coffee' : null, want: { calls: 5, turns: 3 } }
      : { size: [5, 5], signs: r.pick([0, 1]), look: r.pick(['fog', 'night', 'rain', 'dusk']), gravel: 0.3, ...r.pick([{ wear: 'torn' }, { wear: 'coffee worn' }, { old: true }, { old: true, wear: 'worn' }]), nod: r.chance(0.4), want: { calls: 6, turns: 4 } };
  return { ...k, id: `any-${level}-${seed}`, newer: seed.length > 11, find: level === 2 && seed.length > 11, world: worldFor('any' + level + seed, r, k, seed.length > 11 ? 'own' : seed.length > 6), title: LEVELS[level], ...asks(rng('errand' + level + seed).pick(suits(k.look))), sleeper: r.pick(SLEEPERS), due: hour(k.look) * 60 + r.int(0, 3) * 15 };
}
// The roads anybody had shared before counties were mixed have six letters or fewer after the number. After that they had eight, and new ones have twelve, and a mix of their own.
function worldFor(seed, r, k, mix) { return { seed, ...(mix && { mix }), cols: k.size[0], rows: k.size[1], towns: Math.round(k.size[0] * k.size[1] * 0.25), routes: k.size[0] > 4 ? 3 : 2, gravel: k.gravel ?? 0.22, ridge: r.int(0, 3), woods: r.int(3, 6), lake: r.chance(0.7), river: r.chance(0.85), rail: r.chance(0.85) }; }

// The set trips, and the drive home that comes after them. A map's printed so that all five of their circles have room on it.
const setTrip = (map, id, t) => { const m = MAPS.find(x => x.id === map), all = [...m.trips, m.home]; return { ...m.all, ...all[t], id: `${map}-${id}`, world: m.world, sheet: m.title, on: all.map(t => ({ ...m.all, ...t })), nth: t }; };
export const tripSpec = (map, i) => setTrip(map, i + 1, i);
export const homeSpec = map => setTrip(map, 'home', 4);
export { distances };
