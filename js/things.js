// The things out the window, built from flat-coloured faces and struts. Metres: x across, y towards the road, z up.
const known = {}, hex = s => (known[s] ??= [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))); // the same colour is the same three numbers every time
const norm3 = ([a, b, c]) => { const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
class Mesh {
  constructor() { this.faces = []; this.struts = []; this.r = 8; this.tall = 8; }
  face(p, c, o = {}) {
    const [a, b, d] = p, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    this.faces.push({ p, c: typeof c === 'string' ? hex(c) : c, n: norm3([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]), ...o });
    for (const q of p) { this.r = Math.max(this.r, Math.hypot(q[0], q[1])); this.tall = Math.max(this.tall, q[2]); }
    return this;
  }
  // Everything in it, in an order to paint it in. Worked out the first time it's wanted.
  get order() { return this.sorted ??= order([...this.faces, ...this.struts, ...['wheel', 'board'].filter(k => this[k]).map(k => ({ [k]: this[k], at: this[k].at })), ...(this.trees ?? []).map(([x, y]) => ({ tree: true, at: [x, y, 0] }))]); }
  // The ground it covers: from x to x and from y to y, going by whatever's lower than your head.
  get foot() { if (!this.under) { const low = [...this.faces.flatMap(f => f.p), ...this.struts.flatMap(s => [s.a, s.b]), ...(this.trees ?? []).map(t => [...t, 0])].filter(p => p[2] < 3), x = low.map(p => p[0]), y = low.map(p => p[1]); this.under = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; } return this.under; }
  strut(a, b, w, c, o = {}) { this.struts.push({ a, b, w, c: hex(c), ...o }); this.tall = Math.max(this.tall, a[2], b[2]); return this; }
  // A box standing on z: its middle at x, y. Faces wind so their normals point out. Anything above your eyes is seen from underneath, too.
  box(x, y, z, w, d, h, c, top = c) {
    const [l, r, b, f, t] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + h];
    this.face([[r, f, z], [l, f, z], [l, f, t], [r, f, t]], c); this.face([[l, b, z], [r, b, z], [r, b, t], [l, b, t]], c);
    this.face([[l, f, z], [l, b, z], [l, b, t], [l, f, t]], c); this.face([[r, b, z], [r, f, z], [r, f, t], [r, b, t]], c);
    if (top) this.face([[l, b, t], [r, b, t], [r, f, t], [l, f, t]], top); if (z > EYE) this.face([[l, f, z], [r, f, z], [r, b, z], [l, b, z]], c);
    return this;
  }
  // A pitched roof on that box. along 'y': the gable end faces the road. profile: [distance out from the ridge 0..1, height 0..1] pairs from ridge to eave.
  roof(x, y, z, w, d, h, c, wall, along = 'y', over = 0.5, profile = [[0, 1], [1, 0]]) {
    const at = (s, t, u) => (along === 'y' ? [x + s, y + t, z + u] : [x + t, y - s, z + u]), W = (along === 'y' ? w : d) / 2, D = (along === 'y' ? d : w) / 2 + over;
    for (const sd of [-1, 1]) for (let i = 0; i < profile.length - 1; i++) {
      const [a0, h0] = profile[i], [a1, h1] = profile[i + 1], k = i === profile.length - 2 ? 1 + over / W : 1;
      const q = [at(sd * a0 * W, -D, h0 * h), at(sd * a1 * W * k, -D, h1 * h - (k - 1) * h * 0.6), at(sd * a1 * W * k, D, h1 * h - (k - 1) * h * 0.6), at(sd * a0 * W, D, h0 * h)];
      this.face(sd > 0 ? q : q.reverse(), c, { two: 'close' }); // close to, you can see up under the eaves
    }
    if (wall) for (const e of [-1, 1]) {
      const pts = [...profile.slice().reverse().map(([a, u]) => at(-a * W, e * (D - over), u * h)), ...profile.slice(1).map(([a, u]) => at(a * W, e * (D - over), u * h))];
      this.face(e > 0 ? pts : pts.reverse(), wall);
    }
    return this;
  }
  tube(x, y, z, r0, r1, h, c, n = 10, cap = null) {
    const P = (i, r, u) => { const a = (n === 4 ? i + 0.5 : i) / n * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, u]; }, ring = (r, u) => Array.from({ length: n }, (_, i) => P(i, r, u)); // a square one sits square on the box below it
    for (let i = 0; i < n; i++) this.face(r1 ? [P(i, r0, z), P(i + 1, r0, z), P(i + 1, r1, z + h), P(i, r1, z + h)] : [P(i, r0, z), P(i + 1, r0, z), [x, y, z + h]], c);
    if (cap && r1) this.face(ring(r1, z + h), cap); if (z > EYE) this.face(ring(r0, z).reverse(), c);
    return this;
  }
  // A flat panel on the wall that faces the road (y = f), or on a side wall.
  panel(x, z, w, h, f, c, o = {}) { return this.face([[x + w / 2, f, z], [x - w / 2, f, z], [x - w / 2, f, z + h], [x + w / 2, f, z + h]], c, o); }
  side(s, y, z, d, h, x, c, o = {}) { const p = [[x, y - d / 2, z], [x, y + d / 2, z], [x, y + d / 2, z + h], [x, y - d / 2, z + h]]; return this.face(s > 0 ? p : p.reverse(), c, o); }
}
const EYE = 2.5; // how high up you're sitting
const LIT = { glow: '#ffd98a' }, R = '#c2402d', WHITE = '#f6efdc', SLATE = '#6a6772';
const tower = (m, x, y, half, top, h, c, w = 0.28) => { // four legs and their braces
  const P = (sx, sy, t) => [x + sx * (half + (top - half) * t), y + sy * (half + (top - half) * t), h * t];
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.strut(P(a, b, 0), P(a, b, 1), w, c);
  for (let i = 0; i < 3; i++) for (const [a, b, d, e] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) { m.strut(P(a, b, i / 3), P(d, e, (i + 1) / 3), w * 0.55, c); m.strut(P(d, e, i / 3), P(a, b, (i + 1) / 3), w * 0.55, c); m.strut(P(a, b, (i + 1) / 3), P(d, e, (i + 1) / 3), w * 0.55, c); }
};

