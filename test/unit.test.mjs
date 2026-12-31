// The rules, the counties and the trips, without a browser:  node --test test/unit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { reads } from './reads.mjs';
import { makeWorld, ownMix, KINDS, ways, hears, other, norm, distances, inside } from '../js/world.js';
import { Trip, par, driven, surprised, bump, SPEED, PACE, FOG, MPH, MINUTES } from '../js/trip.js';
import { MAPS, LEVELS, MIXED, NEWER, tripSpec, homeSpec, buildTrip, daySpec, randomSpec, placeName, leaving, whereabouts, markOf } from '../js/trips.js';
import { LINES, BACK, line, mapless, overTracks, verdict, wokeUp, lost } from '../js/lines.js';
import { sinceThen, inWords } from '../js/paper.js';
import { Rails, due } from '../js/train.js';
import { rng } from '../js/rng.js';
import { sin, cos, atan2 } from '../js/steady.js';
import { MESH, mesh } from '../js/things.js';
import { Scene, LOOKS, dress, tin, signFor } from '../js/scene.js';
import { specs, print } from './prints.mjs';

const HEIFERS = new Set([0, 1, 2, 3, 4, 5].map(v => mesh('heifer', v)));
const days = (from, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(from + 'T12:00:00Z') + i * 864e5).toISOString().slice(0, 10));
const worlds = [...MAPS.map(m => m.world), ...Array.from({ length: 24 }, (_, i) => ({ seed: 'test' + i, cols: 4 + i % 2, rows: 4 + (i >> 1) % 2, gravel: 0.3 })), ...[true, 'own'].flatMap(mix => [0, 1, 2].map(i => ({ seed: 'mix' + i, cols: 4 + (i > 0), rows: 4 + (i > 1), gravel: 0.3, mix })))].map(makeWorld);
const homes = MAPS.map(m => homeSpec(m.id)), sets = [...MAPS.flatMap(m => m.trips.map((_, i) => tripSpec(m.id, i))), ...homes], any = (level, n) => Array.from({ length: n }, (_, i) => randomSpec('road' + i, level)), fresh = (level, n) => Array.from({ length: n }, (_, i) => randomSpec('freshroad' + String(i).padStart(3, '0'), level)); // the ones people make now have twelve letters
const made = new Map(), trip = spec => made.get(spec.id) ?? made.set(spec.id, buildTrip(spec)).get(spec.id); // each made once, for the tests that only look

test('the sums that lay out a county are right', () => {
  for (let i = 0; i < 4000; i++) { const x = (i - 2000) / 71, y = Math.sin(i) * 5; assert.ok(Math.abs(sin(x) - Math.sin(x)) < 1e-13); assert.ok(Math.abs(cos(x) - Math.cos(x)) < 1e-13); assert.ok(Math.abs(atan2(y, x) - Math.atan2(y, x)) < 1e-13); }
});

test('the same seed is the same county, now and on every phone', () => {
  const print = worlds.map(w => createHash('sha1').update(JSON.stringify(w)).digest('hex').slice(0, 10)).join('\n') + '\n';
  // A change to how counties are laid out changes every set trip and every shared link. If that's meant, write this file again.
  assert.equal(print, readFileSync(new URL('worlds.txt', import.meta.url), 'utf8'), 'the counties have changed (test/worlds.txt)');
});

test('everybody has the trips they had: the set ones, the days and the ones people have shared', () => {
  const was = readFileSync(new URL('trips.txt', import.meta.url), 'utf8').trim().split('\n'), now = specs().map(s => print(trip(s))), other = now.filter((l, i) => l !== was[i]).map(l => l.split(' ')[0]); assert.equal(was.length, now.length);
  assert.equal(other.length, 0, `${other.length} of ${now.length} aren’t the trips they were (${other.slice(0, 6).join(', ')}${other.length > 6 ? ' and more' : ''}). That changes today’s trip and links people have shared: two people could be on different ones until they both have the new version. If it’s meant, node test/prints.mjs writes test/trips.txt again.`);
});
test('and each map’s as it says on the front', () => {
  const says = {
    barlow: [/Nice day, dry roads, and signs at every junction/, b => b.look === 'clear' && b.signs === 2],
    lakes: [/It’s raining, and nobody can see the lakes/, b => b.look === 'rain' && b.w.lakes.length === 2],
    ridge: [/Fog and gravel.*the lookout/, b => b.look === 'fog' && b.w.edges.filter(e => e.cls === 'gravel').length >= b.w.edges.length / 4 && b.w.marks.some(m => m.kind === 'lookout')],
    pickett: [/from 1958\. Roads have closed since, they’ve built one, and not everything beside them is still standing/, b => b.copy.edition === '1958' && b.w.edges.filter(e => e.closed).length > 1 && b.w.edges.filter(e => e.unmapped).length === 1 && b.w.marks.some(m => m.gone)],
    percolator: [/Early start\. The coffee went on the map/, b => b.look === 'morning' && b.copy.wear.coffee.length > 0],
    vesper: [/After dark, on a map that’s coming apart at the folds\. Hardly any signs/, b => b.look === 'night' && b.copy.wear.worn && b.signs === 0],
  };
  assert.deepEqual(MAPS.map(m => m.id), Object.keys(says));
  for (const m of MAPS) { const [blurb, so] = says[m.id]; assert.match(m.blurb, blurb); m.trips.forEach((_, i) => { const b = trip(tripSpec(m.id, i)); assert.ok(so(b), b.id); assert.equal(b.nod, i === 3, `${b.id}: it’s the fourth where you’ve nodded off`); }); }
});

test('every county can be driven, and called', () => {
  for (const w of worlds) {
    assert.equal(Object.keys(distances(w, 0).d).length, w.nodes.length);
    for (const n of w.nodes) {
      assert.ok(n.arms.length >= 2, 'no dead ends');
      assert.ok(distances(w, 0).d[n.id] < 1e5, 'every junction can be reached');
      for (const a of n.arms) { // from every way in, each road out is a different one of left, straight and right
        const o = ways(w, n.id, a.edge); assert.equal(Object.keys(o).length, n.arms.length - 1, `${w.seed} junction ${n.id}`);
        for (const [way, e] of Object.entries(o)) { const b = n.arms.find(x => x.edge === e), t = norm(b.bearing - a.bearing - 180); assert.equal(way, Math.abs(t) <= 33 ? 'straight' : t < 0 ? 'left' : 'right'); }
      }
    }
  }
});

test('signposts tell the truth', () => {
  for (const w of worlds) for (const n of w.nodes) for (const a of n.arms) if (a.to) {
    const far = distances(w, n.id); assert.equal(far.first[a.to.town], a.edge); assert.ok(w.nodes[a.to.town].town); assert.ok(Math.abs(a.to.miles - far.d[a.to.town]) <= 1);
  }
});

test('where one number goes two ways the sign says which way each of them sets off, and only there', () => {
  const heads = b => ['north', 'east', 'south', 'west'].reduce((a, k, i) => (Math.abs(norm(b - i * 90)) < Math.abs(norm(b - a.i * 90)) ? { k, i } : a), { k: 'north', i: 0 }).k; let two = 0, plain = 0;
  corners((w, n, a, out) => { for (const signs of [1, 2]) {
    const on = out.flatMap(o => w.edges[o.e].routes), o = ways(w, n.id, a.edge), list = signFor({ ...w, signs }, n, a), said = {};
    for (const s of list) {
      const { routes } = w.edges[o[s.way]], twice = routes.filter(num => on.filter(x => x === num).length > 1); assert.deepEqual([...s.routes].sort(), [...routes].sort());
      if (!twice.length) { plain++; assert.equal(s.head, ''); assert.equal(s.short, s.town || `Route ${routes[0]}`); continue; }
      const arm = n.arms.find(x => x.edge === o[s.way]), way = heads(arm.bearing); two++; assert.equal(s.head, ' ' + way[0].toUpperCase() + way.slice(1)); assert.ok(twice.includes(s.routes.at(-1)), 'and the word’s by a number that needs it'); if (!s.town) assert.equal(s.short, `Route ${twice[0]}${s.head}`);
      if (routes[0] === twice[0]) assert.match(leaving(w, { from: n.id, first: arm.edge }), new RegExp(`, heading ${way} on Route ${twice[0]}$`), 'as the note has it'); for (const num of twice) (said[num] ??= []).push(s.head);
    }
    for (const [num, all] of Object.entries(said)) assert.equal(new Set(all).size, all.length, `${w.seed} junction ${n.id}: two roads that are both ${num}${all[0]}`);
  } });
  assert.ok(two > 500 && plain > 5000, `${two} and ${plain}`);
});

test('all three stamps can be earned on every set trip', () => {
  assert.equal(MAPS.length, 6);
  assert.equal(sets.length, 30); for (const spec of sets) {
    const b = buildTrip(spec), t = driven(b.w, b.setup, b.par.path);
    assert.deepEqual(t.stamps, { time: true, nap: true, way: true }, b.id);
    assert.ok(b.par.calls >= 2, b.id + ' has something to decide'); assert.ok(b.par.secs > 45 && b.par.secs < 240, `${b.id} takes ${b.par.secs} s`);
    assert.ok(b.place && b.note && b.copy.circle.note, b.id); assert.notEqual(placeName(b.w, b.setup.to), null, b.id + ' ends somewhere with a name');
    if (spec.old) assert.equal(b.w.edges.filter(e => e.closed).length + b.w.edges.filter(e => e.unmapped).length >= 1, true, b.id + ' has changed since the map');
  }
});

const till = days('2026-12-29', 750).filter(d => d < NEWER), year = [...till, ...days(NEWER, 365)]; // every day so far, and a year of what's to come
test('all three stamps can be earned every day', () => {
  for (const key of year) { const b = trip(daySpec(key)), t = driven(b.w, b.setup, b.par.path); assert.deepEqual(t.stamps, { time: true, nap: true, way: true }, key); }
  for (const key of days(NEWER, 14)) { const b = trip(daySpec(key)); assert.deepEqual(buildTrip(daySpec(key)).setup, b.setup, 'the same for everybody'); }
});

