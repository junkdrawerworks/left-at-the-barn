// One trip: where the car is, what the clock says, and whether anybody's still asleep. Nothing here draws anything.
import { along, bearing, norm, ways, hears, other, distances } from './world.js';

export const M = 135;             // metres of scenery to a mile of map, so a county takes minutes to cross and not hours
export const MPH = 0.4375;        // metres a second
export const MINUTES = MPH / M * 60; // minutes on the dashboard clock for each second you wait
export const SPEED = { hwy: 55 * MPH, road: 42 * MPH, gravel: 33 * MPH };
export const PACE = { easy: 0.55, cruise: 1, step: 1.4 };
export const PULL = 5.2;          // and how fast it gets there, in metres a second each second
export const FOG = 0.7; // in fog, Cruise is this much of what it is on any other day. It only takes longer: a mile of gravel, a mile of smooth road and the tracks do to the sleeper what they always do
const TOWN = 27 * MPH, BRAKE = 4.6, LINE = 12; // the car stops 12 m short of a junction
const EASE = 2.6, ease = (v, far) => Math.sqrt(v * v + 2 * EASE * Math.max(0, far)); // how fast to be going with `far` metres left to come down to v, off the gas and hardly on the brake
const roll = far => (far < BRAKE / 9 ? 3 * Math.max(0, far) : Math.sqrt(2 * BRAKE * (far - BRAKE / 18))); // and to pull up at the door: the foot comes off the brake for the last half a metre
const TURN = 10; // and it's going into its turn from here
// How fast sleep wears off on gravel, and comes back on a smooth road, in points a second out of 100.
const RATTLE = { easy: 0.6, cruise: 2.5, step: 4.2 }, SOOTHE = { easy: 0.8, cruise: 0.7, step: 0.4 };
// All there is to a drive that's under way, but for where it's going and what's the same every time. (The road it's on and the one before that are kept as their numbers.)
const SO_FAR = ['dir', 's', 'v', 'state', 'pace', 'call', 'asked', 'clock', 'nap', 'low', 'awake', 'woke', 'woken', 'lost', 'calm', 'stirred', 'miles', 'tracks', 'uturns', 'asks', 'picks', 'circled', 'repeat', 'waited', 'still', 't', 'eased', 'gentle', 'roads', 'nodes', 'track', 'spin', 'veer', 'calls', 'passed', 'rough'];
export const bump = v => (v <= 8 ? 3 : 3 + (v - 8) * 2); // a rail crossing at v metres a second