const wheels = (m, long) => { for (const s of [-1, 1]) m.box(0, s * (long / 2 - 2), 0.15, 2.1, 2.7, 0.85, '#2b2826', null); };

export const MESH = {
  barn() {
    const m = new Mesh(), P = [[0, 1], [0.62, 0.62], [1, 0]];
    m.box(0, 0, 0, 13, 17, 5.4, R, null).roof(0, 0, 5.4, 13, 17, 5.8, '#7b7078', R, 'y', 0.7, P);
    m.panel(0, 0, 5, 4.6, 8.53, WHITE); m.panel(-1.2, 0.25, 2.1, 4.1, 8.56, '#a93424'); m.panel(1.2, 0.25, 2.1, 4.1, 8.56, '#a93424');
    for (const s of [-1, 1]) { m.strut([s * 1.2 - 1, 8.7, 0.3], [s * 1.2 + 1, 8.7, 4.3], 0.22, WHITE); m.strut([s * 1.2 + 1, 8.7, 0.3], [s * 1.2 - 1, 8.7, 4.3], 0.22, WHITE); }
    m.panel(0, 6.6, 1.9, 1.9, 8.53, WHITE); m.panel(0, 6.85, 1.4, 1.4, 8.56, '#5a2018');
    for (const y of [-5, 0, 5]) for (const s of [-1, 1]) m.side(s, y, 2, 1.6, 1.5, s * 6.53, WHITE);
    m.tube(9.6, -5, 0, 2.2, 2.2, 11, '#d6d2c4', 9).tube(9.6, -5, 11, 2.3, 0.4, 1.7, '#9a969a', 9, '#9a969a');
    return m;
  },
  church() {
    const m = new Mesh();
    m.box(0, -3, 0, 8.4, 15, 5, WHITE, null).roof(0, -3, 5, 8.4, 15, 4.4, SLATE, WHITE);
    m.box(0, 5.4, 0, 4, 4, 9.4, WHITE).box(0, 5.4, 9.4, 3.1, 3.1, 2.4, '#e9e0c8').tube(0, 5.4, 11.8, 2.3, 0, 7.2, SLATE, 4);
    m.panel(0, 0, 1.8, 3, 7.43, '#7a4a2a'); m.panel(0, 5, 1.1, 2, 7.43, '#5d7f93', LIT);
    for (const y of [-8, -4.4, -0.8]) for (const s of [-1, 1]) m.side(s, y, 1.4, 1.1, 2.6, s * 4.23, '#5d7f93', LIT);
    m.strut([0, 5.4, 18.8], [0, 5.4, 21], 0.24, '#d9a441').strut([-0.8, 5.4, 20.2], [0.8, 5.4, 20.2], 0.24, '#d9a441');
    return m;
  },
  silo() {
    const m = new Mesh();
    for (const x of [-7.8, 7.8]) m.tube(x, 0, 0, 3.8, 3.8, 15, '#e3dcc9', 12).tube(x, 0, 15, 3.9, 0.5, 1.9, '#aca79f', 12, '#aca79f');
    m.tube(0, 0, 0, 3.8, 3.8, 15, '#dad2bd', 12).box(0, 0, 13, 6, 6, 10, '#ece5d3', null).roof(0, 0, 23, 6, 6, 2, '#8d8891', '#ece5d3', 'x', 0.4);
    m.box(0, 6.4, 0, 9, 5, 4.4, '#cfc6b0', '#9b969c'); m.panel(0, 0, 4, 3.6, 8.94, '#5a544f'); m.panel(0, 18, 4.4, 1.7, 3.05, R);
    m.r = 14; return m;
  },
  mast() {
    const m = new Mesh(); tower(m, 0, 0, 1.5, 0.35, 46, '#b8412f', 0.3);
    for (const [x, y] of [[-16, 8], [16, 8], [0, -18]]) for (const z of [24, 43]) m.strut([x, y, 0], [0, 0, z], 0.09, '#8c8a86');
    m.strut([0, 0, 46], [0, 0, 51], 0.22, '#e9e2d2'); m.lamps = [[0, 0, 51, '#ff4130', 1.3], [0, 0, 27, '#ff4130', 1]];
    m.box(4.6, 3, 0, 4, 3.4, 2.8, '#d8d0bc', '#8d8891'); m.tall = 52; return m;
  },
  pump() { // the prairie kind of windmill
    const m = new Mesh(); tower(m, 0, 0, 1.9, 0.3, 13, '#8f8c84', 0.2); m.wheel = { at: [0, 0.8, 13.4], r: 3.1, blades: 12, c: '#dedacb', dark: '#8b9492', spin: 1.1, solid: true };
    m.face([[-0.1, -0.6, 13.4], [-0.1, -3.4, 12.4], [-0.1, -3.4, 14.4]], '#c2402d', { two: true }).tube(3.4, 1, 0, 2.1, 2.1, 1.1, '#9aa3a2', 10, '#79aeb6'); m.tall = 17; return m;
  },
  diner() {
    const m = new Mesh();
    m.box(0, 0, 0, 15, 6, 4, '#dfe5e2', '#a9b0b0'); m.panel(0, 1.5, 13.6, 1.7, 3.04, '#3c7886', LIT); m.panel(0, 0.5, 15, 0.5, 3.05, R); m.panel(0, 3.45, 15, 0.45, 3.05, R); m.panel(0, 0, 1.7, 3, 3.1, '#c8cfcc');
    m.side(1, 0, 1.5, 4.6, 1.7, 7.53, '#3c7886', LIT); m.side(-1, 0, 1.5, 4.6, 1.7, -7.53, '#3c7886', LIT);
    m.box(9.6, 2, 0, 0.5, 0.5, 8, '#8d8891'); m.board = { at: [9.6, 2.4, 9], w: 6, h: 3, text: 'EAT', bg: R, fg: '#fff6df', glow: true }; m.tall = 11; m.r = 12; return m;
  },
  gas() {
    const m = new Mesh();
    m.box(-2, -3, 0, 9, 6, 3.8, WHITE, '#b9b3a6'); m.panel(-4, 0.4, 3.4, 2.4, 0.04, '#5d7f93', LIT); m.panel(0.4, 0, 1.6, 2.8, 0.04, '#7a4a2a'); m.panel(-2, 3, 9, 0.5, 0.05, '#d99a2b');
    m.box(-2, 4.6, 4.2, 10, 6.4, 0.7, '#e2a531', '#f0ddae'); for (const x of [-6.2, 2.2]) m.box(x, 7, 0, 0.35, 0.35, 4.2, '#d8d0bc');
    for (const x of [-3.6, -0.6]) { m.box(x, 5, 0, 0.9, 0.7, 1.9, R); m.panel(x, 1.1, 0.6, 0.5, 5.38, WHITE); }
    m.box(6.4, 6, 0, 0.3, 0.3, 7, '#8d8891'); m.board = { at: [6.4, 6.2, 8], w: 3.4, h: 3.4, text: 'GAS', bg: '#e2a531', fg: '#2f2a26', round: true, glow: true }; m.r = 11; m.tall = 10; return m;
  },
  drivein() {
    const m = new Mesh();
    m.box(0, -0.2, 4, 22, 0.4, 10, '#8a7f74').panel(0, 4, 22, 10, 0.03, '#fbf8ec', { glow: '#cfe0f5' });
    for (const x of [-9.6, -3.2, 3.2, 9.6]) { m.strut([x, -0.6, 0], [x, -0.6, 14], 0.4, '#6b5c50'); m.strut([x, -5.6, 0], [x, -0.6, 11], 0.3, '#6b5c50'); }
    m.board = { at: [-14.5, 7, 3.6], w: 6.6, h: 2.8, text: 'DRIVE-IN', bg: '#37717d', fg: '#fff6df', glow: true }; m.strut([-14.5, 6.8, 0], [-14.5, 6.8, 3], 0.35, '#6b5c50'); m.r = 18; m.tall = 14; return m;
  },
  school() {
    const m = new Mesh();
    m.box(0, 0, 0, 14, 8, 5, '#c97b42', null).roof(0, 0, 5, 14, 8, 3, SLATE, '#c97b42', 'x'); m.box(0, 0, 7, 2.4, 2.4, 2.6, WHITE).tube(0, 0, 9.6, 1.9, 0, 2.2, SLATE, 4);
    m.panel(0, 0, 2.2, 3.4, 4.04, WHITE); for (const x of [-5.2, -3, 3, 5.2]) m.panel(x, 1.5, 1.4, 2.1, 4.04, '#f1e6c6', LIT);
    m.strut([10, 5, 0], [10, 5, 9], 0.16, '#d8d0bc'); m.face([[10, 5, 8.9], [12.6, 5, 8.7], [12.6, 5, 7.2], [10, 5, 7.4]], '#c2402d', { two: true }); m.r = 11; m.tall = 12; return m;
  },
  camp() {
    const m = new Mesh(), tent = (x, y, c) => { m.face([[x + 2.6, y + 2.6, 0], [x, y + 2.6, 3.5], [x, y - 2.6, 3.5], [x + 2.6, y - 2.6, 0]], c); m.face([[x, y + 2.6, 3.5], [x - 2.6, y + 2.6, 0], [x - 2.6, y - 2.6, 0], [x, y - 2.6, 3.5]], c); m.face([[x + 2.6, y + 2.6, 0], [x - 2.6, y + 2.6, 0], [x, y + 2.6, 3.5]], c, { glow: '#ffcf86' }); m.face([[x + 0.9, y + 2.64, 0], [x - 0.9, y + 2.64, 0], [x, y + 2.64, 2.8]], '#3a4a32'); };
    tent(-6, 0, '#4f8a55'); tent(1.2, -3, '#d9a441'); tent(8, 0.6, '#4f8a55');
    m.box(0, 6.6, 0, 0.3, 0.3, 2.6, '#6b4a30').box(5.6, 6.6, 0, 0.3, 0.3, 2.6, '#6b4a30'); m.board = { at: [2.8, 6.7, 2.7], w: 6.4, h: 1.7, text: 'CAMP', bg: '#6b4a30', fg: '#fff1cf' };
    m.lamps = [[-2, 3.4, 0.6, '#ff9a3c', 2]]; m.r = 13; return m;
  },
  lookout() {
    const m = new Mesh(); tower(m, 0, 0, 3.4, 2.1, 17, '#8b6844', 0.4); m.box(0, 0, 17, 5.6, 5.6, 0.4, '#8b6844').box(0, 0, 17.4, 4.4, 4.4, 3, '#a9713f', null).tube(0, 0, 20.4, 4, 0, 2.2, '#4f6f4c', 4);
    for (const s of [-1, 1]) { m.side(s, 0, 18.4, 3.6, 1.4, s * 2.24, '#bcd6dc', LIT); } m.panel(0, 18.4, 3.6, 1.4, 2.24, '#bcd6dc', LIT); m.tall = 23; return m;
  },
  ferris() {
    const m = new Mesh();
    for (const y of [-0.9, 0.9]) for (const s of [-1, 1]) m.strut([s * 6, y * 2, 0], [0, y, 12], 0.4, '#e9e2d2');
    m.wheel = { at: [0, 0, 12], r: 10, blades: 12, c: '#e9e2d2', spin: 0.22, cars: ['#c2402d', '#e2a531', '#37717d'] };
    const tent = (x, y, c) => m.tube(x, y, 0, 2.6, 2.6, 2.4, WHITE, 8).tube(x, y, 2.4, 3.3, 0, 2.6, c, 8); tent(-13, 4, R); tent(12.6, 5, '#37717d');
    m.r = 17; m.tall = 23; return m;
  },
  cow() { // the biggest one in the county, on a trailer that never moved
    const m = new Mesh(), B = '#33302f';
    m.box(0, 0, 0, 13, 5, 1.2, '#b9a98a');
    for (const [x, y] of [[-3.6, -1], [-3.6, 1], [2.8, -1], [2.8, 1]]) m.box(x, y, 1.2, 1, 1, 3, WHITE);
    m.box(-0.4, 0, 4, 9, 3.4, 4, WHITE); m.box(5.6, 0, 6.6, 3, 2.3, 2.6, WHITE); m.box(7.5, 0, 6.6, 1.2, 1.9, 1.6, '#e7a7a0');
    for (const s of [-1, 1]) { m.box(5, s * 1.7, 8.3, 0.7, 1.1, 0.7, B); m.strut([5.2, s * 0.8, 9.2], [5.4, s * 1.5, 10.1], 0.3, '#d9cfae'); m.box(6, s * 1.16, 8.1, 0.4, 0.1, 0.5, B); }
    m.panel(-2.6, 5.4, 2.6, 2.2, 1.73, B); m.panel(1.4, 4.4, 2.2, 1.9, 1.73, B); m.panel(3.4, 6.7, 1, 1, 1.73, B); m.side(-1, 0, 5, 1.7, 1.9, -4.93, B); m.face([[-3.4, -1, 8.05], [-1, -1, 8.05], [-1, 0.9, 8.05], [-3.4, 0.9, 8.05]], B);
    m.strut([-4.9, 0, 7.4], [-5.5, 0, 3.6], 0.24, WHITE).tall = 11; m.board = { at: [0, 2.6, 0.62], w: 9, h: 1, text: 'BIG BESS', bg: '#37717d', fg: '#fff6df' }; return m;
  },
  graves() {
    const m = new Mesh();
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = -8 + i * 4 + (j % 2) * 1.2, y = 3 - j * 4, h = 1.3 + ((i * 7 + j * 5) % 4) * 0.25; m.box(x, y, 0, 1.4, 0.35, h, i % 2 ? '#d7d3c8' : '#c3c0b8'); }
    m.box(1, -8.4, 0, 1, 1, 0.8, '#c9c5ba').strut([1, -8.4, 0.8], [1, -8.4, 5], 0.4, '#dcd8cc').strut([-0.4, -8.4, 3.7], [2.4, -8.4, 3.7], 0.4, '#dcd8cc');
    for (const x of [-11, -7.4, -3.8, 3.8, 7.4, 11]) m.strut([x, 7, 0], [x, 7, 2], 0.3, '#3b3836'); m.strut([-11, 7, 1.7], [-3.8, 7, 1.7], 0.12, '#3b3836').strut([3.8, 7, 1.7], [11, 7, 1.7], 0.12, '#3b3836').strut([-11, 7, 0.7], [-3.8, 7, 0.7], 0.12, '#3b3836').strut([3.8, 7, 0.7], [11, 7, 0.7], 0.12, '#3b3836');
    for (const x of [-3.8, 3.8]) m.box(x, 7, 0, 0.7, 0.7, 3.2, '#8c7f70'); m.strut([-3.8, 7, 3.4], [3.8, 7, 3.4], 0.4, '#3b3836'); m.r = 13; return m;
  },
  orchard() {
    const m = new Mesh(); m.trees = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) m.trees.push([-12.5 + i * 5, 5 - j * 5]);
    m.box(15.6, 6, 0, 2.6, 1.6, 1.1, '#a9713f', '#c2402d'); m.board = { at: [15.6, 6.8, 2.2], w: 5, h: 1.5, text: 'APPLES', bg: '#fff6df', fg: '#c2402d' }; m.r = 18; return m;
  },
  light() {
    const m = new Mesh(); const rad = z => 2.7 - z * 0.075;
    for (let i = 0; i < 5; i++) m.tube(0, 0, i * 3.2, rad(i * 3.2), rad((i + 1) * 3.2), 3.2, i % 2 ? R : WHITE, 11);
    m.tube(0, 0, 16, 2.3, 2.3, 0.4, '#3b3836', 11, '#3b3836').tube(0, 0, 16.4, 1.2, 1.2, 2.2, '#ffe9a8', 8).tube(0, 0, 18.6, 1.7, 0, 1.8, '#3b3836', 8); m.lamps = [[0, 0, 17.5, '#fff0b8', 3]]; m.beam = [0, 0, 17.5];
    m.box(5.6, -1, 0, 6, 5, 3, WHITE, null).roof(5.6, -1, 3, 6, 5, 2, R, WHITE, 'x'); m.panel(5.6, 1, 1.3, 1.3, 1.54, '#5d7f93', LIT); m.tall = 21; return m;
  },
  // ---- Things that aren't on the map ----
  house(v) {
    const m = new Mesh(), c = ['#f1ead7', '#dfc38c', '#9fb7b3', '#e3d9d0', '#c98f76', '#b7c19a'][v % 6], roof = ['#7d5a4a', '#5f6670', '#8a4a3a'][v % 3], w = 7.4 + (v % 3), two = v % 4 === 1 ? 5.4 : 3.4;
    m.box(0, 0, 0, w, 6.6, two, c, null).roof(0, 0, two, w, 6.6, 2.7, roof, c, v % 2 ? 'x' : 'y'); m.panel(0, 0, 1.1, 2.3, 3.33, '#6b4030');
    for (const x of [-w / 3.1, w / 3.1]) for (let z = 1; z < two - 1; z += 2.6) m.panel(x, z, 1.2, 1.4, 3.33, '#7f9aa5', LIT);
    for (const s of [-1, 1]) m.side(s, 0, 1.1, 1.3, 1.4, s * (w / 2 + 0.03), '#7f9aa5', LIT); m.box(w * 0.28, -1.6, two + 1, 0.8, 0.8, 2.4, '#a05a45'); return m;
  },
  shop(v) {
    const m = new Mesh(), c = ['#b8654a', '#d8c7a0', '#8a9d93', '#c98f4e'][v % 4], h = 5 + (v % 3);
    m.box(0, 0, 0, 7.4, 8, h, c, '#8d857c'); m.panel(0, h - 1, 7.4, 1, 4.08, '#efe4cb'); m.panel(-1.4, 0.7, 3.4, 2, 4.05, '#4f6a74', LIT); m.panel(2, 0, 1.3, 2.5, 4.05, '#5b3a2c');
    m.face([[3.6, 4, 3.3], [-3.6, 4, 3.3], [-3.6, 5.7, 2.6], [3.6, 5.7, 2.6]], ['#c2402d', '#37717d', '#d9a441'][v % 3], { two: true }); if (h > 5) for (const x of [-2.2, 0, 2.2]) m.panel(x, 3.8, 1, 1.4, 4.05, '#7f9aa5', LIT); return m;
  },
  watertower() {
    const m = new Mesh(); tower(m, 0, 0, 3.6, 2.6, 15, '#8f979a', 0.34);
    m.tube(0, 0, 14, 1.2, 4.6, 2.4, '#c7d3d3', 12).tube(0, 0, 16.4, 4.6, 4.6, 4, '#dbe4e2', 12).tube(0, 0, 20.4, 4.6, 0.3, 2.6, '#c2402d', 12, '#c2402d'); m.strut([0, 0, 0], [0, 0, 14], 0.8, '#aab4b5'); m.r = 6; m.tall = 23; return m;
  },
  crossbuck() {
    const m = new Mesh(); m.strut([0, 0, 0], [0, 0, 4.4], 0.24, '#e9e2d2').strut([-1.2, 0.1, 2.9], [1.2, 0.1, 4.5], 0.5, '#fbf8ec').strut([1.2, 0.12, 2.9], [-1.2, 0.12, 4.5], 0.5, '#fbf8ec');
    m.strut([-0.9, 0.1, 2.2], [0.9, 0.1, 2.2], 0.2, '#3b3836'); m.lamps = [[-0.9, 0.2, 2.2, '#ff4130', 0.34, 'day'], [0.9, 0.2, 2.2, '#ff4130', 0.34, 'day']]; m.r = 2; m.tall = 5; return m;
  },
  mailbox() { const m = new Mesh(); m.strut([0, 0, 0], [0, 0, 1.2], 0.14, '#8b6844'); m.box(0, 0, 1.2, 0.5, 0.95, 0.5, '#b9c0c2').box(0.3, 0, 1.6, 0.06, 0.3, 0.5, R); m.r = 1; m.tall = 2; return m; },
  bale() { const m = new Mesh(), n = 9; for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283, P = (t, x) => [x, Math.cos(t) * 1.1, 1.1 + Math.sin(t) * 1.1]; m.face([P(a, -1), P(a, 1), P(b, 1), P(b, -1)].reverse(), '#d8b45e'); } for (const s of [-1, 1]) { const p = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; return [s, Math.cos(a) * 1.1, 1.1 + Math.sin(a) * 1.1]; }); m.face(s > 0 ? p : p.reverse(), '#c29a48'); } m.r = 2; m.tall = 2; return m; },
  heifer(v) { const m = new Mesh(), c = v % 3 ? '#f6efdc' : '#a5653f', b = v % 3 ? '#33302f' : '#8c5230'; for (const [x, y] of [[-0.7, -0.25], [-0.7, 0.25], [0.7, -0.25], [0.7, 0.25]]) m.box(x, y, 0, 0.2, 0.2, 0.8, c); m.box(0, 0, 0.7, 2, 0.8, 0.95, c); m.panel(-0.3, 0.95, 0.7, 0.6, 0.42, b); if (v % 2) m.box(1.3, 0, 0.35, 0.5, 0.4, 0.5, c); else m.box(1.35, 0, 1.2, 0.6, 0.45, 0.5, c); m.r = 2; m.tall = 2; return m; },
  car(v) { const m = new Mesh(), c = ['#3f7f8c', '#d9a441', '#b8412f', '#e9e2d2', '#5a6b4f'][v % 5]; m.box(0, 0, 0.35, 1.9, 4.6, 0.7, c); m.box(0, -0.3, 1.05, 1.6, 2.2, 0.62, '#54666e', c); for (const x of [-0.6, 0.6]) m.panel(x, 0.6, 0.36, 0.26, 2.33, '#fff6cf', { glow: '#fff6cf' }); m.panel(0, 0.42, 1.8, 0.14, 2.33, '#c9cfcf'); for (const s of [-1, 1]) for (const y of [-1.4, 1.4]) m.side(s, y, 0, 0.8, 0.7, s * 0.97, '#2b2826'); m.lamps = [[-0.6, 2.4, 0.75, '#fff3c0', 0.5], [0.6, 2.4, 0.75, '#fff3c0', 0.5]]; m.r = 3; m.tall = 2; return m; },
  closed() { const m = new Mesh(); for (const x of [-3.2, 3.2]) { m.strut([x, 0, 0], [x, 0, 2], 0.22, '#8b6844'); } for (const z of [0.7, 1.5]) for (let i = 0; i < 6; i++) m.face([[4 - i * 1.33, 0.1, z], [2.67 - i * 1.33, 0.1, z], [2.67 - i * 1.33, 0.1, z + 0.5], [4 - i * 1.33, 0.1, z + 0.5]], i % 2 ? '#fbf8ec' : '#e07b2c', { two: true }); m.board = { at: [0, 0.2, 2.9], w: 5.4, h: 1.5, text: 'ROAD CLOSED', bg: '#fbf8ec', fg: '#2f2a26' }; m.lamps = [[-3.2, 0.1, 2.2, '#ffab2e', 0.5, 'blink'], [3.2, 0.1, 2.2, '#ffab2e', 0.5, 'blink']]; m.r = 5; m.tall = 4; return m; },
  // A freight train, a car at a time, each pointing the way it's going.
  engine() {
    const m = new Mesh(), c = '#2f6067', y = '#efc04a'; wheels(m, 13); m.box(0, 0, 0.95, 3, 13, 0.4, '#2b2826'); m.box(0, -2.2, 1.35, 2.2, 8.2, 2.5, c, '#27464b').box(0, 3, 1.35, 3, 2.2, 3.3, c, '#27464b').box(0, 5, 1.35, 2.5, 1.8, 1.9, c, '#27464b');
    for (const s of [-1, 1]) { m.side(s, -2.2, 2, 8.2, 0.55, s * 1.13, y); m.side(s, 3, 2, 2.2, 0.55, s * 1.53, y); m.side(s, 3, 3.2, 1.3, 0.9, s * 1.53, '#cfe0e0', LIT); m.side(s, -4.6, 2.8, 2.4, 0.8, s * 1.13, '#27464b'); } m.panel(0, 3.35, 2.4, 0.9, 4.13, '#cfe0e0', LIT); m.panel(0, 2, 2.5, 0.55, 5.93, y);
    m.lamps = [[0, 6, 3.1, '#fff3c0', 0.8]]; m.paint = c; m.tall = 5; return m;
  },
  boxcar(v) { const m = new Mesh(), [c, d] = [['#93402f', '#7c3426'], ['#4f6f56', '#415d48'], ['#b88338', '#9c6d2c']][v % 3]; wheels(m, 12); m.box(0, 0, 1, 3, 12, 3.3, c, '#77706a'); for (const s of [-1, 1]) { m.side(s, 0, 1.15, 2.8, 2.9, s * 1.53, d); for (const y of [-4.2, 4.2]) m.side(s, y, 3.2, 1.7, 0.5, s * 1.53, WHITE); } m.paint = c; return m; },
  tanker(v) {
    const m = new Mesh(), c = ['#34373c', '#d8d1bf', '#8d9aa0'][v % 3], n = 10, P = (i, r, y) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * r, y, 2.6 + Math.sin(a) * r]; }; wheels(m, 11.5); m.box(0, 0, 0.95, 2.4, 11.5, 0.3, '#2b2826');
    for (let i = 0; i < n; i++) m.face([P(i, 1.45, 5.2), P(i, 1.45, -5.2), P(i + 1, 1.45, -5.2), P(i + 1, 1.45, 5.2)], c); for (const s of [-1, 1]) { const ring = Array.from({ length: n }, (_, i) => P(i, 1.45, s * 5.2)); m.face(s < 0 ? ring : ring.reverse(), c); } m.tube(0, 0, 3.9, 0.7, 0.7, 0.7, c, 8, c); m.paint = c; return m;
  },
  hopper(v) { const m = new Mesh(), c = ['#666b73', '#7f5b45', '#476472'][v % 3], X = 1.5, Y = 5.7; wheels(m, 11.5); m.box(0, 0, 0.95, 2, 11.5, 0.3, '#2b2826'); for (const s of [-1, 1]) { const p = [[s * X, -Y, 2.7], [s * X, -3.6, 1.2], [s * X, 3.6, 1.2], [s * X, Y, 2.7], [s * X, Y, 4], [s * X, -Y, 4]]; m.face(s > 0 ? p : p.reverse(), c); const q = [[X, s * 3.6, 1.2], [-X, s * 3.6, 1.2], [-X, s * Y, 2.7], [X, s * Y, 2.7]], r = [[X, s * Y, 2.7], [-X, s * Y, 2.7], [-X, s * Y, 4], [X, s * Y, 4]]; for (const f of [q, r]) m.face(s > 0 ? f : f.reverse(), c); for (let y = -4.5; y <= 4.5; y += 1.8) m.side(s, y, 1.9, 0.22, 2.1, s * 1.53, '#3b3836'); } m.box(0, 0, 3.8, 2.7, 10.6, 0.6, '#2f2b2a'); m.paint = c; return m; },
  caboose() {
    const m = new Mesh(), c = '#bb3a2c'; wheels(m, 9); m.box(0, 0, 0.95, 3, 9, 0.3, '#2b2826'); m.box(0, 0, 1.25, 2.8, 7, 2.4, c, '#5a4f49').box(0, 0.4, 3.65, 2.4, 2.4, 1.1, c, '#5a4f49');
    for (const s of [-1, 1]) { for (const y of [-2.2, 2.2]) m.side(s, y, 2.1, 0.9, 0.9, s * 1.43, '#f3e6bb', LIT); m.side(s, 0.4, 3.9, 1.5, 0.6, s * 1.23, '#f3e6bb', LIT); m.strut([s * 1.3, -4.4, 1.2], [s * 1.3, -4.4, 3.6], 0.1, '#e9e2d2'); } m.lamps = [[1.2, -4.5, 2.6, '#ff4130', 0.35]]; m.paint = c; return m;
  },
  painted(text) { // somebody's own sign, on two stakes. The lines on it are divided by |
    const m = new Mesh(), lines = String(text).split('|'), w = Math.max(2.1, Math.max(...lines.map(l => l.length)) * 0.4 + 0.6), h = lines.length > 1 ? 1.8 : 1.1;
    for (const x of [-0.32, 0.32]) m.strut([x * w, 0, 0], [x * w, 0, 1], 0.13, '#8b6844'); m.board = { at: [0, 0.05, 0.75 + h / 2], w, h, lines, bg: '#c99a5b', fg: '#2f2a26' }; m.r = 3; m.tall = 3; return m;
  },
  covered() { // a covered bridge, end on: the road runs along y, through the middle
    const m = new Mesh(), W = 4.5, L = 12, H = 5, w = '#8e3b2c', roof = '#6a5a4e', o = { two: true };
    for (const s of [-1, 1]) m.face([[s * W, -L, 0], [s * W, L, 0], [s * W, L, H], [s * W, -L, H]], w, o), m.face([[0, -L - 1, H + 3], [s * (W + 0.7), -L - 1, H - 0.4], [s * (W + 0.7), L + 1, H - 0.4], [0, L + 1, H + 3]], roof, o);
    for (const e of [-1, 1]) { const y = e * L; m.face([[-W, y, H], [W, y, H], [0, y, H + 2.7]], w, o); m.face([[-W, y, H - 0.7], [W, y, H - 0.7], [W, y, H], [-W, y, H]], WHITE, o); for (const s of [-1, 1]) m.face([[s * W, y, 0], [s * (W - 0.7), y, 0], [s * (W - 0.7), y, H], [s * W, y, H]], WHITE, o); }
    m.r = 13; m.tall = 8; m.tunnel = true; return m;
  },
};
const made = new Map();
export function mesh(kind, v = 0) { const k = kind + v; if (!made.has(k)) made.set(k, MESH[kind](v)); return made.get(k); }