test('a new errand every day for a week, and somebody else asleep in the back every day', () => {
  const all = days('2026-12-29', 365).map(daySpec), soon = (f, n) => all.filter((s, i) => all.slice(Math.max(0, i - n), i).some(x => x[f] === s[f])).map(s => s.id);
  assert.deepEqual(soon('circle', 7), []); assert.deepEqual(soon('note', 7), []); assert.deepEqual(soon('sleeper', 1), []);
  const often = f => Object.values(Object.groupBy(all, s => s[f])).map(l => l.length); assert.ok(often('sleeper').length === 4 && Math.max(...often('sleeper')) - Math.min(...often('sleeper')) <= 1, `each as often as the rest: ${often('sleeper')}`);
  assert.ok(often('circle').length >= 24 && Math.min(...often('circle')) >= 6 && Math.max(...often('circle')) <= 20, `and none of the errands is hardly ever asked, or always: ${often('circle')}`);
  assert.deepEqual(daySpec('2027-06-01'), daySpec('2027-06-01'));
});
test('nobody’s asked to anything at the wrong time of day, or in the wrong weather', () => {
  const hours = { cookout: [11, 21], christening: [9, 16], dance: [18, 24], supper: [17, 20], 'yard sale': [8, 16], 'bake sale': [8, 16], chickens: [6, 19], puppies: [8, 19], pie: [11, 19], party: [11, 19], canoe: [8, 17], piano: [8, 17], apples: [9, 19], kite: [10, 18], rooster: [5, 16], coffee: [7, 16], 'ball game': [12, 20], bingo: [13, 21], campfire: [18, 24], 'the movie': [19.5, 22], 'the fair': [19, 23], stars: [21, 24], 'night shift': [19.5, 24], bucket: [0, 24], reunion: [11, 21], dominoes: [11, 21], 'your hat': [8, 19], flowers: [8, 22], roses: [8, 21], slides: [19.5, 23] };
  const dry = ['cookout', 'yard sale', 'kite', 'ball game', 'campfire', 'stars', 'the fair', 'roses'], roads = [0, 1, 2].flatMap(level => any(level, 150)); let looks = new Set();
  const built = [...days('2026-12-29', 365).map(daySpec), ...[0, 1, 2].flatMap(level => any(level, 100))].map(trip); // as it's put once it's known where it ends
  for (const s of [...days('2026-12-29', 730).map(daySpec), ...roads, ...built]) {
    const [from, to] = hours[s.circle] ?? assert.fail(`when’s “${s.circle}”?`), at = s.due / 60; looks.add(s.look); assert.ok(at >= from && at < to, `${s.id}: ${s.circle} at ${at}`);
    assert.ok(s.look !== 'rain' || !dry.includes(s.circle), `${s.id}: ${s.circle} in the rain`); assert.ok(s.circle !== 'bucket' || s.look === 'rain', s.id + ': no rain'); assert.ok(!['stars', 'kite'].includes(s.circle) || s.look !== 'fog', s.id);
  }
  assert.equal(looks.size, 7);
});
test('nobody has a birthday at the cemetery, and the Ferris wheel’s where there’d be one', () => {
  let graves = 0; for (const b of [...days('2026-12-29', 365).map(daySpec), ...[0, 1, 2].flatMap(level => any(level, 100))].map(trip)) {
    const at = b.w.nodes[b.setup.to].town ? 'town' : b.w.marks.find(m => m.node === b.setup.to).kind, theirs = ['flowers', 'roses'].includes(b.circle); assert.equal(at === 'graves', theirs, `${b.id}: “${b.note}” ${b.place}`); graves += theirs; assert.equal(b.copy.circle.note, b.circle);
    if (b.circle === 'the fair') assert.ok(['town', 'ferris'].includes(at), `${b.id}: a Ferris wheel at ${b.place}`); if (b.circle === 'slides') assert.ok(!['town', 'ferris'].includes(at), b.id);
  }
  assert.ok(graves > 10, `${graves} to the cemetery`);
});
test('there’s news of every errand at the end of it, one way if you’re on time and another if you’re late', () => {
  const news = new Map(); for (const b of [...sets, ...days('2026-12-29', 365).map(daySpec), ...[0, 1, 2].flatMap(level => any(level, 100))].map(trip)) {
    const kind = sets.some(s => s.id === b.id) ? b.id : b.note; assert.equal(b.news?.length, 2, `${b.id}: “${b.note}”`); if (news.has(kind)) assert.deepEqual(b.news, news.get(kind), 'the news goes with the note'); else news.set(kind, b.news);
  }
  assert.equal(news.size, 60); const said = [...news.values()].flat(); assert.equal(new Set(said).size, 120, 'and no two are the same'); // the 24, the six drives home and the thirty errands the rest have between them
  for (const text of said) assert.ok(/^[A-Z].*[.?”]$/.test(text) && text.length < 60 && !/['"]/.test(text), text);
});
test('whatever’s on the note, the county and the hour are what they’ve always been', () => { // a day that's been driven, or a road that's been shared, is the same drive it was
  const was = days('2026-12-29', 365).filter(d => d < NEWER), what = s => [s.id, s.world, s.due, s.look, s.wear, s.nod, s.signs], print = x => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 10);
  const kept = [...was.map(daySpec), ...[0, 1, 2].flatMap(level => any(level, 100))].map(what), plain = kept.map(([id, { mix, ...world }, ...rest]) => [id, world, ...rest]); assert.equal(print(plain), 'ec94f4a95a');
  // The landmarks are mixed from a Monday on, and on roads with a long name. Nobody had either of those when it first went online, and what they did have is as it was.
  const mixed = kept.filter(k => 'mix' in k[1]), long = [0, 1, 2].flatMap(level => Array.from({ length: 20 }, (_, i) => randomSpec('longroad' + i, level))).map(what);
  assert.equal(new Date(MIXED + 'T12:00:00Z').getUTCDay(), 1); assert.deepEqual(mixed.map(k => k[0]), was.filter(d => d >= MIXED).map(d => 'day-' + d)); assert.ok(long.every(k => k[1].mix === true)); assert.equal(print(long), 'ab40d31612');
});
test('four days of the week are another kind of day about one week in three, and Monday’s always the easy one', () => {
  const kind = ({ line, look, wear, old, nod, mark, signs, want, world, gravel }) => ({ line, look, wear, old, nod, mark, signs, want, size: [world.cols, world.rows], gravel }), week = from => days(from, 371).filter((_, i) => i % 7 === 0).map(key => ({ key, ...kind(daySpec(key)) })); // the same day of 53 weeks
  const says = [[/^Signs at every junction\. Nice day/, 'clear', null, 53], [/^Raining/, 'rain', null, 36], [/^Fog/, 'fog', null, 17], [/^Early start/, 'morning', null, 53], [/their cup down/, 'clear', 'coffee', 36], [/tore a piece out/, 'clear', 'torn', 17], [/^An old map/, 'gold', null, 53], [/^After dark/, 'night', 'worn', 36], [/^Getting dark/, 'dusk', 'worn', 17], [/^You nodded off\. /, 'gold', null, 36], [/^You nodded off, and now it’s raining/, 'rain', null, 17]], seen = new Set();
  for (const [i, versions] of [1, 2, 1, 2, 1, 2, 2].entries()) {
    const all = week(days(NEWER, 7)[i]), lines = Object.groupBy(all, k => k.line); assert.equal(Object.keys(lines).length, versions, `${all[0].key}: ${Object.keys(lines)}`);
    for (const [line, those] of Object.entries(lines)) { const [re, look, wear, often] = says.find(([re]) => re.test(line)); seen.add(re); assert.ok(those.every(k => k.look === look && (k.wear ?? null) === wear), line); assert.ok(Math.abs(those.length - often) < 3, `${line} ${those.length} weeks of 53`); }
    // It's one in every three weeks, so there's never long to wait for it, and it's as hard a day as the other: as big a county, with as much to decide and as many signs.
    if (versions > 1) for (let k = 0; k < 48; k++) { const near = new Set(all.slice(k, k + 5).map(x => x.line)); assert.equal(near.size, 2, `five weeks from ${all[k].key}, and only one kind`); }
    const { line, look, wear, key, ...rest } = all[0]; for (const k of all) assert.deepEqual([k.old, k.nod, k.mark, k.signs, k.want, k.size, k.gravel], [rest.old, rest.nod, rest.mark, rest.signs, rest.want, rest.size, rest.gravel], k.key);
  }
  assert.equal(seen.size, says.length); assert.ok(daySpec(NEWER).mark && week(NEWER).every(k => k.mark && k.signs === 2 && k.look === 'clear'));
  const before = new Set(days('2026-12-29', 365).filter(d => d < NEWER).map(d => daySpec(d).line)); assert.equal(before.size, 7, 'and till then there’s one kind of each');
  for (const key of days(NEWER, 371).filter(d => /^(Fog|Somebody tore|Getting|.*raining)/.test(daySpec(d).line)).slice(0, 24)) { const b = trip(daySpec(key)); assert.equal(!!b.setup.fog, b.look === 'fog', key); assert.equal(!!b.copy.wear?.hole, b.wear === 'torn', key); assert.deepEqual(driven(b.w, b.setup, b.par.path).stamps, { time: true, nap: true, way: true }, key); }
});
test('you’re sent to all sorts of places, and there’s one of everything before there’s a second', () => {
  const all = days(MIXED, 364).map(daySpec).map(trip), went = Object.groupBy(all, b => (b.w.nodes[b.setup.to].town ? 'town' : b.w.marks.find(m => m.node === b.setup.to && !m.fresh).kind)), often = Object.fromEntries(Object.entries(went).map(([k, l]) => [k, l.length]));
  for (const k of Object.keys(KINDS)) if (k !== 'light') assert.ok(often[k] >= 4 && often[k] <= (k === 'barn' ? 55 : 30), `${k}: ${JSON.stringify(often)}`); // the barn's a bit likelier, and the lighthouse is by its lake
  const again = all.filter((b, i) => i && b.place === all[i - 1].place).length; assert.ok(again < 22, `${again} days in a year sent you where the day before had`);
  for (const { id, w } of all) { const at = w.marks.filter(m => m.node !== undefined).map(m => m.kind); assert.equal(new Set(at).size, at.length, `${id}: ${at}`); }
});
test('every county from then on has a mix of its own: three or four kinds of landmark aren’t there, and there are more of the others', () => {
  const all = Object.values(KINDS).reduce((t, k) => t + k.max, 0), kinds = Object.keys(KINDS), out = {}, four = new Set();
  for (let i = 0; i < 600; i++) {
    const n = ownMix('any' + i), none = kinds.filter(k => !n[k]), more = kinds.filter(k => n[k] > KINDS[k].max); assert.deepEqual(n, ownMix('any' + i)); assert.ok(none.length === 3 || none.length === 4, `${none}`); assert.ok(!none.includes('light') && n.light === 1, 'the lighthouse comes with the lake');
    assert.equal(kinds.reduce((t, k) => t + n[k], 0), all, 'as many to go round as ever'); assert.ok(more.length > 0 && kinds.every(k => n[k] <= 4 && (!n[k] || n[k] >= KINDS[k].max))); for (const k of none) out[k] = (out[k] ?? 0) + 1; for (const k of kinds) if (n[k] === 4) four.add(k);
  }
  assert.ok(kinds.every(k => k === 'light' || (out[k] > 90 && out[k] < 190)), `any of them can be the one that’s missing: ${JSON.stringify(out)}`); assert.equal(four.size, kinds.length - 1, 'and any of them can be the one there are four of');
  // And that's how the counties come out, with as much in them to steer by.
  const count = ({ w }) => Object.groupBy(w.marks, m => m.kind), own = days(NEWER, 365).map(daySpec).map(trip), was = days(NEWER, 60).map(daySpec).map(s => ({ w: makeWorld({ ...s.world, mix: true }) })), each = l => l.reduce((t, b) => t + b.w.marks.length, 0) / l.length; assert.ok(Math.abs(each(own) - each(was)) < 1, `${each(own)} landmarks in a county, and ${each(was)}`);
  for (const b of own) { const n = count(b), has = ownMix(b.w.seed); assert.equal(b.w.spec.mix, 'own'); assert.ok(kinds.filter(k => k !== 'light' && !n[k]).length >= 3, b.id); for (const k in n) assert.ok(n[k].length <= has[k], `${b.id}: ${n[k].length} of ${k}`); }
  assert.ok(own.filter(b => Object.values(count(b)).some(l => l.length === 4)).length > 250, 'most have four of something'); assert.ok(own.every((b, i) => !i || Object.keys(count(b)).sort().join() !== Object.keys(count(own[i - 1])).sort().join()), 'and none’s like the day before');
  // Nothing anybody has already is any different: the maps in the glovebox, the days till then, and the roads people have shared.
  assert.ok(sets.every(s => !s.world.mix)); assert.ok(till.every(d => daySpec(d).world.mix === (d >= MIXED ? true : undefined))); assert.deepEqual(['sixsix', 'eightlet', 'elevenlette', 'twelveletter'].flatMap(seed => [0, 1, 2].map(level => randomSpec(seed, level).world.mix)), [undefined, undefined, undefined, true, true, true, true, true, true, 'own', 'own', 'own']);
});
test('on a new Good luck road the note says how to find the place, and there’s one place on the map it could mean', () => {
  const all = fresh(2, 300).map(trip), told = all.filter(b => b.where); assert.ok(told.length > all.length * 0.94, `${told.length} of ${all.length}`); let two = 0;
  for (const b of told) {
    const { w, setup } = b, at = `${b.id}: ${b.where}`, { parts, places } = reads(w, b.where), names = w.towns.map(n => w.nodes[n]).filter(n => new RegExp(`road from ${n.town.name}(?! \\p{Lu})`, 'u').test(b.where)), home = w.nodes[setup.to]; two += parts.length === 2;
    assert.deepEqual(places, [setup.to], at); assert.ok(parts.length < 4 && b.where.length < 115, at); assert.equal(b.where.startsWith('the town where '), !!home.town, at); assert.ok(!home.town || !b.where.includes(home.town.name), at + ', and that’s it by name');
    assert.ok(b.nod || !names.some(n => n.id === setup.from), at + ', where they are already'); assert.ok(b.copy.circle && b.copy.circles[0][0] === b.copy.circle, 'it can still be circled');
    // Nothing it goes by is where the map's been torn, drowned or rubbed away.
    const { hole, coffee, worn } = b.copy.wear ?? {}, clear = (x, y, room) => (hole?.pts ?? []).every(([a, c]) => Math.hypot(x - a, y - c) > room) && (!coffee || Math.hypot(x - spilt(coffee[0])[0], y - spilt(coffee[0])[1]) > 0.5 + room) && (!worn || Math.abs(y - (w.H + 0.63) / 2) > 0.3 + room / 3);
    for (const n of names) assert.ok(clear(n.x, n.y, 0.9), `${at}, and there’s no reading ${n.town.name}`); assert.ok(clear(home.x, home.y, 0) || worn, at + ', and it’s in the hole');
    const kind = b.where.match(/there’s an? (.+) on the corner/)?.[1], m = kind && w.marks.find(m => m.node === setup.to && !m.fresh && KINDS[m.kind].name === kind); if (m) assert.ok(clear(m.mx, m.my, 0.25), `${at}, and there’s no seeing it`);
  }
  assert.ok(two > told.length / 2, 'most take two things to go by, and the rest one or three');
  // Once in a few thousand it takes three towns. And a town with a road that only goes round and back into it isn't where the road from there comes in.
  for (const [seed, where] of [['reviewer0370', 'where the roads from Fennel, Burdock and Lantern meet'], ['reviewer0076', 'the town where the road from Marigold comes in']]) { const b = trip(randomSpec(seed, 2)); assert.equal(b.where, where); assert.deepEqual(reads(b.w, where).places, [b.setup.to], where); }
  const other = [...sets, ...days(NEWER, 60).map(daySpec), ...any(2, 60), ...Array.from({ length: 30 }, (_, i) => randomSpec('longroad' + i, 2)), ...fresh(0, 30), ...fresh(1, 30)].map(trip); assert.ok(other.every(b => b.where === null), 'everywhere else it’s circled, on the roads people have shared already too');
});
const spilt = ({ x, y, r, a }) => [x + Math.cos(a) * r * 0.86 - Math.sin(a) * 0.1, y + 0.96 * (Math.sin(a) * r * 0.86 + Math.cos(a) * 0.1)]; // where the coffee went, and not only the ring
test('having the place circled costs the never lost stamp, and nothing else', () => {
  const b = trip(fresh(2, 1)[0]), t = new Trip(b.w, b.setup), was = t.stamps; assert.ok(b.where); t.circled = true; assert.deepEqual([was.way, t.stamps], [true, { ...was, way: false }]); assert.equal(t.clock, b.setup.start);
});
test('no trip’s much shorter than its day asks for, or straight on all the way', () => {
  for (const b of [...days('2026-12-29', 365).map(daySpec), ...[0, 1, 2].flatMap(level => Array.from({ length: 100 }, (_, i) => randomSpec('longroad' + i, level)))].map(trip)) assert.ok(b.par.calls >= b.want.calls - 1 && b.par.turns >= 2, `${b.id}: ${b.par.calls} junctions of ${b.want.calls}, ${b.par.turns} turns`);
  // A road that's been shared doesn't move to another county for it: a short trip will do. (In this one, all there was could be done with one word.)
  assert.deepEqual([0, 1, 2].flatMap(level => any(level, 100)).map(trip).filter(b => b.w.seed.includes('~')).map(b => b.id), ['any-0-road81']);
});
test('and on any road', () => {
  for (let level = 0; level < LEVELS.length; level++) for (let i = 0; i < 12; i++) { const b = buildTrip(randomSpec('t' + i, level)); assert.deepEqual(driven(b.w, b.setup, b.par.path).stamps, { time: true, nap: true, way: true }, `${level} ${i}`); }
});

test('the note says where you are, or it’s circled', () => {
  let circled = 0;
  for (const spec of [...sets, ...days('2026-12-29', 365).map(daySpec), ...any(0, 100), ...any(1, 100), ...any(2, 100)]) {
    const b = trip(spec), { w, setup } = b; if (b.nod) { assert.deepEqual([b.leaving, b.copy.start], [null, null], b.id); continue; }
    assert.ok(w.nodes[setup.from].town || !w.marks.some(k => k.node === setup.from && (k.gone || k.fresh)), b.id + ': what the note goes by is there, and on the map');
    // Everywhere on the paper that somebody could think it means: what's been taken down is still on there, and what's gone up isn't.
    const paper = { ...w, marks: w.marks.filter(k => !k.fresh).map(k => ({ ...k, gone: false })) }, fit = w.nodes.flatMap(n => n.arms.filter(a => !w.edges[a.edge].unmapped && leaving(paper, { from: n.id, first: a.edge }) === b.leaving));
    assert.ok(fit.length > 0 && !/crossroads/.test(b.leaving), `${b.id}: ${b.leaving}`); assert.equal(!!b.copy.start, !!b.mark || fit.length > 1, `${b.id}: ${b.leaving} fits ${fit.length} places`); if (b.copy.start && !b.mark) { circled++; assert.ok(!w.spec.mix, b.id + ': with the landmarks mixed there’s one of each on a corner, so a note about one is enough'); }
    if (b.copy.start) assert.deepEqual([b.copy.start.x, b.copy.start.y], [w.nodes[setup.from].x, w.nodes[setup.from].y]);
  }
  assert.ok(circled > 3 && circled < 20, `${circled} circled because the note could mean two places`); // it's down to the couple of hundred roads here that aren't mixed, with two barns or two churches on corners
});

test('no other county has the name of one in the glovebox', () => {
  const names = MAPS.map(m => m.title); for (const s of sets) assert.ok(names.includes(trip(s).copy.title), s.id);
  for (const s of [...days('2026-12-29', 365).map(daySpec), ...any(0, 100), ...any(1, 100), ...any(2, 100)]) { const { w, copy } = trip(s); assert.ok(!names.includes(copy.title), `${s.id} is ${copy.title}`); if (!s.sheet) assert.ok(w.towns.some(n => w.nodes[n].town.name + ' County' === copy.title), s.id); }
});
test('and two days don’t have the same name in the same six weeks', () => {
  const all = days(MIXED, 730).map(key => daySpec(key).sheet); assert.ok(all.every(name => / County$/.test(name) && !MAPS.some(m => m.title === name))); assert.deepEqual(all.filter((name, i) => all.slice(Math.max(0, i - 40), i).includes(name)), []); assert.ok(new Set(all).size > 100);
  const first = days('2026-12-29', 60).map(daySpec), called = first.map(s => trip(s).copy.title); assert.deepEqual(called.filter((name, i) => first[i].sheet && called.slice(Math.max(0, i - 7), i).includes(name)), [], 'nor either side of the Monday it starts'); assert.deepEqual(first.filter(s => !s.sheet).map(s => s.id), days('2026-12-29', 60).filter(d => d < MIXED).map(d => 'day-' + d), 'and before that they’re named after a town, as they were');
});

// ---- The card at the end ----
// Drives `path` the way anybody could, with the buttons: the right word when the driver asks, and Easy on gravel and from a little before the tracks if it's `gently`.
const drive = (b, path, gently, wait = 0) => { // `wait` is how many seconds they leave the driver at the line first
  const t = new Trip(b.w, b.setup); t.go();
  for (let k = 0; k < 30 * 600 && t.state !== 'arrived'; k++) {
    if (t.asked && !t.call && t.waited >= wait) { const o = t.ways(); t.say(Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1])); }
    const at = t.dir > 0 ? t.s : t.e.len - t.s; if (gently) t.setPace(t.e.cls === 'gravel' || t.e.crossings.some(c => c.kind === 'rail' && (t.dir > 0 ? c.s - at : at - c.s) > -0.02 && Math.abs(c.s - at) * 135 < 28) ? 'easy' : 'cruise');
    t.tick(1 / 30); t.take();
  }
  assert.equal(t.state, 'arrived', b.id); assert.deepEqual(t.roads, path, b.id); return t;
};
test('what the card says about the short way is what happens if you drive it', () => {
  const said = {}, minutes = t => Math.floor(t.clock) - t.start;
  for (const b of [...sets, ...days('2026-12-29', 60).map(daySpec), ...any(1, 20), ...any(2, 20)].map(trip)) {
    const who = BACK[b.sleeper].who, good = drive(b, b.par.path), line = verdict(b.par, good, who); assert.equal(good.woke, 0, b.id); assert.equal(minutes(good), Math.floor(b.par.minutes), b.id + ': the minutes on the card are the minutes on the dash');
    if (!b.par.shortcut) { assert.equal(line, null, b.id); continue; }
    const path = b.par.quick.path, soft = drive(b, path, true), hard = drive(b, path), saved = b.par.minutes - (soft.clock - soft.start), what = `${b.id}: ${line} (${saved.toFixed(1)} minutes saved, woke ${soft.woke})`;
    const n = +(line?.match(/There’s a way (\d+) minutes? quicker/)?.[1] ?? 0); if (n) assert.ok(n === minutes(good) - minutes(soft) && saved > 0.9 && !soft.woke, what);
    if (n) assert.equal(/same corner twice/.test(line), soft.repeat, what); if (/if you go easy/.test(line)) { assert.equal(/on the gravel/.test(line), path.some(e => b.w.edges[e].cls === 'gravel'), what); assert.equal(/over the tracks/.test(line), soft.tracks > 0, what); }
    if (/about the same/.test(line)) assert.ok(Math.abs(saved) < 1.1 && !soft.woke, what); if (/no quicker/.test(line)) assert.ok(saved < -0.9 && !soft.woke, what); if (/Even taken gently/.test(line)) assert.ok(soft.woke > 0, what);
    assert.match(verdict(b.par, soft, who), soft.woke ? /^That was the short way/ : minutes(soft) < minutes(good) ? /^You took the short way, and gently enough. It was quicker, too.$/ : /^You took the short way, and gently enough.$/, what);
    assert.match(verdict(b.par, hard, who), hard.woke ? /^That was the short way/ : /^You took the short way, and gently enough/, what);
    const kind = line?.replace(/\d+ minutes?/, 'N minutes').replace(who, 'them'); said[kind] = (said[kind] ?? 0) + 1;
  }
  for (const k of [/if you go easy on the gravel/, /over the tracks/, /no quicker/, /about the same/, /same corner twice/]) assert.ok(Object.keys(said).some(s => k.test(s)), `${k} never comes up: ${JSON.stringify(said)}`);
});
test('the good way is the best there is: no other gets there sooner with nobody woken', () => {
  let tried = 0; const missed = [];
  for (const b of [...sets, ...days('2026-12-29', 60).map(daySpec), ...['2027-07-11', '2027-10-14', '2027-11-05'].map(daySpec), ...any(1, 15), ...any(2, 15)].map(trip)) { // the odd three are days it used to be minutes out on
    const { w, setup, par: { minutes } } = b, mins = e => e.len * 60 / (SPEED[e.cls] / MPH), { d } = distances(w, setup.to, mins);
    const on = (n, path, been, t) => { // every way that isn't already longer than the good one, taken at the limit and never slowing down
      if (n === setup.to) { const it = driven(w, setup, path); tried++; if (it.stamps.nap && it.stamps.way && it.low > 18 && it.clock - it.start < minutes - 0.01) missed.push(`${b.id}: ${path} is ${(minutes - it.clock + it.start).toFixed(1)} minutes quicker`); return; }
      for (const { edge } of w.nodes[n].arms) { const e = w.edges[edge], o = other(e, n); if (!e.closed && !e.unmapped && !path.includes(edge) && !been.includes(o) && t + mins(e) + d[o] < minutes) on(o, [...path, edge], [...been, o], t + mins(e)); }
    };
    const e = w.edges[setup.first], n = other(e, setup.from); on(n, [e.id], b.nod ? [n] : [n, setup.from], mins(e) * (1 - setup.behind / e.len));
  }
  assert.deepEqual(missed, []); assert.ok(tried > 300, `${tried} ways driven`);
});
test('and it never says you did worse than you did', () => {
  const gently = { minutes: 20.2, woke: 0, repeat: false, gravel: true, tracks: false }, par = { path: [1, 2, 3], minutes: 24.9, shortcut: true, quick: { path: [1, 4], gently } }, did = (roads, mins, woke = 0) => ({ roads, start: 600, clock: 600 + mins, woke }), say = (t, over = {}, g = {}) => verdict({ ...par, ...over, quick: { ...par.quick, gently: { ...gently, ...g } } }, t, 'the baby');
  assert.equal(say(did([1, 2, 3], 24.9)), 'There’s a way 4 minutes quicker, if you go easy on the gravel.'); assert.equal(say(did([1, 2, 3], 24.9), {}, { tracks: true, minutes: 23.8 }), 'There’s a way 1 minute quicker, if you go easy on the gravel and over the tracks.'); assert.equal(say(did([1, 5, 3], 31), {}, { gravel: false, tracks: true }), 'There’s a way 4 minutes quicker, if you go easy over the tracks.');
  assert.equal(say(did([1, 4], 20.2)), 'You took the short way, and gently enough. It was quicker, too.'); assert.equal(say(did([1, 4], 26)), 'You took the short way, and gently enough.'); assert.equal(say(did([1, 4], 17, 1)), 'That was the short way. Easy on the gravel, and the baby would’ve slept.'); assert.equal(say(did([1, 4], 17, 1), {}, { woke: 1 }), 'That was the short way. The baby noticed.');
  for (const by of ['honk', 'turn', 'ask', 'still']) { const was = { ...did([1, 4], 20.2, 1), woken: [by] }; assert.equal(say(was), 'You took the short way. It was quicker, too.', 'it wasn’t the road that woke them'); assert.equal(say({ ...was, roads: [1, 5, 3] }), 'Yours was quicker.'); assert.match(say({ ...was, woke: 2, woken: [by, 'gravel'] }), /^That was the short way/); }
  assert.equal(say(did([1, 5, 3], 23.9)), 'Yours was quicker.'); assert.equal(say(did([1, 5, 3], 23.9, 2)), 'Yours was quicker. The baby noticed.'); assert.equal(say(did([1, 5, 3], 23.9), { shortcut: false }), 'Yours was quicker.');
  assert.equal(say(did([1, 5, 3], 30), {}, { repeat: true }), 'There’s a way 4 minutes quicker, but it goes past the same corner twice.'); assert.equal(say(did([1, 5, 3], 30), {}, { minutes: 25.2 }), 'The short way’s rough. Taken gently, it’s about the same.'); assert.equal(say(did([1, 5, 3], 30), {}, { minutes: 28 }), 'The short way’s rough. Taken gently, it’s no quicker.'); assert.equal(say(did([1, 5, 3], 30), {}, { woke: 1 }), 'The short way’s rough. Even taken gently, it wakes the baby.');
  assert.equal(say(did([1, 2, 3], 24.95), { shortcut: false }), null); assert.equal(say(did([1, 2, 3], 24.2)), 'There’s a way 4 minutes quicker, if you go easy on the gravel.', 'the good way is never quicker than itself');
  assert.equal(say({ ...did([1, 5, 3], 19), eased: 12 }), 'There’s a way 4 minutes quicker, if you go easy on the gravel.', 'a longer way’s no quicker for the clock having been slow at Easy');
});

