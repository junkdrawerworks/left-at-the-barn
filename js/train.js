// A freight train, now and then. It goes over a crossing just ahead of the car or just behind it, and it never stops anybody: one ahead sets off while there's still time
// for it to be gone, however hard they put their foot down, and one behind waits till they're well over. Which trips have one, and what's in it, goes by the trip's name,
// so everybody has the same train. Nothing here is told to the trip, so it can't cost a minute or wake anybody.
import { rng } from './rng.js';
import { M, SPEED, PACE, PULL } from './trip.js';
import { mesh } from './things.js';

const V = 27, OUT = 70, BACK = 55, WIDE = 9, SPARE = 1; // metres a second; how far off the crossing it starts, ahead of them and behind them; how far past the middle of the road it has to be; and the seconds there have to be to spare
const OVER = 30; // how far they are past the tracks when one sets off behind them: far enough that it's been and gone if they turn round there and then
const GAP = 1.2, FAR = 230; // between one car and the next, and how far off it is when there's no more of it to see
const LONG = { engine: 13, boxcar: 12, tanker: 11.5, hopper: 11.5, caboose: 9 };

// The one that's coming on this trip, if there is one.
export function due(id) {
  const r = rng('train' + id); if (!r.chance(0.5)) return null;
  const way = r.chance(0.5) ? 1 : -1, load = r.shuffle(['boxcar', 'boxcar', 'tanker', 'hopper']).slice(0, r.int(2, 3)).map(kind => [kind, r.int(0, 2)]);
  return { way, cars: [['engine', 0], ...load, ['caboose', 0]] };
}
const length = cars => cars.reduce((t, [kind]) => t + LONG[kind] + GAP, -GAP);
// How far they could get before one that set off now was off the road, going at v and on a road where `top` is the fastest they can go.
function room({ cars }, cls, v) {
  const secs = (OUT + length(cars) + WIDE) / V + SPARE, top = Math.max(v, SPEED[cls] * PACE.step), t = Math.min(secs, (top - v) / PULL); return v * t + PULL * t * t / 2 + top * (secs - t);
}

// All there is to know about it on one trip. It's for the first tracks they come to: ahead of them if there's the road for it, and if they're too near by the time they're on it, behind them.
export class Rails {
  constructor(w, id) { this.w = w; this.coming = due(id); this.train = this.time = this.over = null; } // `time` is the road there was time for it on, and `over` the tracks they've been over
  get shut() { return this.train && !this.train.clear ? this.train.edge : null; } // the road it's in the way on: the lights are going there, and whoever's coming the other way waits
  passed(trip) { this.over = { id: trip.e.id, s: trip.e.crossings.find(c => c.kind === 'rail').s }; }
  tick(dt, trip) { // -> 'ahead' or 'behind' if one's just setting off
    if (this.train) { this.train.tick(dt); if (this.train.gone) this.train = null; }
    if (!this.coming || trip.spin || trip.state === 'arrived' || trip.state === 'parked') return null;
    const { e } = trip, far = trip.far('rail'), way = e.id + ':' + trip.node, last = this.time; let where = null; this.time = null;
    if (far < Infinity) { const near = far <= room(this.coming, e.cls, trip.v); if (!near) this.time = way; else if (last === way) where = 'ahead'; }
    else if (this.over?.id === e.id && Math.abs(this.over.s - (trip.dir > 0 ? trip.s : e.len - trip.s)) * M > OVER) where = 'behind';
    if (where) { this.train = new Train(this.w, e.id, this.coming, where === 'ahead'); this.coming = null; } return where;
  }
}

class Train {
  constructor(w, edge, train, ahead = true) {
    const crossing = w.edges[edge].crossings.find(c => c.kind === 'rail');
    const pts = w.rail.pts, at = [0]; let near = Infinity; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * M);
    for (let i = 1; i < pts.length; i++) { // where along the line the road is
      const [x, y] = pts[i - 1], dx = pts[i][0] - x, dy = pts[i][1] - y, t = Math.max(0, Math.min(1, ((crossing.x - x) * dx + (crossing.y - y) * dy) / (dx * dx + dy * dy))), d = Math.hypot(crossing.x - x - dx * t, crossing.y - y - dy * t); if (d < near) { near = d; this.mid = at[i - 1] + t * (at[i] - at[i - 1]); }
    }
    this.pts = pts; this.at = at; this.way = train.way; this.edge = edge; this.long = length(train.cars); this.nose = -(ahead ? OUT : BACK); this.t = 0; // the nose of it is that many metres past the road
    let back = 0; this.cars = train.cars.map(([kind, v]) => { const it = { m: mesh(kind, v), long: LONG[kind], back: back + LONG[kind] / 2 }; back += LONG[kind] + GAP; return it; }); this.put();
  }
  get tail() { return this.nose - this.long; }
  get gone() { return this.tail > FAR; }
  get clear() { return this.tail > WIDE; } // it's off the road, so the lights go out
  get over() { return this.nose > -WIDE && !this.clear; }
  tick(dt) { this.t += dt; this.nose += V * dt; this.put(); }
  spot(u) { // u metres along the line. Off either end of it, it's straight on
    const { pts, at } = this; let i = 1; while (i < pts.length - 1 && at[i] < u) i++;
    const [x, y] = pts[i - 1], t = (u - at[i - 1]) / (at[i] - at[i - 1]), dx = pts[i][0] - x, dy = pts[i][1] - y; return [(x + dx * t) * M, (y + dy * t) * M];
  }
  put() { // it fades in as it comes out of the distance, and out again
    for (const it of this.cars) {
      const s = this.nose - it.back, [x, y] = this.spot(this.mid + this.way * s), a = this.spot(this.mid + this.way * (s - 4)), b = this.spot(this.mid + this.way * (s + 4));
      it.x = x; it.y = y; it.face = Math.atan2(b[0] - a[0], a[1] - b[1]) * 180 / Math.PI; it.fade = Math.max(0, Math.min(1, this.t / 0.9, (FAR - s) / 40));
    }
  }
}
