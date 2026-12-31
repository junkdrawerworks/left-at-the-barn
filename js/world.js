// Lays out a county from a seed: roads, towns, water, a railroad, and the things you'd steer by.
//
// Everything is in miles, x east and y south. A road leaves each junction close to one of four directions (turned to
// suit that junction), so from any way in there's at most one left, one straight on and one right.
import { sin, cos, atan2, hypot } from './steady.js';
import { rng } from './rng.js';
import { TOWNS, LAKES, RIVERS, RAILS } from './names.js';

export const CELL = 2.2, PAD = 1.3;
export const STRAIGHT = 33; // degrees off dead ahead that still count as straight on
const BEND = 50; // and where nothing does, as far round as the driver will take it to mean a road that only bends
const q = v => Math.round(v * 4096) / 4096; // every browser's sines agree to this many places
const RAD = Math.PI / 180;
export const norm = d => ((d % 360) + 540) % 360 - 180; // degrees, -180 to 180
export const compass = b => ['north', 'east', 'south', 'west'][((Math.round(b / 90) % 4) + 4) % 4]; // which way a road leaves a junction, for the note and for the signs
export const bearing = (dx, dy) => atan2(dx, -dy) / RAD; // 0 north, 90 east
export const dirOf = b => [sin(b * RAD), -cos(b * RAD)];
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);

// What each thing is called out loud, and how many of them a county gets, unless it has a mix of its own.
export const KINDS = {
  barn: { name: 'red barn', the: 'the red barn', max: 3 },
  church: { name: 'church', the: 'the church', max: 3 },
  silo: { name: 'grain elevator', the: 'the grain elevator', max: 2 },
  mast: { name: 'radio mast', the: 'the radio mast', max: 1 },
  pump: { name: 'windmill', the: 'the windmill', max: 3 },
  diner: { name: 'diner', the: 'the diner', max: 1 },
  gas: { name: 'gas station', the: 'the gas station', max: 2 },
  drivein: { name: 'drive-in', the: 'the drive-in', max: 1 },
  school: { name: 'schoolhouse', the: 'the schoolhouse', max: 2 },
  camp: { name: 'campground', the: 'the campground', max: 1 },
  lookout: { name: 'fire lookout', the: 'the fire lookout', max: 1 },
  ferris: { name: 'fairground', the: 'the fairground', max: 1 },
  cow: { name: 'giant cow', the: 'the giant cow', max: 1 },
  graves: { name: 'cemetery', the: 'the cemetery', max: 2 },
  orchard: { name: 'orchard', the: 'the orchard', max: 1 },
  light: { name: 'lighthouse', the: 'the lighthouse', max: 1 },
};

// How many of each a county gets if it has a mix of its own (`mix: 'own'` in its spec). Three or four kinds of landmark aren't in it at all, and the places
// they'd have had go to a few of the others, up to four of a kind, so there's as much to steer by. The lighthouse comes with the lake. It goes by the seed and
// nothing else, so it's settled before the roads are.
export function ownMix(seed) {
  const r = rng('mix' + seed), n = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.max])), kinds = r.shuffle(Object.keys(n).filter(k => k !== 'light')), out = kinds.splice(0, r.int(3, 4)), more = kinds.slice(0, 4);
  let spare = 0; for (const k of out) { spare += n[k]; n[k] = 0; }
  for (; spare; spare--) { const room = l => l.filter(k => n[k] < 4), few = room(more); n[r.pick(few.length ? few : room(kinds))]++; }
  return n;
}

export function makeWorld(spec) {
  const s = { cols: 5, rows: 5, towns: 6, routes: 3, gravel: 0.22, river: true, rail: true, lake: true, woods: 4, ridge: 0, marks: 1, diagonals: 3, ...spec };
  for (let go = 0; go < 400; go++) {
    const w = build(s, rng(`${s.seed}/${go}`));
    if (w) { w.seed = s.seed; w.go = go; return w; }
  }
  throw new Error('no county for ' + s.seed);
}

