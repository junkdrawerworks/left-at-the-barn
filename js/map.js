// The paper map: drawn as print on paper, then handled the way paper is. Drag it, pinch it, turn it round.
import { along, dirOf, KINDS } from './world.js';
import { drawIcon, shield, sketch } from './icons.js';
import { rng } from './rng.js';
import { PAPER, folds } from './paper.js';

const C = { paper: '#f5ecd4', edge: '#e6d9b8', land: '#f8f1dd', woods: '#cbd9a4', water: '#a5cfd3', shore: '#5b98a4', hwy: '#d2392a', dark: '#3a332d', road: '#4a4038', gravel: '#7d6f60', ink: '#2f2a26', pencil: '#3d3a44', red: '#c8261c', blue: '#24539c' };

const READS = 40; // screen pixels to a mile: the names are as big as they need to be
const BUTTON = 56; // screen pixels: a round button and the gap beside it
const NUDGES = []; for (let x = 0; x >= -BUTTON; x -= 4) for (let y = -BUTTON; y <= BUTTON; y += 4) NUDGES.push([Math.abs(x) + Math.abs(y), x, y]); NUDGES.sort((a, b) => a[0] - b[0]);
const SLIP = 24;  // screen pixels: anything shorter than this wasn't meant for a line
const LIFT = 34;  // screen pixels: how far above the finger that's sliding it the penny is, so you can see where it's got to
const RING = 30;  // room for a circle, and what's written over it
const print = k => Math.pow(k / 30, 0.62); // print gets bigger as you lean in, but not as fast as the ground does, so leaning in makes room
const near = (k, to) => Math.abs(k / to - 1) < 0.03;
export const FACES = ['800 12px Overpass', '15px "Patrick Hand"', 'italic 500 11px Gelasio']; // print, handwriting, and the names of rivers and lakes

