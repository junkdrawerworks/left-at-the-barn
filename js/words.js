// The road in words, for anybody who can't see it, or can't look from the road to the map in time: what goes by, a line at a time, and every junction on the map with the roads out of
// it. Both go by the same roads and use the same words for what's along them, so the one can be found on the other. Nothing here says where the car is, and nothing here draws anything.
import { KINDS, along, bearing, norm, other, inside, ways, hears } from './world.js';
import { folds, legible, square } from './paper.js';
import { placeName } from './trips.js';

const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const point = b => POINTS[Math.round(b / 45 + 8) % 8]; // which way that is, as the compass on the dash has it
const a = kind => `${/^[aeiou]/.test(KINDS[kind].name) ? 'an' : 'a'} ${KINDS[kind].name}`, cap = s => s[0].toUpperCase() + s.slice(1), side = k => `on the ${k > 0 ? 'right' : 'left'}`;
const list = (l, and = 'and') => (l.length > 1 ? `${l.slice(0, -1).join(', ')} ${and} ${l.at(-1)}` : l[0]);

// ---- A road, from one junction to the next ----
// Two roads that meet at a bend are one road. So it's all the way from this junction to one where there's something to decide, or with `ends`, which is for the map, to the next place that has an
// entry of its own. The map has it without what's been built since. -> each stretch of it, which way that's gone along and how far on it starts, and what there is beside it.
export function road(w, first, from, ends = null) {
  const run = [], next = (n, e) => n.arms.map(x => w.edges[x.edge]).find(x => x !== e && !(ends && x.unmapped)); let e = w.edges[first], n = w.nodes[from], len = 0;
  for (;;) { run.push({ e, dir: e.a === n.id ? 1 : -1, s: len }); len += e.len; n = w.nodes[other(e, n.id)]; if ((ends ? ends(n) : n.arms.length !== 2) || n.id === from) break; e = next(n, e); }
  const it = { run, len, from, to: n.id }; it.things = things(w, it, !!ends); return it;
}
const spot = ({ run, len }, s) => { s = Math.max(0, Math.min(len, s)); const r = run.findLast(r => r.s <= s), p = along(r.e, r.dir > 0 ? s - r.s : r.e.len - s + r.s); return { x: p.x, y: p.y, dx: p.dx * r.dir, dy: p.dy * r.dir }; };
// What there is along it, in the order it comes. Bends, water and woods are looked for from whichever end has the lower number and turned round for the other, or a bend that only just is one might be there one way and not the other.
function things(w, it, printed) {
  const { run, len } = it, flip = run[0].e.id > run.at(-1).e.id || (run.length === 1 && run[0].dir < 0), all = []; let s = 0;
  const lay = flip ? shape(w, { len, run: [...run].reverse().map(({ e, dir }) => { const r = { e, dir: -dir, s }; s += e.len; return r; }) }).map(t => ({ ...t, s: len - t.end, end: len - t.s, side: -t.side })) : shape(w, it);
  for (const t of lay) if (t.kind !== 'woods') all.push(t); else { // there's only the end of them to say, if that's where it sets off from
    const from = t.s > STEP, to = t.end < len - STEP; if (from) all.push({ kind: 'in', s: t.s }); if (to) all.push({ kind: 'out', s: t.end }); if (!from && !to) all.push({ kind: 'woods', s: 0 });
  }
  run.forEach(({ e, dir, s }, i) => {
    const at = v => s + (dir > 0 ? v : e.len - v), was = run[i - 1]?.e, n = w.nodes[dir > 0 ? e.a : e.b]; if (was && was.cls !== e.cls) all.push({ kind: 'change', s, e });
    for (const c of e.crossings) all.push({ kind: c.kind === 'rail' ? 'rail' : c.covered ? 'covered' : 'bridge', s: at(c.s), at: [c.x, c.y] });
    for (const m of w.marks) if (!(printed ? m.fresh : m.gone)) {
      if (m.edge === e.id) all.push({ kind: 'mark', m, s: at(m.s), side: m.side * dir, at: [m.mx, m.my] });
      else if (i && m.node === n.id) { const p = spot(it, s - 0.01), q = spot(it, s + 0.01); all.push({ kind: 'mark', m, s, side: across({ x: n.x, y: n.y, dx: p.dx + q.dx, dy: p.dy + q.dy }, m), at: [m.mx, m.my] }); } // it's at a bend, or what was only a bend when the map was printed: on the inside of it or the outside
    }
  });
  return all.sort((a, b) => a.s - b.s);
}
const across = (p, { x, y }) => Math.sign(p.dx * (y - p.y) - p.dy * (x - p.x)); // which side of the road that is: 1 for the right
const STEP = 0.05, SHORE = 0.4, BENDS = 25, LEAST = 20, SHARP = 100; // in miles, how often it's looked at, and how near a lake is to be seen over the fields. And in degrees, how much it turns in a mile to be bending at all, how far round it has to go, and how much in a mile is a sharp one
function shape(w, it) {
  const { len } = it, out = [], head = []; for (let s = 0.07; s <= len - 0.07; s += STEP) { const p = spot(it, s - 0.07), q = spot(it, s + 0.07), h = bearing(q.x - p.x, q.y - p.y); head.push([s, head.length ? head.at(-1)[1] + norm(h - head.at(-1)[1]) : h]); }
  const turn = i => { const p = head[Math.max(0, i - 3)], q = head[Math.min(head.length - 1, i + 3)], r = (q[1] - p[1]) / (q[0] - p[0]); return Math.abs(r) < BENDS ? 0 : Math.sign(r); };
  for (let i = 0, j; i < head.length; i = j) { const t = turn(i); for (j = i + 1; j < head.length && turn(j) === t;) j++; const by = Math.abs(head[j - 1][1] - head[i][1]); if (t && by >= LEAST) { const s = head[i][0], end = head[j - 1][0]; out.push({ kind: by >= 45 && by / (end - s) >= SHARP ? 'sharp' : 'bend', s, end, side: t }); } }
  const all = Array.from({ length: Math.ceil(len / STEP) + 1 }, (_, i) => ({ s: Math.min(len, i * STEP), ...spot(it, i * STEP) }));
  for (const l of w.lakes) { // the nearest it comes to the water
    let best = null; for (const p of all) for (const [x, y] of l.pts) { const d = Math.hypot(x - p.x, y - p.y); if (!best || d < best.d) best = { d, p, x, y }; }
    if (best.d < SHORE && best.p.s > 0.2 && best.p.s < len - 0.2) out.push({ kind: 'lake', l, s: best.p.s, end: best.p.s, side: across(best.p, best), at: [l.x, l.y] });
  }
  const runs = []; for (const p of all) if (w.woods.some(b => inside(b.pts, p.x, p.y))) { const r = runs.at(-1); if (r && p.s - r[1] < 0.25) r[1] = p.s; else runs.push([p.s, p.s]); } // a gap you'd hardly notice isn't one
  for (const [s, end] of runs) if (end - s > 0.3) out.push({ kind: 'woods', s, end, side: 0 });
  return out;
}

