// The little pictures on the map and in its key. Each is drawn in a box from -12 to 12, standing on y = 10.
const INK = '#2f2a26';
const poly = (c, pts, fill, line = true) => {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) c.stroke();
};
const lines = (c, ...segs) => { c.beginPath(); for (const [a, b, x, y] of segs) { c.moveTo(a, b); c.lineTo(x, y); } c.stroke(); };
const disc = (c, x, y, r, fill, line = true) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (line) c.stroke(); };

const DRAW = {
  barn(c) {
    poly(c, [[-9, 10], [-9, 0], [-6, -6], [0, -10], [6, -6], [9, 0], [9, 10]], '#c5402f');
    c.fillStyle = '#fbf3de'; c.fillRect(-3.6, 2, 7.2, 8); lines(c, [-3.6, 2, 3.6, 10], [3.6, 2, -3.6, 10]); c.strokeRect(-3.6, 2, 7.2, 8);
  },
  church(c) {
    poly(c, [[-9, 10], [-9, 2], [1, 2], [1, 10]], '#fffaf0'); poly(c, [[-10, 2], [-8, -3], [1, -3], [1, 2]], '#6d6a72');
    poly(c, [[1, 10], [1, -3], [8, -3], [8, 10]], '#fffaf0'); poly(c, [[0.4, -3], [4.5, -12], [8.6, -3]], '#6d6a72');
  },
  silo(c) {
    poly(c, [[-10, 10], [-10, -5], [-4, -5], [-4, 10]], '#e8e2d3'); poly(c, [[-4, 10], [-4, -11], [4, -11], [4, 10]], '#d5cdbb');
    poly(c, [[4, 10], [4, -5], [10, -5], [10, 10]], '#e8e2d3'); lines(c, [-7, -5, -7, 10], [7, -5, 7, 10], [0, -11, 0, 10]);
  },
  mast(c) {
    lines(c, [0, -12, -5.5, 10], [0, -12, 5.5, 10], [-1.6, -5, 2.6, -1], [1.6, -5, -2.6, -1], [-2.7, -1, 3.8, 4.5], [2.7, -1, -3.8, 4.5], [-4, 4.5, 5.4, 10], [4, 4.5, -5.4, 10]);
    disc(c, 0, -11, 1.9, '#d2392a', false);
    c.beginPath(); c.arc(0, -11, 6, -0.7, 0.7); c.stroke(); c.beginPath(); c.arc(0, -11, 6, 2.44, 3.84); c.stroke();
  },
  pump(c) {
    lines(c, [0, -4, -5, 10], [0, -4, 5, 10], [-2.6, 3, 3.6, 6.5], [2.6, 3, -3.6, 6.5]);
    disc(c, 0, -5, 6.4, '#fffaf0'); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; lines(c, [0, -5, Math.cos(a) * 6.4, -5 + Math.sin(a) * 6.4]); }
    disc(c, 0, -5, 1.5, INK, false);
  },
  diner(c) {
    c.beginPath(); c.roundRect(-11, -3, 22, 12, 4); c.fillStyle = '#dfe6e4'; c.fill(); c.stroke();
    c.fillStyle = '#37717d'; c.fillRect(-8.5, 0, 17, 4); c.fillStyle = '#d2392a'; c.fillRect(-10.6, 5.4, 21.2, 1.8); poly(c, [[-6, -4], [-6, -11], [6, -11], [6, -4]], '#d2392a');
  },
  gas(c) {
    poly(c, [[-6, 10], [-6, -7], [3, -7], [3, 10]], '#e5a52b'); c.fillStyle = '#fffaf0'; c.fillRect(-4, -5, 5, 4.5); c.strokeRect(-4, -5, 5, 4.5);
    c.beginPath(); c.moveTo(3, 3); c.lineTo(5.5, 3); c.quadraticCurveTo(7.5, 3, 7.5, 5); c.quadraticCurveTo(7.5, 8, 9.2, 7); c.lineTo(9.2, -3); c.lineTo(5.8, -6.8); c.stroke(); disc(c, -1.5, -10, 2.4, '#d2392a');
  },
  drivein(c) { poly(c, [[-11, 2], [-11, -10], [11, -10], [11, 2]], '#fffaf0'); lines(c, [-7, 2, -9, 10], [7, 2, 9, 10], [-7, 2, 0, 10], [7, 2, 0, 10]); poly(c, [[-2.5, -7.5], [4, -4], [-2.5, -0.5]], INK, false); },
  school(c) {
    poly(c, [[-10, 10], [-10, 0], [10, 0], [10, 10]], '#d98b4a'); poly(c, [[-11.4, 0], [-7, -5], [7, -5], [11.4, 0]], '#6d6a72'); poly(c, [[-2.4, -5], [-2.4, -9], [2.4, -9], [2.4, -5]], '#fffaf0'); poly(c, [[-3.4, -9], [0, -12.4], [3.4, -9]], '#6d6a72');
    c.fillStyle = INK; c.fillRect(-1.7, 4, 3.4, 6); c.fillRect(-7.4, 3, 3, 3.2); c.fillRect(4.4, 3, 3, 3.2);
  },
  camp(c) { poly(c, [[-11, 10], [0, -8], [11, 10]], '#4f7f4a'); poly(c, [[-4, 10], [0, 1], [4, 10]], '#fffaf0'); lines(c, [0, -8, -2, -11], [0, -8, 2, -11]); },
  lookout(c) { lines(c, [-4, -2, -8, 10], [4, -2, 8, 10], [-4.8, 1, 6.4, 6], [4.8, 1, -6.4, 6]); poly(c, [[-6, -2], [-6, -8], [6, -8], [6, -2]], '#a9713f'); poly(c, [[-8, -8], [0, -12.4], [8, -8]], '#6d6a72'); },
  ferris(c) {
    lines(c, [0, -2, -6, 10], [0, -2, 6, 10]); disc(c, 0, -2, 9, null);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; lines(c, [0, -2, Math.cos(a) * 9, -2 + Math.sin(a) * 9]); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; disc(c, Math.cos(a) * 9, -2 + Math.sin(a) * 9, 2, i % 2 ? '#d2392a' : '#e5a52b'); }
  },
  cow(c) {
    poly(c, [[-10, 9], [-10, -4], [-8, -6], [3, -6], [5, -10], [10, -9], [11, -4], [7, -2], [6, 9], [3.4, 9], [3, 2], [-6, 2], [-7, 9]], '#fffaf0');
    c.fillStyle = INK; for (const [x, y, w, h] of [[-8, -5, 4, 4], [-1, -4, 4, 4.6], [4.4, 1, 1.8, 3]]) { c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0.4, 0, 7); c.fill(); }
  },
  graves(c) {
    for (const [x, y, k] of [[-6, 2, 1], [4.6, 3, 0.9]]) { c.beginPath(); c.moveTo(x - 4 * k, 10); c.lineTo(x - 4 * k, y); c.arc(x, y, 4 * k, Math.PI, 0); c.lineTo(x + 4 * k, 10); c.closePath(); c.fillStyle = '#d9d6cf'; c.fill(); c.stroke(); }
    lines(c, [0, -11, 0, -1], [-3.4, -8, 3.4, -8]);
  },
  orchard(c) { for (const [x, y] of [[-6.5, -4], [6.5, -4], [0, 3]]) { lines(c, [x, y + 3, x, y + 8]); disc(c, x, y, 4.8, '#6f9a4c'); c.fillStyle = '#c5402f'; for (const [a, b] of [[-1.6, -1], [1.8, 0.4], [-0.4, 2]]) { c.beginPath(); c.arc(x + a, y + b, 1.1, 0, 7); c.fill(); } } },
  light(c) {
    poly(c, [[-5, 10], [-3, -5], [3, -5], [5, 10]], '#fffaf0'); c.fillStyle = '#d2392a'; c.beginPath(); c.moveTo(-3.5, -1); c.lineTo(3.5, -1); c.lineTo(4.1, 3.4); c.lineTo(-4.1, 3.4); c.closePath(); c.fill();
    poly(c, [[-2.6, -5], [-2.6, -9], [2.6, -9], [2.6, -5]], '#e5a52b'); poly(c, [[-3.8, -9], [0, -12.4], [3.8, -9]], '#2f2a26'); lines(c, [-4, -8, -11, -10.6], [-4, -6.4, -11, -4.6], [4, -8, 11, -10.6], [4, -6.4, 11, -4.6]);
  },
};
export function drawIcon(c, kind, x, y, size, rot = 0) {
  c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(size / 24, size / 24);
  c.strokeStyle = INK; c.lineWidth = 1.5; c.lineJoin = c.lineCap = 'round';
  DRAW[kind](c);
  c.restore();
}
// The same thing in pencil: outlines, and shading where there'd be colour.
export function sketch(c, kind, x, y, size) {
  const grey = v => { const [r, g, b] = [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)), dark = 1 - (r * 0.3 + g * 0.59 + b * 0.11) / 255; return `rgb(${[248, 241, 221].map((p, i) => Math.round(p + ([61, 58, 68][i] - p) * dark * 0.72)).join()})`; };
  drawIcon(new Proxy(c, { get: (c, k) => (typeof c[k] === 'function' ? c[k].bind(c) : c[k]), set: (c, k, v) => { c[k] = k === 'fillStyle' ? grey(v) : k === 'strokeStyle' ? '#3d3a44' : v; return true; } }), kind, x, y, size);
}
// A highway's shield, with its number.
export function shield(c, x, y, num, h, rot = 0) {
  c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(h / 20, h / 20);
  c.beginPath(); c.moveTo(-9, -9); c.quadraticCurveTo(-4.5, -7, 0, -9.6); c.quadraticCurveTo(4.5, -7, 9, -9); c.quadraticCurveTo(12, 1, 7, 6); c.quadraticCurveTo(3, 9, 0, 10.4); c.quadraticCurveTo(-3, 9, -7, 6); c.quadraticCurveTo(-12, 1, -9, -9); c.closePath();
  c.fillStyle = '#fffdf5'; c.fill(); c.strokeStyle = '#1f1c1a'; c.lineWidth = 1.7; c.stroke();
  c.fillStyle = '#1f1c1a'; c.font = '800 10.5px Overpass, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(num, 0, 3.6);
  c.restore();
}