function build(s, r) {
  const { cols, rows } = s;
  const W = (cols - 1) * CELL + 2 * PAD, H = (rows - 1) * CELL + 2 * PAD;

  // Junctions: a grid, shaken, then bent by two slow waves so nothing lines up.
  const w1 = r.range(0, 6.28), w2 = r.range(0, 6.28), bend = r.range(0.28, 0.5);
  const nodes = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = PAD + i * CELL, y = PAD + j * CELL;
    nodes.push({
      id: nodes.length, i, j,
      x: q(Math.min(W - 0.8, Math.max(0.8, x + r.range(-0.55, 0.55) + bend * sin(y * 0.8 + w1)))),
      y: q(Math.min(H - 0.8, Math.max(0.8, y + r.range(-0.5, 0.5) + bend * sin(x * 0.8 + w2)))),
      arms: [],
    });
  }
  for (const a of nodes) for (const b of nodes) if (a.id < b.id && dist(a, b) < 1.35) return null;
  const at = (i, j) => (i >= 0 && j >= 0 && i < cols && j < rows ? nodes[j * cols + i] : null);

  // Roads: every neighbour, then some corners cut, then some taken away again.
  const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let links = [];
  for (const n of nodes) {
    if (at(n.i + 1, n.j)) links.push({ a: n.id, b: at(n.i + 1, n.j).id, sa: 1, sb: 3 });
    if (at(n.i, n.j + 1)) links.push({ a: n.id, b: at(n.i, n.j + 1).id, sa: 2, sb: 0 });
  }
  const deg = n => links.reduce((t, l) => t + (l.a === n) + (l.b === n), 0);
  const from = (n, slot) => links.find(l => (l.a === n && l.sa === slot) || (l.b === n && l.sb === slot));
  let cut = s.diagonals;
  const cornered = new Set();
  for (const n of r.shuffle(nodes)) {
    if (!cut) break;
    const h = r.pick([1, 3]), v = r.pick([0, 2]);
    const A = at(n.i + STEP[h][0], n.j), B = at(n.i, n.j + STEP[v][1]);
    if (!A || !B || deg(n.id) < 4) continue;
    const l1 = from(n.id, h), l2 = from(n.id, v);
    if (!l1 || !l2 || l1.diag || l2.diag) continue;
    const cell = `${Math.min(n.i, A.i)},${Math.min(n.j, B.j)}`;
    if (cornered.has(cell)) continue;
    cornered.add(cell);
    links = links.filter(l => l !== l1 && l !== l2);
    links.push({ a: A.id, b: B.id, sa: (h + 2) % 4, sb: (v + 2) % 4, diag: true });
    cut--;
  }
  const whole = list => {
    const seen = new Set([0]), todo = [0];
    while (todo.length) { const n = todo.pop(); for (const l of list) { const o = l.a === n ? l.b : l.b === n ? l.a : -1; if (o >= 0 && !seen.has(o)) { seen.add(o); todo.push(o); } } }
    return seen.size === nodes.length;
  };
  const want = Math.round(nodes.length * 1.34);
  for (const l of r.shuffle(links)) {
    if (links.length <= want) break;
    if (l.diag || deg(l.a) < 3 || deg(l.b) < 3) continue;
    const rest = links.filter(x => x !== l);
    // Never leave two halves joined by one road: a trip should always have a way round.
    if (rest.some(x => !whole(rest.filter(y => y !== x)))) continue;
    links = rest;
  }

  // Each junction turns to face its roads, then each road leaves it straight.
  for (const l of links) {
    const a = nodes[l.a], b = nodes[l.b];
    a.arms.push({ link: l, end: 0, slot: l.sa, nat: bearing(b.x - a.x, b.y - a.y) });
    b.arms.push({ link: l, end: 1, slot: l.sb, nat: bearing(a.x - b.x, a.y - b.y) });
  }
  for (const n of nodes) {
    n.arms.sort((a, b) => a.slot - b.slot);
    let sum = 0, wt = 0;
    for (const a of n.arms) { const k = a.link.diag ? 0.35 : 1; sum += norm(a.nat - a.slot * 90) * k; wt += k; }
    const rot = Math.max(-28, Math.min(28, sum / wt));
    // One T in three opens into a Y: the two arms across the top lean away from the stem.
    const T = n.arms.length === 3 && r.chance(0.34) ? n.arms.find(a => !n.arms.some(b => (b.slot + 2) % 4 === a.slot)) : null;
    for (const a of n.arms) {
      const base = a.slot * 90 + rot;
      let b = base + Math.max(-12, Math.min(12, norm(a.nat - base)));
      if (T && a !== T) b = base + Math.sign(norm(base - (T.slot * 90 + rot))) * r.range(22, 27);
      else if (T) b = base;
      a.bearing = q(norm(b));
    }
  }

  // From every way into every junction: no two roads with the same name, and none that could be argued about.
  for (const n of nodes) for (const arm of n.arms) {
    const seen = new Set();
    for (const o of n.arms) {
      if (o === arm) continue;
      const rel = norm(o.bearing - arm.bearing - 180), side = Math.abs(rel) <= STRAIGHT ? 0 : Math.sign(rel);
      if (Math.abs(Math.abs(rel) - STRAIGHT) < 7 || Math.abs(rel) > 138 || seen.has(side)) return null;
      seen.add(side);
    }
  }

  // The roads themselves, as curves.
  const edges = links.map((l, id) => {
    const a = nodes[l.a], b = nodes[l.b], d = dist(a, b);
    const aa = a.arms.find(x => x.link === l), ab = b.arms.find(x => x.link === l);
    const k = d * (l.diag ? 0.48 : 0.38), [ax, ay] = dirOf(aa.bearing), [bx, by] = dirOf(ab.bearing);
    const P = [[a.x, a.y], [a.x + ax * k, a.y + ay * k], [b.x + bx * k, b.y + by * k], [b.x, b.y]];
    const pts = [], N = 56;
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = 1 - t, c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      pts.push([q(P[0][0] * c[0] + P[1][0] * c[1] + P[2][0] * c[2] + P[3][0] * c[3]), q(P[0][1] * c[0] + P[1][1] * c[1] + P[2][1] * c[2] + P[3][1] * c[3])]);
    }
    const cum = [0];
    for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    aa.edge = ab.edge = id;
    return { id, a: a.id, b: b.id, pts, cum, len: cum[N], cls: 'road', routes: [], crossings: [] };
  });
  for (const n of nodes) for (const a of n.arms) delete a.link;

  if (edges.some(e => e.len < 1.2)) return null;
  const box = edges.map(e => bounds(e.pts)); // most roads are nowhere near each other, and it's quick to see
  for (const e of edges) {
    const A = box[e.id];
    for (const n of nodes) if (n.id !== e.a && n.id !== e.b && n.x > A[0] - 0.55 && n.x < A[2] + 0.55 && n.y > A[1] - 0.55 && n.y < A[3] + 0.55 && e.pts.some(p => hypot(p[0] - n.x, p[1] - n.y) < 0.55)) return null;
    for (const f of edges) {
      const B = box[f.id]; if (f.id <= e.id || A[0] > B[2] + 0.34 || B[0] > A[2] + 0.34 || A[1] > B[3] + 0.34 || B[1] > A[3] + 0.34) continue;
      const shared = f.a === e.a || f.a === e.b ? nodes[f.a] : f.b === e.a || f.b === e.b ? nodes[f.b] : null;
      for (let i = 0; i < e.pts.length; i += 2) for (let j = 0; j < f.pts.length; j += 2) {
        const p = e.pts[i], o = f.pts[j];
        if (hypot(p[0] - o[0], p[1] - o[1]) < 0.34 && !(shared && hypot(p[0] - shared.x, p[1] - shared.y) < 0.62)) return null;
      }
    }
  }
  const world = { W, H, cols, rows, nodes, edges, spec: s, ridge: s.ridge };
  // Highways: a few long ways across. Even numbers run east and west, odd ones north and south, as they should.
  const used = new Set();
  for (let k = 0; k < s.routes; k++) {
    const ew = k % 2 === 0, lane = r.int(0, (ew ? rows : cols) - 1);
    const A = ew ? at(0, lane) : at(lane, 0), B = ew ? at(cols - 1, Math.min(rows - 1, Math.max(0, lane + r.int(-1, 1)))) : at(Math.min(cols - 1, Math.max(0, lane + r.int(-1, 1))), rows - 1);
    const jig = edges.map(e => e.len * r.range(0.8, 1.5) * (e.routes.length ? 2.6 : 1));
    const path = shortest(world, A.id, B.id, e => jig[e.id]);
    let num; do num = r.int(3, 49) * 2 + (ew ? 0 : 1); while (used.has(num)); used.add(num);
    for (const e of path) if (edges[e].routes.length < 2) { edges[e].cls = 'hwy'; edges[e].routes.push(num); }
  }
  world.routes = [...used];
  const back = r.shuffle(edges.filter(e => e.cls === 'road'));
  for (const e of back.slice(0, Math.round(edges.length * s.gravel))) e.cls = 'gravel';

  // A lake in one of the gaps, then a river and a railroad threaded between the junctions.
  const names = { lakes: r.shuffle(LAKES), rivers: r.shuffle(RIVERS), rails: r.shuffle(RAILS) };
  world.lakes = [];
  if (s.lake) {
    const spots = [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const c = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
      const x = c.reduce((t, n) => t + n.x, 0) / 4, y = c.reduce((t, n) => t + n.y, 0) / 4;
      let room = 9;
      for (const e of edges) for (const p of e.pts) room = Math.min(room, hypot(p[0] - x, p[1] - y));
      if (room > 0.72) spots.push({ x, y, room });
    }
    if (!spots.length) return null;
    for (const c of r.shuffle(spots).slice(0, s.lake === true ? 1 : s.lake)) world.lakes.push({ x: q(c.x), y: q(c.y), pts: blob(r, c.x, c.y, Math.min(1.05, c.room - 0.2), 0.16), name: names.lakes.pop() });
  }
  if (s.river) {
    const pts = thread(r, world, r.chance(0.5), 1);
    if (!pts || !cross(world, pts, 'river')) return null;
    world.river = { pts, name: names.rivers.pop() };
  }
  if (s.rail) {
    const pts = thread(r, world, r.chance(0.5), 0.35);
    if (!pts || !cross(world, pts, 'rail')) return null;
    world.rail = { pts, name: names.rails.pop() };
  }
  for (const e of edges) {
    e.crossings.sort((a, b) => a.s - b.s);
    if (e.crossings.some((c, i) => i && c.s - e.crossings[i - 1].s < 0.28)) return null;
  }
  const spans = r.shuffle(edges.flatMap(e => e.crossings.filter(c => c.kind === 'river' && e.cls !== 'hwy')));
  if (spans.length) spans[0].covered = true;

  // Towns sit on junctions, on a highway if they can.
  const towns = [], called = r.shuffle(TOWNS);
  for (const n of r.shuffle(nodes).sort((a, b) => busy(b) - busy(a))) {
    if (towns.length >= s.towns) break;
    if (n.arms.length < 3 && r.chance(0.7)) continue;
    if (towns.some(t => dist(t, n) < CELL * 1.25)) continue;
    n.town = { name: called.pop(), pop: r.int(4, 48) * r.pick([9, 13, 31, 57]) + r.int(1, 9), size: 1 };
    n.town.size = n.town.pop > 1200 ? 3 : n.town.pop > 400 ? 2 : 1;
    towns.push(n);
  }
  function busy(n) { return n.arms.filter(a => edges[a.edge].cls === 'hwy').length * 0.5 + n.arms.length * 0.4 + ((n.id * 7919) % 13) / 13; }
  if (towns.length < Math.min(3, s.towns)) return null;
  world.towns = towns.map(t => t.id);

  // Things to steer by: on the corners of junctions first, then along the roads.
  const left = s.mix === 'own' ? ownMix(s.seed) : Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.max]));
  if (!world.lakes.length) left.light = 0;
  const marks = world.marks = [];
  const clear = (x, y, near, skip) => {
    for (const e of edges) for (let i = 0; i < e.pts.length; i += 2) if (hypot(e.pts[i][0] - x, e.pts[i][1] - y) < near) return false;
    for (const l of [world.river, world.rail]) if (l) for (const p of l.pts) if (hypot(p[0] - x, p[1] - y) < 0.22) return false;
    for (const l of world.lakes) if (hypot(l.x - x, l.y - y) < 1.1 && inside(l.pts, x, y)) return false;
    return !marks.some(m => m !== skip && hypot(m.x - x, m.y - y) < 0.5);
  };
  // Which kind is next: near enough whichever there's most left of, which leaves the corners to barns, churches and windmills. A county with a `mix` in its
  // spec fills them evenly: every kind's as likely as the rest, but for a little extra for the barn, and none has a second corner until they've all had one.
  const corners = k => marks.filter(m => m.kind === k && m.node !== undefined).length, even = k => r() + (k === 'barn' ? 0.5 : 0) - 2 * corners(k), most = k => left[k] + r.range(-1.6, 1.6);
  const some = (last, by = most) => { const k = Object.keys(left).filter(k => left[k] > 0 && k !== 'light' && k !== last).map(k => [k, by(k)]).sort((a, b) => b[1] - a[1]); return k[0]?.[0]; };
  if (left.light) { // on the shore, by the nearest road
    const l = world.lakes[0];
    let best = null;
    for (const e of edges) e.pts.forEach((p, i) => { const d = hypot(p[0] - l.x, p[1] - l.y); if (i > 12 && i < 44 && (!best || d < best.d)) best = { d, e, i, p }; });
    const m = best && beside(world, best.e, best.e.cum[best.i], Math.sign(sideOf(best.e, best.i, l.x, l.y)), 0.17);
    if (m && clear(m.x, m.y, 0.14) && best.d < 1.6) { marks.push({ kind: 'light', ...m }); left.light = 0; }
  }
  const gapsAt = n => n.arms.map((a, i) => { const b = n.arms[(i + 1) % n.arms.length]; const g = (b.bearing - a.bearing + 720) % 360 || 360; return { g, mid: a.bearing + g / 2 }; }).filter(g => g.g > 72);
  const corner = (n, g, kind) => { // in the corner between two roads
    const [dx, dy] = dirOf(g.mid), far = g.g > 150 ? 0.19 : 0.235, x = q(n.x + dx * far), y = q(n.y + dy * far);
    if (!kind || !clear(x, y, 0.11)) return false;
    left[kind]--; marks.push({ kind, x, y, mx: q(n.x + dx * (far + 0.13)), my: q(n.y + dy * (far + 0.13)), node: n.id, face: bearing(-dx, -dy) });
    return true;
  };
  for (const [id, kind] of Object.entries(s.put ?? {})) if (!gapsAt(nodes[id]).sort((a, b) => b.g - a.g).some(g => corner(nodes[id], g, kind))) throw new Error(`no room for the ${kind} at ${id}`); // a set map says where some of its things go
  for (const n of r.shuffle(nodes)) {
    if (n.arms.length < 3 || n.town || s.put?.[n.id] || !r.chance(0.62 * s.marks)) continue;
    corner(n, r.pick(gapsAt(n)), some(null, s.mix ? even : most));
  }
  let last = null;
  for (const e of r.shuffle(edges)) {
    const have = marks.filter(m => m.edge === e.id).length;
    if (have || !r.chance((e.crossings.length ? 0.45 : 0.86) * s.marks)) continue;
    for (let t = 0; t < 6; t++) {
      const at = e.len * r.range(0.3, 0.7), side = r.pick([-1, 1]), m = beside(world, e, at, side, 0.2);
      if (e.crossings.some(c => Math.abs(c.s - at) < 0.32) || !clear(m.x, m.y, 0.16)) continue;
      const kind = some(last);
      if (!kind) break;
      left[kind]--; last = kind;
      marks.push({ kind, ...m });
      break;
    }
  }
  marks.forEach((m, i) => { m.id = i; });
  if (marks.length < nodes.length * 0.6 * s.marks) return null;

  // Woods last, wherever they fall.
  world.woods = [];
  for (let k = 0; k < s.woods; k++) world.woods.push({ pts: blob(r, q(r.range(0.6, W - 0.6)), q(r.range(0.6, H - 0.6)), r.range(0.8, 1.7), 0.3) });

  // What a signpost says about each road out of a junction: the next town that way, if going that way is the way to it.
  for (const n of nodes) {
    if (n.arms.length < 3) continue;
    const far = distances(world, n.id);
    for (const a of n.arms) {
      let best = null;
      for (const id of world.towns) if (id !== n.id && far.first[id] === a.edge && (!best || far.d[id] < far.d[best])) best = id;
      if (best !== null) a.to = { town: best, miles: Math.max(1, Math.round(far.d[best])) };
    }
  }
  return world;
}