export class Trip {
  // from: the junction the car starts at. first: the road it's on, `behind` miles along it. to: the junction it's going to.
  constructor(world, { from, first, to, start = 14 * 60, due = Infinity, behind = 0.1, slept = false, relaxed = false, fog = false }) {
    this.w = world; this.fog = fog; this.to = to; this.start = this.clock = start; this.due = due; this.relaxed = relaxed;
    this.e = world.edges[first]; this.dir = this.e.a === from ? 1 : -1;
    this.s = Math.min(behind, this.e.len * 0.6); this.prev = null;
    this.v = 0; this.state = 'parked'; this.pace = 'cruise'; this.call = null; this.asked = false;
    this.nap = 100; this.low = 100; this.awake = false; this.woke = 0; this.woken = []; this.lost = []; this.calm = 0; this.stirred = false; // `woken` is what did it, each time, and `lost` is where the sleep's been going
    this.miles = 0; this.tracks = 0; this.uturns = 0; this.asks = 0; this.picks = 0; this.circled = false; this.repeat = false; this.waited = 0; this.still = 0; this.t = 0; this.eased = 0; this.gentle = false; // `eased` is the minutes the clock's let them off for going Easy, and `gentle` is whether No hurry's been on for any of it
    this.roads = [first]; this.nodes = slept ? [] : [from]; // every road they've been on, and every corner they've passed. Somebody who slept through the last junction can't be blamed for it
    this.track = [this.spot(0)]; this.events = []; this.spin = this.veer = 0; this.calls = 0;
    this.passed = this.crossed(); this.rough = this.e.cls === 'gravel'; // what's already behind the car, and what it's already on, isn't news
  }
  get node() { return this.dir > 0 ? this.e.b : this.e.a; }
  get left() { return (this.e.len - this.s) * M; } // metres to the end of this road
  get ready() { return this.w.nodes[this.node].arms.length > 2; }
  get care() { return this.fog && this.pace === 'cruise' ? FOG : 1; } // how much slower they're taking it for the fog
  get jarred() { const most = SPEED[this.e.cls]; return this.fog && this.v > most * 0.6 ? Math.max(this.v, Math.min(most, this.v / FOG)) : this.v; } // how fast a bump feels: in fog nobody sees one coming, so at Cruise it's as hard as on a clear day
  get rate() { return PACE[this.pace] * this.care; } // how fast they're going about it, next to a clear day at Cruise
  get ticks() { return this.relaxed && this.pace === 'easy' ? PACE.easy / (this.fog ? FOG : 1) : 1; } // how fast the clock on the dash goes. With no hurry on, a mile at Easy takes no longer by it than one at Cruise
  get asksAt() { return this.fog ? Math.max(66, this.v * 4.2) : Math.max(75, this.v * 5.2); } // how many metres short of a junction the driver asks. In fog it's just before the signpost can be read, and not while it's all still white
  get soon() { return this.node !== this.to && this.ready && !this.asked ? Math.max(0, this.left - this.asksAt) / this.v : Infinity; } // and how many seconds off that is
  get spare() { return this.due - Math.floor(this.clock); } // minutes in hand by the clock on the dash, where 2:59 and a bit is still 2:59. None left is on time, and below that is late
  get stamps() { return { time: this.spare >= 0, nap: !this.woke, way: !this.uturns && !this.asks && !this.picks && !this.circled && !this.repeat }; }
  get ahead() { // the junction the car's coming to: its ways out, and how far each turns. It's asked about thirty times a second, so it's worked out once
    if (this.corner?.node === this.node && this.corner.e === this.e) return this.corner;
    const { w, node, e } = this, o = ways(w, node, e.id), { arms } = w.nodes[node], a = arms.find(x => x.edge === e.id), turn = {}; for (const b of arms) turn[b.edge] = Math.abs(norm(b.bearing - a.bearing - 180));
    return this.corner = { node, e, ways: o, hears: hears(w, node, e.id), turn };
  }
  ways() { return this.ahead.ways; }
  hears() { return this.ahead.hears; } // and which of them each word means to the driver
  open() { return Object.fromEntries(Object.entries(this.ways()).filter(([, e]) => !this.w.edges[e].closed)); }
  next() { // the road after this one, if it's settled
    if (this.node === this.to) return null;
    const o = this.hears(), e = this.ready ? o[this.call] : Object.values(o)[0]; // where it's no junction there's only the one
    return e !== undefined && !this.w.edges[e].closed ? e : null;
  }
  tell(type, data) { this.events.push({ type, ...data }); }
  take() { const e = this.events; this.events = []; return e; }