export class PaperMap {
  constructor(canvas, onTap) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.onTap = onTap;
    this.view = { x: 0, y: 0, k: 30, rot: 0 };
    this.mode = 'hand'; // or 'pencil'
    this.buttons = []; // the middles of the round ones that sit on the map
    this.pad = { l: 0, r: 0, t: 0, b: 0 }; // what's under a notch: the paper can lie there, but it's laid out in the rest
    this.hands = new Map();
    this.enabled = true; this.pens = []; this.due = 0;
    this.listen();
  }
  // The county, and what's drawn on this copy of the map: the trip's circles, the reader's pencil and penny.
  show(world, copy) {
    this.dry(); this.w = world;
    this.copy = { title: '', edition: '1971', wear: null, circle: null, start: null, strokes: [], penny: null, xs: [], track: null, best: null, since: null, drawn: {}, see: [], ...copy };
    this.letter(); this.letGo(); this.view.rot = 0; this.lay('open');
  }
  letter() { // where all the writing goes, which depends on how wide it is, so it's done again when its lettering turns up late
    this.labels = place(this.w, this.c, this.copy.circles);
  }
  get paper() { const { W, H } = this.w; return { x: -PAPER.l, y: -PAPER.t, w: W + PAPER.l + PAPER.r, h: H + PAPER.t + PAPER.b }; }
  resize() {
    const b = this.cv.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1);
    if (!b.width) return;
    this.dry(); if (this.going) { Object.assign(this.view, this.going); this.stop(); } // halfway through moving: it's there
    const old = this.openK;
    const { l, r, t, b: low } = this.pad;
    this.cw = b.width - l - r; this.ch = b.height - t - low; this.ox = l + this.cw / 2; this.oy = t + this.ch / 2; this.d = d;
    this.cv.width = Math.round(b.width * d); this.cv.height = Math.round(b.height * d);
    if (!this.w) return;
    const same = near(this.view.k, old); this.measure();
    if (this.lying) this.lay(this.lying); else { if (same) this.view.k = this.openK; this.settle(); this.draw(); }
  }
  measure() {
    const p = this.paper, side = Math.abs(Math.round(this.view.rot / 90)) % 2, w = side ? p.h : p.w, h = side ? p.w : p.h, [a, b = a] = this.copy.see;
    this.fitK = Math.min(this.cw / w, this.ch / h) * 0.985; // all of it
    // On a short screen all of it is too small to read, so it opens nearly as wide as the lap, as long as both ends of the trip still show.
    const tall = a ? Math.abs(side ? a.x - b.x : a.y - b.y) : 0, wide = this.cw / w * 0.985;
    this.openK = this.fitK > wide * 0.88 ? this.fitK : Math.max(this.fitK, Math.min(wide, this.fitK * 1.4, READS, tall ? (this.ch - 2 * RING * print(this.fitK)) / tall : Infinity));
  }
  // It's either lying the way it opened, or 'flat' (the whole sheet), or it's however somebody's left it.
  lay(how) { if (!this.cw) return; this.stop(); this.lying = how; this.measure(); this.spread(how); this.draw(); }
  spread(how) {
    const p = this.paper, see = this.copy.see, mid = k => see.reduce((t, n) => t + n[k], 0) / see.length;
    Object.assign(this.view, how === 'flat' || !see.length ? { x: p.x + p.w / 2, y: p.y + p.h / 2, k: how === 'flat' ? this.fitK : this.openK } : { x: mid('x'), y: mid('y'), k: this.openK }); this.settle(0); this.dodge();
  }
  settle(more = BUTTON) { // keep the paper in your lap: edge to edge if it's big enough, and a little further left or up if you want what's under the buttons
    const v = this.view, p = this.paper, a = v.rot * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a); v.k = Math.max(this.fitK * 0.9, Math.min(this.fitK * 5, v.k));
    const dx = (p.x + p.w / 2 - v.x) * v.k, dy = (p.y + p.h / 2 - v.y) * v.k; // from the middle of your lap to the middle of the paper
    const hold = (at, size, seen) => { const over = Math.max(0, (size * v.k - seen) / 2); return Math.max(-over - more, Math.min(over, at)); }, c = Math.abs(cos), s = Math.abs(sin);
    const x = hold(dx * cos - dy * sin, p.w * c + p.h * s, this.cw), y = hold(dx * sin + dy * cos, p.w * s + p.h * c, this.ch);
    v.x = p.x + p.w / 2 - (x * cos + y * sin) / v.k; v.y = p.y + p.h / 2 - (y * cos - x * sin) / v.k;
  }
  slide(x, y) { const v = this.view, a = v.rot * Math.PI / 180; v.x -= (x * Math.cos(a) + y * Math.sin(a)) / v.k; v.y -= (y * Math.cos(a) - x * Math.sin(a)) / v.k; } // so many pixels across and down
  // Laid down, no town and neither circle is under a button: the paper goes over as little as it takes. `buttons` are their middles.
  dodge() {
    if (!this.buttons.length) return;
    const v = this.view, at = { ...v }, g = print(v.k), side = Math.abs(Math.round(v.rot / 90)) % 2, { circle, start, see } = this.copy, ends = new Set(see.map(n => n.id));
    const dots = this.w.nodes.filter(n => n.town).map(n => [n, 6 * g, ends.has(n.id)]).concat([circle, start].filter(Boolean).map(o => [o, 15 * g, true])), names = this.labels.filter(l => l.wide).map(l => [l, l.wide * 15 * g, l.size * 0.46 * g]);
    let best = null;
    for (const [far, x, y] of NUDGES) {
      if (best && far >= best.bad) break;
      Object.assign(v, at); this.slide(x, y); const { x: x0, y: y0 } = v; this.settle(); if (Math.hypot(v.x - x0, v.y - y0) * v.k > 1) continue;
      let bad = far; const under = (px, py, w, h) => this.buttons.some(([bx, by]) => Math.hypot(bx - Math.max(px - w, Math.min(px + w, bx)), by - Math.max(py - h, Math.min(py + h, by))) < 23);
      for (const [o, r, end] of dots) { const [px, py] = this.toScreen(o.x, o.y); if (under(px, py, r, r) || px < r || px > this.ox * 2 - r) bad += 1000; if (end && (py < r || py > this.oy * 2 - r)) bad += 3000; }
      for (const [l, w, h] of names) { const [px, py] = this.toScreen(l.x, l.y), [a, b] = side ? [h, w] : [w, h]; if (under(px, py, a, b)) bad += 40; if (px < a) bad += 60; }
      if (!best || bad < best.bad) best = { bad, x: v.x, y: v.y };
    }
    Object.assign(v, at, best && { x: best.x, y: best.y });
  }
  toMap(px, py) { const v = this.view, a = -v.rot * Math.PI / 180, x = (px - this.ox) / v.k, y = (py - this.oy) / v.k; return [v.x + x * Math.cos(a) - y * Math.sin(a), v.y + x * Math.sin(a) + y * Math.cos(a)]; }
  toScreen(x, y) { const v = this.view, a = v.rot * Math.PI / 180, dx = (x - v.x) * v.k, dy = (y - v.y) * v.k; return [this.ox + dx * Math.cos(a) - dy * Math.sin(a), this.oy + dx * Math.sin(a) + dy * Math.cos(a)]; }

  turn(by) { // a quarter turn, with the paper swinging round
    this.dry(); const v = this.going ?? this.view, open = near(v.k, this.openK); if (!this.lying && near(v.k, this.fitK)) this.lying = 'flat';
    this.move({ ...v, rot: Math.round((v.rot + by) / 90) * 90 }, open);
  }
  open() { this.lying = 'open'; this.move({ rot: this.view.rot }); } // back to how it opens, whichever way up it's been turned
  flat() { this.lying = 'flat'; this.move({ rot: Math.round(this.view.rot / 360) * 360 }); } // the whole sheet, the right way up
  put({ x, y, k, rot }, how) { this.stop(); this.lying = how; Object.assign(this.view, { rot }, !how && { x, y, k }); this.measure(); if (how) this.spread(how); else this.settle(); this.draw(); } // as it was lying before
  zoomTo(x, y, k) { this.lying = null; this.move({ x, y, k }); }
  // Closer, or further off, with `at` in the middle or else whatever's there now. As far off as it goes is the whole sheet, whichever way up it is.
  lean(k, at) {
    const v = this.going ?? this.view, { rot } = v; if (k < this.fitK * 1.05) { this.lying = 'flat'; this.move({ rot }); return; }
    const [x, y] = at ?? [v.x, v.y]; this.lying = null; this.move({ x, y, k, rot });
  }
  get next() { const k = (this.going ?? this.view).k / this.fitK; return k < 1.6 ? Math.max(1.8, k * 1.45) : k < 2.7 ? 3 : 1; } // the button's next step: near enough to read, right up close, and back
  pan(right, down) { const v = this.going ?? this.view, a = v.rot * Math.PI / 180, x = right * this.cw / v.k, y = down * this.ch / v.k; this.lying = null; this.move({ ...v, x: v.x + x * Math.cos(a) + y * Math.sin(a), y: v.y + y * Math.cos(a) - x * Math.sin(a) }); } // so many lapfuls
  // From how it's lying to how it ought to be. That's worked out first, so there's one place it ends up, however it got there.
  move(to, open) {
    const v = this.view, from = { ...v }; this.stop();
    Object.assign(v, to); this.measure(); if (this.lying) this.spread(this.lying); else { if (open) v.k = this.openK; this.settle(); }
    const end = this.going = { ...v }, t0 = performance.now(); Object.assign(v, from);
    const go = now => {
      const t = Math.max(0, Math.min(1, (now - t0) / 260)), e = t * t * (3 - 2 * t); for (const k in end) v[k] = from[k] + (end[k] - from[k]) * e;
      if (t < 1) this.gliding = requestAnimationFrame(go); else { this.stop(); Object.assign(v, end, { rot: ((end.rot % 360) + 360) % 360 }); } this.draw();
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) go(Infinity); else this.gliding = requestAnimationFrame(go);
  }
  stop() { cancelAnimationFrame(this.gliding); this.going = null; }
  // One of the copy's lines goes on as you watch, from its start, once whatever's still being drawn is done. `drawn` is how much of it there is so far.
  ink(line, secs) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { this.draw(); return; }
    this.copy.drawn[line] = 0; this.draw(); if (this.pens.push([line, secs]) > 1) return; let from = null;
    const go = now => { const [k, long] = this.pens[0], t = Math.min(1, (now - (from ??= now)) / 1000 / long); this.copy.drawn[k] = t * t * (3 - 2 * t); if (t === 1) { this.pens.shift(); from = null; } if (!this.going) this.draw(); if (this.pens.length) this.inking = requestAnimationFrame(go); };
    this.inking = requestAnimationFrame(go);
  }
  dry() { cancelAnimationFrame(this.inking); for (const [k] of this.pens) this.copy.drawn[k] = 1; this.pens = []; } // all of it's there
  rest() { if (this.down) this.down.rests = true; } // a finger that's holding the map while another one presses something isn't about to put the penny down
  letGo() { this.hands.clear(); this.down = this.grip = this.stroke = null; } // whoever had hold of it hasn't now
  finish(least = 0) { // the end of a pencil line, which is kept if it's `least` pixels long
    const s = this.stroke, long = s ? s.reduce((t, p, i) => t + (i && Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1])), 0) * this.view.k : 0; this.stroke = null;
    if (s?.length > 1 && long >= least) { this.copy.strokes.push(s.map(p => p.map(v => Math.round(v * 100) / 100))); this.onTap?.('stroke'); }
  }

  // The penny. A finger that goes down on it, or as near as a finger can tell, slides it along and not the map.
  get coin() { return 8 * print(this.view.k); } // how big it is, from its middle to its edge, on the screen
  onPenny(p, reach) { const at = this.copy.penny && this.toScreen(...this.copy.penny); return !!at && Math.hypot(at[0] - p[0], at[1] - p[1]) < Math.max(reach, this.coin); }
  slidePenny(p) { // it comes up clear of the finger as it gets going, and it stays on the paper, where you can see it
    const s = this.down.slides, d = this.down.p; s.far = Math.max(s.far, Math.hypot(p[0] - d[0], p[1] - d[1])); const t = s.to ? Math.min(1, s.far / SLIP) : 0, [x, y] = [0, 1].map(i => p[i] + s.from[i] + ((s.to?.[i] ?? 0) - s.from[i]) * t), g = this.coin, keep = (v, from, size) => Math.max(from, Math.min(from + size, v)), { l, t: top } = this.pad, sheet = this.paper;
    const [a, b] = this.toMap(keep(x, l + g, this.cw - 2 * g), keep(y, top + g, this.ch - 2 * g)); this.copy.penny = [keep(a, sheet.x, sheet.w), keep(b, sheet.y, sheet.h)];
  }
  drop(least) { // wherever it's got to, or back where it was if it was only the start of something else
    const s = this.down?.slides; if (!this.down?.moved || !s) return;
    if (s.far < least) { this.copy.penny = s.was; this.draw(); } else this.onTap?.('penny');
  }

  listen() {
    const cv = this.cv, spot = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('pointerdown', e => {
      if (!this.w || !this.enabled || (e.button && e.button !== 1)) return;
      try { cv.setPointerCapture(e.pointerId); } catch { /* gone already */ }
      this.stop();
      const p = spot(e);
      this.hands.set(e.pointerId, p);
      if (this.hands.size === 1) {
        this.down = { p, t: performance.now(), moved: false };
        if (this.mode === 'pencil' && !e.button) this.stroke = [this.toMap(...p)];
        else if (!e.button && this.onPenny(p, 24)) { const q = this.toScreen(...this.copy.penny); this.down.slides = { was: this.copy.penny, from: [q[0] - p[0], q[1] - p[1]], to: e.pointerType === 'mouse' ? null : [0, -LIFT], far: 0 }; }
      } else { this.finish(SLIP); this.drop(SLIP); this.down = null; this.grip = this.pinch(); this.soon(); } // a second finger, or the side of your hand: what's drawn stays drawn, unless it's only the start of a pinch
    });
    cv.addEventListener('pointermove', e => {
      if (!this.hands.has(e.pointerId)) return;
      const was = this.hands.get(e.pointerId), p = spot(e);
      this.hands.set(e.pointerId, p);
      if (this.hands.size === 1) {
        if (this.down && !this.down.moved && Math.hypot(p[0] - this.down.p[0], p[1] - this.down.p[1]) < 7) return;
        if (this.down) this.down.moved = true;
        if (this.down?.slides) { this.slidePenny(p); this.soon(); return; }
        if (this.stroke) { const m = this.toMap(...p), l = this.stroke[this.stroke.length - 1]; if (Math.hypot(m[0] - l[0], m[1] - l[1]) * this.view.k > 2.5) this.stroke.push(m); this.soon(); return; }
        const a = this.toMap(...was), b = this.toMap(...p); this.lying = null;
        this.view.x += a[0] - b[0]; this.view.y += a[1] - b[1]; this.settle(); this.soon();
      } else if (this.hands.size === 2 && this.grip) {
        const g = this.pinch(), g0 = this.grip; this.lying = null;
        this.view.k = Math.max(this.fitK * 0.9, Math.min(this.fitK * 5, g0.k * g.d / g0.d));
        let turn = g.a - g0.a; turn = ((turn + 540) % 360) - 180;
        if (g0.free || Math.abs(turn) > 14) { if (!g0.free) { g0.free = true; g0.a += Math.sign(turn) * 14; turn = g.a - g0.a; } this.view.rot = g0.rot + turn; }
        const [mx, my] = this.toMap(...g.m); this.view.x += g0.at[0] - mx; this.view.y += g0.at[1] - my; this.settle(); this.soon();
      }
    });
    const up = e => {
      if (!this.hands.delete(e.pointerId)) return; if (this.due) this.draw(); // it's caught up with the finger before anything's made of where that was
      if (this.hands.size === 1) { this.grip = null; this.down = null; this.square(); return; }
      if (this.hands.size) { if (this.hands.size === 2) this.grip = this.pinch(); return; } // one of three has gone: the two that are left take hold where they are
      this.drop(e.type === 'pointerup' ? 0 : SLIP); const d = this.down; this.down = null; this.grip = null;
      if (this.stroke) { this.finish(e.type === 'pointerup' ? 0 : SLIP); this.draw(); return; }
      if (d && !d.moved && !d.rests && e.type === 'pointerup' && this.mode === 'hand') { this.onTap?.('spot', this.toMap(...d.p), d.p); }
      this.square();
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => {
      if (!this.w || !this.enabled) return;
      e.preventDefault(); this.stop(); this.lying = null;
      const p = spot(e), a = this.toMap(...p);
      this.view.k = Math.max(this.fitK * 0.9, Math.min(this.fitK * 5, this.view.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))));
      const b = this.toMap(...p); this.view.x += a[0] - b[0]; this.view.y += a[1] - b[1]; this.settle(); this.soon();
    }, { passive: false });
  }
  pinch() { const [a, b] = [...this.hands.values()]; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return { d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), a: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, m, at: this.toMap(...m), k: this.view.k, rot: this.view.rot }; }
  square() { // let go nearly square: it settles square
    const near = Math.round(this.view.rot / 90) * 90;
    if (this.view.rot === near) { this.measure(); return; }
    if (Math.abs(this.view.rot - near) < 9) this.move({ rot: near }); else this.measure();
  }

  soon() { this.due ||= requestAnimationFrame(() => this.draw()); } // two fingers say where they are twice as often as there's anything to see, so what they've done is drawn once a frame
  draw() {
    cancelAnimationFrame(this.due); this.due = 0; if (!this.w || !this.cw) return;
    const { c, d, view: v } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    const a = v.rot * Math.PI / 180, k = v.k * d;
    c.setTransform(k * Math.cos(a), k * Math.sin(a), -k * Math.sin(a), k * Math.cos(a), this.ox * d, this.oy * d);
    c.translate(-v.x, -v.y);
    drawPaper(c, this.w, this.copy, this.labels, v.k, this.stroke); this.drawn?.();
  }
}