function blob(r, x, y, size, rough) {
  const N = 22, a = r.range(0, 6.28), b = r.range(0, 6.28), sq = r.range(0.72, 1);
  return Array.from({ length: N }, (_, i) => {
    const t = i / N * Math.PI * 2, k = size * (1 - rough + rough * (0.6 * sin(2 * t + a) + 0.4 * sin(3 * t + b)));
    return [q(x + cos(t) * k), q(y + sin(t) * k * sq)];
  });
}
// A line right across the county through the gaps between junctions. `wild` is how much it wanders.
function thread(r, w, down, wild) {
  const n = down ? w.rows : w.cols, m = down ? w.cols : w.rows; // n steps along, m - 1 gaps across
  let g = r.int(0, m - 2);
  const P = [], get = (i, j) => (down ? w.nodes[i * w.cols + j] : w.nodes[j * w.cols + i]);
  for (let i = 0; i < n; i++) {
    const a = get(i, g), b = get(i, g + 1), t = r.range(0.4, 0.6);
    P.push([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t]);
    if (i < n - 1 && r.chance(0.5 * wild)) { // slip sideways into the next gap
      const h = g + r.pick([-1, 1]);
      if (h >= 0 && h <= m - 2) {
        const mid = Math.max(g, h), c = get(i, mid), d = get(i + 1, mid);
        P.push([c.x + (d.x - c.x) * 0.5, c.y + (d.y - c.y) * 0.5]);
        g = h;
      }
    }
  }
  const F = P[0], L = P[P.length - 1];
  if (down) { P.unshift([F[0] + r.range(-0.3, 0.3), -0.4]); P.push([L[0] + r.range(-0.3, 0.3), w.H + 0.4]); }
  else { P.unshift([-0.4, F[1] + r.range(-0.3, 0.3)]); P.push([w.W + 0.4, L[1] + r.range(-0.3, 0.3)]); }
  const out = [], at = i => P[Math.max(0, Math.min(P.length - 1, i))], S = 16;
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < S; k++) {
    const t = k / S, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push([0, 1].map(v => q(0.5 * (2 * b[v] + (c[v] - a[v]) * t + (2 * a[v] - 5 * b[v] + 4 * c[v] - d[v]) * t * t + (3 * b[v] - a[v] - 3 * c[v] + d[v]) * t * t * t))));
  }
  out.push(L === P[P.length - 1] ? L : P[P.length - 1]);
  for (const p of out) for (const e of w.nodes) if (hypot(p[0] - e.x, p[1] - e.y) < 0.52) return null;
  return out;
}
function bounds(pts) { let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity; for (const [x, y] of pts) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; } return [l, t, r, b]; }
// Where a river or railroad meets the roads. Each road may meet it once, well away from its ends and near enough square.
function cross(w, line, kind) {
  for (const e of w.edges) {
    let hits = 0; const [l, t, r, b] = bounds(e.pts), near = line.map(([x0, y0], j) => { const [x1, y1] = line[j + 1] ?? [x0, y0]; return Math.max(x0, x1) > l - 1e-3 && Math.min(x0, x1) < r + 1e-3 && Math.max(y0, y1) > t - 1e-3 && Math.min(y0, y1) < b + 1e-3; }); // the bits of it anywhere near this road
    for (let i = 0; i < e.pts.length - 1; i++) for (let j = 0; j < line.length - 1; j++) {
      if (!near[j]) continue;
      const h = meet(e.pts[i], e.pts[i + 1], line[j], line[j + 1]);
      if (!h) continue;
      const s = e.cum[i] + (e.cum[i + 1] - e.cum[i]) * h.t;
      const b1 = bearing(e.pts[i + 1][0] - e.pts[i][0], e.pts[i + 1][1] - e.pts[i][1]), b2 = bearing(line[j + 1][0] - line[j][0], line[j + 1][1] - line[j][1]);
      const skew = Math.abs(norm(b1 - b2)), sq = Math.min(skew, 180 - skew);
      if (hits++ || s < 0.5 || s > e.len - 0.5 || sq < 38) return false;
      e.crossings.push({ kind, s, x: h.x, y: h.y, road: b1, line: b2 });
    }
  }
  return true;
}
function meet(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx;
  if (!k) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k;
  return t >= 0 && t < 1 && u >= 0 && u < 1 ? { t, x: a[0] + rx * t, y: a[1] + ry * t } : null;
}
export function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// Along a road: the point s miles from its a end, and which way it's heading there.
export function along(e, s) {
  const N = e.pts.length - 1;
  s = Math.max(0, Math.min(e.len, s));
  let lo = 0, hi = N;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (e.cum[m] <= s) lo = m; else hi = m; }
  const a = e.pts[lo], b = e.pts[hi], t = (s - e.cum[lo]) / (e.cum[hi] - e.cum[lo] || 1);
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / (e.cum[hi] - e.cum[lo]), dy: (b[1] - a[1]) / (e.cum[hi] - e.cum[lo]) };
}
const sideOf = (e, i, x, y) => { const a = e.pts[i], b = e.pts[Math.min(i + 1, e.pts.length - 1)]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); };
function beside(w, e, s, side, far) { // side 1 is the right-hand side going from a to b
  const p = along(e, s), nx = -p.dy * side, ny = p.dx * side;
  return { x: q(p.x + nx * far), y: q(p.y + ny * far), mx: q(p.x + nx * 0.3), my: q(p.y + ny * 0.3), edge: e.id, s: q(s), side, face: bearing(-nx, -ny) };
}