// What each of them is, on the map and going by.
const ROAD = { hwy: 'a highway', road: 'a county road', gravel: 'gravel' };
const said = t => ({ mark: () => `${a(t.m.kind)} ${side(t.side)}`, lake: () => `a lake ${side(t.side)}`, rail: () => 'over the tracks', bridge: () => 'a bridge over the river', covered: () => 'through the covered bridge',
  woods: () => 'woods all the way', in: () => 'into the woods', out: () => 'out of the woods', bend: () => `the road bends ${t.side > 0 ? 'right' : 'left'}`, sharp: () => `a sharp bend to the ${t.side > 0 ? 'right' : 'left'}`, change: () => `${ROAD[t.e.cls]} from here` })[t.kind]();

// ---- Going by ----
// What there is to say, a line at a time, for one trip. `seen` is whether something that many metres off can be seen, in this weather, and `sight` how far off a sign can be read. There's
// `heading` if the compass works, and if it's stuck there are the mountains, on a day you can see them. And `lakes` is whether you could see one: it's flat and it's off across the fields, so it's gone in
// the fog, and in the dark, long before a barn is. That's all anybody at the window would have.
const M = 135, AHEAD = 40, NEAR = 55, BOARD = 78, CORNER = 100; // metres: to a mile; how far off something's said, so it's been said by the time it goes by; and how near the junction they are when they can see what the roads are, when they're at a town's board, and when they'd be looking at the corners
export class Passing {
  constructor(w, { heading, mountains, lakes, seen, sight }) { this.w = w; this.o = { heading, mountains, lakes, seen, sight }; this.road = null; this.known = new Map(); }
  // Where they're pointing, as the end of a line: ", heading east".
  facing(h) {
    const { heading, mountains } = this.o; if (heading) return `, heading ${point(h)}`; if (!mountains) return ''; // the ridge is along one whole side of the county
    const off = norm(this.w.ridge * 90 - h), far = Math.abs(off); return far > 105 ? '' : `, with the mountains ${far <= 40 ? 'ahead' : side(off)}`;
  }
  // The road they're on, from the last junction there was, and how far along it they are.
  find({ e, dir, s }) {
    const key = (e, dir) => e.id * 2 + (dir > 0); let it = this.known.get(key(e, dir));
    if (!it) {
      let n = this.w.nodes[dir > 0 ? e.a : e.b], first = e; while (n.arms.length === 2) { first = this.w.edges[n.arms.find(x => x.edge !== first.id).edge]; n = this.w.nodes[other(first, n.id)]; if (first === e) break; }
      it = road(this.w, first.id, n.id); for (const r of it.run) this.known.set(key(r.e, r.dir), it);
    }
    return { it, at: it.run.find(r => r.e === e).s + s };
  }
  // -> what there is to say now, the first of it first. `gone` is on what's no use once they've turned.
  tick(trip) {
    if (trip.state === 'parked' || trip.state === 'arrived' || trip.spin) return [];
    const out = [], say = (text, gone = false) => out.push({ text: cap(text) + '.', gone }), { w } = this, { e, dir } = trip, { it, at } = this.find(trip), node = w.nodes[trip.node];
    if (this.road?.it !== it || at < this.road.at - 0.01) { // they've turned at a junction, or turned round, or only just set off. It can be the same road again, if it goes round and comes back to where it started
      const was = this.road, h = trip.headingAt(0), back = was && was.it.run.some(r => r.e === e && r.dir !== dir); this.road = { it, e, told: new Set(back || !was ? it.things.filter(t => t.s <= at) : []) };
      if (!was) say(`on ${e.cls === 'gravel' ? 'a gravel road' : ROAD[e.cls]}${this.facing(h)}`); else if (back) { const f = this.facing(h); if (f) say(f.slice(2)); }
      else { const arm = w.nodes[it.from].arms.find(x => x.edge === e.id), f = this.facing(arm.bearing); say(was.e.cls === e.cls && ways(w, it.from, was.e.id).straight === e.id ? `straight on${f}` : `onto ${e.cls === 'gravel' ? 'a gravel road' : ROAD[e.cls]}${f}`); }
    }
    const r = this.road; r.e = e; r.at = at;
    for (const t of it.things) {
      if (t.kind === 'rail' && !r.told.has(t.s) && !r.told.has(t) && (t.s - at) * M < this.o.sight) { r.told.add(t.s); say('tracks ahead'); }
      const lead = { mark: AHEAD, lake: AHEAD, bend: 12, sharp: 12, covered: 16, bridge: 12, rail: 5 }[t.kind] ?? 0; if (r.told.has(t) || (t.s - at) * M > lead) continue;
      r.told.add(t); if (t.kind !== 'lake' || this.o.lakes) say(said(t));
    }
    if (r.near !== node.id) { r.near = node.id; r.asked = r.roads = r.town = false; }
    const left = trip.left, exits = ways(w, node.id, e.id), way = k => (k === 'straight' ? 'straight on' : k), to = k => (k === 'straight' ? 'straight on' : `to the ${k}`), keys = ['left', 'straight', 'right'].filter(k => exits[k] !== undefined);
    if (trip.asked && !r.asked && this.o.seen(left)) { r.asked = true; const bears = exits.straight === undefined && keys.find(k => hears(w, node.id, e.id).straight === exits[k]); say(`a junction: ${list(keys.map(k => (k === bears ? `bearing ${k}` : way(k))), 'or')}`, true); }
    if (node.town && !r.town && left < BOARD && this.o.seen(left)) { r.town = true; say('into a town'); }
    if (left < CORNER && node.arms.length > 2) for (const m of w.marks) if (m.node === node.id && !m.gone && !r.told.has(m)) {
      const [x, y] = trip.spot(0); if (!this.o.seen(Math.hypot(m.x - x, m.y - y) * M)) continue; r.told.add(m);
      const off = norm(bearing(m.x - node.x, m.y - node.y) - node.arms.find(x => x.edge === e.id).bearing - 180), far = Math.abs(off); say(`${a(m.kind)} ${far < 20 ? 'straight ahead' : `on the ${far < 85 ? 'far ' : far > 95 ? 'near ' : ''}${off > 0 ? 'right' : 'left'} corner`}`, true);
    }
    if (trip.asked && !r.roads && left < NEAR) {
      r.roads = true; const of = cls => keys.filter(k => w.edges[exits[k]].cls === cls).map(way), big = of('hwy'), rough = of('gravel'), shut = keys.filter(k => w.edges[exits[k]].closed);
      if (big.length) say(`a highway goes ${list(big)}`, true); if (rough.length) say(`gravel ${list(rough)}`, true); for (const k of shut) say(`the road ${to(k)} is shut`, true);
    }
    return out;
  }
}