// What goes past between setting off and the first junction: the landmarks that are on the map and still there, the bridges, the tracks and the towns.
const ahead = ({ w, setup }) => {
  const out = [], t = new Trip(w, setup), there = k => !k.gone && !k.fresh;
  for (let e = t.e, dir = t.dir, at = t.s, n = t.node; ;) {
    const on = s => (dir > 0 ? s : e.len - s) > at; out.push(...w.marks.filter(k => k.edge === e.id && there(k) && on(k.s)).map(k => k.kind), ...e.crossings.filter(c => on(c.s)).map(c => c.kind), ...w.marks.filter(k => k.node === n && there(k)).map(k => k.kind)); if (w.nodes[n].town) out.push(w.nodes[n].town.name);
    if (w.nodes[n].arms.length > 2) return out; e = w.edges[w.nodes[n].arms.find(a => a.edge !== e.id).edge]; dir = e.a === n ? 1 : -1; at = 0; n = other(e, n);
  }
};
test('when you’ve nodded off you wake with something to go by still to come', () => {
  for (const b of [...sets, ...year.map(daySpec), ...any(2, 200), ...fresh(2, 200)].filter(s => s.nod).map(trip)) {
    const t = new Trip(b.w, b.setup), first = b.w.edges[b.setup.first]; assert.ok(ahead(b).length > 0, `${b.id}: nothing before the first junction`); assert.ok(Math.abs(t.s / first.len - 0.3) < 1e-9 && t.nodes.length === 0, b.id);
    if (b.id.startsWith('day') || b.id.startsWith('any')) continue; t.go(); until(t, t => t.asked); assert.ok(t.t > 5, `${b.id}: asked after ${t.t.toFixed(1)} s`);
  }
  assert.equal(new Trip(worlds[0], { from: 14, first: 13, to: 1, behind: 0.6 }).nodes.length, 1, 'it’s sleeping through a corner that lets you off it, and not how far on you are');
});

// ---- Old maps ----
const old = [...sets, ...days('2026-12-29', 365).map(daySpec), ...any(2, 200)].filter(s => s.old).map(trip);
test('a road that’s shut can’t be driven into, whichever way you come at it', () => {
  let none = 0, bends = 0;
  for (const { id, w, setup } of old) {
    const shut = w.edges.filter(e => e.closed), ends = shut.flatMap(e => [e.a, e.b]), junctions = ends.filter(n => w.nodes[n].arms.length > 2); if (!shut.length) none++; if (shut.length > 1) bends++;
    assert.ok(!shut.some(e => e.id === setup.first) && !ends.some(n => w.nodes[n].arms.length === 2 && (n === setup.from || n === setup.to)), id + ': not the road you’re on, nor the one place you’re going');
    for (const n of new Set(ends)) for (const a of w.nodes[n].arms) {
      const e = w.edges[a.edge]; if (e.closed) continue; const from = other(e, n);
      for (const way of ['left', 'straight', 'right', null]) { const t = new Trip(w, { from, first: e.id, to: -1 }); t.s = e.len - 0.02; t.call = way; const next = t.next(); assert.ok(next === null || !w.edges[next].closed, `${id}: ${way} at ${n}`); assert.ok(t.ready, `${id}: a barrier at a bend, where nobody asks`); }
    }
    // There's a barrier at each end of it, by the junction, and none in between.
    const barriers = [...dress(w).grid.values()].flat().filter(it => it.m === mesh('closed')); assert.equal(barriers.length, junctions.length, id);
    for (const b of barriers) assert.ok(junctions.some(n => Math.hypot(w.nodes[n].x * 135 - b.x, w.nodes[n].y * 135 - b.y) < 20), id);
  }
  assert.ok(old.length > 130 && bends > 10, `${old.length} old maps, ${bends} with a bend in the road that’s shut`); assert.equal(none, 0, 'they all have something shut');
});
test('a map in the glovebox is the same map on all four of its trips and the drive home, and so is the county it’s of', () => {
  for (const m of MAPS) {
    const four = [...m.trips.map((_, i) => tripSpec(m.id, i)), homeSpec(m.id)].map(buildTrip), ids = list => list.map(x => x.id), now = ({ w }) => ({ printed: [w.edges.filter(e => !e.unmapped).map(e => [e.id, e.cls]), w.marks.filter(k => !k.fresh).map(k => [k.id, k.kind])], shut: ids(w.edges.filter(e => e.closed)), built: ids(w.edges.filter(e => e.unmapped)), gone: ids(w.marks.filter(k => k.gone)), fresh: ids(w.marks.filter(k => k.fresh)) });
    for (const b of four) { assert.deepEqual(now(b), now(four[0]), b.id); for (const k of b.w.marks) if (k.gone || k.fresh) assert.ok(k.node !== b.setup.from && k.node !== b.setup.to, `${b.id}: the ${k.kind} is where you start or finish`); }
    if (m.all.old) { const { shut, built, gone, fresh } = now(four[0]); assert.deepEqual([shut.length, built.length, gone.length, fresh.length], [2, 1, 2, 2], 'roads have closed since, they’ve built one, and things have come and gone'); }
  }
});
test('somebody who reads an old map right, and is told the way’s shut, can still have all three stamps', () => {
  let met = 0;
  for (const b of old) {
    const p = surprised(b.w, b.setup), t = new Trip(b.w, b.setup), shut = new Set(p.met); let k = 0, told = 0; t.go(); met += shut.size > 0; // `met` are the barriers they'll come to
    for (; k < 30 * 900 && t.state !== 'arrived'; k++) {
      if (t.ready && t.asked && !t.call && t.node !== t.to) { const o = t.ways(), way = e => Object.keys(o).find(x => o[x] === e), wrong = [...shut].find(way); if (wrong !== undefined) { t.say(way(wrong)); told++; shut.delete(wrong); } else t.say(way(p.path[p.path.indexOf(t.e.id) + 1])); }
      t.tick(1 / 30);
    }
    assert.equal(t.take().filter(e => e.type === 'closed').length, told); assert.equal(told, p.met.length, b.id);
    assert.deepEqual(t.stamps, { time: true, nap: true, way: true }, `${b.id}: ${(t.clock - t.due).toFixed(1)} minutes late`); assert.ok(t.due - t.clock >= 1.5, `${b.id}: ${(t.due - t.clock).toFixed(1)} minutes to think in`);
  }
  assert.ok(met > old.length * 0.7, `${met} of ${old.length} come to a barrier`);
});

test('once they’re there, an old map’s put right with what had changed along the way they went, and nothing else’s given away', () => {
  // `path` is the roads they took, and what they came to is worked out from that and not from where the wheels went.
  const drove = (b, path) => { let n = b.setup.from; const went = []; for (const id of path) { const e = b.w.edges[id]; went.push(...(e.a === n ? e.pts : [...e.pts].reverse()).map(p => [...p])); n = other(e, n); } return went; }, count = { shut: 0, built: 0, gone: 0, fresh: 0, none: 0, kept: 0, short: 0 };
  for (const b of old) for (const path of [b.par.path, surprised(b.w, b.setup).path, b.par.path.slice(0, 1)]) {
    const { w } = b, came = []; let n = b.setup.from; for (const id of path) came.push(n = other(w.edges[id], n)); const got = sinceThen(w, drove(b, path)), ids = l => (l ?? []).map(m => m.id).sort((a, b) => a - b), saw = m => (m.node === undefined ? path.includes(m.edge) : came.includes(m.node));
    assert.deepEqual(ids(got?.gone), ids(w.marks.filter(m => m.gone && saw(m))), `${b.id}: gone`); assert.deepEqual(ids(got?.fresh), ids(w.marks.filter(m => m.fresh && saw(m))), `${b.id}: new`);
    const road = w.edges.find(e => e.unmapped && (came.includes(e.a) || came.includes(e.b))); assert.equal(got?.built ?? null, road?.pts ?? null, `${b.id}: the new road`);
    const shut = w.edges.filter(e => e.closed), barred = shut.some(e => [e.a, e.b].some(n => came.includes(n) && w.nodes[n].arms.length > 2)); assert.equal(!!got?.shut.length, barred, `${b.id}: the road that’s shut`); // there's a barrier at the junction
    for (const [x, y] of got?.shut ?? []) assert.ok(shut.some(e => e.pts.some((p, i) => i && Math.abs(Math.hypot(p[0] - x, p[1] - y) + Math.hypot(e.pts[i - 1][0] - x, e.pts[i - 1][1] - y) - Math.hypot(p[0] - e.pts[i - 1][0], p[1] - e.pts[i - 1][1])) < 0.01)), `${b.id}: the cross isn’t on it`);
    if (!got) { count.none++; continue; } const said = inWords(w, got); assert.ok(said.length <= 88, said); if (/landmark/.test(said)) count.short++; else for (const m of [...got.gone, ...got.fresh]) assert.ok(said.includes(KINDS[m.kind].name.replace(/y$/, '')), said); assert.match(said, /^Since 1958: [^.]+\.$/);
    count.shut += got.shut.length; count.built += !!got.built; count.gone += got.gone.length; count.fresh += got.fresh.length; count.kept += w.marks.filter(m => (m.gone || m.fresh) && !saw(m)).length;
  }
  for (const [k, n] of Object.entries(count)) assert.ok(n > 20, `${k}: ${n}`);
  const said = [...[0, 1, 2, 3].map(i => tripSpec('pickett', i)), homeSpec('pickett')].map(trip).map(b => { const s = sinceThen(b.w, drove(b, b.par.path)); return s && inWords(b.w, s); });
  assert.deepEqual(said, ['Since 1958: one road shut, one built, the radio mast’s gone, and there’s a giant cow.', 'Since 1958: one road shut, one built, the radio mast’s gone, and there’s a giant cow.', 'Since 1958: one road shut.', null, 'Since 1958: one road shut, the radio mast’s gone, and there’s a giant cow.']);
  const w = { marks: [{ kind: 'church' }, { kind: 'church' }, { kind: 'diner' }, { kind: 'graves' }] }, say = (shut, built, gone, fresh) => inWords(w, { shut, built, gone: gone.map(kind => ({ kind })), fresh: fresh.map(kind => ({ kind })) });
  assert.equal(say([1], [1], [], []), 'Since 1958: one road shut and one built.'); assert.equal(say([], [1], ['church'], []), 'Since 1958: one road built, and a church’s gone.'); assert.equal(say([1, 1], null, ['church', 'church'], ['orchard', 'silo']), 'Since 1958: two roads shut, two landmarks gone, and two new.'); assert.equal(say([], null, ['graves', 'diner'], []), 'Since 1958: the cemetery and the diner are gone.'); assert.equal(say([], null, ['church', 'church'], ['orchard']), 'Since 1958: two churches are gone, and there’s an orchard.');
});