// How each thing is printed, `u` being one pixel of print. The key is drawn with these too, so it can't show anything the map doesn't.
export const PRINT = {
  land(c, w, h) { c.fillStyle = C.land; c.fillRect(0, 0, w, h); },
  woods(c, pts) { smooth(c, pts); c.fillStyle = C.woods; c.fill(); },
  hill(c, x, y, s, u) {
    c.lineWidth = 0.9 * u; c.strokeStyle = 'rgba(110, 84, 58, .75)';
    c.beginPath(); c.moveTo(x - s, y + s * 0.5); c.lineTo(x - s * 0.1, y - s * 0.8); c.lineTo(x + s, y + s * 0.5); c.fillStyle = '#e4d3ac'; c.fill(); c.stroke();
    c.beginPath(); for (const [q1, q2] of [[0.15, -0.45], [0.42, -0.12], [0.66, 0.18]]) { c.moveTo(x + s * q1, y + s * q2); c.lineTo(x + s * (q1 - 0.12), y + s * 0.42); } c.stroke();
  },
  river(c, pts, u) { trace(c, pts); c.strokeStyle = C.shore; c.lineWidth = 5.4 * u; c.stroke(); c.strokeStyle = C.water; c.lineWidth = 3.8 * u; c.stroke(); },
  lake(c, pts, u) { smooth(c, pts); c.fillStyle = C.water; c.fill(); c.strokeStyle = C.shore; c.lineWidth = 0.9 * u; c.stroke(); },
  rail(c, pts, u) {
    trace(c, pts); c.strokeStyle = C.ink; c.lineWidth = 1.1 * u; c.stroke();
    let run = 0; c.beginPath();
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay), gap = 8 * u;
      for (; run < l; run += gap) { const t = run / l, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, nx = -(by - ay) / l * 2.9 * u, ny = (bx - ax) / l * 2.9 * u; c.moveTo(x - nx, y - ny); c.lineTo(x + nx, y + ny); }
      run -= l;
    }
    c.lineWidth = 1 * u; c.lineCap = 'butt'; c.stroke(); c.lineCap = 'round';
  },
  // Roads go down all of a kind together, so they run into each other where they meet.
  gravel(c, roads, u) { c.lineCap = 'butt'; for (const pts of roads) { trace(c, pts); c.strokeStyle = C.gravel; c.lineWidth = 3.6 * u; c.stroke(); c.strokeStyle = C.land; c.lineWidth = 2 * u; c.stroke(); c.strokeStyle = C.land; c.lineWidth = 4 * u; c.setLineDash([2.2 * u, 5 * u]); c.stroke(); c.setLineDash([]); } c.lineCap = 'round'; },
  road(c, roads, u) { for (const pts of roads) { trace(c, pts); c.strokeStyle = C.road; c.lineWidth = 2.1 * u; c.stroke(); } },
  hwy(c, roads, u) { for (const [color, w] of [[C.dark, 4.9], [C.hwy, 3.3]]) for (const pts of roads) { trace(c, pts); c.strokeStyle = color; c.lineWidth = w * u; c.stroke(); } },
  bridge(c, x, y, way, covered, u) {
    c.save(); c.translate(x, y); c.rotate(way * Math.PI / 180);
    c.strokeStyle = C.ink; c.lineWidth = 1.1 * u;
    const g = 4 * u, h = 5 * u, f = 1.8 * u;
    if (covered) { c.fillStyle = '#a9713f'; c.fillRect(-g, -h, 2 * g, 2 * h); c.strokeRect(-g, -h, 2 * g, 2 * h); c.beginPath(); c.moveTo(0, -h); c.lineTo(0, h); c.stroke(); }
    else { c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * (g + f), -h - f); c.lineTo(s * g, -h); c.lineTo(s * g, h); c.lineTo(s * (g + f), h + f); } c.stroke(); }
    c.restore();
  },
  town(c, x, y, size, u) {
    const r = [0, 2.7, 3.5, 4.4][size] * u;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#fffdf5'; c.fill(); c.strokeStyle = C.ink; c.lineWidth = 1.5 * u; c.stroke();
    if (size > 2) { c.beginPath(); c.arc(x, y, r * 0.42, 0, 7); c.fillStyle = C.ink; c.fill(); }
  },
};