// Finding the way, for signposts, for the best route and for the tests.
export const other = (e, n) => (e.a === n ? e.b : e.a);
export function distances(w, from, cost = e => e.len) {
  const d = {}, first = {}, prev = {}, todo = new Set(w.nodes.map(n => n.id));
  for (const n of w.nodes) d[n.id] = Infinity;
  d[from] = 0;
  while (todo.size) {
    let u = null;
    for (const n of todo) if (u === null || d[n] < d[u]) u = n;
    todo.delete(u);
    if (d[u] === Infinity) break;
    for (const a of w.nodes[u].arms) {
      const e = w.edges[a.edge], v = other(e, u), c = d[u] + cost(e);
      if (c < d[v]) { d[v] = c; prev[v] = a.edge; first[v] = u === from ? a.edge : first[u]; }
    }
  }
  return { d, first, prev };
}
export function shortest(w, from, to, cost) {
  const { prev } = distances(w, from, cost), path = [];
  for (let n = to; n !== from;) { const e = prev[n]; path.unshift(e); n = other(w.edges[e], n); }
  return path;
}
// The ways out of a junction for someone who came in along edge `came`: { left, straight, right }, each an edge's id.
export function ways(w, node, came) {
  const n = w.nodes[node], inn = n.arms.find(a => a.edge === came), out = {};
  for (const a of n.arms) {
    if (a === inn) continue;
    const rel = norm(a.bearing - inn.bearing - 180);
    out[Math.abs(rel) <= STRAIGHT ? 'straight' : rel < 0 ? 'left' : 'right'] = a.edge;
  }
  return out;
}
// And what the driver takes each word to mean. Where nothing's dead ahead and there's one road that only bends, Straight will do for it, and so will Left or Right.
export function hears(w, node, came) {
  const o = ways(w, node, came); if (o.straight !== undefined) return o;
  const { arms } = w.nodes[node], inn = arms.find(a => a.edge === came), near = arms.filter(a => Math.abs(norm(a.bearing - inn.bearing - 180)) <= BEND);
  return near.length === 1 ? { ...o, straight: near[0].edge } : o;
}