// What to paint before what, so nothing shows through anything, from wherever you look. Take one face: everything else is behind it
// or in front of it, and what's both is cut in two. Then it's always the far side, the face and the near side, and so on down.
const beyond = (f, p) => { const d = (p[0] - f.p[0][0]) * f.n[0] + (p[1] - f.p[0][1]) * f.n[1] + (p[2] - f.p[0][2]) * f.n[2]; return Math.abs(d) < 0.004 ? 0 : d; }; // how far out in front of a face p is
const points = x => x.p ?? (x.a ? [x.a, x.b] : [x.at]);
const sides = (f, x) => { let out = 0; for (const p of points(x)) { const d = beyond(f, p); if (d > 0) out |= 1; else if (d < 0) out |= 2; } return out; }; // 1 in front of it, 2 behind it, 3 both, 0 flat against it
function halves(f, x) { // [the part in front, the part behind]
  const P = points(x), d = P.map(p => beyond(f, p)), cut = (i, j) => P[i].map((v, k) => v + (P[j][k] - v) * d[i] / (d[i] - d[j]));
  if (x.a) { const m = cut(0, 1), two = [{ ...x, b: m }, { ...x, a: m }]; return d[0] > 0 ? two : two.reverse(); }
  return [1, -1].map(s => ({ ...x, p: P.flatMap((p, i) => { const j = (i + 1) % P.length; return [...(d[i] * s >= 0 ? [p] : []), ...(d[i] * d[j] < 0 ? [cut(i, j)] : [])]; }) }));
}
function order(list) {
  let least = Infinity, face = null; for (const f of list) if (f.n) { let n = 0; for (const x of list) if (sides(f, x) === 3 && ++n >= least) break; if (n < least) { least = n; face = f; if (!n) break; } } // whichever cuts the fewest
  if (!face) return list;
  const on = [], front = [], back = [];
  for (const x of list) { const k = sides(face, x); if (k === 3) { const [a, b] = halves(face, x); front.push(a); back.push(b); } else (k === 1 ? front : k ? back : on).push(x); }
  return { face, on, front: order(front), back: order(back) };
}