  go() { if (this.state === 'parked' || this.state === 'over') { this.state = 'drive'; this.still = 0; } }
  pullOver() { if (this.state === 'drive') this.state = 'over'; }
  setPace(p) { this.pace = p; }
  // The navigator says which way. It holds for the next junction, however far off that is.
  say(way) {
    if (this.state === 'arrived') return;
    // Told in time and already going round: it's too late for another way, and nobody can say whether that's a change of mind or meant for the next one.
    const to = this.hears()[way], on = this.next();
    if (this.state === 'drive' && this.asked && this.v > 0 && this.left <= TURN && on !== null && to !== undefined && to !== on && !this.w.edges[to].closed) { this.tell('going', { way: this.call }); return; }
    // What the driver was already doing, if it's too late to stop: they carry on with it when the new way's no good.
    const keep = this.asked && on !== null && this.v > 0 && this.left < LINE + this.v * this.v / 28 ? this.call : null;
    const was = this.left < LINE ? this.pose(0).h : null;
    this.call = way; this.calls++;
    if (this.state === 'over') this.go();
    if (this.asked) this.check(keep);
    if (was !== null) this.veer = norm(was - this.pose(0).h); // stopped halfway into the turn and told another: they come round to it
  }
  check(keep = null) { // close enough to see the junction: is there a road that way, and is it open?
    if (!this.call || this.node === this.to) return true;
    const e = this.hears()[this.call], no = e === undefined ? 'noway' : this.w.edges[e].closed ? 'closed' : null;
    if (!no) return true;
    this.tell(no, { way: this.call, keep }); this.call = keep;
    this.waited = Math.min(this.waited, this.waited < 7 ? 6 : 7); // the driver's own pick can come round again, six seconds on, but whoever honked has made their point
    return false;
  }
  canTurn() { return !this.spin && (this.state === 'drive' || this.state === 'over') && this.left > 8 && this.s * M > 6; }
  uturn() {
    if (!this.canTurn()) return false;
    this.uturns++; this.jolt(8, 'turn'); this.roads.push(this.e.id);
    this.dir = -this.dir; this.s = this.e.len - this.s; this.prev = null; this.call = null; this.asked = false; this.waited = 0; this.v = 0;
    this.spin = 1; this.state = 'drive'; this.passed = this.crossed();
    this.tell('uturn');
    return true;
  }
  ask() { // somebody in a yard points at the map. It takes six minutes, and the car standing still doesn't help the nap.
    this.asks++; this.clock += 6; this.jolt(10, 'ask');
    const p = this.spot(0); this.tell('asked', { x: p[0], y: p[1], h: this.headingAt(0) });
    return { x: p[0], y: p[1], h: this.headingAt(0) };
  }
  // Sleep's lost all at once (over the tracks, or to a honk) or bit by bit (on gravel, or standing still), and `why` is one of those.
  jolt(n, why) { this.lose(n, why, true); this.stirred = true; }
  lose(n, why = null, sudden = false) {
    if (this.awake) { this.calm = 0; return; }
    const l = this.lost.at(-1); if (!sudden && l?.why === why && this.t - l.to < 0.1) { l.n += n; l.to = this.t; } else this.lost.push({ why, n, from: this.t, to: this.t });
    const was = this.nap; this.nap = Math.max(0, this.nap - n); this.low = Math.min(this.low, this.nap);
    if (this.nap && was > 16 && this.nap <= 16) this.tell('close'); else if (was > 40 && this.nap <= 40) this.tell('stir'); // the one that's so now, if it's gone by both
    if (!this.nap) { const by = sudden ? why : this.blame(); this.awake = true; this.woke++; this.woken.push(by); this.calm = 0; this.tell('woke', { why: by }); }
  }
  blame() { // what's cost them the most sleep over the last ten seconds
    const since = this.t - 10, by = new Map(); for (const { why, n, from, to } of this.lost) if (to >= since) by.set(why, (by.get(why) ?? 0) + (from < since ? n * (to - since) / (to - from) : n));
    return [...by].reduce((a, b) => (b[1] > a[1] ? b : a), [null, 0])[0];
  }
  far(kind) { const at = this.dir > 0 ? this.s : this.e.len - this.s; return Math.min(...this.e.crossings.filter(c => c.kind === kind && (this.dir > 0 ? c.s > at : c.s < at)).map(c => Math.abs(c.s - at) * M), Infinity); } // metres to the next river or railroad on this road
  get bridge() { const d = this.e.crossings.filter(c => c.covered).map(c => ((this.dir > 0 ? c.s : this.e.len - c.s) - this.s) * M); return d.length ? d.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)) : Infinity; } // metres to the middle of the nearest covered bridge on this road, less than nothing once it's behind
  crossed() { const at = this.dir > 0 ? this.s : this.e.len - this.s; return this.e.crossings.filter(c => (this.dir > 0 ? c.s < at : c.s > at)).length; }

  step(dt) {
    for (let t = Math.min(dt, 0.5); t > 1e-6; t -= 1 / 30) this.tick(Math.min(t, 1 / 30));
  }
  tick(dt) {
    if (this.state === 'parked' || this.state === 'arrived') return;
    this.t += dt; this.gentle ||= this.relaxed; const waits = this.relaxed && this.v === 0; if (!waits) { const m = dt * MINUTES; this.clock += m * this.ticks; this.eased += m * (1 - this.ticks); }
    if (this.spin > 0) { this.spin = Math.max(0, this.spin - dt / 2.4); return; }
    this.veer = Math.sign(this.veer) * Math.max(0, Math.abs(this.veer) - 90 * dt);
    const n = this.w.nodes[this.node], arrive = this.node === this.to, next = this.next(), d = this.left;

    // How fast the driver would like to be going, and how fast they can and still make what's ahead.
    let v = SPEED[this.e.cls] * this.rate;
    if (n.town) v = Math.min(v, ease(TOWN * this.rate, d - 46)); // down to the town's speed by the first of its houses
    if (this.w.nodes[other(this.e, this.node)].town && this.s * M < 46) v = Math.min(v, TOWN * this.rate);
    if (next !== null) v = Math.min(v, ease(SPEED[this.w.edges[next].cls] * this.rate, d)); // and to a slower road's by the time they're on it
    let stop = this.state === 'over' ? 0 : Infinity;
    if (arrive) stop = d - 15;
    else if (next === null) stop = d - LINE;
    else {
      const turn = this.ahead.turn[next], vt = turn > 55 ? 7.4 : turn > 33 ? 9.5 : turn > 18 ? 15 : 99;
      v = Math.min(v, Math.sqrt(vt * vt + 2 * BRAKE * Math.max(0, d - 6)));
    }
    if (this.state === 'over') v = 0; else if (stop < 400) v = Math.min(v, arrive ? roll(stop) : Math.sqrt(2 * BRAKE * Math.max(0, stop)));
    this.v = v > this.v ? Math.min(v, this.v + PULL * dt) : Math.max(v, this.v - (this.state === 'over' ? 9 : 14) * dt);
    if (this.v < 0.25 && v < 0.25) this.v = 0;

    if (arrive && stop < 0.6 && !this.v) { this.state = 'arrived'; this.track.push(this.spot(0)); this.tell('arrived'); return; }

    // The driver asks once the junction's in sight.
    if (!arrive && this.ready && !this.asked && d < this.asksAt) {
      this.asked = true;
      if (this.check() && !this.call) this.tell('junction');
      else if (this.call) this.tell('confirm', { way: this.call });
    }
    // Stopped at the line with nothing said.
    if (!arrive && next === null && this.v === 0 && this.state === 'drive') {
      if (!this.waited) this.tell('wait');
      const was = this.relaxed ? Math.min(this.waited, 1) : this.waited; this.waited = was + dt; // with no hurry nothing's counted up, so switching it off starts the wait from here
      if (!this.relaxed) {
        if (was < 7 && this.waited >= 7) { this.jolt(12, 'honk'); this.tell('honk'); }
        if (was < 13 && this.waited >= 13) { const o = this.open(), way = ['straight', 'right', 'left'].find(k => o[k] !== undefined); if (way) { this.call = way; this.picks++; this.tell('picked', { way }); } }
      }
    }

    // Down the road.
    const go = this.v * dt / M;
    this.s += go; this.miles += go;
    const l = this.track[this.track.length - 1], p = this.spot(0);
    if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.05) this.track.push(p);
    const over = this.crossed();
    if (over > this.passed) {
      this.passed = over;
      const at = this.dir > 0 ? this.s : this.e.len - this.s, c = this.e.crossings.reduce((a, b) => (Math.abs(b.s - at) < Math.abs(a.s - at) ? b : a));
      if (c.kind === 'rail') { const v = this.jarred, hit = bump(v); this.tracks++; this.tell('rail', { hit, pace: this.pace, slowed: v < SPEED[this.e.cls] * 0.75 }); this.jolt(hit, 'tracks'); } else this.tell('bridge', { covered: !!c.covered });
    }

    // The nap.
    const rough = this.e.cls === 'gravel';
    if (rough !== this.rough) { this.rough = rough; this.tell(rough ? 'gravel' : 'smooth'); }
    this.still = this.v < 0.3 && !waits ? this.still + dt : 0;
    if (this.still > 2.5) this.lose((this.state === 'over' ? 0.9 : 2.2) * dt, 'still');
    else if (rough && this.v > 0.3) this.lose(RATTLE[this.pace] * this.care * dt, 'gravel');
    else if (this.v > 5) {
      if (!this.awake) this.nap = Math.min(100, this.nap + SOOTHE[this.pace] * this.care * dt);
      else if ((this.calm += dt) > 15) { this.awake = false; this.nap = 45; this.lost = []; this.tell('asleep'); }
    }
    if (this.nap > 55) this.stirred = false;

    if (this.s >= this.e.len) { if (next !== null) this.turn(next); else { this.s = this.e.len; this.v = 0; } } // no way to go: they stop where the road does, and wait
  }
  turn(next) {
    const n = this.node, o = this.ways(), way = Object.keys(o).find(k => o[k] === next), big = this.ready;
    const over = (this.s - this.e.len);
    if (this.nodes.includes(n)) this.repeat = true;
    this.nodes.push(n); this.roads.push(next);
    this.prev = { e: this.e, dir: this.dir };
    this.e = this.w.edges[next]; this.dir = this.e.a === n ? 1 : -1; this.s = Math.max(0, over); this.passed = 0;
    this.track.push([this.w.nodes[n].x, this.w.nodes[n].y]);
    if (big) { this.call = null; this.asked = false; this.waited = 0; this.tell('turned', { way, node: n }); }
  }

  // ---- Putting it away, and getting it out again ----
  pack() { return { ...Object.fromEntries(SO_FAR.map(k => [k, this[k]])), e: this.e.id, prev: this.prev && { e: this.prev.e.id, dir: this.prev.dir } }; }
  unpack(d) { // -> false, with nothing changed, if it isn't one of those or it's of somewhere else
    const { edges, nodes } = this.w, num = Number.isFinite, all = (l, ok) => Array.isArray(l) && l.every(ok), road = e => Number.isInteger(e) && e in edges, way = v => v === 1 || v === -1;
    const like = k => { const was = this[k]; return k === 'call' ? [null, 'left', 'straight', 'right'].includes(d[k]) : typeof was === 'number' ? num(d[k]) : typeof was === typeof d[k]; };
    const good = d && SO_FAR.every(like) && road(d.e) && way(d.dir) && d.s >= 0 && d.s <= edges[d.e].len && ['drive', 'over'].includes(d.state) && Object.hasOwn(PACE, d.pace) && d.passed >= 0 && (d.prev === null || (road(d.prev?.e) && way(d.prev.dir)))
      && all(d.roads, road) && d.roads.length && all(d.nodes, n => Number.isInteger(n) && n in nodes) && all(d.track, p => all(p, num) && p.length === 2) && d.track.length && all(d.woken, w => w === null || typeof w === 'string') && all(d.lost, l => [l?.n, l?.from, l?.to].every(num));
    if (!good) return false;
    for (const k of SO_FAR) this[k] = d[k]; this.e = edges[d.e]; this.prev = d.prev && { e: edges[d.prev.e], dir: d.prev.dir }; return true;
  }

  // ---- Where that is, for drawing ----
  // The point u metres on from the car (or back), following the road through the junction once it's known.
  spot(u) {
    const at = (e, dir, s) => { const p = along(e, dir > 0 ? s : e.len - s); return [p.x, p.y]; };
    let s = this.s + u / M;
    if (s < 0) {
      if (this.prev) return at(this.prev.e, this.prev.dir, Math.max(0, this.prev.e.len + s));
      const a = at(this.e, this.dir, 0), b = at(this.e, this.dir, 0.05); return [a[0] + (b[0] - a[0]) * s / 0.05, a[1] + (b[1] - a[1]) * s / 0.05];
    }
    if (s > this.e.len) {
      const n = this.next(), e = n === null ? null : this.w.edges[n];
      if (e) return at(e, e.a === this.node ? 1 : -1, s - this.e.len);
      const a = at(this.e, this.dir, this.e.len - 0.05), b = at(this.e, this.dir, this.e.len), k = (s - this.e.len) / 0.05; return [b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k];
    }
    return at(this.e, this.dir, s);
  }
  headingAt(u) { const a = this.spot(u - 5), b = this.spot(u + 5); return bearing(b[0] - a[0], b[1] - a[1]); }
  poseAt(left) { const s = this.s; this.s = this.e.len - left / M; const p = this.pose(0); this.s = s; return p; } // and where it'll be with that many metres of this road left
  get swing() { const t = this.spin; return 180 * t * t * (3 - 2 * t); } // turning round, how many degrees there are to go: to the left, across the road, where there's room
  pose(swing = this.swing) { // metres, and degrees from north. Corners are rounded by averaging a car's length or two of road.
    let x = 0, y = 0, fx = 0, fy = 0, k = 0;
    for (let u = -9; u <= 9; u += 3) { const p = this.spot(u), g = 1 - Math.abs(u) / 12; x += p[0] * g; y += p[1] * g; k += g; const a = this.spot(u + 3), b = this.spot(u - 3); fx += (a[0] - b[0]) * g; fy += (a[1] - b[1]) * g; }
    const h = bearing(fx, fy) + this.veer + swing, r = h * Math.PI / 180;
    return { x: x / k * M + Math.cos(r) * 1.7, y: y / k * M + Math.sin(r) * 1.7, h };
  }
}