// Everything on the sheet, in miles. px is how many screen pixels a mile is.
export function drawPaper(c, w, copy, labels, px, stroke) {
  const u = print(px) / px; // one "print pixel", in miles
  const p = { x: -PAPER.l, y: -PAPER.t, w: w.W + PAPER.l + PAPER.r, h: w.H + PAPER.t + PAPER.b };
  c.save();
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.shadowColor = 'rgba(20, 10, 0, .45)'; c.shadowBlur = 16; c.shadowOffsetY = 5;
  c.fillStyle = C.paper; sheet(c, p, copy.wear); c.fill('evenodd');
  c.shadowColor = 'transparent';
  c.save(); sheet(c, p, copy.wear); c.clip('evenodd');

  // The county.
  c.save();
  c.beginPath(); c.rect(0, 0, w.W, w.H); c.clip();
  c.fillStyle = C.land; c.fillRect(0, 0, w.W, w.H);
  for (const b of w.woods) PRINT.woods(c, b.pts);
  ridge(c, w, u);
  if (w.river) PRINT.river(c, w.river.pts, u);
  for (const l of w.lakes) PRINT.lake(c, l.pts, u);
  if (w.rail) PRINT.rail(c, w.rail.pts, u);
  const roads = w.edges.filter(e => !e.unmapped);
  if (copy.best) { trace(c, part(copy.best, copy.drawn?.best)); c.strokeStyle = 'rgba(255, 214, 40, .85)'; c.lineWidth = 12 * u; c.stroke(); } // gone over in highlighter
  const of = cls => roads.filter(e => e.cls === cls).map(e => e.pts);
  for (const cls of ['gravel', 'road', 'hwy']) PRINT[cls](c, of(cls), u);
  for (const e of roads) for (const x of e.crossings) if (x.kind === 'river') PRINT.bridge(c, x.x, x.y, x.road, x.covered, u);
  for (const n of w.nodes) if (n.town) PRINT.town(c, n.x, n.y, n.town.size, u);
  for (const m of w.marks) if (!m.fresh) drawIcon(c, m.kind, m.mx, m.my, 17 * u);
  for (const l of labels) {
    if (l.shield) { shield(c, l.x, l.y, l.shield, 14.5 * u); continue; }
    c.save(); c.translate(l.x, l.y); if (l.rot) c.rotate(l.rot);
    c.font = `${l.font.replace('SIZE', l.size * u)}`; c.textAlign = l.align || 'center'; c.textBaseline = 'middle';
    if (l.space) try { c.letterSpacing = l.space * u + 'px'; } catch { /* older browsers set it tight */ }
    if (l.halo !== 0) { c.strokeStyle = l.halo || 'rgba(248, 241, 221, .92)'; c.lineWidth = 3 * u; c.strokeText(l.text, 0, 0); }
    c.fillStyle = l.color; c.fillText(l.text, 0, 0);
    c.restore();
  }
  c.restore();
  frame(c, w, copy, u, px);
  if (w.rose) rose(c, w.rose[0], w.rose[1], 0.42);
  wear(c, w, p, copy.wear, u);

  // What's been written on it.
  c.lineCap = c.lineJoin = 'round';
  if (copy.track?.length > 1) { trace(c, part(copy.track, copy.drawn?.track)); c.strokeStyle = '#fffdf5'; c.lineWidth = 5.4 * u; c.stroke(); c.strokeStyle = C.blue; c.lineWidth = 3.2 * u; c.stroke(); }
  for (const s of [...copy.strokes, ...(stroke ? [stroke] : [])]) { trace(c, s); c.strokeStyle = 'rgba(61, 58, 68, .8)'; c.lineWidth = 2.3 * u; c.stroke(); }
  if (copy.since) amend(c, w, copy.since, labels, u, copy.drawn?.since);
  if (copy.start) scrawl(c, w, copy.start, u, C.blue);
  if (copy.circle) scrawl(c, w, copy.circle, u, C.red);
  for (const x of copy.xs) {
    c.save(); c.translate(x.x, x.y); c.strokeStyle = C.red; c.lineWidth = 2.6 * u; const s = 5.4 * u;
    c.beginPath(); c.moveTo(-s, -s); c.lineTo(s, s); c.moveTo(s, -s); c.lineTo(-s, s); c.stroke();
    if (x.h !== undefined) { c.rotate(x.h * Math.PI / 180); c.beginPath(); c.moveTo(0, -9 * u); c.lineTo(0, -21 * u); c.moveTo(-4 * u, -16 * u); c.lineTo(0, -21 * u); c.lineTo(4 * u, -16 * u); c.stroke(); }
    c.restore();
  }
  c.restore();
  if (copy.penny) penny(c, copy.penny[0], copy.penny[1], 8 * u);
  c.restore();
}