// ---- On the map ----
// Every junction and town that's on it, by its square, and each road out of there with what's beside it in the order they'd come to it, as far as the next one. It's as it was printed, so there's no
// word of what's changed since. And what can't be read on the copy in their lap can't be read here: `wear` is what's happened to it, `circle` and `start` are what's circled on it, and `labels` is
// where js/map.js has put the names and the numbers.
export function junctions(w, { wear = null, circle = null, start = null } = {}, labels = null) {
  const hole = wear?.spot, under = ({ x, y }) => !!hole && Math.hypot(x - hole.x, y - hole.y) < hole.r, HOLE = wear?.hole ? 'torn away' : 'under the coffee', clear = (x, y) => legible(w, wear, x, y);
  // A name's across the paper, so it's all of it that has to be clear of the coffee, and none of it on the fold that goes across. The ones going up only take a letter or two.
  const written = text => { const l = labels?.find(l => l.text === text), wide = (l?.wide ?? 1) / 2; return !!l && !(hole && Math.hypot(Math.max(0, Math.abs(l.x - hole.x) - wide), l.y - hole.y) < hole.r) && !(wear?.worn && folds(w).y.some(y => Math.abs(l.y - y) < 0.3)); };
  const numbers = e => e.routes.filter(n => !labels || labels.some(l => l.shield === n && clear(l.x, l.y))).sort((a, b) => a - b), on = e => { const n = numbers(e); return n.length ? `Route${n.length > 1 ? 's' : ''} ${list(n)}` : ROAD[e.cls]; };
  const arms = n => n.arms.filter(x => !w.edges[x.edge].unmapped), ringed = n => [circle, start].filter(o => o && o.x === n.x && o.y === n.y), has = n => n.town || arms(n).length !== 2 || ringed(n).length > 0, corner = n => w.marks.find(m => m.node === n.id && !m.fresh), where = n => square(w, n);
  const name = n => (n.town ? (legible(w, wear, n.x, n.y, true) || written(n.town.name) ? n.town.name : null) : corner(n) && clear(corner(n).mx, corner(n).my) ? placeName(w, n.id, true) : null); // whatever there is to call it by
  const thing = t => {
    if (t.kind === 'mark') return clear(...t.at) ? said(t) : `something you can’t make out ${side(t.side)}`; if (t.kind === 'covered' && !clear(...t.at)) return said({ kind: 'bridge' });
    return t.kind === 'lake' && (!labels || written(t.l.name)) ? `${t.l.name} ${side(t.side)}` : t.kind === 'change' ? `then ${on(t.e)}` : said(t).replace(/^the road /, '');
  };
  return w.nodes.filter(has).map(n => {
    const m = corner(n), about = ringed(n).map(o => `Circled${o.note ? `: ${o.note}` : ''}.`), ways = arms(n).sort((p, q) => (p.bearing + 360) % 360 - (q.bearing + 360) % 360);
    if (under(n)) return { square: where(n), name: `it’s ${HOLE}`, about: [...about, `There are roads out of it to the ${list(ways.map(x => point(x.bearing)))}.`], roads: [] };
    if (n.town && !name(n)) about.push('You can’t make out its name.');
    if (m && !n.town) { const to = point(bearing(m.mx - n.x, m.my - n.y)); about.push(name(n) ? `${cap(KINDS[m.kind].the)} is to the ${to}.` : `There’s something to the ${to} that you can’t make out.`); }
    return { square: where(n), name: name(n) ?? (n.town ? 'a town' : ways.length === 2 ? 'a bend in the road' : `where ${ways.length === 3 ? 'three' : 'four'} roads meet`), about, roads: ways.map(x => {
      const it = road(w, x.edge, n.id, has), to = w.nodes[it.to]; let end = it.len; if (hole) for (let s = 0; s < it.len; s += 0.02) if (under(spot(it, s))) { end = s; break; } // as far as you can follow it
      const miles = Math.max(1, Math.round(end * 2)) / 2, by = it.things.filter(t => t.s < end && !(t.at && under({ x: t.at[0], y: t.at[1] }))).map(thing);
      return { way: `${cap(point(x.bearing))}, ${on(it.run[0].e)}`, by, end: `${miles} mile${miles === 1 ? '' : 's'}, ${end < it.len ? `and then it’s ${HOLE}, ${square(w, spot(it, end))}` : `to ${name(to) ?? (to.town ? 'a town' : arms(to).length === 2 ? 'a bend' : 'a junction')}, ${where(to)}`}` };
    }) };
  }).sort((p, q) => (p.square < q.square ? -1 : 1));
}