// ---- A train, now and then ----
// One drive of `b` the good way at `pace`. `meddle` is told when one's just set off. It's how near the car ever was to the middle of the tracks while there was a train in the road, and what there was to see.
const freight = (b, pace, meddle = () => {}) => {
  const t = new Trip(b.w, b.setup), rails = new Rails(b.w, b.id), { path } = b.par, out = { where: null, near: Infinity, rang: 0 }; t.go(); t.setPace(pace);
  for (let k = 0; k < 30 * 400 && t.state !== 'arrived'; k++) {
    if (t.ready && !t.call && t.node !== t.to) { const o = t.ways(), next = path[path.indexOf(t.e.id) + 1]; t.say(Object.keys(o).find(x => o[x] === next) ?? 'straight'); }
    t.tick(1 / 30); if (t.take().some(e => e.type === 'rail')) rails.passed(t); const was = JSON.stringify([t.clock, t.nap, t.v, t.s]), where = rails.tick(1 / 30, t); assert.equal(JSON.stringify([t.clock, t.nap, t.v, t.s]), was, 'the trip doesn’t know');
    if (where) { assert.equal(out.where, null, `${b.id}: another one`); out.where = where; meddle(t, where); } const { train } = rails; if (!train) { assert.equal(rails.shut, null); if (out.where) break; continue; }
    out.cars = train.cars.length; if (rails.shut !== null) out.rang++; const c = b.w.edges[train.edge].crossings.find(c => c.kind === 'rail'); if (!(train.nose > -7 && train.tail < 7)) continue; assert.equal(rails.shut, train.edge, 'the lights are on while it’s in the road');
    const p = t.spot(0); out.near = Math.min(out.near, Math.hypot(p[0] - c.x, p[1] - c.y) * 135);
  }
  return out;
};
test('now and then a train goes over just ahead of them or just behind, and whatever they do it’s never in their way', () => {
  const trips = [...sets, ...days('2026-12-29', 90).map(daySpec), ...any(1, 50), ...any(2, 50)].map(trip), n = { ahead: 0, behind: 0, none: 0 }; let nearest = Infinity;
  for (const b of trips) {
    const easy = freight(b, 'easy'), cruise = freight(b, 'cruise'); n[cruise.where ?? 'none']++; assert.equal(!!easy.where, !!cruise.where, `${b.id}: it’s the same train, however fast they’re going`); if (!cruise.where) continue; assert.equal(easy.cars, cruise.cars);
    // Flat out all the way; flat out the moment it's seen; pulled over; turned round there and then, and back again.
    const all = [easy, cruise, freight(b, 'step'), freight(b, 'easy', t => t.setPace('step')), freight(b, 'cruise', t => t.setPace('step')), freight(b, 'cruise', t => t.pullOver()), freight(b, 'step', t => { t.uturn(); }), freight(b, 'easy', t => { t.uturn(); t.setPace('step'); })];
    for (const [i, one] of all.entries()) { assert.ok(one.near > 13, `${b.id}, ${i}: ${one.near.toFixed(1)} m from it`); assert.ok(one.rang > 30, `${b.id}: the lights`); nearest = Math.min(nearest, one.near); }
    // It's near enough to see: a boxcar 100 m off is a twelfth of the way across a phone, and there's some of it left to see through the fog or the dark.
    const ahead = cruise.where === 'ahead'; assert.ok(cruise.near < (ahead ? 100 : 110), `${b.id}: ${cruise.near.toFixed(0)} m off`); if (ahead) assert.ok(eye(b.w, b.look).hazeAt(cruise.near) < 0.94, `${b.id}: ${cruise.near.toFixed(0)} m off, and lost in the ${b.look}`);
  }
  assert.ok(n.ahead > 25 && n.behind > 15 && n.none > n.ahead + n.behind, JSON.stringify(n)); assert.ok(nearest < 40, 'and it isn’t miles away either');
});
test('everybody has the same train on the same trip, and most trips have none', () => {
  for (const id of ['barlow-1', 'day-2027-01-12', 'any-1-road3']) assert.deepEqual(due(id), due(id)); const all = days('2026-12-29', 365).map(d => due('day-' + d)), some = all.filter(Boolean); assert.ok(some.length > 140 && some.length < 225, `${some.length} of a year’s`);
  for (const { cars } of some) { assert.equal(cars[0][0], 'engine'); assert.equal(cars.at(-1)[0], 'caboose'); assert.ok(cars.length === 4 || cars.length === 5); } assert.ok(new Set(some.map(t => JSON.stringify(t))).size > 60, 'and they’re not all alike');
  const w = trip(tripSpec('barlow', 0)).w, r = new Rails(w, 'barlow-1'), b = trip(tripSpec('barlow', 0)), t = new Trip(w, b.setup); assert.equal(r.tick(1 / 30, t), null, 'nothing’s coming till they’ve set off');
});

// ---- One trip at a time ----
const start = (over = {}) => { const b = buildTrip(tripSpec('barlow', 0)), t = new Trip(b.w, { ...b.setup, ...over }); t.go(); return { b, t }; };
const until = (t, ok, secs = 120) => { const seen = []; for (let i = 0; i < secs * 30 && !ok(t, seen); i++) { t.tick(1 / 30); seen.push(...t.take()); } assert.ok(ok(t, seen), 'it never happened'); return seen; };
const follow = (b, t) => { const p = b.par.path, o = t.ways(), i = p.indexOf(t.e.id); return Object.keys(o).find(k => o[k] === p[i + 1]); };

// ---- Fog ----
test('in fog, and only in fog, the driver takes it slower, and asks when the junction’s nearly in sight', () => {
  const w = worlds[0], fastest = (cls, fog, pace) => { const e = w.edges.find(e => e.cls === cls && e.len > 1.4 && w.nodes[e.b].arms.length > 2 && !w.nodes[e.a].town && !w.nodes[e.b].town), t = new Trip(w, { from: e.a, first: e.id, to: -1, fog }); let v = 0; t.setPace(pace); t.go(); until(t, t => { v = Math.max(v, t.v); return t.asked; }); return { v, asked: t.left }; };
  for (const cls of Object.keys(SPEED)) for (const pace of Object.keys(PACE)) {
    const clear = fastest(cls, false, pace), fog = fastest(cls, true, pace); assert.ok(Math.abs(fog.v / clear.v - (pace === 'cruise' ? FOG : 1)) < 0.01, `${cls} at ${pace}: ${fog.v.toFixed(1)} m/s, and ${clear.v.toFixed(1)} on a clear day`);
    if (pace === 'cruise') assert.ok(fog.asked > 62 && fog.asked < 72 && clear.asked > 74, `${cls}: asked at ${fog.asked.toFixed(0)} m, and at ${clear.asked.toFixed(0)} on a clear day`); // the signpost can be read at 62
  }
  // It goes by the weather and not the map: Barlow in fog, and Bobcat Ridge on a nice day.
  const [barlow, ridge] = [['barlow', 'fog'], ['ridge', 'clear']].map(([id, look]) => buildTrip({ ...tripSpec(id, 0), look })), pace = b => b.par.miles / b.par.secs, was = trip(tripSpec('barlow', 0)); assert.equal(barlow.setup.fog, true); assert.ok(!ridge.setup.fog && !was.setup.fog); assert.ok(pace(barlow) < pace(was) * 0.85 && pace(ridge) > pace(trip(tripSpec('ridge', 0))) * 1.2);
});
test('a landmark in fog is there long enough to look at', () => {
  const foggy = sets.filter(s => s.look === 'fog').map(trip), seen = fog => foggy.flatMap(b => { // how long each one by the road is on the glass, and near enough to show
    const t = new Trip(b.w, { ...b.setup, fog }), up = new Map(); t.go();
    for (let k = 0; k < 30 * 600 && t.state !== 'arrived'; k++) { if (t.ready && !t.call && t.node !== t.to) t.say(follow(b, t)); t.tick(1 / 30); const p = t.pose(), a = p.h * Math.PI / 180; for (const m of b.w.marks) if (m.edge === t.e.id) { const dx = m.x * 135 - p.x, dy = m.y * 135 - p.y, on = dx * Math.sin(a) - dy * Math.cos(a), off = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - mesh(m.kind).r; if (on > 0 && off < on * 0.76 && Math.hypot(dx, dy) < 88) up.set(m.id, (up.get(m.id) ?? 0) + 1 / 30); } }
    return [...up.values()];
  }).sort((a, b) => a - b), mid = l => l[l.length >> 1], [was, now] = [seen(false), seen(true)]; assert.ok(now.length > 5 && mid(now) >= 4 && mid(now) <= 6 && mid(now) > mid(was) * 1.35, `${mid(now).toFixed(1)} s, and it was ${mid(was).toFixed(1)}: ${now.map(s => s.toFixed(1))}`);
});
test('fog makes no difference to what wakes anybody, but for how long it all takes', () => {
  const w = worlds[0], after = (cls, fog, from = 100) => { const e = w.edges.find(e => e.cls === cls && !e.crossings.length && e.len > 1.6), t = new Trip(w, { from: e.a, first: e.id, to: -1, fog }); t.go(); until(t, t => t.miles > 0.55); t.nap = from; until(t, t => t.miles > 0.9); return t.nap - from; };
  for (const [cls, from] of [['gravel', 100], ['hwy', 50]]) assert.ok(Math.abs(after(cls, true, from) / after(cls, false, from) - 1) < 0.03, `${cls}: ${after(cls, true, from)} and ${after(cls, false, from)}`);
  const track = w.edges.find(e => e.crossings.some(c => c.kind === 'rail' && c.s > 0.5)), at = track.crossings.find(c => c.kind === 'rail').s, over = (fog, pace, from = 99) => { const t = new Trip(w, { from: track.a, first: track.id, to: -1, behind: at - 0.4, fog }); t.go(); return until(t, (t, seen) => { if ((at - t.s) * 135 < from) t.setPace(pace); return seen.some(e => e.type === 'rail'); }).find(e => e.type === 'rail'); };
  for (const pace of Object.keys(PACE)) assert.ok(Math.abs(over(true, pace).hit - over(false, pace).hit) < 0.5, `over the tracks at ${pace}`); assert.equal(overTracks(over(true, 'easy')), LINES.railSoft); assert.equal(overTracks(over(true, 'easy', 0.6)), LINES.railHard, 'Easy’s no use when it’s pressed as they get there');
});
test('a foggy road somebody’s shared is still the same trip, and all three stamps can be earned on it', () => {
  const foggy = ['road', 'longroad'].flatMap(name => Array.from({ length: 100 }, (_, i) => randomSpec(name + i, 2))).filter(s => s.look === 'fog').map(trip);
  assert.equal(createHash('sha1').update(JSON.stringify(foggy.map(b => [b.id, b.w.seed, b.w.go, b.setup.from, b.setup.first, b.setup.to, b.setup.due]))).digest('hex').slice(0, 10), 'd47f26d9e4', 'the same county, the same two ends and the same hour as when it first went online'); assert.ok(foggy.length > 40);
  const odd = ['fg15', 'share443', 'a1766', 'a1798', 'share1914', 'a2157', 'share2464'].map(seed => trip(randomSpec(seed, 2))); assert.ok(odd.every(b => b.look === 'fog'));
  for (const b of [...foggy, ...odd]) { const t = driven(b.w, b.setup, b.par.path); assert.deepEqual(t.stamps, { time: true, nap: true, way: true }, b.id); assert.ok(t.spare >= 1, b.id + ': and there’s time to think'); assert.equal(b.w.seed, `any2${b.id.split('-')[2]}`, b.id); } // in the first of the odd ones the good way in fog comes to a barrier there's no going on from, and in the rest every way there comes a bit nearer to waking them than it did
});