export function part(pts, share = 1) { // that much of a line, by how long it is
  if (share >= 1) return pts;
  const far = pts.map((p, i) => (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0)); let left = far.reduce((a, b) => a + b, 0) * share; const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) { if (far[i] < left) { left -= far[i]; out.push(pts[i]); continue; } const k = far[i] ? left / far[i] : 0, [x, y] = pts[i - 1]; out.push([x + (pts[i][0] - x) * k, y + (pts[i][1] - y) * k]); break; }
  return out;
}
function trace(c, pts) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); }
function smooth(c, pts) {
  c.beginPath(); const n = pts.length, mid = i => { const a = pts[i % n], b = pts[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  c.moveTo(...mid(0)); for (let i = 1; i <= n; i++) c.quadraticCurveTo(...pts[i % n], ...mid(i)); c.closePath();
}
function sheet(c, p, kind) {
  c.beginPath(); c.rect(p.x, p.y, p.w, p.h);
  if (kind?.hole) { const h = kind.hole; h.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
}
function ridge(c, w, u) { // little hills along the side the mountains are on, the way old maps drew them
  const r = rng('ridge' + w.seed), side = w.ridge, long = side % 2 ? w.H : w.W;
  for (let row = 0; row < 2; row++) for (let t = 0.2 + row * 0.25; t < long - 0.1; t += 0.5) {
    const a = t + r.range(-0.08, 0.08), b = 0.2 + row * 0.26 + r.range(-0.04, 0.04), s = r.range(0.13, 0.2);
    const [x, y] = side === 0 ? [a, b + 0.1] : side === 2 ? [a, w.H - b + 0.1] : side === 1 ? [w.W - b, a] : [b, a];
    PRINT.hill(c, x, y, s, u);
  }
}
// Which square of the map a place is in, by the letters and numbers `frame` prints round the edge: B5.
export const square = (w, { x, y }) => String.fromCharCode(65 + Math.floor(x / w.W * w.cols)) + (Math.floor(y / w.H * w.rows) + 1);
function frame(c, w, copy, u, px) {
  c.strokeStyle = C.ink; c.lineWidth = 1.4 * u; c.strokeRect(0, 0, w.W, w.H);
  c.lineWidth = 0.7 * u; c.strokeRect(-0.07, -0.07, w.W + 0.14, w.H + 0.14);
  // The margin's letters and numbers, for finding a town from the index at the foot of the key.
  const nx = w.cols, ny = w.rows; c.fillStyle = C.ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 0.24px Overpass, sans-serif';
  for (let i = 0; i < nx; i++) for (const y of [-0.24, w.H + 0.25]) c.fillText(String.fromCharCode(65 + i), w.W * (i + 0.5) / nx, y);
  for (let j = 0; j < ny; j++) for (const x of [-0.24, w.W + 0.24]) c.fillText(j + 1, x, w.H * (j + 0.5) / ny);
  c.lineWidth = 0.7 * u; c.beginPath();
  for (let i = 1; i < nx; i++) for (const y of [-0.42, w.H + 0.07]) { c.moveTo(w.W * i / nx, y); c.lineTo(w.W * i / nx, y + 0.35); }
  for (let j = 1; j < ny; j++) for (const x of [-0.42, w.W + 0.07]) { c.moveTo(x, w.H * j / ny); c.lineTo(x + 0.35, w.H * j / ny); }
  c.stroke();
  const y = w.H + 0.7;
  c.textAlign = 'left'; c.fillStyle = C.hwy; c.font = '900 0.38px Overpass, sans-serif'; const t = copy.title.toUpperCase(); c.fillText(t, 0, y - 0.09);
  c.fillStyle = C.ink; c.font = '600 0.2px Overpass, sans-serif'; c.fillText(`HALYARD OIL ROAD MAP, ${copy.edition}`, 0, y + 0.2);
  const sx = w.W - 4.25; // three miles of scale, clear of the buttons in the corner
  for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? '#fffdf5' : C.ink; c.fillRect(sx + i, y - 0.05, 1, 0.1); }
  c.strokeStyle = C.ink; c.lineWidth = 0.02; c.strokeRect(sx, y - 0.05, 3, 0.1);
  c.fillStyle = C.ink; c.font = '600 0.2px Overpass, sans-serif'; c.textAlign = 'center'; for (let i = 0; i < 4; i++) c.fillText(i === 3 ? '3 miles' : i, sx + i, y - 0.18);
}
export function rose(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.strokeStyle = C.ink; c.lineWidth = 0.045; c.beginPath(); c.arc(0, 0, 0.62, 0, 7); c.fillStyle = 'rgba(248, 241, 221, .85)'; c.fill(); c.stroke();
  for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); c.beginPath(); c.moveTo(0, i ? -0.8 : -1); c.lineTo(0.17, -0.17); c.lineTo(0, 0); c.closePath(); c.fillStyle = i ? C.ink : C.hwy; c.fill(); c.beginPath(); c.moveTo(0, i ? -0.8 : -1); c.lineTo(-0.17, -0.17); c.lineTo(0, 0); c.closePath(); c.fillStyle = '#fffdf5'; c.fill(); c.beginPath(); c.moveTo(0, i ? -0.8 : -1); c.lineTo(0.17, -0.17); c.lineTo(0, 0); c.lineTo(-0.17, -0.17); c.closePath(); c.stroke(); c.restore(); }
  c.fillStyle = C.hwy; c.font = '900 0.62px Overpass, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText('N', 0, -1.1);
  c.restore();
}
// An old map, put right: a cross on a road that's shut, a dashed line where there's a new one, a landmark that's gone struck out and one that's gone up sketched in. They go on one after another, and `share` is how far it's got.
function amend(c, w, { shut, built, gone, fresh }, labels, u, share = 1) {
  const all = [...shut.map(p => ['cross', p]), ...(built ? [['road', built]] : []), ...gone.map(m => ['strike', m]), ...fresh.map(m => ['fresh', m])]; c.save();
  all.forEach(([how, it], i) => {
    const t = Math.min(1, share * all.length - i); if (t <= 0) return; c.strokeStyle = C.pencil; c.lineWidth = 2.5 * u;
    const line = (halo, ...pts) => { for (const [color, w] of [['rgba(248, 241, 221, .8)', halo], [C.pencil, 2.5]]) { c.strokeStyle = color; c.lineWidth = w * u; c.beginPath(); for (const [x, y, X, Y] of pts) { c.moveTo(x, y); c.lineTo(X, Y); } c.stroke(); } };
    if (how === 'cross') { const [x, y] = it, s = 6.5 * u; line(5.5, [x - s, y - s * 0.9, x + s * 0.9, y + s], [x + s, y - s, x - s, y + s * 0.8]); }
    else if (how === 'strike') { const { mx: x, my: y } = it, s = 12 * u; line(4, [x - s, y + s * 0.62, x + s, y - s * 0.62]); } // once, and not so wide that you can't see what's been struck out
    else if (how === 'fresh') { c.globalAlpha = t; sketch(c, it.kind, it.mx, it.my, 18 * u); c.globalAlpha = 1; }
    else {
      trace(c, part(it, t)); c.setLineDash([6 * u, 5.5 * u]); c.lineWidth = 2.8 * u; c.stroke(); c.setLineDash([]); if (t < 1) return;
      let best = null; const busy = [...labels, ...w.nodes, ...w.marks.map(m => ({ x: m.mx, y: m.my }))]; // where there's the most room to say so
      for (const k of [0.3, 0.4, 0.5, 0.6, 0.7]) { const p = part(it, k), [x, y] = p.at(-1), [a, b] = p.at(-2), l = Math.hypot(x - a, y - b) || 1; for (const s of [-1, 1]) { const X = x - (y - b) / l * s * 15 * u, Y = y + (x - a) / l * s * 13 * u, room = Math.min(...busy.map(o => Math.hypot(o.x - X, o.y - Y))); if (!(best?.room >= room)) best = { room, X, Y }; } }
      c.font = `${15 * u}px "Patrick Hand", cursive`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = 'rgba(248, 241, 221, .92)'; c.lineWidth = 3 * u; c.strokeText('new', best.X, best.Y); c.fillStyle = C.pencil; c.fillText('new', best.X, best.Y);
    }
  });
  c.restore();
}
function scrawl(c, w, o, u, color) { // a circle somebody drew in a hurry, and what it's for
  const r = 13 * u; c.save(); c.translate(o.x, o.y); c.strokeStyle = color; c.lineWidth = 2.2 * u; c.beginPath();
  for (let i = 0; i <= 44; i++) { const a = i / 36 * Math.PI * 2 - 1.9, k = r * (1 + 0.07 * Math.sin(a * 2 + 1) + i * 0.0022); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k * 1.12, Math.sin(a) * k); }
  c.stroke();
  if (o.note) {
    c.fillStyle = color; c.font = `${15 * u}px "Patrick Hand", cursive`; c.textBaseline = 'middle'; c.strokeStyle = 'rgba(248, 241, 221, .92)'; c.lineWidth = 3 * u;
    const tw = c.measureText(o.note).width; let [dx, dy] = o.at ?? [0, -1], x = dx * (r * 1.25 + tw / 2);
    if (o.x + x - tw / 2 < -0.3 || o.x + x + tw / 2 > w.W + 0.3) { x = Math.max(-0.3 - o.x + tw / 2, Math.min(w.W + 0.3 - o.x - tw / 2, 0)); if (Math.abs(dy) < 1) dy = Math.sign(dy) || (o.y > 1 ? -1 : 1); } // no room beside it: right over or right under, and on the paper
    const y = dy * (r + 9 * u); c.textAlign = 'center'; c.strokeText(o.note, x, y); c.fillText(o.note, x, y);
  }
  c.restore();
}
export function penny(c, x, y, r) {
  c.save(); c.translate(x, y); c.shadowColor = 'rgba(30, 15, 0, .5)'; c.shadowBlur = 5; c.shadowOffsetY = 2;
  const g = c.createRadialGradient(-r * 0.4, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, '#f0b27c'); g.addColorStop(0.6, '#b9683a'); g.addColorStop(1, '#8a4522'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.shadowColor = 'transparent';
  c.strokeStyle = '#6e3417'; c.lineWidth = r * 0.12; c.beginPath(); c.arc(0, 0, r * 0.84, 0, 7); c.stroke();
  c.fillStyle = '#7d3f1e'; c.beginPath(); c.arc(-r * 0.05, -r * 0.22, r * 0.26, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, r * 0.4, r * 0.44, r * 0.32, 0, Math.PI, 0); c.fill(); c.restore();
}

// Folds always; then whatever's happened to this copy.
function wear(c, w, p, kind, u) {
  const { x: fx, y: fy } = folds(w);
  c.lineCap = 'butt';
  const crease = (x0, y0, x1, y1) => {
    const up = x0 === x1, wide = 0.16, g = up ? c.createLinearGradient(x0 - wide, 0, x0 + wide, 0) : c.createLinearGradient(0, y0 - wide, 0, y0 + wide);
    g.addColorStop(0, 'rgba(120, 90, 40, 0)'); g.addColorStop(0.48, 'rgba(120, 90, 40, .16)'); g.addColorStop(0.5, 'rgba(255, 252, 240, .75)'); g.addColorStop(0.54, 'rgba(255, 252, 240, .2)'); g.addColorStop(1, 'rgba(255, 252, 240, 0)');
    c.fillStyle = g; if (up) c.fillRect(x0 - wide, y0, wide * 2, y1 - y0); else c.fillRect(x0, y0 - wide, x1 - x0, wide * 2);
  };
  for (const x of fx) crease(x, p.y, x, p.y + p.h);
  for (const y of fy) crease(p.x, y, p.x + p.w, y);
  if (kind?.worn) { // the print has rubbed off along the folds
    const r = rng('worn' + w.seed); c.fillStyle = '#f7efdb';
    const rub = (x, y) => { c.beginPath(); const k = r.range(0.06, 0.24), n = 7, a0 = r.range(0, 6); for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283; const q = k * r.range(0.6, 1.3); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
    for (const x of fx) for (let y = 0.1; y < w.H; y += 0.13) rub(x + r.range(-0.08, 0.08), y);
    for (const y of fy) for (let x = 0.1; x < w.W; x += 0.13) rub(x, y + r.range(-0.08, 0.08));
  }
  for (const s of kind?.coffee ?? []) {
    c.save(); c.translate(s.x, s.y); c.scale(1, 0.96); c.rotate(s.a);
    c.fillStyle = 'rgba(122, 72, 26, .2)'; c.beginPath(); c.arc(0, 0, s.r, 0, 7); c.fill();
    for (const [k, l, o] of [[1, 0.13, 0.62], [0.955, 0.05, 0.4], [1.03, 0.03, 0.5]]) { c.strokeStyle = `rgba(98, 52, 14, ${o})`; c.lineWidth = l * s.r; c.beginPath(); c.arc(0, 0, s.r * k, 0.35, 6.1); c.stroke(); }
    if (s.spill) { c.fillStyle = 'rgba(84, 44, 12, .93)'; blot(c, s.r * 0.86, 0.1, s.r * s.spill, s.a * 9); }
    c.restore();
  }
  if (kind?.hole) { const h = kind.hole; c.beginPath(); h.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.strokeStyle = '#fffcf0'; c.lineWidth = 0.09; c.stroke(); c.strokeStyle = 'rgba(90, 60, 20, .4)'; c.lineWidth = 0.02; c.stroke(); }
}
function blot(c, x, y, r, seed) { const k = rng(Math.round(seed * 1000)); c.beginPath(); const n = 18; const pts = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, q = r * k.range(0.82, 1.14); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }); const m = i => { const a = pts[i % n], b = pts[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }; c.moveTo(...m(0)); for (let i = 1; i <= n; i++) c.quadraticCurveTo(...pts[i % n], ...m(i)); c.fill(); }

// Where the names go, each wherever it covers the least. The pencil circles go on after the printing, but the print's laid out so that everything can be read
// with them there: `trips` has the circles for each trip there is on this sheet, and every circle's told where its word goes (`at`).
// These are the places tried, across and down, and how much less each is liked: from a town, from a circle, and from the middle of a lake.
const ROUND = [[1, 0, 0], [-1, 0, 0.4], [0, -1, 0.5], [0, 1, 0.6], [1, -1, 0.1], [1, 1, 0.2], [-1, -1, 0.4], [-1, 1, 0.5], [0.5, -1, 0.6], [0.5, 1, 0.7], [-0.5, -1, 0.7], [-0.5, 1, 0.8]];
const BESIDE = [[1, 0, 0], [-1, 0, 0.2], [0, -1, 0.1], [0, 1, 0.3], [1, -0.8, 0.5], [-1, -0.8, 0.6], [1, 0.8, 0.5], [-1, 0.8, 0.6], [0.5, -1, 0.4], [-0.5, -1, 0.4], [0.5, 1, 0.5], [-0.5, 1, 0.5], [0, -1.7, 1.2], [0, 1.7, 1.2]];
const NEAR = [0, -0.12, 0.12, -0.24, 0.24, -0.36, 0.36, -0.48, 0.48, -0.6, 0.6], ALL_OVER = NEAR.flatMap(dx => NEAR.map(dy => [dx, dy, (Math.abs(dx) + Math.abs(dy)) * 9])), NOWHERE = [9, 9, -9, -9];
function place(w, c, trips) {
  const out = [], U = 1 / 30, busy = [], RX = 13 * 1.16 * U, RY = 13 * 1.05 * U, all = trips.flat(); // boxes already taken, in miles, and how big a circle is
  const road = []; for (const e of w.edges) for (let i = 0; i < e.pts.length; i += 2) road.push([...e.pts[i], e.cls === 'hwy' ? 1.5 : 1]);
  for (const l of [w.rail, w.river]) if (l) for (const p of l.pts) road.push([...p, 0.35]);
  const icon = 17 * U / 2; for (const m of w.marks) if (!m.fresh) busy.push([m.mx - icon, m.my - icon, m.mx + icon, m.my + icon, 12, 320]);
  for (const n of w.nodes) if (n.town) busy.push([n.x - 0.13, n.y - 0.13, n.x + 0.13, n.y + 0.13]);
  for (const e of w.edges) if (!e.unmapped) for (const x of e.crossings) { const r = x.kind === 'river' ? 0.16 : 0.14; busy.push([x.x - r, x.y - r, x.x + r, x.y + r, 9]); } // a bridge or the tracks are what you go by
  const cut = (b, { x, y }) => { // does the line of a circle go through it?
    const nx = Math.max(b[0], Math.min(b[2], x)), ny = Math.max(b[1], Math.min(b[3], y)), fx = Math.max(Math.abs(b[0] - x), Math.abs(b[2] - x)), fy = Math.max(Math.abs(b[1] - y), Math.abs(b[3] - y)); return ((nx - x) / RX) ** 2 + ((ny - y) / RY) ** 2 < 1 && (fx / RX) ** 2 + (fy / RY) ** 2 > 0.6;
  };
  const cells = new Map(), cell = (x, y) => Math.floor(x * 2) * 99 + Math.floor(y * 2); for (const p of road) { const k = cell(p[0], p[1]); if (cells.has(k)) cells.get(k).push(p); else cells.set(k, [p]); } // half a mile square
  const cost = (b, soft = 1, circles = all) => { // what's under a box, and how much each thing matters
    let k = 0; for (const o of circles) if (cut(b, o)) k += 10;
    if (b[0] < 0.06 || b[1] < 0.06 || b[2] > w.W - 0.06 || b[3] > w.H - 0.06) k += 60;
    for (const o of busy) { const x = Math.min(b[2], o[2]) - Math.max(b[0], o[0]), y = Math.min(b[3], o[3]) - Math.max(b[1], o[1]); if (x > 0 && y > 0) k += (o[4] ?? 14) + (o[5] ?? 80) * x * y; }
    for (let x = Math.floor(b[0] * 2) / 2; x < b[2]; x += 0.5) for (let y = Math.floor(b[1] * 2) / 2; y < b[3]; y += 0.5) for (const p of cells.get(cell(x, y)) ?? []) if (p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]) k += p[2] * soft;
    return k;
  };
  // The lakes and the towns, and then all of them again now that they've all got somewhere.
  const names = [], name = (label, spots) => names.push({ label, spots, slot: busy.push(NOWHERE) - 1 });
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  for (const l of w.lakes) {
    const font = 'italic 500 SIZEpx Gelasio, serif'; c.font = font.replace('SIZE', 11); const h = c.measureText(l.name).width * U / 2 + 0.03; name({ text: l.name, size: 11, rot: 0, font, color: '#1f6170', halo: 'rgba(214, 233, 228, .9)' }, ALL_OVER.map(([dx, dy, extra]) => [l.x + dx, l.y + dy, h, 0.17, extra]));
  }
  for (const n of [...w.nodes].filter(n => n.town).sort((a, b) => b.town.size - a.town.size)) {
    const size = [0, 11, 12, 13.5][n.town.size], font = `${n.town.size > 2 ? 800 : 700} SIZEpx Overpass, sans-serif`; c.font = font.replace('SIZE', size); const tw = c.measureText(n.town.name).width * U, h = size * 0.92 * U;
    const ringed = all.some(o => o.x === n.x && o.y === n.y); // its name can go a step further out
    name({ text: n.town.name, size, font, color: C.ink, wide: tw }, ROUND.flatMap(([dx, dy, extra]) => [0.2, 0.3, 0.42, ...(dx && dy ? [0.54, ...(ringed ? [0.66] : [])] : ringed ? [0.52] : [])].map(far => [n.x + dx * (tw / 2 + far * (dy ? 0.6 : 1)), n.y + dy * (h / 2 + far * (dx ? 0.55 : 1)), tw / 2 + 0.02, h / 2, extra + far * 6])));
  }
  c.restore();
  for (let pass = 0; pass < 2; pass++) for (const n of names) {
    busy[n.slot] = NOWHERE; let best = null; for (const [x, y, across, high, extra] of n.spots) { const b = [x - across, y - high, x + across, y + high, 30], k = cost(b) + extra; if (!best || k < best.k) best = { k, b, x, y }; }
    busy[n.slot] = best.b; Object.assign(n.label, { x: best.x, y: best.y });
  }
  out.push(...names.map(n => n.label));
  // One or two shields to a highway, on the longest clear stretches.
  const highways = (w.routes ?? []).map(num => ({ num, put: [], on: w.edges.filter(e => e.routes.includes(num) && !e.unmapped) }));
  const room = (e, spots = [0.5, 0.38, 0.62, 0.3, 0.7, 0.2, 0.8], sides = [0], half = 0.27) => { let best = null; for (const t of spots) for (const off of sides) { const p = along(e, e.len * t), x = p.x - p.dy * off, y = p.y + p.dx * off, b = [x - half, y - half, x + half, y + half], k = cost(b, 0.1, []) + (all.some(o => cut(b, o)) ? 5 : 0) + Math.abs(off) * 9; if (!best || k < best.k) best = { k, x, y, b, e }; } return best; };
  const add = (h, s) => { h.put.push(s); busy.push(s.b); out.push({ shield: h.num, x: s.x, y: s.y }); }, apart = (h, s) => Math.min(Infinity, ...h.put.map(o => Math.hypot(o.x - s.x, o.y - s.y)));
  for (const h of highways) for (const s of h.on.map(e => room(e)).sort((a, b) => a.k - b.k)) { if (h.put.length === 2 || (h.put.length && s.k > 8)) break; if (apart(h, s) >= (h.put.length ? 2.2 : 0)) add(h, s); }
  // Then one for any stretch from one highway junction to the next that hasn't got one, where there's room, so you needn't trace it back to find out what it is.
  const any = [Array.from({ length: 27 }, (_, i) => 0.5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.03), [0, 0.08, -0.08, 0.16, -0.16, 0.24, -0.24], 0.25]; // anywhere along it, from the middle outward, or leaning off it a little to get by what's beside it
  const joins = n => { const on = n.arms.map(a => w.edges[a.edge]).filter(e => e.cls === 'hwy' && !e.unmapped); return on.length !== 2 || on[0].routes.join() !== on[1].routes.join(); }; // or where one number leaves another
  for (const h of highways) {
    const left = new Set(h.on);
    for (const e of h.on) {
      if (!left.delete(e)) continue; const run = [e]; // and whatever it runs into without meeting another
      for (const r of run) for (const n of [w.nodes[r.a], w.nodes[r.b]]) if (!joins(n)) for (const a of n.arms) if (left.delete(w.edges[a.edge])) run.push(w.edges[a.edge]);
      if (run.some(r => h.put.some(s => s.e === r))) continue;
      const s = run.map(e => room(e, ...any)).filter(s => s.k < 8 && apart(h, s) > 1.2).sort((a, b) => a.k - b.k)[0]; if (s) add(h, s);
    }
  }
  // What's written by the circles, wherever that covers the least. Only one trip's are ever on it at once, so they needn't keep off each other's.
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.font = '15px "Patrick Hand", cursive';
  const words = trips.map(circles => { const mine = [], print = busy.length; for (const o of circles) {
    const tw = c.measureText(o.note).width * U; let best = null;
    for (const [dx, dy, extra] of BESIDE) { const x = o.x + dx * (13 * U * 1.25 + tw / 2), y = o.y + dy * 22 * U, b = [x - tw / 2, y - 0.19, x + tw / 2, y + 0.19], k = cost(b, 0.5, circles) + extra; if (!best || k < best.k) best = { k, b, at: [dx, dy] }; }
    mine.push(best.b); busy.push(best.b); o.at = best.at;
  } busy.length = print; return mine; }); busy.push(...words.flat()); c.restore();
  const label = (line, text, size, style) => { // along a line, where it's clear
    if (!line) return;
    const len = text.length * size * 0.5 * U; let best = null;
    for (let i = 6; i < line.pts.length - 7; i += 2) {
      const [x, y] = line.pts[i], a = line.pts[i - 4], b = line.pts[i + 4]; let rot = Math.atan2(b[1] - a[1], b[0] - a[0]); if (rot > Math.PI / 2) rot -= Math.PI; if (rot < -Math.PI / 2) rot += Math.PI;
      for (const s of [-1, 1]) {
        const cx = x - Math.sin(rot) * 0.24 * s, cy = y + Math.cos(rot) * 0.24 * s; let k = 0;
        for (const t of [-0.5, -0.25, 0, 0.25, 0.5]) { const px = cx + Math.cos(rot) * len * t, py = cy + Math.sin(rot) * len * t; k += cost([px - 0.16, py - 0.13, px + 0.16, py + 0.13], 1.6); for (const p of line.pts) if (Math.hypot(p[0] - px, p[1] - py) < 0.14) k += 2; }
        if (!best || k < best.k) best = { k, cx, cy, rot };
      }
    }
    if (best.k > 22) return;
    for (const t of [-0.4, 0, 0.4]) { const px = best.cx + Math.cos(best.rot) * len * t, py = best.cy + Math.sin(best.rot) * len * t; busy.push([px - 0.2, py - 0.13, px + 0.2, py + 0.13]); }
    out.push({ text, x: best.cx, y: best.cy, size, rot: best.rot, ...style });
  };
  label(w.river, w.river?.name ?? '', 10.5, { font: 'italic 500 SIZEpx Gelasio, serif', color: '#1f6170' });
  label(w.rail, w.rail?.name ?? '', 7.5, { font: '700 SIZEpx Overpass, sans-serif', color: C.ink, space: 0.8 });
  // The compass rose goes wherever there's most room.
  let spot = null;
  for (let x = 0.75; x < w.W - 0.6; x += 0.22) for (let y = 1.0; y < w.H - 0.5; y += 0.22) { const k = cost([x - 0.45, y - 0.75, x + 0.45, y + 0.45], 3) + w.lakes.reduce((t, l) => t + (Math.hypot(l.x - x, l.y - y) < 1.4 ? 9 : 0), 0); if (!spot || k < spot.k) spot = { k, x, y }; }
  w.rose = spot && spot.k < 40 ? [spot.x, spot.y] : null;
  return out;
}
export { KINDS, dirOf };