// Trees and bushes are painted once each, then stood up like cut-outs.
export const TREES = ['oak', 'elm', 'poplar', 'pine', 'spruce', 'bush', 'apple'];
export const TREE_H = { oak: 9, elm: 11, poplar: 13, pine: 12, spruce: 10, bush: 2, apple: 4.6 };
export function paintTree(kind, tone, haze, mixIn) { // -> a canvas, foot at the bottom middle
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 160; const c = cv.getContext('2d');
  const [dark, mid, light] = tone, blobs = (list, col) => { c.fillStyle = col; for (const [x, y, r, s = 1] of list) { c.beginPath(); c.ellipse(x, y, r, r * s, 0, 0, 7); c.fill(); } };
  c.fillStyle = '#6a4c37';
  if (kind === 'pine' || kind === 'spruce') {
    c.fillRect(59, 138, 10, 22); const n = kind === 'pine' ? 4 : 5, w = kind === 'pine' ? 46 : 40;
    for (let i = 0; i < n; i++) { const t = i / n, y0 = 8 + t * 108, h = 46, ww = w * (0.36 + 0.64 * (i + 1) / n); c.fillStyle = dark; c.beginPath(); c.moveTo(64, y0); c.lineTo(64 + ww, y0 + h); c.lineTo(64 - ww, y0 + h); c.fill(); c.fillStyle = mid; c.beginPath(); c.moveTo(64, y0); c.lineTo(64 + ww * 0.2, y0 + h); c.lineTo(64 - ww, y0 + h); c.fill(); c.fillStyle = light; c.beginPath(); c.moveTo(64, y0); c.lineTo(64 - ww * 0.42, y0 + h * 0.96); c.lineTo(64 - ww, y0 + h); c.fill(); }
  } else if (kind === 'poplar') { c.fillRect(59, 130, 10, 30); blobs([[64, 78, 27, 2.6]], dark); blobs([[58, 74, 21, 3]], mid); blobs([[52, 66, 11, 3.6]], light); }
  else if (kind === 'bush') { blobs([[40, 128, 32], [80, 124, 36], [64, 138, 40, 0.6]], dark); blobs([[36, 120, 24], [74, 114, 27]], mid); blobs([[30, 112, 12], [66, 103, 13]], light); }
  else if (kind === 'apple') { c.fillRect(58, 100, 12, 60); blobs([[64, 70, 52, 0.86]], dark); blobs([[56, 62, 42, 0.82]], mid); blobs([[44, 50, 21, 0.8]], light); c.fillStyle = '#c5402f'; for (const [x, y] of [[30, 74], [52, 88], [80, 82], [98, 64], [70, 56], [46, 60], [84, 40], [60, 34], [28, 52], [106, 80]]) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } }
  else { c.fillRect(57, 96, 14, 64); c.fillStyle = '#57402f'; c.fillRect(65, 96, 6, 64); const k = kind === 'elm' ? -10 : 0; blobs([[40, 80 + k, 34], [88, 78 + k, 35], [64, 52 + k, 42], [64, 90 + k, 40, 0.7]], dark); blobs([[34, 72 + k, 27], [78, 68 + k, 29], [58, 44 + k, 33]], mid); blobs([[28, 62 + k, 14], [70, 56 + k, 14], [48, 32 + k, 17]], light); }
  if (haze > 0) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(${mixIn.join()}, ${haze})`; c.fillRect(0, 0, 128, 160); }
  return cv;
}
export { hex, beyond };