test('with nothing said the driver asks, waits, gets honked at and picks', () => {
  const { t } = start(), seen = until(t, t => t.call); assert.deepEqual(seen.filter(e => ['junction', 'wait', 'honk', 'picked'].includes(e.type)).map(e => e.type), ['junction', 'wait', 'honk', 'picked']);
  assert.ok(t.nap < 100, 'the honk carries');
});
test('a junction the driver has to pick at costs the never lost stamp, and one you leave till the last second doesn’t', () => {
  let home = 0; for (const b of sets.map(trip)) { // nobody says a word all the way
    const t = new Trip(b.w, b.setup); let picked = 0; t.go(); for (let k = 0; k < 30 * 1500 && t.state !== 'arrived'; k++) { t.tick(1 / 30); picked += t.take().filter(e => e.type === 'picked').length; } assert.ok(picked > 0 && t.picks === picked, b.id); assert.equal(t.stamps.way, false, b.id); home += t.state === 'arrived';
    const u = drive(b, b.par.path, false, 12.5); assert.ok(u.waited === 0 && u.picks === 0 && u.stamps.way, `${b.id}: told just in time, every time`);
    const r = new Trip(b.w, { ...b.setup, relaxed: true }); r.go(); until(r, t => t.waited > 0); for (let k = 0; k < 30 * 60; k++) r.tick(1 / 30); assert.deepEqual([r.picks, r.stamps.way], [0, true], `${b.id}: with no hurry the driver never picks`);
  }
  assert.ok(home > 5, `${home} get there all the same`);
  const { t } = start(); until(t, t => t.picks); const o = t.open(), better = Object.keys(o).find(k => k !== t.call); t.say(better); until(t, t => t.e.id === o[better]); assert.equal(t.stamps.way, false, 'told another way once they’d picked, they had still had to');
});
test('the card says what lost the stamp', () => {
  const say = (uturns, asks, picks) => lost({ uturns, asks, picks }); assert.equal(say(0, 0, 1), 'The driver picked, once'); assert.equal(say(0, 0, 3), 'The driver picked, 3 times'); assert.equal(say(1, 2, 0), 'Turned round once, asked twice'); assert.equal(say(0, 1, 0), 'Asked once'); assert.equal(say(2, 0, 1), 'Turned round, driver picked'); assert.equal(say(0, 1, 2), 'Asked, driver picked'); assert.equal(say(4, 1, 2), 'Turned round, asked, driver picked'); assert.equal(say(0, 0, 0), 'Went past the same corner twice');
  assert.equal(lost({ circled: true }), 'Had it circled'); for (const also of ['uturns', 'asks', 'picks', 'repeat']) assert.equal(lost({ circled: true, [also]: 1 }), 'Had it circled, and got lost');
});
test('no hurry: the clock waits, and nobody honks', () => {
  const { t } = start({ relaxed: true }); until(t, t => t.waited > 1); const clock = t.clock, nap = t.nap; for (let i = 0; i < 30 * 60; i++) t.tick(1 / 30);
  assert.equal(t.clock, clock); assert.equal(t.nap, nap); assert.equal(t.call, null); assert.ok(!t.take().some(e => e.type === 'honk'));
});
test('a drive with No hurry on for any of it is known for one, and having it on while you’re parked isn’t', () => {
  const run = (when, relaxed = false) => { const { t } = start({ relaxed }); if (when === 'parked') t.relaxed = !relaxed; t.go(); for (let i = 0; i < 300; i++) { if (when === 'on the way' && (i === 150 || i === 160)) t.relaxed = !t.relaxed; t.tick(1 / 30); } if (when === 'once there') { t.state = 'arrived'; t.relaxed = true; t.tick(1 / 30); } return t.gentle; };
  assert.deepEqual([run(), run('', true), run('parked', true), run('on the way'), run('once there')], [false, true, false, true, false]);
});
test('with no hurry, somebody who goes Easy the whole way can still have all three stamps, and without it nothing’s any different', () => {
  const easy = (b, relaxed) => { const t = new Trip(b.w, { ...b.setup, relaxed }); t.setPace('easy'); t.go(); until(t, t => { if (t.ready && !t.call && t.node !== t.to) t.say(follow(b, t)); return t.state === 'arrived'; }, 900); return t; };
  let late = 0; for (const b of [...sets, ...days('2026-12-29', 28).map(daySpec), ...any(2, 20)].map(trip)) {
    const t = easy(b, true), was = easy(b, false); assert.deepEqual(t.stamps, { time: true, nap: true, way: true }, `${b.id}: ${t.spare}`); assert.equal(t.t, was.t, 'it’s only the clock'); late += was.spare < 0;
    assert.ok(Math.abs(was.clock - was.start - was.t * MINUTES) < 1e-6 && Math.abs(t.clock - t.start - was.t * MINUTES * PACE.easy / (b.setup.fog ? FOG : 1)) < 0.02, `${b.id}: ${t.clock - t.start} minutes, and ${was.clock - was.start}`); // give or take the moment before they set off
    const took = (t.clock - t.start) / b.par.minutes; assert.ok(took > 0.84 && took <= 1, `${b.id}: ${took.toFixed(2)} of what it takes at Cruise, in fog or out of it`); assert.ok(Math.abs(t.clock + t.eased - was.clock) < 0.02, `${b.id}: and the card knows what the clock let them off`);
    for (const pace of ['cruise', 'step']) { const [a, c] = [true, false].map(relaxed => { const t = new Trip(b.w, { ...b.setup, relaxed }); t.setPace(pace); t.go(); for (let i = 0; i < 300; i++) t.tick(1 / 30); return t; }); assert.ok(Math.abs(a.clock - c.clock) < 0.02, `${b.id}: at ${pace} the clock’s the clock`); }
  }
  assert.ok(late > 40, `${late} would’ve been late`);
});
test('a call made early holds until the junction', () => {
  const { b, t } = start(), way = follow(b, t); t.say(way); const seen = until(t, (t, s) => s.some(e => e.type === 'turned')); assert.ok(seen.some(e => e.type === 'confirm' && e.way === way)); assert.equal(t.e.id, b.par.path[1]); assert.equal(t.call, null);
});
test('a way that isn’t there is turned down', () => {
  const b = buildTrip(tripSpec('barlow', 2)), t = new Trip(b.w, b.setup); t.go(); until(t, t => t.ready); const way = ['left', 'straight', 'right'].find(k => t.hears()[k] === undefined); assert.ok(way); t.say(way); until(t, (t, s) => s.some(e => e.type === 'noway')); assert.equal(t.call, null);
});
// Whichever way you come into every junction there is on the maps, sixty of the days and sixty random roads.
const corners = then => { for (const b of [...sets, ...days('2026-12-29', 60).map(daySpec), ...any(0, 20), ...any(1, 20), ...any(2, 20)].map(trip)) for (const n of b.w.nodes) if (n.arms.length > 2) for (const a of n.arms) then(b.w, n, a, n.arms.filter(o => o !== a).map(o => ({ e: o.edge, off: norm(o.bearing - a.bearing - 180) }))); };
test('Straight will do for a road that only bends, when it’s the only one and nothing’s dead ahead', () => {
  const n = { bend: 0, two: 0, none: 0 };
  corners((w, node, a, out) => {
    const strict = ways(w, node.id, a.edge), { straight, ...sides } = hears(w, node.id, a.edge), near = out.filter(o => Math.abs(o.off) <= 50), kind = strict.straight !== undefined ? null : near.length === 1 ? 'bend' : near.length ? 'two' : 'none'; n[kind]++;
    assert.deepEqual(sides, Object.fromEntries(Object.entries(strict).filter(([k]) => k !== 'straight')), 'Left and Right are what they were'); assert.equal(straight, kind === 'bend' ? near[0].e : strict.straight);
  });
  assert.ok(n.bend > 100 && n.none > 100, JSON.stringify(n)); // and two that bend as little as each other is an argument, so there it's still no
  // On the good way, it's been driven: every bend like that with Straight, and the same again with Left or Right.
  let bends = 0; const on = new Set();
  for (const b of sets.map(trip)) { const t = new Trip(b.w, b.setup); t.go(); until(t, t => { if (t.asked && !t.call) { const way = follow(b, t), o = t.hears(), bend = t.ways().straight === undefined && o.straight === o[way]; if (bend) { bends++; on.add(b.id); } t.say(bend ? 'straight' : way); if (bend) assert.deepEqual(t.take(), [], `${b.id}: nothing to say about it`); } return t.state === 'arrived'; }, 700); assert.deepEqual([t.roads.join(), t.stamps], [b.par.path.join(), { time: true, nap: true, way: true }], b.id); }
  assert.ok(on.size >= 7, `${bends} on ${[...on]}`);
});
test('and changing your mind between the two of them, going into it, is no change at all', () => {
  const b = trip(tripSpec('barlow', 3)), at = t => t.node !== t.to && t.ready && t.ways().straight === undefined && t.hears().straight === t.hears()[follow(b, t)]; let n = 0;
  for (const [first, then] of [[0, 1], [1, 0]]) for (const left of [60, 20, 8, 3]) { const t = new Trip(b.w, b.setup), said = []; t.go(); until(t, t => { if (!t.call && t.node !== t.to && t.ready) { const two = [follow(b, t), 'straight']; t.say(at(t) ? two[first] : two[0]); } return at(t) && t.left < left; }); const way = [follow(b, t), 'straight'][then], on = t.next(), h = t.pose().h; t.say(way); said.push(...t.take().map(e => e.type)); assert.equal(t.next(), on); assert.equal(t.call, way); assert.equal(t.pose().h, h); said.push(...until(t, t => t.e.id === on).map(e => e.type)); assert.ok(!said.some(k => ['going', 'noway', 'closed', 'junction', 'wait'].includes(k)), `${left} m: ${said}`); n++; }
  assert.equal(n, 8);
});
test('a road that’s shut is turned down too, and so is a bend', () => {
  for (const b of sets.map(trip)) for (const n of b.w.nodes) if (n.arms.length > 2) for (const a of n.arms) { const t = new Trip(b.w, { from: other(b.w.edges[a.edge], n.id), first: a.edge, to: -1 }); if (t.ways().straight !== undefined || t.hears().straight === undefined) continue; const e = b.w.edges[t.hears().straight], was = e.closed; e.closed = true; t.say('straight'); t.asked = true; t.check(); assert.deepEqual(t.take().map(e => e.type), ['closed']); assert.equal(t.call, null); if (!was) delete e.closed; }
  const { t } = start(), [way, e] = Object.entries(t.ways())[0]; t.w.edges[e].closed = true; t.say(way); until(t, (t, s) => s.some(x => x.type === 'closed')); assert.equal(t.call, null); assert.equal(t.open()[way], undefined);
});
// Every set trip, driven the good way. At each junction, `lead` seconds short of it, one more thing is called: a way with no
// road, or one that's just been shut. `then(t, way, good)` looks at what the driver does about it.
const lateCall = (lead, shut, then) => {
  let n = 0;
  for (const m of MAPS) m.trips.forEach((_, i) => {
    const b = buildTrip(tripSpec(m.id, i)), t = new Trip(b.w, b.setup); let tried = null, opened = null; t.go();
    for (let k = 0; k < 30 * 600 && t.state !== 'arrived'; k++) {
      const good = t.node !== t.to && t.ready ? follow(b, t) : null, o = t.hears(); if (good && !t.call) t.say(good);
      if (good && t.asked && tried !== t.node && t.v > 0 && t.left / t.v < lead) {
        tried = t.node; const way = ['left', 'straight', 'right'].find(k => (shut ? o[k] !== o[good] && o[k] !== undefined && !b.w.edges[o[k]].closed : o[k] === undefined));
        if (way) { n++; if (shut) (opened = b.w.edges[o[way]]).closed = true; t.take(); t.say(way); then(t, way, good, b.id); }
      }
      const was = t.e; t.tick(1 / 30); if (opened && t.e !== was) { delete opened.closed; opened = null; }
    }
    assert.equal(t.state, 'arrived', b.id); assert.equal(t.stamps.way, true, b.id + ' still went the good way');
  });
  return n;
};
test('a wrong call too late to stop for changes nothing', () => {
  for (const shut of [false, true]) for (const lead of [0.1, 0.3, 0.5, 0.75]) {
    const n = lateCall(lead, shut, (t, way, good, id) => { assert.deepEqual(t.take(), [{ type: shut ? 'closed' : 'noway', way, keep: good }], id); assert.equal(t.call, good, id); });
    assert.ok(n > 40, `${n} junctions tried`);
  }
});
test('and one there’s room to stop for is asked about again', () => {
  lateCall(4, false, (t, way, good, id) => { assert.equal(t.take()[0].keep, null, id); assert.equal(t.call, null, id); });
});
test('told another way as they go into the turn, the driver goes on round it', () => { // and the way that's called late is neither taken nor kept for the next junction
  const degrees = (a, b) => Math.abs(norm(a - b));
  for (const at of [10, 6, 2]) {
    let n = 0;
    for (const m of MAPS) m.trips.forEach((_, i) => {
      const b = buildTrip(tripSpec(m.id, i)), t = new Trip(b.w, b.setup); let tried = null, was = 0; t.go();
      for (let k = 0; k < 30 * 600 && t.state !== 'arrived'; k++) {
        const good = t.node !== t.to && t.ready ? follow(b, t) : null; if (good && !t.call && tried !== t.node) t.say(good);
        if (good && t.asked && tried !== t.node && t.left <= at) {
          const id = `${b.id}, ${t.left.toFixed(1)} m short`, from = t.pose().h, other = Object.keys(t.open()).find(x => x !== good); tried = t.node; if (!other) continue; n++; t.take();
          t.say(good); assert.deepEqual(t.take(), [], id + ': the same again needs no answer'); t.say(other); assert.deepEqual(t.take(), [{ type: 'going', way: good }], id); assert.equal(t.call, good, id); assert.ok(degrees(t.pose().h, from) < 0.01, id);
        }
        const node = t.node; was = t.pose().h; t.tick(1 / 30); if (tried === node && t.left < 30) assert.ok(degrees(t.pose().h, was) < 5, `${b.id}: swung ${degrees(t.pose().h, was).toFixed(1)} degrees at once`);
        if (t.node !== node && tried === node) { assert.equal(t.call, null, b.id + ': nothing’s left called'); }
      }
      assert.equal(t.state, 'arrived', b.id); assert.equal(t.stamps.way, true, b.id + ' still went the good way');
    });
    assert.ok(n > 40, `${n} junctions tried`);
  }
});
test('any sooner than that they do as they’re told, and stopped halfway in they come round to it', () => {
  for (const [at, stop] of [[30, false], [11, false], [7, true], [4, true]]) {
    const b = buildTrip(tripSpec('barlow', 0)), t = new Trip(b.w, b.setup); t.go(); const good = follow(b, t), other = Object.keys(t.open()).find(x => x !== good), to = t.open()[other]; t.say(good); until(t, t => t.left < at); if (stop) { t.pullOver(); until(t, t => t.v === 0); assert.ok(t.left < 10); }
    let was = t.pose().h; t.say(other); assert.equal(t.call, other); assert.equal(t.state, 'drive'); assert.ok(!t.take().some(e => e.type === 'going')); for (let i = 0; i < 90; i++) { t.tick(1 / 30); const h = t.pose().h; assert.ok(Math.abs(norm(h - was)) < 6, `${at} m short: swung ${norm(h - was).toFixed(1)} degrees at once`); was = h; } until(t, t => t.e.id === to);
  }
});
test('no way on: the driver stops where the road does, and waits to be told', () => {
  const { b, t } = start(), good = follow(b, t); t.say(good); until(t, t => t.left < 0.8 && t.v > 5); t.call = null; until(t, t => t.waited > 0.5);
  assert.equal(t.v, 0); assert.ok(t.left >= 0 && t.left < 12); assert.equal(t.e.id, b.par.path[0]); t.say(good); until(t, t => t.e.id === b.par.path[1], 5);
});
test('after a wrong call at the line there’s time for another before the driver picks, and nobody honks twice', () => {
  const b = buildTrip(tripSpec('barlow', 2)); for (const [at, more] of [[3, ['honk']], [8, []], [12.9, []]]) { // so many seconds after they've stopped
    const t = new Trip(b.w, b.setup); t.go(); const before = until(t, t => t.waited > at), honks = before.filter(e => e.type === 'honk').length, way = ['left', 'straight', 'right'].find(k => t.hears()[k] === undefined), nap = t.nap, from = t.t;
    t.say(way); assert.equal(t.take().at(-1).type, 'noway'); const seen = until(t, t => t.call, 11).map(e => e.type).filter(k => k === 'honk' || k === 'picked'); assert.deepEqual(seen, [...more, 'picked'], `told wrong at ${at} s`); assert.equal(honks + more.length, 1);
    if (at > 7) { assert.ok(Math.abs(t.t - from - 6) < 0.1, `${(t.t - from).toFixed(1)} s to think again`); assert.ok(nap - t.nap < 14, 'and it’s only the sitting there that wears the nap'); }
  }
  const r = start({ relaxed: true }).t; until(r, t => t.waited > 1); for (let i = 0; i < 30 * 40; i++) r.tick(1 / 30); r.relaxed = false; until(r, t => t.call, 14); // No hurry switched off at the line
});
test('any buttons in any order, and the trip can still be finished', () => {
  const all = [...sets, ...days('2026-12-29', 14).map(daySpec), ...Array.from({ length: 10 }, (_, i) => randomSpec('buttons' + i, i % 3))];
  for (const spec of all) {
    const b = buildTrip(spec), r = rng('buttons' + spec.id), t = new Trip(b.w, b.setup), often = r.pick([0.2, 1, 4]), ok = () => assert.ok(t.e && t.s >= 0 && t.s <= t.e.len && [t.v, t.clock, t.nap, t.miles].every(Number.isFinite), spec.id); t.go();
    for (let k = 0; k < 30 * 240 && t.state !== 'arrived'; k++) {
      if (r.chance(often / 30)) { const what = r.pick(['say', 'say', 'say', 'say', 'pace', 'over', 'go', 'round', 'ask', 'hurry']); if (what === 'say') t.say(r.pick(['left', 'straight', 'right'])); else if (what === 'pace') t.setPace(r.pick(['easy', 'cruise', 'step'])); else if (what === 'over') t.pullOver(); else if (what === 'go') t.go(); else if (what === 'round') t.uturn(); else if (what === 'ask') t.ask(); else t.relaxed = !t.relaxed; }
      t.tick(1 / 30); t.take(); ok();
    }
    const { d } = distances(b.w, t.to, e => (e.closed ? 1e6 : e.len)); t.relaxed = false; t.go(); // then somebody takes the map off them
    for (let k = 0; k < 30 * 600 && t.state !== 'arrived'; k++) { if (t.asked && !t.call && t.node !== t.to) { const o = t.open(), far = k => d[other(b.w.edges[o[k]], t.node)] + b.w.edges[o[k]].len; t.say(Object.keys(o).sort((a, b) => far(a) - far(b))[0]); } t.tick(1 / 30); t.take(); ok(); }
    assert.equal(t.state, 'arrived', spec.id + ' never got there');
  }
});
test('turning round comes back the way it came, and costs a stamp', () => {
  const { t } = start(); until(t, t => t.miles > 0.5); const at = t.spot(0), left = t.left; assert.ok(t.uturn()); until(t, t => !t.spin, 5); const now = t.spot(0);
  assert.ok(Math.hypot(at[0] - now[0], at[1] - now[1]) < 0.02); assert.ok(Math.abs(left + t.left - t.e.len * 135) < 1); assert.equal(t.stamps.way, false);
});
test('it turns round to the left, across the road, and not over the verge', () => {
  const { t } = start(), from = h => (h - was + 540) % 360 - 180; until(t, t => t.miles > 0.5); const was = t.pose().h; assert.ok(t.uturn()); assert.ok(Math.abs(from(t.pose().h)) < 1, 'it starts the way it was going');
  let last = 0; while (t.spin) { t.tick(1 / 30); const h = from(t.pose().h) || 0, on = h > 1 ? h - 360 : h; assert.ok(on <= last + 0.01 && on > -181, `${on} after ${last}`); last = on; if (Math.abs(t.spin - 0.5) < 0.007) assert.ok(Math.abs(on + 90) < 3, `halfway round it’s at ${on}`); }
  assert.ok(Math.abs(last + 180) < 1, `and ends up at ${last}`);
});
test('what’s behind the car when it sets off isn’t driven over', () => {
  const said = spec => { const b = buildTrip(spec), t = new Trip(b.w, b.setup), first = b.w.edges[b.setup.first]; t.go(); t.tick(1 / 30); assert.deepEqual([t.take().map(e => e.type), t.nap, t.rough], [[], 100, first.cls === 'gravel'], spec.id); return first.crossings.length > 0 && spec.nod; };
  const met = [...sets, ...days('2027-01-03', 366).filter((_, i) => i % 7 === 0).map(daySpec), ...days('2026-12-29', 21).map(daySpec)].filter(said).length; assert.ok(met > 8, `there are some to get wrong (${met})`);
});
test('it can’t turn round again until it’s round', () => {
  const { t } = start(); until(t, t => t.miles > 0.5); const nap = t.nap; assert.ok(t.uturn()); assert.equal(t.canTurn(), false); assert.equal(t.uturn(), false); assert.deepEqual([t.uturns, t.nap], [1, nap - 8]); until(t, t => !t.spin && t.canTurn(), 5);
});
test('asking puts six minutes on the clock and says where you are', () => {
  const { t } = start(); until(t, t => t.miles > 0.5); const clock = t.clock, p = t.ask(), at = t.spot(0); assert.equal(t.clock, clock + 6); assert.deepEqual([p.x, p.y], at); assert.equal(t.stamps.way, false);
});
test('the dash is the clock that counts: 3:00 is on time for 3:00, right up to 3:01', () => {
  const { t } = start(); for (const [clock, spare] of [[899.6, 1], [900, 0], [900.4, 0], [900.99, 0], [901, -1], [903.2, -3]]) { t.due = 900; t.clock = clock; assert.equal(t.spare, spare, String(clock)); assert.equal(t.stamps.time, spare >= 0, String(clock)); }
});
test('pulled over, the car stops and the clock doesn’t', () => { const { t } = start(); until(t, t => t.v > 10); t.pullOver(); until(t, t => t.v === 0, 6); const c = t.clock; for (let i = 0; i < 30; i++) t.tick(1 / 30); assert.ok(t.clock > c); t.go(); until(t, t => t.v > 5, 6); });
test('crossing the tracks slowly hardly matters, and fast does', () => { assert.ok(bump(SPEED.road * 0.55) < 9); assert.ok(bump(SPEED.hwy * 1.4) > 45); });
test('going Easy over the tracks is never told off, on any road, and not slowing down always is', () => {
  const met = new Set();
  for (const { w } of sets.map(trip)) for (const e of w.edges) for (const c of e.crossings.filter(c => c.kind === 'rail' && c.s > 0.3 && c.s < e.len - 0.1)) for (const [pace, from] of [['easy', 99], ['easy', 12], ['cruise', 99], ['step', 99], ['easy', 0.6]]) {
    const t = new Trip(w, { from: e.a, first: e.id, to: -1, behind: c.s - 0.28 }); t.go(); const rail = x => x.type === 'rail'; // `from` is how many metres short of the tracks it's pressed
    const hit = until(t, (t, seen) => { if ((c.s - t.s) * 135 < from) t.setPace(pace); return seen.some(rail); }).find(rail);
    assert.equal(overTracks(hit), pace === 'easy' && from > 1 ? LINES.railSoft : LINES.railHard, `${pace} from ${from} m on a ${e.cls}: ${hit.hit.toFixed(1)}`); met.add(e.cls + pace);
  }
  assert.equal(met.size, 9, 'all three kinds of road have tracks over them somewhere');
});
test('stopping short doesn’t wear the nap, and sitting there does', () => { // which is what How it works and the README say
  const { t } = start(); until(t, t => t.v > 15); const nap = t.nap; t.pullOver(); until(t, t => t.v === 0, 9); assert.ok(t.nap >= nap, 'a hard stop'); until(t, t => t.still > 6); assert.ok(t.nap < nap - 2, 'sitting still'); const was = t.nap; t.ask(); assert.ok(t.nap <= was - 10, 'asking');
});
test('told in time, the driver never stamps on the brake: not for a town, a slower road or a turn, and not at the door', () => {
  for (const early of [true, false]) for (const spec of [...sets, ...days('2026-12-29', 14).map(daySpec)]) { // told long before the junction, or when they ask
    const b = trip(spec), t = new Trip(b.w, b.setup); let was = 0, last = 0, town = 0; t.go();
    for (let k = 0; k < 30 * 600 && t.state !== 'arrived'; k++) {
      if (t.ready && !t.call && t.node !== t.to && (early || t.asked)) t.say(follow(b, t)); t.tick(1 / 30); const slowed = (was - t.v) * 30;
      if (t.state === 'arrived') last = was; else assert.ok(slowed < 5.5, `${b.id}: ${slowed.toFixed(1)} m/s² at ${was.toFixed(1)} m/s, ${t.left.toFixed(0)} m from junction ${t.node}`); if (b.w.nodes[t.node].town && t.left < 45) town = Math.max(town, t.v); was = t.v;
    }
    assert.equal(t.state, 'arrived', b.id); assert.ok(last < 0.35, `${b.id}: stopped dead from ${last.toFixed(2)} m/s`); assert.ok(town < 12.2, `${b.id}: through a town at ${town.toFixed(1)} m/s`);
  }
});
test('a covered bridge is known about before the middle of it, whichever way it’s driven', () => {
  let n = 0;
  for (const w of worlds) for (const e of w.edges) for (const c of e.crossings.filter(c => c.covered)) for (const from of [e.a, e.b]) {
    const t = new Trip(w, { from, first: e.id, to: -1 }), at = []; t.go(); const start = t.bridge; assert.ok(Math.abs(start - (Math.abs((from === e.a ? 0 : e.len) - c.s) - 0.1) * 135) < 0.01, `${start} m off`);
    until(t, t => { at.push(t.bridge); return t.bridge < 0; }); assert.ok(at.every((d, i) => !i || d <= at[i - 1])); n++; assert.ok(at.filter(d => d > 12 && d < 45).length > 20, 'time to say so');
  }
  assert.ok(n >= 10, String(n)); assert.equal(new Trip(worlds[0], { from: worlds[0].nodes[0].id, first: worlds[0].nodes[0].arms.find(a => !worlds[0].edges[a.edge].crossings.some(c => c.covered)).edge, to: -1 }).bridge, Infinity);
});
test('you’re told they’re stirring, and again when one more bump would do it, and never both at once', () => {
  const told = (from, ...by) => { const { t } = start({ to: -1 }); t.nap = from; t.take(); return by.map(n => { t.lose(n); return t.take().map(e => e.type).filter(k => ['stir', 'close', 'woke'].includes(k)).join(); }); };
  assert.deepEqual(told(50, 9, 1, 10, 13, 1, 5), ['', 'stir', '', '', 'close', '']); assert.deepEqual(told(45, 31), ['close']); assert.deepEqual(told(17, 1, 15, 2), ['close', '', 'woke']); assert.deepEqual(told(20, 25), ['woke']); assert.deepEqual(told(16.5, 0.4, 0.2), ['', 'close']);
});
test('waking them loses the stamp for good, though they settle again', () => { const { t } = start({ to: -1 }); until(t, t => t.v > 8); t.lose(200); assert.equal(t.awake, true); assert.ok(t.take().some(e => e.type === 'woke')); until(t, t => { if (t.asked && !t.call) t.say(Object.keys(t.open())[0]); return !t.awake; }, 180); assert.equal(t.stamps.nap, false); });

