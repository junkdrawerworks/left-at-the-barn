// The view through the windshield: a flat county in perspective, painted back to front on a plain canvas.
import { inside, along, norm, bearing, compass } from './world.js';
import { M } from './trip.js';
import { mesh, beyond, paintTree, TREES, TREE_H, hex } from './things.js';
import { rng, hash } from './rng.js';

const RAD = Math.PI / 180, NEAR = 1.1;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c, a = 1) => (a === 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
const P = o => { for (const k in o) if (typeof o[k] === 'string' && o[k][0] === '#') o[k] = hex(o[k]); else if (Array.isArray(o[k]) && typeof o[k][0] === 'string') o[k] = o[k].map(hex); return o; };

// How the day looks. sun: degrees above the horizon (its bearing comes from the clock). far: how many metres until the haze wins.
export const LOOKS = {
  clear: P({ top: '#4f9cc6', low: '#f5e7c0', haze: '#ecdfb9', far: 330, land: ['#b9c56a', '#d9bf62', '#9db85c', '#c9cf7f', '#a78f5a', '#e0cd84'], verge: '#a3b95d', road: '#6d6763', gravel: '#c9b188', line: '#f3d673', ridge: ['#8aa6ad', '#a9bcb7'], tree: ['#3f6b45', '#5c8a4c', '#8eb05c'], cloud: '#fff9ea', water: '#74b4bd', bank: '#c3b277', sun: 38, light: 1, clouds: 9, birds: true }),
  morning: P({ top: '#7db4cd', low: '#fbdcb0', haze: '#f6dcb6', far: 260, land: ['#c5c46f', '#dfbd6d', '#a8b765', '#d5cb84', '#b3925f', '#e6ca8b'], verge: '#adb866', road: '#736a68', gravel: '#d2b38c', line: '#f6d679', ridge: ['#9aa5b5', '#c0b6b5'], tree: ['#4b6d4c', '#728c50', '#a9b163'], cloud: '#fff0dc', water: '#93bfc2', bank: '#cdb57f', sun: 16, light: 1, clouds: 7, birds: true }),
  gold: P({ top: '#5f8fb8', low: '#ffcf87', haze: '#f7c98b', far: 280, land: ['#c9b557', '#e0ab4e', '#aaa84f', '#d4bd68', '#a97b48', '#e8bd6c'], verge: '#b0aa52', road: '#6f615f', gravel: '#d0a878', line: '#f9d16a', ridge: ['#7f88a6', '#b79a9c'], tree: ['#4a5d3e', '#7a7d43', '#b99c4d'], cloud: '#ffe3bd', water: '#8fb0b5', bank: '#c5a468', sun: 11, light: 1, clouds: 8, birds: true }),
  fog: P({ top: '#cfd4d0', low: '#dcddd4', haze: '#d9dbd2', far: 46, land: ['#b4bd92', '#c2b98d', '#a3b084', '#bcc19a'], verge: '#a4b086', road: '#77746f', gravel: '#bdb097', line: '#e5d79d', ridge: ['#d9dbd2', '#d9dbd2'], tree: ['#5a7360', '#768b6c', '#97a582'], cloud: '#d9dbd2', water: '#a9bdbb', bank: '#b9b08f', sun: 0, light: 0.6, clouds: 0 }),
  rain: P({ top: '#6b7f8c', low: '#b9c1bb', haze: '#adb6b0', far: 150, land: ['#8f9f5f', '#a89a5c', '#7d9453', '#9ba46c', '#85764f'], verge: '#7f9656', road: '#565457', gravel: '#9d8c72', line: '#dcc877', ridge: ['#8898a0', '#9ba7a6'], tree: ['#34553f', '#4b7048', '#6f8f55'], cloud: '#8f9ea4', water: '#7c98a0', bank: '#97895f', sun: 0, light: 0.65, clouds: 14, rain: true }),
  dusk: P({ top: '#3d4a78', low: '#f0966a', haze: '#b0788a', far: 190, land: ['#857b52', '#947450', '#6f7850', '#8d825c', '#735a4c'], verge: '#747a50', road: '#524c56', gravel: '#94796a', line: '#e6c574', ridge: ['#554f78', '#7b5f7e'], tree: ['#2f3f3f', '#475443', '#66664a'], cloud: '#e98f77', water: '#7d7f9d', bank: '#8a7058', sun: 2, light: 0.7, clouds: 8, glow: true, birds: true }),
  night: P({ top: '#0b1230', low: '#27365c', haze: '#111a34', far: 58, land: ['#5d6b46', '#6b6545', '#55663f', '#667050'], verge: '#5f6d43', road: '#514d52', gravel: '#8b7a63', line: '#f0d27a', ridge: ['#141d3a', '#1b2648'], tree: ['#25382f', '#36503a', '#4d6844'], cloud: '#2a375c', water: '#24375a', bank: '#4d4a3a', sun: -1, light: 0.8, clouds: 4, glow: true, night: true }),
};

// What a wheel's painted. A windmill's blades are nearly the colour of a pale sky, so on a day with one they're darker, or there'd be a tower with nothing on it.
export const tin = (wheel, L) => hex(wheel.dark && L.low[0] + L.low[1] + L.low[2] > 600 ? wheel.dark : wheel.c);
const FLIGHT = 11; // seconds a few birds are in view for
export const WIPERS = 2.6; // radians a second: there or back in 1.2 seconds
// The fireworks: when each goes off, in seconds from pulling up, how far across the glass and up the sky it is (either side of the mirror or below it), how big, and its colour.
// They're half a second apart or more, so nothing flickers. For anybody who'd rather things didn't move there are three of them up there, and they stay put.
export const FIREWORKS = [[0.9, 0.2, 0.5, 1, '#ffd98a'], [1.8, 0.82, 0.42, 1.1, '#ff7a63'], [2.7, 0.4, 0.72, 0.7, '#9fc0ff'], [3.3, 0.68, 0.66, 0.8, '#fff3d0'], [4.4, 0.14, 0.4, 1.1, '#a4e29c'], [5.7, 0.87, 0.55, 0.9, '#ffd98a'], [6.9, 0.3, 0.6, 0.9, '#ff7a63'], [8.6, 0.76, 0.42, 1.1, '#9fc0ff'], [10.2, 0.18, 0.48, 1, '#fff3d0'], [11.6, 0.62, 0.74, 0.7, '#a4e29c'], [12.2, 0.85, 0.46, 1.1, '#ff7a63'], [12.8, 0.22, 0.42, 1.2, '#ffd98a']];
const FADE = 2.1; // how long one's in the sky
export const LAST = FIREWORKS.at(-1)[0] + FADE; // and when it's all over
export class Scene {
  constructor(canvas) { this.cv = canvas; this.c = canvas.getContext('2d'); this.trees = new Map(); }
  resize(w, h, d = Math.min(2, globalThis.devicePixelRatio || 1)) { this.W = w; this.H = h; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); }

  show(world, look = 'clear') {
    this.w = world; this.lookName = look; this.L = LOOKS[look]; this.trees.clear(); this.cars = []; this.theirs = null;
    this.set = dress(world);
    const r = rng('sky' + world.seed);
    this.clouds = Array.from({ length: this.L.clouds }, () => ({ b: r.range(0, 360), y: r.range(0.08, 0.72), s: r.range(0.6, 1.5), k: r.int(3, 5), seed: r.int(0, 999) }));
    this.stars = this.L.night ? Array.from({ length: 160 }, () => [r.range(0, 360), r.range(0, 1), r.range(0.4, 1.4)]) : [];
    this.hills = [r.range(0, 6), r.range(0, 6), r.range(0, 6)];
    this.air = rng('birds' + world.seed); this.flock = null; this.due = this.air.range(6, 26);
  }
  // Somebody's own painted board, on two stakes, just before you get there. `car` is where the car stops and which way it's pointing, and `turn` is how far round you look for the landmark you've
  // come to, and `side` which side of the middle that leaves it on. If there isn't one that's null, and it's the board you look round at. It goes as near as there's room for it, off the road and with nothing in front of it, by the landmark or else
  // on the right if it can. What comes back is how far round to look.
  putUp(text, car, turn = null, side = 0) {
    const m = mesh('painted', text), w = m.board.w / 2, mid = turn ?? 0; let best = null;
    for (const reach of turn === null ? [44] : [30, 60]) for (let d = 7.5; !best && d <= 21; d += 0.75) for (let o = -reach; o <= reach; o += 3) {
      const a = mid + o, cost = Math.max(0, Math.abs(o) - 14) * 0.1 + (turn === null && a < 0 ? 4 : 0); if (best?.cost <= cost) continue;
      const b = (car.h + a) * RAD, it = { x: car.x + Math.sin(b) * d, y: car.y - Math.cos(b) * d, face: car.h + a + 180, m }; if (this.set.room(it, w, car)) best = { cost, o, it };
    }
    this.theirs = best?.it ?? null; return mid + (best ? Math.sign(best.o) * Math.min(turn === null ? 24 : Math.sign(best.o) === side ? 3 : 10, Math.max(0, Math.abs(best.o) - 17)) : 0); // and never so far that the landmark's behind the mirror, or out of sight
  }
  // Are there cows to look at, a little way up the road in plain daylight? Not if the giant one's anywhere about: that's on the map, and these aren't.
  cows(car) {
    const { x, y } = car, sn = Math.sin(car.h * RAD), cs = Math.cos(car.h * RAD), reach = Math.min(58, this.L.far * 0.5), side = this.W / 2 / this.f; if (this.L.night || this.w.marks.some(m => m.kind === 'cow' && Math.hypot(m.x * M - x, m.y * M - y) < 400)) return false;
    return this.set.herds.some(at => { const f = (at[0] - x) * sn - (at[1] - y) * cs, r = (at[0] - x) * cs + (at[1] - y) * sn; return f > 22 && f < reach && Math.abs(r) < f * side * 0.8 && this.set.plain(car, at); });
  }
  // Ground point to screen.
  at(x, y, z) {
    const dx = x - this.cx, dy = y - this.cy, f = dx * this.sn - dy * this.cs;
    if (f < NEAR) return null;
    const r = dx * this.cs + dy * this.sn;
    return [this.W / 2 + this.f * r / f, this.hor + this.f * (this.up - z) / f, f];
  }
  across(b) { const d = norm(b - this.h); return Math.abs(d) > 78 ? null : this.W / 2 + Math.tan(d * RAD) * this.f; } // where a bearing is on the glass
  // What there is of a train in the mirror, as [from, to, bottom, top, colour], with the middle of the glass and the skyline at nought. It's the same way round as it'd be if you looked.
  rear(pose, cars) {
    const sn = Math.sin(pose.h * RAD), cs = Math.cos(pose.h * RAD), K = 120;
    return cars.flatMap(it => { const dx = it.x - pose.x, dy = it.y - pose.y, d = dy * cs - dx * sn; if (d < 12 || !(it.fade > 0)) return []; const r = dx * cs + dy * sn, long = it.long / 2 * Math.abs(Math.sin((it.face - pose.h) * RAD)); return [[(r - long) * K / d, (r + long) * K / d, 2.3 * K / d, -2 * K / d, css(mix(hex(it.m.paint), this.L.haze, this.hazeAt(d)), it.fade)]]; });
  }
  hazeAt(d) { return 1 - Math.exp(-Math.pow(Math.max(0, d) / this.L.far, 1.35)); } // nothing for what's behind you: you can be past the middle of a covered bridge and still in it

  // Any flat shape on the ground (or any planar shape at all, as [x, y, z]), cut off at the glass.
  shape(pts, z = 0) {
    const c = this.c, q = [];
    const cam = pts.map(p => { const dx = p[0] - this.cx, dy = p[1] - this.cy; return [dx * this.cs + dy * this.sn, dx * this.sn - dy * this.cs, p[2] ?? z]; });
    for (let i = 0; i < cam.length; i++) {
      const a = cam[i], b = cam[(i + 1) % cam.length], ina = a[1] >= NEAR, inb = b[1] >= NEAR;
      if (ina) q.push(a);
      if (ina !== inb) { const t = (NEAR - a[1]) / (b[1] - a[1]); q.push([a[0] + (b[0] - a[0]) * t, NEAR, a[2] + (b[2] - a[2]) * t]); }
    }
    if (q.length < 3) return false;
    let l = 1e9, r = -1e9; const s = q.map(p => { const x = this.W / 2 + this.f * p[0] / p[1]; l = Math.min(l, x); r = Math.max(r, x); return [x, this.hor + this.f * (this.up - p[2]) / p[1]]; });
    if (r < 0 || l > this.W) return false;
    c.beginPath(); s.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath();
    return true;
  }
  // A straight run of something w metres thick, cut off at the glass, and thinner the farther off it gets. It goes on the path; whoever wanted it fills it in.
  line(a, b, w, least = 0.6) {
    const seen = p => { const dx = p[0] - this.cx, dy = p[1] - this.cy; return [dx * this.cs + dy * this.sn, dx * this.sn - dy * this.cs, p[2]]; }, cut = (p, q) => { const t = (NEAR - p[1]) / (q[1] - p[1]); return p.map((v, i) => v + (q[i] - v) * t); };
    let p = seen(a), q = seen(b); if (p[1] < NEAR) { if (q[1] < NEAR) return; p = cut(p, q); } else if (q[1] < NEAR) q = cut(q, p);
    const c = this.c, to = p => [this.W / 2 + this.f * p[0] / p[1], this.hor + this.f * (this.up - p[2]) / p[1], Math.max(least, w * this.f / p[1]) / 2], [x, y, u] = to(p), [X, Y, U] = to(q), l = Math.hypot(X - x, Y - y) || 1, nx = (y - Y) / l, ny = (X - x) / l;
    c.moveTo(x + nx * u, y + ny * u); c.lineTo(X + nx * U, Y + ny * U); c.lineTo(X - nx * U, Y - ny * U); c.lineTo(x - nx * u, y - ny * u); c.closePath();
  }
  strip(line, half, color, from = 0, to = line.length - 1, off = 0) { // a road, river or railroad: points [x, y, nx, ny]
    const L = [], R = [];
    for (let i = from; i <= to; i++) { const p = line[i]; L.push([p[0] + p[2] * (off - half), p[1] + p[3] * (off - half)]); R.push([p[0] + p[2] * (off + half), p[1] + p[3] * (off + half)]); }
    if (this.shape([...L, ...R.reverse()])) { this.c.fillStyle = color; this.c.fill(); }
  }

  // pose: { x, y, h } in metres and degrees. o: { t: seconds, clock: minutes, shake, speed, cars, dark }
  render(pose, o = {}) {
    const { c, W, H, L } = this;
    c.setTransform(this.d, 0, 0, this.d, 0, 0);
    this.t = o.t ?? 0; this.ringing = o.ringing ?? null; this.still = o.still; this.read = o.read; // the signpost that's up on the windshield to be read, if there is one
    this.h = pose.h; this.sn = Math.sin(pose.h * RAD); this.cs = Math.cos(pose.h * RAD);
    this.cx = pose.x; this.cy = pose.y; this.up = 2.5 + (o.shake ?? 0) * 0.05; this.hor = H * (o.horizon ?? 0.47) + (o.shake ?? 0) * 1.6; this.f = Math.max(W * 0.66, o.tall ? Math.min(H * 0.86, W * 0.76) : H * 0.86); // and `tall`, when the glass is the whole of an upright phone: it's no narrower a look at the road, so what's beside it is as easy to see
    this.sunB = 90 + ((o.clock ?? 840) - 360) / 4; // east at six, south at noon, west at six
    this.sky(o);
    this.birds(o);
    this.ground();
    this.roads();
    this.hazeOver();
    this.objects(o);
    if (L.rain) this.rain(o);
    c.setTransform(this.d, 0, 0, this.d, 0, 0);
  }
  fade(k) { if (k <= 0) return; this.c.fillStyle = css(this.L.haze, k); this.c.fillRect(0, 0, this.W, this.H); }
  sky({ show, still }) {
    const { c, W, H, L, hor } = this, g = c.createLinearGradient(0, 0, 0, hor);
    g.addColorStop(0, css(L.top)); g.addColorStop(0.55, css(mix(L.top, L.low, 0.5))); g.addColorStop(1, css(L.low));
    c.fillStyle = g; c.fillRect(0, 0, W, hor + 2);
    const X = b => this.across(b);
    for (const [b, y, s] of this.stars) { const x = X(b); if (x !== null) { c.fillStyle = `rgba(255, 248, 220, ${0.35 + s * 0.4})`; c.fillRect(x, y * hor * 0.95, s, s); } }
    if (L.sun > 0) {
      const x = X(this.sunB);
      if (x !== null) { const y = hor - Math.tan(L.sun * RAD) * this.f * 0.62, r = H * 0.055, k = c.createRadialGradient(x, y, r * 0.5, x, y, r * 7); k.addColorStop(0, 'rgba(255, 246, 205, .9)'); k.addColorStop(0.2, 'rgba(255, 240, 190, .42)'); k.addColorStop(1, 'rgba(255, 236, 180, 0)'); c.fillStyle = k; c.fillRect(0, 0, W, hor); c.fillStyle = '#fff8dc'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    } else if (L.night) { const x = X(this.sunB - 180); if (x !== null) { c.fillStyle = '#f7efcf'; c.beginPath(); c.arc(x, hor * 0.34, H * 0.045, 0, 7); c.fill(); c.fillStyle = css(mix(L.top, L.low, 0.25)); c.beginPath(); c.arc(x + H * 0.02, hor * 0.33, H * 0.04, 0, 7); c.fill(); } }
    for (const k of this.clouds) {
      const x = X(k.b + this.t * 0.02); if (x === null) continue;
      const s = H * 0.1 * k.s, y = hor * k.y; c.fillStyle = css(L.cloud, L.rain ? 0.75 : 0.88); c.beginPath();
      for (let i = 0; i < k.k; i++) { const u = (i / (k.k - 1) - 0.5) * 2; c.ellipse(x + u * s * 1.5, y - (1 - u * u) * s * 0.32, s * (0.85 - Math.abs(u) * 0.35), s * (0.5 - Math.abs(u) * 0.22), 0, 0, 7); }
      c.fill();
    }
    if (show >= 0) this.fireworks(show, still);
    // The ridge stands along one side of the county, and low hills everywhere else.
    if (L.far > 60 || L.night) for (const layer of [1, 0]) {
      c.beginPath(); c.moveTo(-2, hor + 2);
      for (let x = -2; x <= W + 7; x += 7) {
        c.lineTo(x, hor - H * this.rise(this.h + Math.atan((x - W / 2) / this.f) / RAD, layer));
      }
      c.lineTo(W + 8, hor + 2); c.closePath(); c.fillStyle = css(L.ridge[layer]); c.fill();
    }
  }
  fireworks(t, still) {
    const { c, W, H, hor } = this; c.lineCap = 'round';
    FIREWORKS.forEach(([at, u, v, big, color], i) => {
      const age = still ? (i < 3 ? 0.5 : -9) : t - at, x = u * W, y = v * hor, R = H * 0.165 * big, ink = hex(color); if (age < -0.8 || age > FADE) return;
      if (age < 0) { const k = 1 + age / 0.8, up = q => hor - (hor - y) * (1 - (1 - q) * (1 - q)); c.strokeStyle = css(mix(ink, [255, 240, 200], 0.6), 0.75); c.lineWidth = Math.max(1, H * 0.004); c.beginPath(); c.moveTo(x, up(Math.max(0, k - 0.12))); c.lineTo(x, up(k)); c.stroke(); return; } // on its way up
      const r = rng('spark' + i), far = a => 1 - Math.exp(-3.2 * a), drop = a => R * 0.16 * a * a, dim = Math.min(1, (FADE - age) / 1.1); let g = c.createRadialGradient(x, y, 0, x, y, R * 1.7); g.addColorStop(0, css(ink, 0.34 * Math.exp(-age * 1.6))); g.addColorStop(1, css(ink, 0)); c.fillStyle = g; c.fillRect(x - R * 1.7, y - R * 1.7, R * 3.4, R * 3.4);
      for (const [n, reach, tone] of [[26, 1, ink], [15, 0.55, mix(ink, [255, 250, 230], 0.65)]]) {
        c.strokeStyle = css(tone, dim); c.lineWidth = Math.max(1.1, H * 0.0062) * (0.5 + 0.5 * dim); c.beginPath();
        for (let k = 0; k < n; k++) { const a = (k + r.range(-0.3, 0.3)) / n * 6.2832, l = R * reach * r.range(0.82, 1.06), p = q => [x + Math.cos(a) * l * far(q), y + Math.sin(a) * l * far(q) + drop(q)]; c.moveTo(...p(Math.max(0, age - 0.13))); c.lineTo(...p(age)); }
        c.stroke();
      }
    });
    c.lineCap = 'butt';
  }
  rise(at, layer) { // how far up the glass the hills come at this bearing, as a part of its height
    const b = at * RAD, near = Math.cos(b - this.w.ridge * Math.PI / 2), [p, q, s] = this.hills;
    const big = Math.max(0, (near - 0.25) / 0.75), jag = 0.62 + 0.2 * Math.sin(b * 9 + p + layer * 2) + 0.12 * Math.sin(b * 21 + q) + 0.07 * Math.abs(Math.sin(b * 33 + s));
    const hill = 0.028 + 0.012 * Math.sin(b * 7 + s) + 0.01 * Math.sin(b * 13 + q);
    return Math.max(hill * (layer ? 1.5 : 1), Math.sqrt(big) * jag * (layer ? 0.27 : 0.17));
  }
  // On a dry day with some light in it, a few birds go over every forty seconds or so. They keep above the hills, and well away from a junction: nothing
  // else ought to be moving by a signpost you're trying to read. `clear` is how many seconds off the next one is.
  birds({ clear = 0, still }) {
    const { c, H, L, hor, t, air: r } = this; if (!L.birds) return;
    if (this.flock && (t < this.flock.t || t > this.flock.off)) this.flock = null;
    if (!this.flock) {
      if (t < this.due || !(clear > FLIGHT) || this.read) return;
      const way = r.chance(0.5) ? 1 : -1, from = this.h - way * r.range(4, 22); let top = 0; for (let b = -18; b <= 22; b += 2) top = Math.max(top, this.rise(from + way * b, 1));
      if (top > 0.17) { this.due = t + 2; return; } // over the ridge they'd be up behind the mirror
      this.flock = { t, off: t + FLIGHT, way, from, up: top + r.range(0.045, 0.075), all: Array.from({ length: r.int(4, 7) }, (_, i) => ({ back: i * 2.7 + r.range(-0.6, 0.6), up: r.range(-0.02, 0.02), big: r.range(0.85, 1.15), beat: r.range(0, 6) })) }; this.due = t + r.range(25, 45);
    }
    const f = this.flock, gone = still ? FLIGHT / 2 : t - f.t; if (this.read) f.off = Math.min(f.off, t + 0.5);
    c.strokeStyle = css(mix(L.low, [52, 58, 70], 0.8), 0.85 * Math.min(1, (t - f.t) / 1.2, (f.off - t) / 1.2)); c.lineWidth = Math.max(1, H * 0.005); c.lineCap = 'round'; c.beginPath();
    for (const b of f.all) {
      const x = this.across(f.from + f.way * (gone * 1.8 - b.back)); if (x === null) continue;
      const s = H * 0.024 * b.big, flap = still ? Math.sin(b.beat) * 0.5 : Math.sin(t * 9 + b.beat) * (0.55 + 0.45 * Math.sin(t * 1.4 + b.beat)), y = hor - H * (f.up + b.up), tip = y - s * (0.3 + flap * 0.45), bend = y - s * (0.55 + flap * 0.2);
      c.moveTo(x - s, tip); c.quadraticCurveTo(x - s * 0.45, bend, x, y); c.quadraticCurveTo(x + s * 0.45, bend, x + s, tip);
    }
    c.stroke(); c.lineCap = 'butt';
  }
  ground() {
    const { c, W, H, L, hor } = this;
    c.fillStyle = css(L.land[0]); c.fillRect(0, hor, W, H - hor);
    // Fields: a quilt of squares, each its own crop.
    const S = 62, far = Math.min(330, L.far * 2.4), n = Math.ceil(far / S), i0 = Math.floor(this.cx / S), j0 = Math.floor(this.cy / S);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const x = (i0 + i) * S, y = (j0 + j) * S, mx = x + S / 2 - this.cx, my = y + S / 2 - this.cy, fd = mx * this.sn - my * this.cs, rt = mx * this.cs + my * this.sn;
      if (fd < -S || fd > far || Math.abs(rt) > fd * (W / 2 / this.f) + S) continue;
      const h = hash(`${this.w.seed}|${i0 + i}|${j0 + j}`), col = L.land[h % L.land.length];
      if (this.shape([[x, y], [x + S, y], [x + S, y + S], [x, y + S]])) { c.fillStyle = css(col); c.fill(); }
      if (fd < 95 && h % 3 !== 0) { // furrows, close to
        const dir = (h >> 4) % 2; c.fillStyle = css(mix(col, [90, 70, 40], 0.16)); c.beginPath();
        for (let k = 4; k < S; k += 5) if (dir) this.line([x + k, y + 1, 0], [x + k, y + S - 1, 0], 0.05, 1); else this.line([x + 1, y + k, 0], [x + S - 1, y + k, 0], 0.05, 1);
        c.fill();
      }
    }
    for (const b of this.set.woods) if (this.shape(b)) { c.fillStyle = css(mix(L.verge, L.tree[0], 0.45)); c.fill(); }
    for (const [pts, big] of this.set.lakes) { if (this.shape(big)) { c.fillStyle = css(L.bank); c.fill(); } if (this.shape(pts)) { c.fillStyle = css(L.water); c.fill(); } }
    if (this.set.river) this.near(this.set.river, (a, b) => { this.strip(this.set.river, 10.5, css(L.bank), a, b); this.strip(this.set.river, 8, css(L.water), a, b); });
  }
  near(line, fn, far = 380) { // the runs of a line that are close enough to bother with
    let a = -1;
    for (let i = 0; i < line.length; i++) { const on = Math.abs(line[i][0] - this.cx) < far && Math.abs(line[i][1] - this.cy) < far; if (on && a < 0) a = i; if (a >= 0 && (!on || i === line.length - 1)) { const b = on ? i : Math.min(line.length - 1, i); if (b > a) fn(Math.max(0, a - 1), b); a = -1; } }
  }
  paving(cls) { const L = this.L; return css(cls === 'gravel' ? L.gravel : cls === 'hwy' ? mix(L.road, [40, 38, 44], 0.12) : mix(L.road, L.gravel, 0.16)); }
  roads() {
    const { c, L } = this, S = this.set, far = Math.min(520, L.far * 3);
    const seen = S.roads.filter(r => r.x0 - far < this.cx && r.x1 + far > this.cx && r.y0 - far < this.cy && r.y1 + far > this.cy);
    const pads = S.pads.filter(n => Math.hypot(n.x - this.cx, n.y - this.cy) < far), ruts = r => { for (const o of [-1, 1]) this.strip(r.run, 0.5, css(mix(L.gravel, [70, 50, 30], 0.2)), 0, r.run.length - 1, o * 1.6); };
    for (const r of seen) this.strip(r.run, r.half + 2.6, css(L.verge)); for (const n of pads) if (this.shape(n.verge)) { c.fillStyle = css(L.verge); c.fill(); }
    if (S.rail) this.near(S.rail, (a, b) => this.strip(S.rail, 3, css(mix(L.gravel, [90, 80, 76], 0.45)), a, b));
    for (const r of seen) if (r.cls === 'gravel') { this.strip(r.run, r.half, this.paving(r.cls)); ruts(r); }
    for (const r of seen) if (r.cls !== 'gravel') this.strip(r.run, r.half, this.paving(r.cls));
    for (const n of pads) if (this.shape(n.pts)) { c.fillStyle = this.paving(n.cls); c.fill(); }
    const edge = (line, off = 0) => this.strip(line, 0.11, css(mix(L.line, [255, 255, 255], 0.7)), 0, line.length - 1, off);
    for (const r of [...seen, ...pads.filter(n => n.run)]) {
      if (r.cls === 'gravel') { if (r.edges) ruts(r); continue; }
      if (r.cls === 'hwy') { if (r.edges) r.edges.forEach(l => edge(l)); else for (const s of [-1, 1]) edge(r.run, s * (r.half - 0.5)); }
      for (const d of r.dash) { const dx = d[0][0] - this.cx, dy = d[0][1] - this.cy; if (dx * dx + dy * dy < 24000 && this.shape(d)) { c.fillStyle = css(L.line); c.fill(); } }
    }
    if (S.rail) { // rails, and ties close to
      for (const t of S.ties) { const dx = t[0][0] - this.cx, dy = t[0][1] - this.cy; if (dx * dx + dy * dy < 6000 && this.shape(t)) { c.fillStyle = css(mix(L.road, [92, 64, 44], 0.7)); c.fill(); } }
      this.near(S.rail, (a, b) => { for (const o of [-0.9, 0.9]) this.strip(S.rail, 0.16, css(mix(L.haze, [120, 120, 130], 0.7)), a, b, o); }, 160);
    }
  }
  hazeOver() { // the same haze the objects get, by distance down the ground; at night, all the headlights don't reach
    const { c, W, H, L, hor } = this, g = c.createLinearGradient(0, hor, 0, H), k = this.f * this.up;
    for (const y of [0, 1, 2, 4, 7, 11, 18, 28, 44, 70, 110, 170, 240]) { const t = y / (H - hor); if (t > 1) break; g.addColorStop(t, css(L.haze, Math.min(1, this.hazeAt(y ? k / y : 1e4)).toFixed(3))); }
    c.fillStyle = g; c.fillRect(0, hor - 1, W, H - hor + 1);
    if (L.night) { const s = c.createRadialGradient(W / 2, H * 0.98, W * 0.1, W / 2, H * 0.9, W * 0.62); s.addColorStop(0, 'rgba(255, 236, 170, .16)'); s.addColorStop(0.5, 'rgba(12, 18, 40, .12)'); s.addColorStop(1, 'rgba(8, 12, 30, .72)'); c.fillStyle = s; c.fillRect(0, hor, W, H - hor); }
  }
  tree(kind, lvl) { // painted once for each step of haze
    const key = kind + lvl; let t = this.trees.get(key);
    if (!t) { const L = this.L, tone = kind === 'pine' || kind === 'spruce' ? L.tree.map(x => mix(x, [40, 84, 84], 0.35)) : kind === 'poplar' ? L.tree.map(x => mix(x, [190, 190, 90], 0.22)) : L.tree; t = paintTree(kind, tone.map(x => css(x)), lvl / 9, L.haze.map(v => v | 0)); this.trees.set(key, t); }
    return t;
  }
  objects(o) {
    const { c, W, L } = this, list = [], reach = this.f, side = W / 2 / this.f, max = Math.min(640, L.far * (L.night ? 6 : 3));
    const B = 60, cells = Math.ceil(max / B), ci = Math.floor(this.cx / B), cj = Math.floor(this.cy / B);
    const push = it => {
      const dx = it.x - this.cx, dy = it.y - this.cy, f = dx * this.sn - dy * this.cs, r = dx * this.cs + dy * this.sn, big = it.m?.r ?? it.r ?? 4;
      if (f < (it.tree ? 1.4 : -big) || f > (it.far ?? max) || Math.abs(r) > f * side + big + 6) return;
      list.push([it.tunnel ? f + 13 : f, it, f]);
    };
    for (let j = -cells; j <= cells; j++) for (let i = -cells; i <= cells; i++) {
      const px = (ci + i + 0.5) * B - this.cx, py = (cj + j + 0.5) * B - this.cy, f = px * this.sn - py * this.cs;
      if (f < -B || f > max + B || Math.abs(px * this.cs + py * this.sn) > f * side + B * 1.5) continue;
      for (const it of this.set.grid.get((ci + i) * 4096 + cj + j) ?? []) push(it);
    }
    for (const it of o.cars ?? []) push(it); if (this.theirs) push(this.theirs);
    list.sort((a, b) => b[0] - a[0]);
    for (const [, it, f] of list) {
      const haze = this.hazeAt(f);
      if (it.tree) {
        if (haze > 0.97 && !L.night) continue;
        const p = this.at(it.x, it.y, 0); if (!p) continue;
        const h = it.h * reach / p[2], w = h * 0.8; if (h < 1.5) continue;
        c.drawImage(this.tree(it.tree, Math.min(9, Math.round(haze * 9))), p[0] - w / 2, p[1] - h, w, h);
      } else if (it.wire) this.wire(it, haze);
      else if (it.rail) this.guard(it, haze);
      else if (haze < 0.97 || L.glow || it.m.lamps || it.m.beam || it.town || it.mark !== undefined) { if (it.fade < 1) c.globalAlpha = it.fade; this.mesh(it, haze, f); c.globalAlpha = 1; } // past that the haze has it, but for a light, its shape against the sky at night, and anything that's on the map
    }
  }
  wire(it, haze) { // a pole, and the wires on to the next one
    const { c, L } = this, { to } = it, arm = s => [it.x + it.nx * s, it.y + it.ny * s, 7.9]; c.fillStyle = css(mix([92, 72, 56], L.haze, haze));
    c.beginPath(); this.line([it.x, it.y, 0], [it.x, it.y, 8.6], 0.26, 0.8); this.line(arm(-1.3), arm(1.3), 0.2, 0.7); c.fill(); if (!to || haze > 0.8) return;
    c.fillStyle = css(mix([70, 62, 60], L.haze, haze), 0.75); c.beginPath(); const N = 8;
    for (const s of [-1.2, 1.2]) for (let i = 0, a = null; i <= N; i++) { const t = i / N, b = [it.x + (to.x - it.x) * t + (it.nx + (to.nx - it.nx) * t) * s, it.y + (to.y - it.y) * t + (it.ny + (to.ny - it.ny) * t) * s, 8 - 2.8 * t * (1 - t)]; if (a) this.line(a, b, 0.05, 0.4); a = b; }
    c.fill();
  }
  guard(it, haze) { // a length of a bridge's railing
    const { c, L } = this; c.fillStyle = css(mix(hex('#e9e2d2'), L.haze, Math.min(0.96, haze + (L.night ? 0.2 : 0)))); c.beginPath();
    it.rail.forEach(([x, y], i) => { this.line([x, y, 0], [x, y, 1.15], 0.24, 0.7); if (i) for (const z of [1.08, 0.6]) this.line([...it.rail[i - 1], z], [x, y, z], 0.17, 0.7); }); c.fill();
  }
  mesh(it, haze, f) {
    const { c, L } = this, m = it.m, small = Math.max(m.tall, m.r * 2) * this.f < 24 * f, fs = Math.sin(it.face * RAD), fc = Math.cos(it.face * RAD); // there are dozens of these, too far off for the seam between two sides to show
    const world = p => [it.x + p[0] * fc + p[1] * fs, it.y + p[0] * fs - p[1] * fc, p[2]];
    const sun = this.sunB * RAD, sx = Math.sin(sun), sy = -Math.cos(sun), low = L.sun > 0 && L.sun < 20;
    const dark = Math.min(0.985, haze), air = L.haze;
    const dx = this.cx - it.x, dy = this.cy - it.y, eye = [dx * fc + dy * fs, dx * fs - dy * fc, this.up]; // where you are, the way the thing itself is measured
    let ink = null; const lift = () => { if (ink) c.fill(); ink = null; }; // bars of one colour go down together
    const face = f => {
      if (beyond(f, eye) <= 0 && (small ? f.two !== true : !f.two)) return;
      const q = f.p.map(world); if (!this.shape(q)) return;
      const nx = f.n[0] * fc + f.n[1] * fs, ny = f.n[0] * fs - f.n[1] * fc, nz = f.n[2], lit = f.glow && L.glow;
      const shade = L.sun > 0 ? 0.92 + 0.13 * Math.max(-0.8, nx * sx + ny * sy) * (low ? 1.3 : 1) + 0.08 * nz : 0.88 + 0.12 * nz;
      const col = css(mix(lit ? hex(f.glow) : [f.c[0] * shade, f.c[1] * shade * (low ? 0.97 : 1), f.c[2] * shade * (low ? 0.9 : 1)], air, lit ? dark * 0.35 : dark));
      c.fillStyle = col; c.fill(); if (!small || lit) { c.strokeStyle = col; c.lineWidth = 0.6; c.stroke(); }
    };
    const strut = s => { if (ink !== s.c) { lift(); ink = s.c; c.fillStyle = css(mix(s.c, air, dark)); c.beginPath(); } this.line(world(s.a), world(s.b), s.w); };
    const apple = ([x, y]) => { const p = this.at(...world([x, y, 0])); if (p) { const h = 4.6 * this.f / p[2]; c.drawImage(this.tree('apple', Math.min(9, Math.round(haze * 9))), p[0] - h * 0.4, p[1] - h, h * 0.8, h); } };
    const paint = x => { if (x.a) { strut(x); return; } lift(); if (x.p) face(x); else if (x.tree) apple(x.at); else if (x.wheel) this.wheel(x.wheel, world, dark, air); else this.board(x.board, world, dark, air, it); };
    const away = x => { const [a, b] = x.at ? [x.at, x.at] : [x.a, x.b]; return Math.hypot((a[0] + b[0]) / 2 - eye[0], (a[1] + b[1]) / 2 - eye[1], (a[2] + b[2]) / 2 - eye[2]) - (x.wheel ? 0.4 : x.board ? 0.6 : 0); };
    const walk = o => {
      if (!o.face) { if (o.length > 1) o.sort((a, b) => away(b) - away(a)); o.forEach(paint); return; } // no more faces, so only bars and suchlike, farthest first
      const near = beyond(o.face, eye) > 0; walk(near ? o.back : o.front); o.on.forEach(paint); walk(near ? o.front : o.back);
    };
    if (m.order) { walk(m.order); lift(); }
    if (it.sign) this.signpost(it, dark, air);
    if (it.town) this.name(it, dark, air);
    if (m.lamps) for (const [x, y, z, color, r, when] of m.lamps) {
      if (when === 'blink' ? this.t % 1 > 0.5 : when === 'day' ? it.edge !== this.ringing || (!this.still && (this.t * 1.6 + (x > 0 ? 0.5 : 0)) % 1 > 0.5) : !(L.glow || L.far < 60)) continue;
      const p = this.at(...world([x, y, z])); if (!p) continue;
      const s = Math.max(1.2, r * this.f / p[2]), g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], s * 3.2), v = hex(color); g.addColorStop(0, css(v, 0.95)); g.addColorStop(0.28, css(v, 0.6)); g.addColorStop(1, css(v, 0)); c.fillStyle = g; c.fillRect(p[0] - s * 3.2, p[1] - s * 3.2, s * 6.4, s * 6.4);
    }
    if (m.beam && (L.glow || L.far < 60)) { const p = this.at(...world(m.beam)); if (p) { const a = this.t * 0.9, dx = Math.cos(a), w = Math.abs(dx) * 260 * this.f / p[2]; const g = c.createLinearGradient(p[0], 0, p[0] + Math.sign(dx) * w, 0); g.addColorStop(0, 'rgba(255, 240, 180, .55)'); g.addColorStop(1, 'rgba(255, 240, 180, 0)'); c.fillStyle = g; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + Math.sign(dx) * w, p[1] - w * 0.09); c.lineTo(p[0] + Math.sign(dx) * w, p[1] + w * 0.09); c.fill(); } }
  }
  wheel(w, world, dark, air) {
    const c = this.c, paint = tin(w, this.L), n = 28, rim = [], P = (a, r) => { const p = world([w.at[0] + Math.cos(a) * r, w.at[1], w.at[2] + Math.sin(a) * r]); return this.at(...p); }, a0 = this.t * w.spin, mid = this.at(...world(w.at)); if (!mid) return;
    for (let i = 0; i < n; i++) rim.push(P(i / n * 6.2832, w.r)); if (rim.some(p => !p)) return;
    const k = this.f / mid[2]; c.strokeStyle = css(mix(paint, air, dark)); c.lineWidth = Math.max(0.7, (w.solid ? 0.12 : 0.34) * k);
    c.beginPath(); rim.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); if (!w.solid) c.stroke();
    if (w.solid) { c.fillStyle = css(mix(paint, air, dark)); for (let i = 0; i < w.blades; i++) { const a = a0 + i / w.blades * 6.2832, p = P(a, w.r * 0.2), q = P(a - 0.17, w.r), r = P(a + 0.17, w.r); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineTo(r[0], r[1]); c.fill(); } return; }
    for (let i = 0; i < w.blades; i++) { const p = P(a0 + i / w.blades * 6.2832, w.r); c.lineWidth = Math.max(0.5, 0.18 * k); c.beginPath(); c.moveTo(mid[0], mid[1]); c.lineTo(p[0], p[1]); c.stroke(); }
    for (let i = 0; i < w.blades; i++) { const p = P(a0 + i / w.blades * 6.2832, w.r), s = Math.max(1, 1.05 * k); const col = hex(w.cars[i % 3]); c.fillStyle = css(mix(col, air, this.L.glow ? dark * 0.35 : dark)); c.beginPath(); c.arc(p[0], p[1] + s * 0.7, s, 0, 7); c.fill(); }
  }
  board(b, world, dark, air, it) { // a painted sign, always turned enough to read
    const c = this.c, p = this.at(...world(b.at)); if (!p) return; const k = this.f / p[2], w = b.w * k, h = b.h * k; if (h < 1.5) return;
    if (b.lines) { // painted by hand on a couple of planks, and not quite level
      const wood = hex(b.bg), ink = hex(b.fg), n = b.lines.length + 1; c.save(); c.translate(p[0], p[1]); c.rotate(-0.03);
      for (let i = 0; i < n; i++) { const e = (i % 2 ? 0.02 : -0.01) * w; c.fillStyle = css(mix(mix(wood, [120, 84, 48], i % 2 * 0.14), air, dark)); c.fillRect(w / -2 + e, h * (i / n - 0.5), w, h / n - Math.max(0, 0.03 * k)); }
      const size = Math.min(h / b.lines.length * 0.86, w * 2.05 / Math.max(...b.lines.map(l => l.length))); c.fillStyle = css(mix(ink, air, dark)); c.textAlign = 'center'; c.textBaseline = 'middle';
      if (size > 4) { c.font = `${size}px 'Patrick Hand', cursive`; b.lines.forEach((l, i) => c.fillText(l, 0, h * ((i + 0.5) / b.lines.length - 0.5) * 0.94, w * 0.94)); } c.restore(); return;
    }
    const lit = b.glow && this.L.glow ? dark * 0.3 : dark, bg = css(mix(hex(b.bg), air, lit)), fg = css(mix(hex(b.fg), air, lit));
    c.fillStyle = bg; if (b.round) { c.beginPath(); c.arc(p[0], p[1], w / 2, 0, 7); c.fill(); } else c.fillRect(p[0] - w / 2, p[1] - h / 2, w, h);
    if (h > 5) { c.strokeStyle = fg; c.lineWidth = Math.max(0.6, 0.12 * k); if (b.round) { c.beginPath(); c.arc(p[0], p[1], w * 0.43, 0, 7); c.stroke(); } else c.strokeRect(p[0] - w / 2 + 0.2 * k, p[1] - h / 2 + 0.2 * k, w - 0.4 * k, h - 0.4 * k); c.fillStyle = fg; c.font = `900 ${Math.min(h * 0.62, w * 1.45 / b.text.length)}px Overpass, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.text, p[0], p[1] + h * 0.04); }
  }
  name(it, dark, air) { // a town's name: on its water tower, or on the board as you drive in
    const c = this.c;
    if (it.town.tower) { const p = this.at(it.x, it.y, 18.4); if (!p) return; const k = this.f / p[2]; if (k < 1.1) return; c.fillStyle = css(mix(hex('#2f2a26'), air, dark)); c.font = `800 ${Math.min(2.5 * k, 13 * k / it.town.name.length)}px Overpass, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(it.town.name.toUpperCase(), p[0], p[1]); return; }
    this.stand(it, 2.7, plate(it.town.name), 2.3, '#8b6844', dark, air, (k, w) => {
      if (w < 14) { c.fillRect(w * -0.36, -0.62 * k, w * 0.72, 0.6 * k); return; }
      c.textAlign = 'center'; c.font = `800 ${1.05 * k}px Overpass, sans-serif`; c.fillText(it.town.name, 0, -0.3 * k); c.font = `600 ${0.55 * k}px Overpass, sans-serif`; c.fillText(`POP. ${it.town.pop}`, 0, 0.62 * k);
    });
  }
  signpost(it, dark, air) { // the board before a junction. The words are too small to read from here; the windshield shows them larger.
    const c = this.c, n = it.sign.length;
    this.stand(it, 2 + n * 0.75, 5.6, 1.5 * n, '#8f979a', dark, air, (k, w, h) => {
      if (w < 24) { it.sign.forEach((s, i) => c.fillRect(w * -0.44, h / -2 + (i * 1.5 + 0.55) * k, Math.min(w * 0.88, (s.short.length + 2) * 0.48 * k), 0.5 * k)); return; } // too small for words, so it's a line where they'd be
      if (it.key === this.read) return;
      c.textAlign = 'left'; c.font = `800 ${0.95 * k}px Overpass, sans-serif`; it.sign.forEach((s, i) => c.fillText(`${{ left: '←', straight: '↑', right: '→' }[s.way]} ${s.short}`, w * -0.44, h / -2 + (i + 0.55) * 1.5 * k, w * 0.88));
    });
  }
  // A green board on two posts, `z` metres up, w by h. It's for whoever's coming at it along its own road (`face`): from another
  // road it's narrower, down to its edge, with no words you could read, and from behind it's bare metal. They'd send you the wrong way.
  stand(it, z, w, h, post, dark, air, words) {
    const c = this.c, p = this.at(it.x, it.y, z); if (!p) return; const k = this.f / p[2]; w *= k; h *= k; if (h < 1.8) return;
    const turn = Math.min(1, ((this.cx - it.x) * Math.sin(it.face * RAD) - (this.cy - it.y) * Math.cos(it.face * RAD)) / p[2]), wide = Math.abs(Math.max(-1, turn)), ink = v => css(mix(hex(v), air, dark));
    const posts = top => { c.fillStyle = ink(post); for (const s of [-0.35, 0.35]) c.fillRect(p[0] + s * w * wide - 0.1 * k, top, 0.2 * k, p[1] + z * k - top); };
    c.save(); if (turn > 0) posts(p[1]); c.translate(p[0], p[1]); c.scale(Math.max(wide, 0.03), 1);
    c.fillStyle = ink(turn > 0 ? '#24664f' : '#a9b0b0'); c.beginPath(); c.roundRect(w / -2, h / -2, w, h, 0.2 * k); c.fill();
    if (turn > 0) { c.fillStyle = c.strokeStyle = ink('#fff8e2'); c.lineWidth = Math.max(0.5, 0.1 * k); c.strokeRect(w / -2 + 0.18 * k, h / -2 + 0.18 * k, w - 0.36 * k, h - 0.36 * k); c.textBaseline = 'middle'; if (turn > 0.55) words(k, w, h); }
    c.restore(); if (turn <= 0) posts(p[1] - h / 2 + 0.2 * k);
  }
  rain(o) {
    const { c, W, H } = this, t = o.still ? 0 : this.t, r = rng(Math.floor(t * 24)); // for anybody who'd rather things didn't move, the rain hangs there and the wipers are parked
    c.strokeStyle = 'rgba(225, 235, 238, .34)'; c.lineWidth = 1; c.beginPath(); if (!o.dry) for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * H, l = 9 + r() * 16; c.moveTo(x, y); c.lineTo(x - l * 0.16, y + l); } c.stroke();
    // Drops on the glass, and the wipers that take them off.
    const sweep = 0.5 - 0.5 * Math.cos(t * WIPERS), going = Math.sin(t * WIPERS) > 0; const age = o.still ? 0.5 : (t * WIPERS / Math.PI) % 1; const d = rng(Math.floor(t * WIPERS / Math.PI) + 5); c.fillStyle = 'rgba(235, 243, 244, .42)';
    for (let i = 0; i < 46; i++) { const x = d(), y = d(), a = d(); if (o.dry || a > age) continue; if ((going ? x > sweep : x < sweep)) continue; c.beginPath(); c.ellipse(x * W, y * H, 1 + a * 1.8, 1.4 + a * 2.6, 0, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(26, 24, 26, .85)'; c.lineCap = 'round'; for (const px of [0.2, 0.62]) { const a = -Math.PI * (0.06 + 0.72 * sweep) - 0.12, x = W * px, y = H * 1.02, l = Math.min(H * 0.86, W * 0.46); c.lineWidth = 3; c.beginPath(); c.moveTo(x + Math.cos(Math.PI + a * -1) * l * 0.1, y); c.lineTo(x - Math.cos(-a) * l, y - Math.sin(-a) * l); c.stroke(); }
  }
}