// ---- Knowing the way -------------------------------------------------------------------------------------------------
// The roads from the end of `first` to `to`. `care` is how much it minds waking anybody; roads the map doesn't show, and
// closed ones, don't count, and nor does any way past the junctions in `been`.
export function route(w, from, first, to, care = 0, been = new Set()) {
  const n = other(w.edges[first], from);
  if (n === to) return [first];
  const cost = e => {
    if (e.id === first || e.closed || e.unmapped || been.has(e.a) || been.has(e.b)) return 1e6;
    let k = e.len * 60 / (SPEED[e.cls] / MPH), loss = 0;
    if (e.cls === 'gravel') loss += RATTLE.cruise * e.len * M / SPEED.gravel; else loss -= 0.3 * SOOTHE.cruise * e.len * M / SPEED[e.cls];
    for (const c of e.crossings) if (c.kind === 'rail') loss += bump(SPEED[e.cls]);
    return Math.max(0.05, k + 0.5 + care * loss);
  };
  const { d, prev } = distances(w, n, cost), path = [];
  if (d[to] > 9e5) return null;
  for (let at = to; at !== n;) { const e = prev[at]; path.unshift(e); at = other(w.edges[e], at); }
  return [first, ...path];
}
// Somebody who knows the road, driving it: the trip as it would go with every call made in time. `gently` is at Easy on gravel and over the tracks.
export function driven(w, setup, path, gently = false) {
  const t = new Trip(w, setup); let i = 0; t.go();
  for (let k = 0; k < 30 * 1200 && t.state !== 'arrived'; k++) {
    if (t.e.id === path[i + 1]) i++;
    if (t.e.id !== path[i]) return null;
    if (t.node !== t.to && t.ready && !t.call) { const o = t.ways(); t.call = Object.keys(o).find(x => o[x] === path[i + 1]) ?? null; if (!t.call) return null; }
    if (gently) t.setPace(t.rough || t.far('rail') < 30 ? 'easy' : 'cruise');
    t.tick(1 / 30); t.events.length = 0;
  }
  return t.state === 'arrived' ? t : null;
}
// What a way takes, for somebody who knows it. Working out a trip asks about the same ones over and over, so they're only driven once.
const took = new WeakMap();
function takes(w, setup, path) {
  const known = took.get(setup) ?? took.set(setup, new Map()).get(setup), key = path.map(e => e + w.edges[e].cls[0]).join(); if (known.has(key)) return known.get(key);
  const t = driven(w, setup, path); let calls = 0, turns = 0; if (!t) return null;
  path.slice(0, -1).forEach((e, i) => { const n = w.edges[e].a === w.edges[path[i + 1]].a || w.edges[e].a === w.edges[path[i + 1]].b ? w.edges[e].a : w.edges[e].b; if (w.nodes[n].arms.length > 2) { calls++; if (ways(w, n, e).straight !== path[i + 1]) turns++; } });
  const it = { path, minutes: t.clock - t.start, miles: t.miles, low: t.low, woke: t.woke, secs: t.t, calls, turns, repeat: t.repeat }; known.set(key, it); return it;
}
// Every way there that doesn't pass anywhere twice, in the same order on every phone, each handed to `look`, which says how many
// minutes the best one takes. It goes no further down one that couldn't beat that with a clear road all the way.
function others(w, setup, look, best, most = 300) {
  const mins = e => (e.closed || e.unmapped ? 1e6 : e.len * 60 / (SPEED[e.cls] * (setup.fog ? FOG : 1) / MPH)), e = w.edges[setup.first], n = other(e, setup.from), { d } = distances(w, setup.to, mins), seen = new Set(setup.slept ? [n] : [setup.from, n]);
  const on = (n, path, t) => {
    if (n === setup.to) { most--; best = look(path); return; }
    for (const a of w.nodes[n].arms) {
      const e = w.edges[a.edge], o = other(e, n), at = t + mins(e); if (!most) return; if (seen.has(o) || path.includes(e.id) || at + d[o] >= best) continue;
      seen.add(o); on(o, [...path, e.id], at); seen.delete(o);
    }
  };
  if (n !== setup.to) on(n, [e.id], mins(e) * (1 - Math.min(setup.behind / e.len, 0.6)));
}
// The quickest way there that lets them sleep, and what it takes: the trip's best route, and what its due time is set by.
// With some of the roads driven already (`so`), it's the best of what's left, without going back past anywhere they've been.
// Which ways are worth driving is a guess at how much each would bother the sleeper, and now and then it misses one. So for the
// trip that's been picked, `every` way that could be quicker is driven as well.
export function par(w, setup, so = null, every = false, least = 18) { // `least` is how near to waking they can come on the way, out of 100
  let quick = null, best = null, from = setup.from; const seen = new Set(), been = new Set(), roads = so ?? [setup.first], better = t => { if (!t.woke && t.low > least && !t.repeat && (!best || t.minutes < best.minutes)) best = t; };
  for (const e of so ?? []) { if (e !== setup.first || !setup.slept) been.add(from); if (e !== roads.at(-1)) from = other(w.edges[e], from); }
  for (const care of [0, 0.03, 0.06, 0.1, 0.16, 0.25, 0.4]) {
    const rest = route(w, from, roads.at(-1), setup.to, care, been), path = rest && [...roads.slice(0, -1), ...rest];
    if (!path) return null;
    if (seen.has(path.join())) continue; seen.add(path.join());
    const t = takes(w, setup, path); if (!t) return null;
    quick ??= t; better(t);
  }
  if (every && best) others(w, setup, path => { const t = takes(w, setup, path); if (t) better(t); return best.minutes; }, best.minutes);
  const shortcut = !!best && quick.path.join() !== best.path.join() && quick.minutes < best.minutes - 0.3;
  if (shortcut) { // is it still the quick way for somebody going easy on it? It's worked out when it's asked for, once they've got there
    const { path } = quick, rough = path.some(e => w.edges[e].cls === 'gravel');
    quick = { ...quick, get gently() { const t = driven(w, setup, path, true); return { minutes: t.clock - t.start, woke: t.woke, repeat: t.repeat, gravel: rough, tracks: t.tracks > 0 }; } };
  }
  return best && { ...best, quick, shortcut };
}
// Somebody with an old map, and only what it says to go by. They take the best way it shows as far as the barrier, and the best way
// on from there. It's null if that means passing the same corner twice, or waking somebody.
export function surprised(w, setup) {
  const shut = w.edges.filter(e => e.closed), met = [];
  for (let so = [setup.first]; ;) {
    for (const e of shut) e.closed = met.includes(e.id); const p = par(w, setup, so); for (const e of shut) e.closed = true;
    const at = p ? p.path.findIndex(e => w.edges[e].closed) : -1; if (at < 0) return p && { ...p, met };
    met.push(p.path[at]); so = p.path.slice(0, at);
  }
}