// ---- What woke them ----
{
  const w = worlds[0], road = cls => w.edges.find(e => e.cls === cls && !e.crossings.length && e.len > 1.2), on = (e, over = {}) => { const t = new Trip(w, { from: e.a, first: e.id, to: -1, ...over }); t.go(); return t; }, woke = (t, secs = 60) => until(t, (t, s) => s.some(e => e.type === 'woke'), secs).find(e => e.type === 'woke').why;
  const track = w.edges.find(e => e.crossings.some(c => c.kind === 'rail' && c.s > 0.5)), rails = track.crossings.find(c => c.kind === 'rail').s;
  const did = {
    tracks: () => { const t = on(track, { behind: rails - 0.35 }); until(t, t => t.v > 12); t.nap = 10; return [t, woke(t)]; },
    gravel: () => { const t = on(road('gravel')); t.nap = 9; return [t, woke(t)]; },
    honk: () => { const t = on(road('road')); until(t, t => t.v === 0 && t.waited > 0); t.nap = 20; return [t, woke(t)]; },
    turn: () => { const t = on(road('road')); until(t, t => t.canTurn() && t.v > 8); t.nap = 7; t.uturn(); return [t, t.take().find(e => e.type === 'woke')?.why]; },
    ask: () => { const t = on(road('road')); until(t, t => t.v > 8); t.pullOver(); until(t, t => !t.v); t.nap = 8; t.ask(); return [t, t.take().find(e => e.type === 'woke')?.why]; },
    still: () => { const t = on(road('road')); until(t, t => t.v > 8); t.pullOver(); t.nap = 9; return [t, woke(t)]; },
  }, card = { tracks: 'at the tracks', gravel: 'on the gravel', honk: 'at the honking', turn: 'at the U-turn', ask: 'while you asked', still: 'while stopped' };
  for (const why in did) test(`what woke them: ${why}`, () => {
    const [t, by] = did[why](); assert.equal(by, why); assert.deepEqual([t.woke, t.woken], [1, [why]]); assert.equal(wokeUp(BACK.baby.awake, t), 'The baby woke up once, ' + card[why]); assert.ok(LINES.woke[why].length > 1);
  });
  test('what woke them: it’s whatever cost the most, and not whatever came last', () => {
    const e = road('gravel'), t = on(e); until(t, t => t.v > 10); t.nap = 50; t.jolt(44, 'tracks'); assert.equal(woke(t), 'tracks', 'a big jolt, and then a second or two of gravel');
    const u = on(e); until(u, t => t.v > 10); u.nap = 24; u.jolt(6, 'tracks'); assert.equal(woke(u), 'gravel', 'a small one, and then a lot of it');
    const v = on(road('road')); until(v, t => t.v > 8); v.nap = 60; v.jolt(40, 'tracks'); v.pullOver(); until(v, t => t.t > 20 && t.still > 14, 40); assert.equal(v.awake ? v.woken[0] : woke(v), 'still', 'and one that was long enough ago is forgotten');
  });
  test('and the card says how often, and at what', () => {
    const say = (...woken) => wokeUp('Grandpa woke up', { woke: woken.length, woken }); assert.equal(say('gravel', 'gravel'), 'Grandpa woke up twice, on the gravel'); assert.equal(say('honk', 'tracks'), 'Grandpa woke up twice, last at the tracks'); assert.equal(say('tracks', 'tracks', 'still'), 'Grandpa woke up 3 times, last while stopped');
    assert.equal(wokeUp('Grandpa woke up', { woke: 1, woken: [null] }), 'Grandpa woke up once');
    for (const b of Object.values(BACK)) for (const said of b.woke) for (const why of Object.values(LINES.woke).flat()) assert.ok(`${why} ${said}`.length < 84, `${why} ${said}`);
  });
}