// Do two plots of ground touch? They don't if there's a side of one with all of the other beyond it.
const overlap = (a, b) => ![[a, b], [b, a]].some(([p, q]) => p.some(([x, y], i) => { const [u, v] = p[(i + 1) % 4], [s, t] = p[(i + 2) % 4], side = (m, n) => (m - x) * (v - y) - (n - y) * (u - x), own = side(s, t); return q.every(([m, n]) => side(m, n) * own <= 0); }));
const HALF = { hwy: 4.6, road: 3.8, gravel: 3.4 }, MOUTH = 11; // half the width of each kind of road, and how far out from the middle of a junction it starts, in metres
const plate = name => Math.max(4.6, name.length * 0.62 + 1.4); // how wide a town's board is
// Everything along every road, set out once: trees where the map says woods, houses in the towns, signs before junctions.
export function dress(w) {
  const r = rng('dress' + w.seed), grid = new Map(), B = 60, set = { grid, roads: [], pads: [], ties: [], woods: [], lakes: [], herds: [] };
  const put = it => { const k = Math.floor(it.x / B) * 4096 + Math.floor(it.y / B); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(it); };
  const boxed = list => list.map(({ pts }) => { const x = pts.map(p => p[0]), y = pts.map(p => p[1]); return { pts, x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) }; }), within = list => (x, y) => { x /= M; y /= M; return list.some(b => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && inside(b.pts, x, y)); };
  const wet = within(boxed(w.lakes)), wood = within(boxed(w.woods)), taken = new Set(), cell = (x, y) => Math.floor(x / 7) * 65536 + Math.floor(y / 7);
  const keep = (x, y, rad) => { for (let a = -rad; a <= rad; a += 6) for (let b = -rad; b <= rad; b += 6) taken.add(cell(x + a, y + b)); };
  // What's on the ground already, looked up a square at a time. The next thing goes where there's room for it: not on a road or the track, not in the water, and not in anything that got there first.
  const S = 24, runs = new Map(), stood = new Map();
  const squares = (pts, pad = 0) => { const x = pts.map(p => p[0]), y = pts.map(p => p[1]), keys = []; for (let i = Math.floor((Math.min(...x) - pad) / S); i <= (Math.max(...x) + pad) / S; i++) for (let j = Math.floor((Math.min(...y) - pad) / S); j <= (Math.max(...y) + pad) / S; j++) keys.push(i * 4096 + j); return keys; };
  const file = (map, keys, v) => { for (const k of keys) { if (!map.has(k)) map.set(k, []); map.get(k).push(v); } };
  const lay = (line, half, what) => { for (let i = 1; i < line.length; i++) file(runs, squares([line[i - 1], line[i]], half + 8), { a: line[i - 1], b: line[i], half, what }); };
  const gap = (x, y, only) => { // how far it is to the edge of the nearest of them, up to 8 metres
    let best = 8; for (const { a, b, half, what } of runs.get(Math.floor(x / S) * 4096 + Math.floor(y / S)) ?? []) { if (only && what !== only) continue; const vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1))); best = Math.min(best, Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t) - half); }
    return best;
  };
  const plot = (it, [x0, x1, y0, y1] = it.m.foot, pad = 0.4) => { const fs = Math.sin(it.face * RAD), fc = Math.cos(it.face * RAD); return [[x0 - pad, y0 - pad], [x1 + pad, y0 - pad], [x1 + pad, y1 + pad], [x0 - pad, y1 + pad]].map(([a, b]) => [it.x + a * fc + b * fs, it.y + a * fs - b * fc]); };
  const stake = q => file(stood, squares(q), q), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const free = q => ![...q, ...q.map((p, i) => mid(p, q[(i + 1) % 4])), mid(q[0], q[2])].some(([x, y]) => gap(x, y) < 0.3 || wet(x, y)) && !squares(q).some(k => stood.get(k)?.some(o => overlap(o, q)));
  const place = it => { const q = plot(it); if (!free(q)) return false; put(it); stake(q); return true; }; // puts it there, if there's room
  // Is there room for a board w metres to each side of its middle, and is it in plain sight from the car?
  set.room = (it, w, car) => {
    const q = plot(it, [-w, w, 0, 0], 0.3), b = bearing(it.x - car.x, it.y - car.y) * RAD, to = (d, s) => [car.x + Math.sin(b) * d + Math.cos(b) * s, car.y - Math.cos(b) * d + Math.sin(b) * s], far = Math.hypot(it.x - car.x, it.y - car.y) - 0.5, sight = [to(1, -0.4), to(1, 0.4), to(far, w), to(far, -w)];
    return ![...q, ...q.map((p, i) => mid(p, q[(i + 1) % 4])), mid(q[0], q[2])].some(([x, y]) => ['road', 'rail', 'river'].some(what => gap(x, y, what) < 0.3) || wet(x, y) || set.pads.some(n => Math.hypot(n.x - x, n.y - y) < 40 && inside(n.pts, x, y))) && ![q, sight].some(p => squares(p).some(k => stood.get(k)?.some(o => overlap(o, p))));
  };
  // And is there nothing in the way of a herd of cows? It's as far as the near side of them, since they're standing there too.
  set.plain = (car, [x, y]) => { const d = Math.hypot(x - car.x, y - car.y), to = (k, s) => [car.x + (x - car.x) * k - (y - car.y) / d * s, car.y + (y - car.y) * k + (x - car.x) / d * s], q = [to(2 / d, -0.5), to(2 / d, 0.5), to(1 - 11 / d, 3), to(1 - 11 / d, -3)]; return !squares(q).some(k => stood.get(k)?.some(o => overlap(o, q))); };
  const resample = (pts, step) => {
    const out = []; let run = 0; const L = pts.map(p => [p[0] * M, p[1] * M]);
    for (let i = 0; i < L.length - 1; i++) { const [ax, ay] = L[i], [bx, by] = L[i + 1], l = Math.hypot(bx - ax, by - ay); if (!l) continue; const nx = -(by - ay) / l, ny = (bx - ax) / l; for (; run < l; run += step) { const t = run / l; out.push([ax + (bx - ax) * t, ay + (by - ay) * t, nx, ny]); } run -= l; }
    const e = L[L.length - 1], q = out[out.length - 1]; if (Math.hypot(e[0] - q[0], e[1] - q[1]) > 0.5) out.push([e[0], e[1], q[2], q[3]]);
    for (let i = 1; i < out.length - 1; i++) { const a = out[i - 1], b = out[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); out[i][2] = -(b[1] - a[1]) / l; out[i][3] = (b[0] - a[0]) / l; }
    return out;
  };
  const mouth = (e, start) => { const p = along(e, start ? MOUTH / M : e.len - MOUTH / M); return [p.x * M, p.y * M, -p.dy, p.dx]; }; // where a road leaves off, and it's the junction
  const dash = (a, b, h = 0.13) => [[a[0] - a[2] * h, a[1] - a[3] * h], [b[0] - b[2] * h, b[1] - b[3] * h], [b[0] + b[2] * h, b[1] + b[3] * h], [a[0] + a[2] * h, a[1] + a[3] * h]];
  for (const e of w.edges) {
    const half = HALF[e.cls], line = resample(e.pts, 6);
    const x = line.map(p => p[0]), y = line.map(p => p[1]), road = { e, cls: e.cls, half, line, dash: [], x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) };
    road.run = [mouth(e, true), ...line.filter((p, i) => i * 6 > MOUTH + 1.5 && e.len * M - i * 6 > MOUTH + 1.5), mouth(e, false)]; for (const p of line) keep(p[0], p[1], 6);
    if (e.cls !== 'gravel') { const fine = resample(e.pts, 3); for (let i = 5; i < fine.length - 6; i += e.cls === 'hwy' ? 4 : 3) road.dash.push(dash(fine[i], fine[i + 1])); }
    set.roads.push(road); lay(line, half, 'road');
  }
  // Where roads meet, it's the best of them that carries on across, in one piece from the mouth of each to the next, with the corners eased.
  for (const n of w.nodes) {
    const X = n.x * M, Y = n.y * M, cls = ['hwy', 'road', 'gravel'].find(k => n.arms.some(a => w.edges[a.edge].cls === k)), pad = { x: X, y: Y, cls };
    const arms = n.arms.slice().sort((a, b) => a.bearing - b.bearing).map(a => { const e = w.edges[a.edge], out = e.a === n.id, [x, y, nx, ny] = mouth(e, out), k = out ? 1 : -1; return { e, out, x, y, nx: nx * k, ny: ny * k, half: HALF[e.cls] }; }); // looking out along each
    if (arms.length === 2) { // it's only a bend, so it goes round the way the car does (see pose() in trip.js)
      const [a, b] = arms, spot = u => { const { e, out } = u < 0 ? a : b, d = Math.abs(u) / M, p = along(e, out ? d : e.len - d); return [p.x * M, p.y * M]; }, line = [];
      const eased = u => { let x = 0, y = 0, k = 0; for (let v = -9; v <= 9; v += 3) { const p = spot(u + v), g = 1 - Math.abs(v) / 12; x += p[0] * g; y += p[1] * g; k += g; } return [x / k, y / k]; };
      const at = u => { const [x, y] = eased(u), p = eased(u - 1), q = eased(u + 1), l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [x, y, (p[1] - q[1]) / l, (q[0] - p[0]) / l]; };
      for (let i = -12; i <= 12; i++) line.push(at(i / 12 * (MOUTH + 0.5)));
      const side = (s, more) => line.map(([x, y, nx, ny], i) => { const o = a.half + (b.half - a.half) * i / 24 + more; return [x + nx * s * o, y + ny * s * o, nx, ny, o]; }).filter(([x, y, , , o]) => line.every(p => Math.hypot(p[0] - x, p[1] - y) > o - 0.1)); // on the inside of a sharp one, less the part that would double back
      const shape = more => [...side(-1, more), ...side(1, more).reverse()].map(p => p.slice(0, 2)); pad.pts = shape(0); pad.verge = shape(2.6); lay(line, HALF[cls], 'pad');
      if (a.e.cls === b.e.cls) Object.assign(pad, { run: line, half: a.half, edges: [side(-1, -0.5), side(1, -0.5)], dash: { hwy: [-6, 3], road: [-9, -1.5, 6], gravel: [] }[cls].map(u => dash(at(u), at(u + 3))) });
    } else {
      const ring = more => arms.flatMap((a, i) => {
        const b = arms[(i + 1) % arms.length], p = [a.x + a.nx * (a.half + more), a.y + a.ny * (a.half + more)], q = [b.x - b.nx * (b.half + more), b.y - b.ny * (b.half + more)];
        const dx = q[0] - p[0], dy = q[1] - p[1], [ux, uy, vx, vy] = [-a.ny, a.nx, b.ny, -b.nx], out = [[p[0] - ux * 0.5, p[1] - uy * 0.5], p]; // in along this one, and out along the next
        if (dx * ux + dy * uy > 0 && dx * vx + dy * vy > 0) { const k = Math.hypot(dx, dy) / 3 / Math.cos(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) / 4) ** 2; for (let j = 1; j < 8; j++) { const t = j / 8, o = 1 - t, [A, B, C, E] = [o * o * o, 3 * o * o * t, 3 * o * t * t, t * t * t]; out.push([0, 1].map(m => p[m] * A + (p[m] + [ux, uy][m] * k) * B + (q[m] - [vx, vy][m] * k) * C + q[m] * E)); } }
        out.push(q, [q[0] + vx * 0.5, q[1] + vy * 0.5]); return out;
      });
      pad.pts = ring(0); pad.verge = ring(2.6); lay([[X, Y], [X, Y]], 10, 'pad');
    }
    set.pads.push(pad);
  }
  if (w.river) { set.river = resample(w.river.pts, 9); lay(set.river, 8, 'river'); for (const p of set.river) keep(p[0], p[1], 14); }
  if (w.rail) {
    set.rail = resample(w.rail.pts, 9); lay(set.rail, 3, 'rail'); for (const p of set.rail) keep(p[0], p[1], 7);
    for (const p of resample(w.rail.pts, 1.7)) if ([-1.7, 0, 1.7].every(o => gap(p[0] + p[2] * o, p[1] + p[3] * o, 'road') > 0)) set.ties.push([[p[0] - p[2] * 1.7 - p[3] * 0.25, p[1] - p[3] * 1.7 + p[2] * 0.25], [p[0] + p[2] * 1.7 - p[3] * 0.25, p[1] + p[3] * 1.7 + p[2] * 0.25], [p[0] + p[2] * 1.7 + p[3] * 0.25, p[1] + p[3] * 1.7 - p[2] * 0.25], [p[0] - p[2] * 1.7 + p[3] * 0.25, p[1] - p[3] * 1.7 - p[2] * 0.25]]);
  }
  for (const l of w.lakes) set.lakes.push([l.pts.map(p => [p[0] * M, p[1] * M]), l.pts.map(p => [(l.x + (p[0] - l.x) * 1.07) * M, (l.y + (p[1] - l.y) * 1.07) * M])]);
  for (const b of w.woods) set.woods.push(b.pts.map(p => [p[0] * M, p[1] * M]));

  // The landmarks, where the map says they are.
  for (const m of w.marks) if (!m.gone) { const me = mesh(m.kind), it = { x: m.x * M, y: m.y * M, face: m.face, m: me, far: me.tall > 30 ? 620 : 460, mark: m.id }; put(it); stake(plot(it)); keep(m.x * M, m.y * M, me.r + 3); }
  // Bridges and crossings.
  for (const e of w.edges) for (const c of e.crossings) {
    const x = c.x * M, y = c.y * M, dx = Math.sin(c.road * RAD), dy = -Math.cos(c.road * RAD), nx = -dy, ny = dx, h = (e.cls === 'hwy' ? 4.6 : 3.8) + 0.3;
    if (c.kind === 'rail') { // the lights stand back from the track, however slantwise it comes over
      for (const s of [-1, 1]) for (let t = 6; ; t += 0.5) { const p = along(e, c.s + s * t / M), it = { x: p.x * M + p.dy * s * (h + 1.3), y: p.y * M - p.dx * s * (h + 1.3), face: bearing(p.dx * s, p.dy * s), m: mesh('crossbuck'), edge: e.id }; if (gap(it.x, it.y, 'rail') < 1.5 && t < 30) continue; put(it); stake(plot(it)); break; }
      continue;
    }
    if (c.covered) { const it = { x, y, face: c.road, m: mesh('covered'), tunnel: true }; put(it); stake(plot(it)); keep(x, y, 16); continue; }
    // The railings, in short lengths, so each is behind or in front of whatever's crossing. They bend with the road.
    const post = (t, s) => { const p = along(e, c.s + t / M); return [p.x * M - p.dy * s * h, p.y * M + p.dx * s * h]; }; for (const s of [-1, 1]) for (let t = -12; t < 12; t += 6) { const rail = [t, t + 3, t + 6].map(t => post(t, s)); put({ x: rail[1][0], y: rail[1][1], rail }); }
  }
  // Barriers across a road that's shut, where it meets the others and not at the bends in it.
  for (const e of w.edges) if (e.closed) for (const n of [e.a, e.b]) if (w.nodes[n].arms.length > 2) { const p = along(e, n === e.a ? 0.13 : e.len - 0.13); const it = { x: p.x * M, y: p.y * M, face: bearing(p.dx, p.dy) + (n === e.a ? 180 : 0), m: mesh('closed') }; put(it); stake(plot(it)); }

  for (const n of w.nodes) {
    const X = n.x * M, Y = n.y * M;
    for (const a of n.arms) {
      const board = (d, off, wide, what) => { // beside the road `d` metres out, round whatever bend it takes, and square on to it: on the right as you come in
        const e = w.edges[a.edge], out = e.a === n.id ? 1 : -1, p = along(e, out > 0 ? d / M : e.len - d / M), b = bearing(p.dx * out, p.dy * out), x = p.x * M - Math.cos(b * RAD) * off, y = p.y * M - Math.sin(b * RAD) * off;
        const it = { x, y, face: b, m: { faces: [], struts: [], r: 4, tall: 6 }, ...what }; put(it); stake(plot(it, [-wide / 2, wide / 2, 0, 0])); keep(x, y, 5);
      };
      if (n.arms.length > 2 && w.signs) { const sign = signFor(w, n, a); if (sign.length) board(34, 8.4, 5.6, { sign, key: `${n.id}:${a.edge}` }); }
      if (n.town) { const wide = plate(n.town.name); board(78, set.roads[a.edge].half + 1 + wide / 2, wide, { town: { ...n.town } }); }
    }
    if (n.town && n.town.size > 1) { // its water tower, with its name on, behind the houses
      const g = n.arms.map((a, i) => { const b = n.arms[(i + 1) % n.arms.length], s = (b.bearing - a.bearing + 720) % 360 || 360; return { s, mid: a.bearing + s / 2 }; }).sort((a, b) => b.s - a.s)[0], it = { x: X + Math.sin(g.mid * RAD) * 40, y: Y - Math.cos(g.mid * RAD) * 40, face: g.mid + 180, m: mesh('watertower'), town: { ...n.town, tower: true }, far: 460 };
      put(it); stake(plot(it)); keep(it.x, it.y, 8);
    }
  }
  for (const n of w.nodes) if (n.town) for (const a of n.arms) { // the houses, looking out along each arm, and set back from the road wherever it bends their way
      const X = n.x * M, Y = n.y * M, dx = Math.sin(a.bearing * RAD), dy = -Math.cos(a.bearing * RAD), nx = -dy, ny = dx;
      for (const s of [-1, 1]) for (let d = 17, k = 0; d < 34 + n.town.size * 12; d += 11 + r.range(0, 4), k++) {
        const shop = k === 0 && n.town.size > 1, off = shop ? 10.5 : 14 + r.range(0, 4), x = X + dx * d + nx * s * off, y = Y + dy * d + ny * s * off;
        if (taken.has(cell(x, y)) || r.chance(0.12)) continue;
        const m = mesh(shop ? 'shop' : 'house', r.int(0, 11)), back = [0, 1.5, 3, 4.5, 6].find(o => place({ x: x + nx * s * o, y: y + ny * s * o, face: bearing(-nx * s, -ny * s), m })); if (back !== undefined) keep(x + nx * s * back, y + ny * s * back, 6);
      }
  }

  // Then whatever grows, or got left there.
  const nearTown = (x, y) => w.nodes.some(n => n.town && Math.hypot(n.x * M - x, n.y * M - y) < 62);
  const plant = (x, y, deep) => {
    if (taken.has(cell(x, y)) || wet(x, y) || x < -200 || y < -200) return;
    const f = wood(x, y); if (!f && !r.chance(deep ? 0.05 : 0.15)) return; if (nearTown(x, y) && !r.chance(0.3)) return;
    const k = f ? r.pick(['oak', 'elm', 'pine', 'spruce', 'pine', 'oak', 'bush']) : r.pick(['oak', 'elm', 'poplar', 'bush', 'bush', 'oak']), it = { x, y, face: 0, tree: k, h: TREE_H[k] * r.range(0.78, 1.25) }, q = plot(it, [0, 0, 0, 0], 0.7); if (gap(x, y, 'road') > it.h * 0.3 && free(q)) { put(it); stake(q); }
  };
  for (const road of set.roads) {
    const L = road.line;
    for (let i = 2; i < L.length - 2; i++) for (const s of [-1, 1]) {
      const [x, y, nx, ny] = L[i]; if (r.chance(0.78)) plant(x + nx * s * r.range(10, 17) + r.range(-3, 3), y + ny * s * r.range(10, 17) + r.range(-3, 3));
      for (const [a, b] of [[17, 30], [30, 52], [52, 85]]) { const o = r.range(a, b); plant(x + nx * s * o + r.range(-4, 4), y + ny * s * o + r.range(-4, 4), true); }
      if (i % 3 === 0 && !wood(x, y)) {
        const o = r.range(20, 55), px = x + nx * s * o, py = y + ny * s * o; if (taken.has(cell(px, py)) || wet(px, py) || nearTown(px, py)) continue;
        const what = r(); if (what < 0.1) { const n = r.int(2, 5); let out = 0; for (let k = 0; k < n; k++) if (place({ x: px + r.range(-7, 7), y: py + r.range(-7, 7), face: r.range(0, 360), m: mesh('heifer', r.int(0, 5)) })) out++; if (out > 1) set.herds.push([px, py]); }
        else if (what < 0.22) { const n = r.int(1, 4); for (let k = 0; k < n; k++) place({ x: px + k * 6 + r.range(-2, 2), y: py + r.range(-6, 6), face: r.range(0, 360), m: mesh('bale') }); }
        else if (what < 0.27 && o > 26) { if (!place({ x: px, y: py, face: bearing(-nx * s, -ny * s), m: mesh('house', r.int(0, 11)) })) continue; keep(px, py, 7); place({ x: x + nx * s * 6.4, y: y + ny * s * 6.4, face: bearing(-nx * s, -ny * s), m: mesh('mailbox') }); }
      }
    }
    if (road.cls === 'hwy') { let last = null; const s = road.e.id % 2 ? 1 : -1; for (let i = 3; i < L.length - 2; i += 6) { // each pole as near its place as there's room for it
      const at = [0, 1, -1, 2, -2].map(k => L[i + k]).filter(Boolean).map(([x, y, nx, ny]) => ({ x: x + nx * s * 8.6, y: y + ny * s * 8.6, face: 0, nx, ny, wire: true })), it = at.find(it => free(plot(it, [0, 0, 0, 0], 0.5))); if (!it) continue; stake(plot(it, [0, 0, 0, 0], 0.5)); if (last) { last.to = it; last.r = Math.hypot(it.x - last.x, it.y - last.y); } put(it); last = it; } }
  }
  return set;
}
// What the board before a junction says to someone coming in along this arm. Where one number goes two ways, it says which way each of them heads.
export function signFor(w, n, arm) {
  const out = [], on = n.arms.filter(a => a !== arm).flatMap(a => w.edges[a.edge].routes), twice = num => on.indexOf(num) !== on.lastIndexOf(num);
  for (const [way, sort] of [['left', -1], ['straight', 0], ['right', 1]]) for (const a of n.arms) {
    if (a === arm) continue; const rel = norm(a.bearing - arm.bearing - 180), k = Math.abs(rel) <= 33 ? 0 : Math.sign(rel); if (k !== sort) continue;
    const e = w.edges[a.edge], town = w.signs > 1 && a.to ? w.nodes[a.to.town].town.name : '', both = e.routes.filter(twice), routes = [...e.routes.filter(num => !twice(num)), ...both], to = compass(a.bearing), head = both.length ? ' ' + to[0].toUpperCase() + to.slice(1) : '';
    if (!town && !routes.length) continue; out.push({ way, town, miles: a.to?.miles, routes, head, short: town || `Route ${both[0] ?? routes[0]}${head}` });
  }
  return out;
}