// One word at every junction, and where there's no road that way, whatever the driver would've picked. Is that all it takes?
test('a drive that’s been put away and got out again goes on just as if it hadn’t been', () => {
  const calls = ['left', 'straight', 'right']; let there = 0, got = 0;
  for (const id of ['barlow-0', 'ridge-1', 'lakes-1', 'vesper-2', 'percolator-3', 'pickett-2']) for (const at of [40, 700, 1500, 2600]) {
    const [map, n] = id.split('-'), b = trip(tripSpec(map, +n)), r = rng('away' + id + at), fresh = () => new Trip(b.w, b.setup), on = fresh(); let back = null; on.go(); // the odd wrong turn, a change of pace, Ask and Turn round
    for (let i = 0; i < 9000 && on.state !== 'arrived'; i++) {
      if (i === at) { const kept = JSON.stringify(on.pack()); back = fresh(); assert.equal(back.unpack(JSON.parse(kept)), true, `${id} at ${at}`); assert.equal(JSON.stringify(back.pack()), kept); on.take(); }
      const both = [on, back].filter(Boolean), roll = r.int(0, 1500), way = r.pick(calls), pace = r.pick(Object.keys(PACE)), o = on.node === on.to ? {} : on.ways(), { path } = b.par, good = Object.keys(o).find(w => o[w] === path[path.indexOf(on.e.id) + 1]);
      for (const t of both) { if (t.asked && !t.call) t.say(good ?? way); if (roll === 1) t.setPace(pace); if (roll === 2) t.say(way); if (roll === 3 && t.state === 'drive') t.ask(); if (roll === 4 && t.state === 'drive') t.uturn(); if (t.state === 'over' && roll < 99) t.go(); t.tick(1 / 30); }
      if (back) assert.deepEqual(back.take(), on.take(), `${id}, kept at ${at}, and then at ${i}`);
    }
    if (on.state === 'arrived') there++; if (back) { assert.deepEqual(back.pack(), on.pack(), `${id} at ${at}`); assert.deepEqual(back.stamps, on.stamps); got++; }
  }
  assert.ok(there > 5 && got > 20, `${there} there, ${got} got out again`);
  const b = trip(tripSpec('barlow', 0)), t = new Trip(b.w, b.setup), was = JSON.stringify(t.pack()); for (const bad of [null, undefined, 7, 'x', [], {}, { ...t.pack(), e: 'x' }, { ...t.pack(), s: 1e9 }, { ...t.pack(), state: 'parked' }]) assert.equal(t.unpack(bad), false); assert.equal(JSON.stringify(t.pack()), was, 'and one that’s no good changes nothing');
});
const oneWord = (b, way, others = ['straight', 'right', 'left'], hears = true) => { const t = new Trip(b.w, b.setup); t.go(); for (let i = 0; i < 30 * 600 && t.state !== 'arrived'; i++) { if (t.asked && !t.call) { const o = hears ? t.hears() : t.ways(); t.say([way, ...others].find(k => o[k] !== undefined && !b.w.edges[o[k]].closed)); } t.tick(1 / 30); t.take(); } return t.state === 'arrived' && Object.values(t.stamps).every(Boolean) && t.roads.join(); };
test('somebody who only ever says one thing doesn’t do well', () => {
  const did = sets.map(trip).map(b => [b.id, new Set(['left', 'straight', 'right'].map(way => oneWord(b, way)).filter(Boolean))]).filter(([, went]) => went.size);
  assert.ok(did.length <= 3 && did.every(([, went]) => went.size === 1), 'one word did for ' + did.map(([id, went]) => `${id} (${went.size})`)); // at a bend two words can be the same road
});
test('the drive home is one of the four the other way, later on, with somebody else in the back, and it’s not to be done with one word', () => {
  for (const m of MAPS) {
    const b = trip(homeSpec(m.id)), four = m.trips.map((_, i) => trip(tripSpec(m.id, i))), run = o => { let n = o.setup.from; return o.par.path.map(e => { const from = n; n = other(o.w.edges[e], n); return [e, from, n]; }); }, mine = run(b), far = l => l.reduce((t, [e]) => t + b.w.edges[e].len, 0);
    const back = four.map(o => { const theirs = run(o); return far(mine.filter(([e, from, to]) => theirs.some(t => t[0] === e && t[1] === to && t[2] === from))) / far(mine); }); assert.ok(Math.max(...back) > 0.7, `${b.id}: ${Math.round(Math.max(...back) * 100)}% of it is one of the others backwards`); assert.ok(four.some(o => o.setup.to === b.setup.from), b.id + ' leaves from somewhere they were sent');
    assert.ok(four.every(o => b.setup.due > o.setup.due && b.setup.start > o.setup.due - 60), b.id + ' is later'); assert.notEqual(b.sleeper, m.all.sleeper, b.id); assert.equal(b.title, 'The drive home'); assert.ok(!b.nod); assert.equal(b.copy.title, m.title);
    assert.ok(!['left', 'straight', 'right'].some(way => oneWord(b, way) || oneWord(b, way, ['left', 'right', 'straight'])), b.id);
  }
  // What each note says is so, there: it's stopped raining, and there's a lake to see; the fog's lifted; the parade was in Wicker; and it's past eleven, coming away from the pictures.
  const [barlow, lakes, ridge, pickett, percolator, vesper] = homes.map(trip), from = b => placeName(b.w, b.setup.from);
  assert.equal(from(barlow), 'the corner by the church'); assert.equal(barlow.sleeper, 'dog'); assert.equal(lakes.look, 'gold'); assert.equal(lakes.setup.from, trip(tripSpec('lakes', 3)).setup.to); assert.equal(from(ridge), 'the corner by the fire lookout'); assert.equal(ridge.look, 'gold');
  assert.equal(pickett.setup.from, trip(tripSpec('pickett', 1)).setup.to); assert.equal(pickett.sleeper, 'cat'); assert.equal(from(percolator), 'Wicker'); assert.equal(percolator.sleeper, 'grandpa'); assert.equal(vesper.setup.from, trip(tripSpec('vesper', 0)).setup.to); assert.ok(vesper.setup.start > 23 * 60 && vesper.sleeper === 'baby');
});
test('the four trips on a map are four different drives', () => {
  for (const m of MAPS) {
    const all = m.trips.map((_, i) => trip(tripSpec(m.id, i))), on = all.map(b => new Set(b.par.path)), long = (b, roads) => [...roads].reduce((t, e) => t + b.w.edges[e].len, 0);
    all.forEach((b, i) => {
      let n = b.setup.from; const been = new Set([n]); for (const e of b.par.quick.path) { n = other(b.w.edges[e], n); assert.ok(!been.has(n), b.id + ': the quick way doubles back'); been.add(n); }
      if (m.id === 'barlow' || b.id === 'ridge-1') return; // there aren't many roads in Barlow, and only the one good way down from the orchard
      all.forEach((o, j) => { const both = long(b, [...on[i]].filter(e => on[j].has(e))) / long(b, on[i]); assert.ok(i === j || both < 0.4, `${b.id} is ${Math.round(both * 100)}% the same roads as ${o.id}`); });
    });
  }
});
test('and never at all on today’s trip, or on any road', () => { // whichever of the others they'd rather
  const all = [...days('2026-12-29', 112).map(daySpec), ...any(0, 20), ...any(1, 20), ...any(2, 20), ...['rv97', 'rv142', 'sp267'].map(s => randomSpec(s, 0)), ...[0, 1, 2].flatMap(level => Array.from({ length: 30 }, (_, i) => randomSpec('twelveletter'.slice(0, -2) + String(i).padStart(2, '0'), level)))].map(trip); // and three counties where one word would do for every trip there is
  // The ones from before Straight did for a bend were chosen when it didn't, and they've stayed as they were.
  assert.equal(new Date(NEWER + 'T12:00:00Z').getUTCDay(), 1); assert.deepEqual([all.filter(b => b.newer).length, all.filter(b => b.id.startsWith('day') && !b.newer).map(b => b.id)], [90 + 92, days('2026-12-29', 20).map(d => 'day-' + d)]);
  const did = all.filter(b => ['left', 'straight', 'right'].some(way => oneWord(b, way, undefined, b.newer) || oneWord(b, way, ['left', 'right', 'straight'], b.newer))).map(b => b.id); assert.deepEqual(did, []);
  assert.ok(all.every(b => b.par.turns > 0 && b.par.calls > 1));
});

test('the driver has something to say', () => {
  for (const [k, v] of Object.entries(LINES)) for (const list of Array.isArray(v) ? [v] : Object.values(v)) for (const s of [list].flat()) assert.ok(s.length > 3 && s.length < 80, k + ': ' + s);
  for (const [k, v] of Object.entries(BACK)) for (const f of ['who', 'off', 'stir', 'close', 'woke', 'asleep', 'nag', 'slept', 'awake']) assert.ok(v[f]?.length, k + ' ' + f);
  for (const [k, b] of Object.entries(BACK)) { assert.ok(b.off.length >= 3, k); for (const s of [b.off, b.stir, b.close, b.woke, b.asleep, b.nag].flat()) assert.ok(s.length > 3 && s.length < 80, k + ': ' + s); for (const s of [b.slept, b.awake]) assert.ok(!s.endsWith('.'), 'the others on the card have no full stop: ' + s); }
});
test('nothing’s said again till everything else like it has been', () => {
  const lists = [...Object.values(LINES).flatMap(v => (Array.isArray(v) ? [v] : Object.values(v).filter(Array.isArray))), ...Object.values(BACK).flatMap(b => [b.off, b.stir, b.close, b.woke, b.asleep, b.nag])];
  for (const l of lists) { let was = null; assert.equal(new Set(l).size, l.length, l[0]); for (let round = 0; round < 40; round++) { const said = l.map(() => line(l)); assert.deepEqual([...said].sort(), [...l].sort(), 'every one of them, once'); if (l.length > 1) assert.notEqual(said[0], was, 'and not the last one straight away again'); was = said.at(-1); } }
});

test('a windmill has its blades, whatever the sky behind them', () => {
  for (const [look, L] of Object.entries(LOOKS)) for (const [where, sky] of [['low down', L.low], ['higher up', L.low.map((v, i) => (v + L.top[i]) / 2)]]) { const off = Math.hypot(...tin(mesh('pump').wheel, L).map((v, i) => v - sky[i])); assert.ok(off > 45, `${look}, ${where}: ${off.toFixed(0)}`); }
});
test('the air is clear up close, and in what you’re halfway out of', () => {
  for (const L of Object.values(LOOKS)) { const at = d => Scene.prototype.hazeAt.call({ L }, d); assert.equal(at(-6), 0); assert.equal(at(0), 0); assert.ok(at(50) > 0 && at(500) > at(50) && at(500) <= 1); }
});

test('everything by the road has all its parts', () => {
  const point = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
  for (const kind of Object.keys(MESH)) for (const v of [0, 1, 2]) { const m = mesh(kind, v); for (const s of m.struts) assert.ok(point(s.a) && point(s.b), `${kind}: a bar with an end missing`); for (const f of m.faces) assert.ok(f.p.length > 2 && f.p.every(point) && f.n.every(Number.isFinite), kind + ': a broken side'); }
});

// ---- Out the window, with nothing on the end of the brush ----
const flat = (q, u = q[0]) => { let n = [0, 0, 0]; for (let i = 1; i < q.length - 1; i++) { const [a, b] = [q[i], q[i + 1]].map(p => p.map((v, k) => v - u[k])); n = n.map((v, k) => v + a[(k + 1) % 3] * b[(k + 2) % 3] - a[(k + 2) % 3] * b[(k + 1) % 3]); } return n; }; // which way a side faces, whatever shape it is
const eye = (w = null, look = 'clear') => { // a windshield that isn't there
  const c = new Proxy({}, { get: (t, k) => t[k] ?? (() => ({ addColorStop() {} })), set: (t, k, v) => (t[k] = v, true) }), s = new Scene({ getContext: () => c }); s.pen = c;
  s.resize(390, 330, 1); s.tree = () => null; if (w) s.show(w, look); else Object.assign(s, { L: LOOKS[look], t: 0, sunB: 180, hor: 155, f: 284, up: 2.5 }); return s;
};
test('a roof’s gable ends face out', () => {
  for (const [kind, vs] of [['barn', [0]], ['church', [0]], ['school', [0]], ['silo', [0]], ['light', [0]], ['house', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]]]) for (const v of vs) {
    const ends = mesh(kind, v).faces.filter(f => f.p.length !== 4 && Math.abs(f.n[2]) < 0.01), mid = p => [0, 1].map(i => p.reduce((t, q) => t + q[i], 0) / p.length); assert.equal(ends.length, 2, kind + v);
    const [a, b] = ends.map(f => mid(f.p)); for (const [f, at, from] of [[ends[0], a, b], [ends[1], b, a]]) assert.ok((at[0] - from[0]) * f.n[0] + (at[1] - from[1]) * f.n[1] > 0, `${kind + v}: the gable at ${at} faces in`);
  }
});
test('what’s nearest is what you see: no holes in a building, and nothing shows through it', () => {
  const s = eye(), kinds = [['barn', 0], ['church', 0], ['school', 0], ['house', 0], ['house', 1], ['lookout', 0], ['gas', 0], ['drivein', 0], ['cow', 0]];
  for (const [kind, v] of kinds) for (const az of [-60, -30, 0, 30, 60, 150]) for (const off of [0, 35]) { // `off` is how far round the car's pointing from it
    const a = az * Math.PI / 180, h = (az + 180 + off) * Math.PI / 180, C = [Math.sin(a) * 32, -Math.cos(a) * 32, 2.5], m = mesh(kind, v), all = []; Object.assign(s, { cx: C[0], cy: C[1], sn: Math.sin(h), cs: Math.cos(h) });
    s.shape = q => { all.push(q); return false; }; s.mesh({ x: 0, y: 0, face: 0, m }, 0, 32); // face 0 is north, which is less y on the map
    const sides = list => list.map(q => ({ q, n: flat(q) })), real = sides(m.faces.map(f => f.p.map(p => [p[0], -p[1], p[2]]))), painted = sides(all); let hit = 0, bad = 0;
    const far = ({ q, n }, d) => { // how far along d the ray from the car goes through this side, if it does
      const t = q[0].reduce((x, v, k) => x + (v - C[k]) * n[k], 0) / d.reduce((x, v, k) => x + v * n[k], 0); if (!(t > 0)) return Infinity;
      const big = n.map(Math.abs), [i, j] = big[2] >= Math.max(big[0], big[1]) ? [0, 1] : big[0] >= big[1] ? [1, 2] : [0, 2], x = C[i] + d[i] * t, y = C[j] + d[j] * t; let c = false;
      q.forEach((p, k) => { const o = q[(k + 1) % q.length]; if ((p[j] > y) !== (o[j] > y) && x < (o[i] - p[i]) * (y - p[j]) / (o[j] - p[j]) + p[i]) c = !c; }); return c ? t : Infinity;
    };
    for (let u = -1; u <= 1; u += 0.08) for (let z = 0.1; z < m.tall; z += 0.7) {
      const d = [Math.cos(a) * u * m.r - C[0], Math.sin(a) * u * m.r - C[1], z - C[2]], near = Math.min(...real.map(f => far(f, d))); if (near === Infinity) continue;
      hit++; const top = painted.map(f => far(f, d)).findLast(t => t < Infinity) ?? Infinity; if (Math.abs(top - near) > 1e-4) bad++;
    }
    assert.ok(hit > 60 && bad <= hit * 0.01, `${kind + v} from ${az} degrees: ${bad} of ${hit} are wrong`);
  }
});
test('a few birds go over on a dry day with some light in it, above the hills, and never by a signpost', () => {
  const w = makeWorld(MAPS[0].world), pose = { x: 100, y: 100, h: w.ridge * 90 + 180 };
  const flown = (look, o = {}, secs = 300) => { // where each one is, twice a second
    const s = eye(w, look), birds = s.birds, all = []; let at = null; s.pen.quadraticCurveTo = (a, b, x, y) => { at?.push([x, y]); }; s.birds = function (o) { at = []; birds.call(this, o); all.push({ t: this.t, flock: this.flock, at: at.filter((_, i) => i % 2 === 0) }); at = null; };
    for (let t = 0; t < secs; t += 0.5) s.render(pose, { t, clear: 60, ...o }); return { s, all, flocks: new Set(all.map(f => f.flock).filter(Boolean)) };
  };
  for (const [look, L] of Object.entries(LOOKS)) {
    const { s, all, flocks } = flown(look), some = ['clear', 'morning', 'gold', 'dusk'].includes(look); assert.equal(!!L.birds, some); if (!some) { assert.equal(flocks.size, 0, look); continue; }
    assert.ok(flocks.size >= 5 && flocks.size <= 11, `${look}: ${flocks.size} flocks in five minutes`); for (const f of flocks) assert.ok(f.all.length >= 4 && f.all.length <= 7);
    assert.ok(all.filter(f => f.at.length > 3).length > 40, 'and they’re in view'); for (const f of all) for (const [x, y] of f.at) if (x >= 0 && x <= 390) { const hills = s.hor - s.H * s.rise(s.h + Math.atan((x - 195) / s.f) * 180 / Math.PI, 1); assert.ok(y < hills - 2 && y > 0, `${look}: a bird at ${y.toFixed(0)}, and the hills at ${hills.toFixed(0)}`); }
  }
  assert.equal(flown('clear', { clear: 6 }).flocks.size, 0, 'a junction coming up'); assert.equal(flown('clear', { clear: NaN }).flocks.size, 0, 'stopped at one'); assert.equal(flown('clear', { read: 'a sign' }).flocks.size, 0, 'a sign to read');
  { const { s, all } = flown('clear', {}, 60), f = all.find(f => f.at.length)?.flock; s.flock = f; s.render(pose, { t: f.t + 4, read: 'a sign' }); s.render(pose, { t: f.t + 4.6, read: 'a sign' }); assert.equal(s.flock, null, 'a sign comes up, and they’re gone'); }
  const held = flown('clear', { still: true }).all.filter(f => f.at.length), of = new Map(); for (const f of held) { const was = of.get(f.flock); if (was) assert.deepEqual(f.at, was, 'they hang there, for anybody who’d rather things didn’t move'); else of.set(f.flock, f.at); } assert.ok(of.size > 2);
});
// Every corner of what `part` (guard, wire...) puts on the glass from here, a shape at a time.
const inked = (s, part, pose) => {
  const all = [], was = s[part]; let at = null; s.pen.moveTo = (x, y) => { at?.push(x, y); }; s.pen.lineTo = s.pen.moveTo; s.pen.closePath = () => { if (at) { all.push(at); at = []; } };
  s[part] = function (...a) { at = []; was.apply(this, a); at = null; }; s.render(pose, { t: 0 }); delete s[part]; return all.filter(q => q.length);
};
const onGlass = q => { for (let i = 0; i < q.length; i += 2) if (q[i] >= 0 && q[i] <= 390 && q[i + 1] >= 0 && q[i + 1] <= 330) return true; return false; };
test('a bridge has its railings till you’re off it, on both sides', () => {
  let n = 0;
  for (const w of worlds.slice(0, 6)) { const s = eye(w); for (const e of w.edges) for (const c of e.crossings.filter(c => c.kind === 'river' && !c.covered)) for (const dir of [1, -1]) for (const on of [-6, 0, 6]) { // `on` metres past the middle. By 6 the last of the left one is out of the side window
    const t = new Trip(w, { from: dir > 0 ? e.a : e.b, first: e.id, to: -1 }); t.s = (dir > 0 ? c.s : e.len - c.s) + on / 135; const seen = inked(s, 'guard', t.pose()).filter(onGlass); n++;
    for (const side of on > 0 ? [1] : [-1, 1]) assert.ok(seen.some(q => (q[0] - 195) * side > 0), `${w.seed}: no railing on the ${side > 0 ? 'right' : 'left'} ${on} m past the middle`);
  } }
  assert.ok(n > 60, String(n));
});
test('the wires overhead are wires, however close they come', () => {
  let n = 0;
  for (const { w, setup, id } of sets.map(trip)) for (const q of inked(eye(w), 'wire', new Trip(w, setup).pose())) for (const [i, j] of [[0, 6], [2, 4]]) if (onGlass(q.slice(i, i + 2)) && ++n) assert.ok(Math.hypot(q[i] - q[j], q[i + 1] - q[j + 1]) < 14, `${id}: ${Math.hypot(q[i] - q[j], q[i + 1] - q[j + 1])} across`);
  assert.ok(n > 200, String(n));
});
// Everything beside the roads of a county, by name, with the points where it meets the ground, and how far any point is from the edge of a road, the river or the track.
const survey = w => {
  const set = dress(w), names = new Map(Object.keys(MESH).flatMap(k => Array.from({ length: 12 }, (_, v) => [mesh(k, v), k]))), squares = new Map(), key = (x, y) => Math.floor(x / 20) + ',' + Math.floor(y / 20);
  const lay = (line, half, what) => line?.slice(1).forEach((b, i) => { for (const k of new Set([-20, 0, 20].flatMap(x => [-20, 0, 20].map(y => key(b[0] + x, b[1] + y))))) { if (!squares.has(k)) squares.set(k, []); squares.get(k).push([line[i], b, half, what]); } });
  for (const r of set.roads) lay(r.line, r.half, 'a road'); lay(set.river, 8, 'the river'); lay(set.rail, 3, 'the track');
  const off = ([x, y], where) => Math.min(99, ...(squares.get(key(x, y)) ?? []).filter(l => l[3] === where).map(([a, b, half]) => { const vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy))); return Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t) - half; }));
  const things = [...set.grid.values()].flat().map(it => {
    const a = (it.face ?? 0) * Math.PI / 180, at = (u, v) => [it.x + u * Math.cos(a) + v * Math.sin(a), it.y + u * Math.sin(a) - v * Math.cos(a)], wide = it.sign ? 2.8 : it.town ? Math.max(4.6, it.town.name.length * 0.62 + 1.4) / 2 : 0;
    const low = (it.m?.faces ?? []).flatMap(f => f.p).concat((it.m?.struts ?? []).flatMap(s => [s.a, s.b])).filter(p => p[2] < 3);
    return { it, name: it.tree ?? (it.wire ? 'pole' : it.rail ? 'railing' : names.get(it.m) ?? (it.sign ? 'sign' : 'town board')), at, points: it.rail ?? (low.length ? low.map(p => at(p[0], p[1])) : wide ? [at(-wide, 0), at(wide, 0)] : [[it.x, it.y]]) };
  });
  return { set, things, off };
};
test('nothing stands on a road, on the track, in the water or in somebody’s house', () => {
  const wrong = [], count = {};
  for (const w of [...worlds.slice(0, 6), ...days('2027-01-05', 6).map(d => buildTrip(daySpec(d)).w)]) {
    const { things, off } = survey(w), houses = things.filter(t => t.name === 'house' || t.name === 'shop'), say = (t, where) => wrong.push(`${w.seed}: a ${t.name} at ${t.it.x | 0}, ${t.it.y | 0} is in ${where}`);
    for (const t of things) {
      count[t.name] = (count[t.name] ?? 0) + 1; if (t.name === 'covered' || t.name === 'closed') continue; // which are meant to be
      for (const where of ['a road', 'the river', 'the track']) if (!(where === 'the river' && t.it.rail) && t.points.some(p => off(p, where) < 0)) say(t, where);
      if (t.name === 'crossbuck' && off([t.it.x, t.it.y], 'the track') < 1.4) say(t, 'the way of a train');
      if (!t.it.rail && t.points.some(([x, y]) => w.lakes.some(l => inside(l.pts, x / 135, y / 135)))) say(t, 'a lake');
      const [hw, hd] = [3.6, 3.2]; for (const h of houses) if (h !== t && Math.hypot(h.it.x - t.it.x, h.it.y - t.it.y) < 14 && t.points.some(([x, y]) => { const a = h.it.face * Math.PI / 180, dx = x - h.it.x, dy = y - h.it.y; return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) < hw && Math.abs(dx * Math.sin(a) - dy * Math.cos(a)) < hd; })) say(t, `a ${h.name}`);
    }
  }
  assert.deepEqual(wrong, []); for (const [k, least] of Object.entries({ house: 900, shop: 60, pole: 900, bale: 2000, heifer: 2000, crossbuck: 60, mailbox: 250, railing: 200, 'town board': 150, sign: 150, oak: 2000 })) assert.ok(count[k] > least, `${count[k]} of ${k}`); // and it's not because there's nothing there
});
test('the driver only says there are cows when there are, near enough to see and with nothing in the way, and never by the giant one', () => {
  let yes = 0, no = 0; for (const b of ['barlow-2', 'pickett-1', 'percolator-2', 'any-0-chatty0abcde'].map(id => sets.find(s => s.id === id) ?? randomSpec(id.slice(6), 0)).map(trip)) for (const look of ['clear', 'fog', 'night']) {
    const s = new Scene({ getContext: () => ({}) }); s.show(b.w, look); s.W = 390; s.f = 260; const cows = [], rest = []; for (const l of s.set.grid.values()) for (const it of l) if (it.m !== undefined) (HEIFERS.has(it.m) ? cows : rest).push(it);
    const giant = b.w.marks.filter(m => m.kind === 'cow' && !m.gone);
    for (const e of b.w.edges) { const t = new Trip(b.w, { from: e.a, first: e.id, to: -1 }); for (let left = 20; left < e.len * 135 - 20; left += 12) { const p = t.poseAt(left), sees = s.cows(p); if (!sees) { no++; continue; } yes++;
      assert.notEqual(look, 'night'); assert.ok(!giant.some(m => Math.hypot(m.x * 135 - p.x, m.y * 135 - p.y) < 400));
      const ahead = cows.filter(c => { const d = Math.hypot(c.x - p.x, c.y - p.y), a = norm(Math.atan2(c.x - p.x, p.y - c.y) * 180 / Math.PI - p.h); return d < 75 && Math.abs(a) < 40 && !rest.some(o => { const [cx, cy, ox, oy] = [c.x - p.x, c.y - p.y, o.x - p.x, o.y - p.y], on = (ox * cx + oy * cy) / d; return on > 2 && on < d - 1 && Math.abs(ox * cy - oy * cx) / d < 2; }); }); assert.ok(ahead.length > 1, `${b.id} ${look}: ${ahead.length} cows`); } } // two of them at least, with nothing at all standing between
  }
  assert.ok(yes > 40 && no > yes * 4, `${yes} times out of ${yes + no}`);
});
test('there’s a painted board just before you get there, off the road and in plain sight, but not at home, at his old house or at the cemetery', () => {
  const none = b => b.id.endsWith('-home') || ['the house', 'home', 'flowers', 'roses'].includes(b.circle); let n = 0, without = 0, aside = 0; const wrong = [], words = new Map();
  for (const b of [...sets, ...days('2026-12-29', 40).map(daySpec), ...any(1, 20), ...any(2, 20)].map(trip)) {
    assert.equal(!b.board, none(b), `${b.id}: “${b.note}” ${b.board}`); if (!b.board) continue; words.set(b.note, b.board); assert.ok(b.board.split('|').every(l => l.length < 11 && l === l.toUpperCase()), b.board);
    const { w, setup } = b, s = eye(w, b.look), { things, off } = survey(w), to = w.nodes[setup.to]; assert.equal(s.theirs, null, 'and not till they’re nearly there');
    for (const { edge } of to.arms) { // whichever way they come
      const e = w.edges[edge], t = new Trip(w, { from: e.a === to.id ? e.b : e.a, first: edge, to: to.id }), car = t.poseAt(15), m = !to.town && w.marks.find(m => m.node === to.id && !m.gone && !m.fresh), way = p => norm(Math.atan2(p.x - car.x, car.y - p.y) * 180 / Math.PI - car.h), mark = m && way({ x: m.x * 135, y: m.y * 135 }), side = Math.sign(mark) || 1, turn = m ? mark - 12 * side : null, look = s.putUp(b.board, car, turn, side), it = s.theirs; n++; if (!it) { without++; continue; }
      const a = it.face * Math.PI / 180, half = it.m.board.w / 2, ends = [-half, half].map(u => [it.x + u * Math.cos(a), it.y + u * Math.sin(a)]), d = Math.hypot(it.x - car.x, it.y - car.y), at = `${b.id}, by road ${edge}: ${b.board}`; if (Math.abs(norm(way(it) - look)) > 29) aside++;
      if (ends.some(p => ['a road', 'the river', 'the track'].some(x => off(p, x) < 0) || w.lakes.some(l => inside(l.pts, p[0] / 135, p[1] / 135)))) wrong.push(`${at} is in the way`); if (d < 7 || d > 22) wrong.push(`${at} is ${d.toFixed(0)} m off`);
      if (things.some(o => o.name !== 'covered' && Math.hypot(o.it.x - it.x, o.it.y - it.y) < 1.5)) wrong.push(`${at} is up against something`); if (m && !(norm(mark - look) * side > 8.9 && norm(mark - look) * side < 22.1)) wrong.push(`${at}, and what they came for is ${norm(mark - look).toFixed(0)}° off`);
      for (let k = 1; k < 20; k++) { const x = car.x + (it.x - car.x) * k / 20, y = car.y + (it.y - car.y) * k / 20, h = things.find(({ name, it: h }) => ['house', 'shop', 'barn', 'church'].includes(name) && Math.hypot(h.x - x, h.y - y) < 3); if (h) wrong.push(`${at} is behind a ${h.name}`); }
    }
  }
  assert.deepEqual(wrong, []); assert.ok(n > 200 && without <= n * 0.02 && aside <= n * 0.05, `${n} ways in, ${without} without room for one, and ${aside} out of the corner of your eye`); assert.ok(new Set(words.values()).size > 38);
});
test('a junction is one piece of road, from the mouth of each road to the next, and the car stays on it', () => {
  const kinds = new Set(); let n = 0, least = 9;
  for (const w of worlds.slice(0, 12)) { const set = dress(w); for (const node of w.nodes) {
    const pad = set.pads[node.id], cls = node.arms.map(a => w.edges[a.edge].cls).sort(); kinds.add(cls.length > 2 ? 'junction' : cls[0] === cls[1] ? 'bend' : 'bend and change');
    for (const a of node.arms) { const r = set.roads[a.edge], [x, y, nx, ny] = r.run.at(r.e.a === node.id ? 0 : -1); for (const s of [-1, 1]) for (const [ring, half] of [[pad.pts, r.half], [pad.verge, r.half + 1.5]]) assert.ok(inside(ring, x + nx * s * (half - 0.2), y + ny * s * (half - 0.2)), `${w.seed}: junction ${node.id} doesn’t meet the road at ${a.bearing}`); }
  } }
  const off = (x, y, line, shut) => Math.min(...line.map((a, i) => { const b = line[i + 1] ?? (shut ? line[0] : a), vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t); }));
  for (const spec of sets.filter((_, i) => i % 2)) { const b = trip(spec), set = dress(b.w), t = new Trip(b.w, b.setup); t.go();
    for (let i = 0; i < 9000 && t.state !== 'arrived'; i++) { if (t.ready && !t.call) t.say(follow(b, t)); t.tick(1 / 30); if (i % 3 || t.left > 20 && t.e.len * 135 - t.left > 20) continue;
      const { x, y } = t.pose(), r = set.roads[t.e.id], room = Math.max(r.half - off(x, y, r.run), ...set.pads.filter(p => Math.hypot(p.x - x, p.y - y) < 14).map(p => (inside(p.pts, x, y) ? 1 : -1) * off(x, y, p.pts, true))); least = Math.min(least, room); n++; } }
  assert.equal(kinds.size, 3); assert.ok(n > 500, String(n)); assert.ok(least > 0.8, `the car’s ${least} m from the grass`);
});

test('told where they are, it’s the road they’re on, the nearest thing to them that’s there and on the map, and the square it’s in', () => {
  const FAR = { just: [0.05, 0.126], 'a quarter of a mile': [0.124, 0.376], 'half a mile': [0.374, 0.626], 'three quarters of a mile': [0.624, 0.876], 'a mile': [0.874, 1.126], 'a mile and a quarter': [1.124, 1.376], 'a mile and a half': [1.374, 1.626], 'nearly two miles': [1.624, 1.876], 'two miles': [1.874, 2.126] }, seen = new Set(); let bare = 0, n = 0;
  for (const spec of [...sets, ...any(2, 6), ...fresh(1, 6)]) { const { w } = trip(spec); for (const e of w.edges) for (const dir of [1, -1]) for (const k of [0.02, 0.3, 0.55, 0.9]) {
    const s = e.len * k, text = whereabouts(w, { e, dir, s }, 90), at = dir > 0 ? s : e.len - s, m = text.match(/^(Route \d+|the gravel road|the county road|a road that’s newer than the map), (?:(at|right by|(?:just|a |half|three|nearly|two|about).*? (?:past|short of)) (.+), )?heading east\. That’s square ([A-Z]\d)\.$/); assert.ok(m, text); n++;
    assert.equal(m[1], e.unmapped ? 'a road that’s newer than the map' : e.routes.length ? `Route ${e.routes[0]}` : `the ${e.cls === 'gravel' ? 'gravel' : 'county'} road`); if (!m[3]) { bare++; assert.ok(!placeName(w, e.a) && !placeName(w, e.b) && !e.crossings.length && !w.marks.some(x => x.edge === e.id && !x.gone && !x.fresh), text); continue; }
    const there = [[placeName(w, e.a), 0], [placeName(w, e.b), e.len], ...w.marks.filter(x => x.edge === e.id && !x.gone && !x.fresh).map(x => [KINDS[x.kind].the, x.s]), ...e.crossings.map(c => [c.kind === 'rail' ? 'the tracks' : c.covered ? 'the covered bridge' : 'the bridge', c.s])].filter(([name]) => name).map(([name, x]) => [name, (at - x) * dir]).sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]));
    const near = there[0][1], said = there.filter(([name, d]) => name === m[3] && Math.abs(d) < Math.abs(near) + 1e-9), [, long, way] = m[2].match(/^(.+) (past|short of)$/) ?? [null, m[2]]; assert.ok(said.length, `${spec.id}: ${text}`); seen.add(long);
    if (!way) { assert.ok(Math.abs(near) < 0.06, text); continue; } const [lo, hi] = FAR[long] ?? [2.1, 99]; assert.ok(said.some(([, d]) => (d > 0) === (way === 'past') && Math.abs(d) >= lo && Math.abs(d) <= hi), `${text} It’s ${near}`); assert.ok(!FAR[long] || !/about/.test(long));
  } }
  assert.ok(['just', 'at', 'right by', 'half a mile'].every(x => seen.has(x)) && seen.size > 6); assert.ok(bare < n / 5, `${bare} of ${n} have nothing to go by`);
});

test('a link to the map has letters in it that go by the map: the same every time, and not the same for another trip or another county', () => {
  const all = [...sets, ...any(1, 20), ...fresh(2, 20)].map(trip), marks = all.map(markOf); for (const m of marks) assert.match(m, /^[a-z0-9]{5}$/); assert.equal(new Set(marks).size, marks.length); assert.equal(markOf(buildTrip(tripSpec('lakes', 1))), markOf(trip(tripSpec('lakes', 1))));
  const b = buildTrip(tripSpec('lakes', 1)), was = markOf(b), changes = [w => { w.nodes[3].x += 0.05; }, w => { w.marks[2].kind = w.marks[2].kind === 'barn' ? 'church' : 'barn'; }, w => { w.edges[4].cls = w.edges[4].cls === 'gravel' ? 'road' : 'gravel'; }, w => { w.nodes.find(n => n.town).town.name = 'Elsewhere'; }]; for (const f of changes) { const c = structuredClone({ w: b.w, setup: b.setup }); assert.equal(markOf(c), was); f(c.w); assert.notEqual(markOf(c), was, f); }
});

test('while somebody else has the map the driver doesn’t say it’s yours, and then does again', () => {
  const yours = s => /one with the map|your map/.test(s), deal = () => [LINES.junction, LINES.closed].flatMap(l => Array.from({ length: 80 }, () => line(l))).filter(yours).length; assert.ok(deal() > 5); mapless(true); assert.equal(deal(), 0); mapless(false); assert.ok(deal() > 5); assert.ok(!LINES.pair.some(yours));
});
