// The rear-view mirror: who's in the back, and how asleep they are. Drawn in a box 132 by 46.
const TAU = Math.PI * 2;
export function drawMirror(c, who, { nap, awake, t, look, spin = 0, tail = 0, bump = 0, flash = false, train = [] }) {
  const W = 132, H = 46, stir = !awake && nap <= 40, near = !awake && nap <= 16, breath = awake ? Math.sin(t * 9) * 0.8 : Math.sin(t * (near ? 3.4 : 1.7)) * 1.1; // `near` is one more bump away from it
  c.clearRect(0, 0, W, H); c.save(); c.beginPath(); c.roundRect(2, 2, W - 4, H - 4, 15); c.clip();
  c.fillStyle = look.top; c.fillRect(0, 0, W, 20); c.fillStyle = look.low; c.fillRect(0, 13, W, 10); c.fillStyle = look.land; c.fillRect(0, 21, W, 9); // out of the back window
  const away = Math.max(-6, Math.min(6, spin)) * 40; // turning round, the road behind goes off one side, and the one that was ahead comes in from the other
  c.fillStyle = look.road; c.beginPath(); c.moveTo(63 + away, 21); c.lineTo(67 + away, 21); c.lineTo(88, 32); c.lineTo(44, 32); c.fill();
  for (const [l, r, low, top, color] of train) { c.fillStyle = color; c.fillRect(66 + l, 21 + top, r - l, (low - top) * 0.8); c.fillStyle = 'rgba(43, 40, 38, .8)'; c.fillRect(66 + l, 21 + low - (low - top) * 0.2, r - l, (low - top) * 0.13); } // going over behind you
  if (tail > 0) behind(c, tail, flash);
  c.fillStyle = '#5b3f33'; c.beginPath(); c.roundRect(-6, 26, W + 12, 40, 9); c.fill(); c.fillStyle = '#6d4c3d'; for (const x of [2, 46, 90]) { c.beginPath(); c.roundRect(x, 28, 40, 30, 6); c.fill(); }
  c.lineCap = c.lineJoin = 'round';
  c.translate(near ? Math.sin(t * 2.3) * 2.2 : 0, bump); // they can't get comfortable, and the road's as rough in the back
  ({ baby, dog, grandpa, cat })[who](c, { breath, awake, stir, near, t });
  c.restore();
  if (!awake && !stir) { c.fillStyle = '#fff6dc'; c.strokeStyle = '#2f2a26'; c.lineWidth = 1.8; c.textAlign = 'center'; c.textBaseline = 'middle'; const zs = nap > 75 ? 3 : nap > 57 ? 2 : 1; for (let i = 0; i < zs; i++) { const k = (t * 0.33 + i / zs) % 1; /* the lighter they sleep, the fewer */ const x = 86 + k * 24 + Math.sin(k * 7 + i) * 2, y = 26 - k * 15; c.globalAlpha = Math.sin(k * Math.PI) * 0.95; c.font = `800 ${7 + k * 7}px Overpass, sans-serif`; c.strokeText('z', x, y); c.fillText('z', x, y); } c.globalAlpha = 1; }
}
function behind(c, k, flash) { // whoever's waiting for us to go: the lamps show either side of anybody in the back seat
  c.save(); c.globalAlpha = Math.min(1, k * 3); c.translate(66, 25); c.scale(0.3 + 0.7 * k, 0.3 + 0.7 * k);
  c.fillStyle = '#35607a'; c.beginPath(); c.moveTo(-34, -5); c.lineTo(-25, -19); c.lineTo(25, -19); c.lineTo(34, -5); c.fill(); c.fillStyle = '#1f2f38'; c.beginPath(); c.moveTo(-28, -6); c.lineTo(-21.5, -16.5); c.lineTo(21.5, -16.5); c.lineTo(28, -6); c.fill();
  c.fillStyle = '#4a7d99'; c.beginPath(); c.roundRect(-45, -7, 90, 20, 6); c.fill(); c.fillStyle = '#26292b'; c.beginPath(); c.roundRect(-22, -2, 44, 7, 2); c.fill();
  for (const x of [-37, 37]) { if (flash) { c.fillStyle = 'rgba(255, 246, 200, .5)'; c.beginPath(); c.arc(x, -1, 11, 0, TAU); c.fill(); } c.fillStyle = flash ? '#fffbe6' : '#d8d2bd'; c.beginPath(); c.arc(x, -1, 4.4, 0, TAU); c.fill(); }
  c.restore();
}
const eye = (c, x, y, r, open) => { c.strokeStyle = '#2f2a26'; c.fillStyle = '#2f2a26'; c.lineWidth = 1.4; if (open === 0) { c.beginPath(); c.arc(x, y - r * 0.4, r, 0.25, Math.PI - 0.25); c.stroke(); } else { c.fillStyle = '#fffdf5'; c.beginPath(); c.ellipse(x, y, r, r * open, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#2f2a26'; c.beginPath(); c.arc(x, y, r * 0.45 * Math.min(1, open + 0.2), 0, TAU); c.fill(); } };
function baby(c, { breath, awake, stir, near }) {
  c.fillStyle = '#4e7f93'; c.beginPath(); c.roundRect(42, 9 , 48, 50, 18); c.fill(); c.fillStyle = '#cfe0e0'; c.beginPath(); c.roundRect(47, 13, 38, 44, 15); c.fill();
  c.fillStyle = '#f2c230'; c.beginPath(); c.ellipse(66, 46 - breath, 16, 11, 0, 0, TAU); c.fill();
  c.fillStyle = awake ? '#f0a48c' : '#f3c3a4'; c.beginPath(); c.arc(66, 26, 11.5, 0, TAU); c.fill(); c.strokeStyle = '#8a5a3a'; c.lineWidth = 1.6; c.beginPath(); c.arc(67, 15.5, 3, 2.6, 6.6); c.stroke();
  if (awake) { c.strokeStyle = '#2f2a26'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(58, 21.5); c.lineTo(63, 24); c.lineTo(58, 26); c.moveTo(74, 21.5); c.lineTo(69, 24); c.lineTo(74, 26); c.stroke(); c.fillStyle = '#8c2f28'; c.beginPath(); c.ellipse(66, 32, 4.6, 3.6 + breath, 0, 0, TAU); c.fill(); c.fillStyle = '#7fc0dd'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(66 + s * 10, 29 + breath * 2, 1.4, 2.4, 0, 0, TAU); c.fill(); } }
  else { eye(c, 61, 25, 2.6, near ? 0.45 : 0); eye(c, 71, 25, 2.6, stir ? 0.6 : 0); c.fillStyle = '#d2392a'; c.beginPath(); c.arc(66, 31.5, 3.2, 0, TAU); c.fill(); c.fillStyle = '#fff6dc'; c.beginPath(); c.arc(66, 31.5, 1.3, 0, TAU); c.fill(); }
}
function dog(c, { breath, awake, stir, near, t }) {
  const y = awake ? -5 : 5; c.fillStyle = '#b98149'; c.beginPath(); c.ellipse(82, 44 - breath * 0.6, 27, 13, 0, 0, TAU); c.fill(); // back
  if (awake) { c.strokeStyle = '#b98149'; c.lineWidth = 15; c.beginPath(); c.moveTo(60, 25); c.quadraticCurveTo(62, 36, 74, 44); c.stroke(); } // neck
  c.fillStyle = '#c98f55'; c.beginPath(); c.ellipse(58, 26 + y, 13, 11.5, 0, 0, TAU); c.fill(); c.fillStyle = '#f1dcb8'; c.beginPath(); c.ellipse(56, 31.5 + y, 8.5, 6.4, 0, 0, TAU); c.fill();
  c.fillStyle = '#7d5230'; for (const s of [-1, 1]) { c.save(); c.translate(58 + s * 11, 19 + y); c.rotate(s * (awake ? -0.5 : near || (stir && s > 0) ? -0.7 : 0.35)); c.beginPath(); c.ellipse(0, 6, 4.4, 9, 0, 0, TAU); c.fill(); c.restore(); }
  c.fillStyle = '#2f2a26'; c.beginPath(); c.ellipse(56, 28.5 + y, 3.2, 2.3, 0, 0, TAU); c.fill(); eye(c, 52.4, 22.5 + y, 2.4, awake ? 1 : near ? 0.45 : 0); eye(c, 63.4, 22.5 + y, 2.4, awake ? 1 : stir ? 0.55 : 0);
  if (awake) { c.fillStyle = '#e07a74'; c.beginPath(); c.ellipse(56, 36.4 + y + Math.sin(t * 12) * 0.8, 2.8, 4.6, 0, 0, TAU); c.fill(); }
}
function grandpa(c, { breath, awake, stir, near }) {
  c.save(); c.translate(66, 28); if (!awake) c.rotate(near ? 0.05 : 0.16); c.translate(-66, -28); c.fillStyle = '#7a3b34'; c.beginPath(); c.ellipse(66, 52 - breath * 0.5, 30, 14, 0, 0, TAU); c.fill(); c.fillStyle = '#e2ad8c'; c.beginPath(); c.ellipse(66, 27, 11.6, 13.4, 0, 0, TAU); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.arc(66 + s * 11.6, 28, 2.8, 0, TAU); c.fill(); }
  c.fillStyle = '#4c5a4a'; c.beginPath(); c.ellipse(66, 15.4, 12.4, 6.6, 0, Math.PI, 0); c.fill(); c.beginPath(); c.roundRect(50, 14, 32, 3.4, 1.7); c.fill();
  if (!awake && !stir) { c.fillStyle = '#7b3a30'; c.beginPath(); c.ellipse(66, 38, 3, 2.3 + breath * 0.7, 0, 0, TAU); c.fill(); }
  c.fillStyle = '#f4efe4'; c.beginPath(); c.moveTo(66, 32); c.quadraticCurveTo(57, 31, 55.4, 36.6); c.quadraticCurveTo(61, 37.6, 66, 35); c.quadraticCurveTo(71, 37.6, 76.6, 36.6); c.quadraticCurveTo(75, 31, 66, 32); c.fill();
  eye(c, 60.6, 25.4, 2.7, awake ? 0.8 : near ? 0.4 : 0); eye(c, 71.4, 25.4, 2.7, awake ? 0.8 : stir ? 0.45 : 0); c.strokeStyle = '#5a534c'; c.lineWidth = 1.1; for (const s of [-1, 1]) { c.beginPath(); c.arc(66 + s * 5.4, 25.4, 4.3, 0, TAU); c.stroke(); } if (awake) { c.strokeStyle = '#f4efe4'; c.lineWidth = 2; c.beginPath(); c.moveTo(55.6, 18.6); c.lineTo(63.4, 21); c.moveTo(76.4, 18.6); c.lineTo(68.6, 21); c.stroke(); } c.restore();
}
function cat(c, { breath, awake, stir, near }) {
  c.fillStyle = '#c7bca4'; c.beginPath(); c.roundRect(34, 8, 64, 44, 10); c.fill(); c.fillStyle = '#4a433c'; c.beginPath(); c.roundRect(39, 13, 54, 36, 7); c.fill();
  const y = awake ? -3 : 4; c.fillStyle = '#6f7682'; c.beginPath(); c.ellipse(68, 42 - breath * 0.7, 22, 12, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(62, 29 + y, 11.6, 9.6, 0, 0, TAU); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(62 + s * 10.6, 27 + y); c.lineTo(62 + s * 10, 15.4 + y); c.lineTo(62 + s * 2.6, 20.6 + y); c.fill(); }
  c.fillStyle = '#e9e4da'; c.beginPath(); c.ellipse(62, 33.4 + y, 4.8, 3.4, 0, 0, TAU); c.fill(); c.fillStyle = '#d98c86'; c.beginPath(); c.arc(62, 31.4 + y, 1.3, 0, TAU); c.fill();
  if (awake) { for (const s of [-1, 1]) { c.fillStyle = '#e8c93e'; c.beginPath(); c.arc(62 + s * 5, 27 + y, 3.1, 0, TAU); c.fill(); c.fillStyle = '#23201d'; c.beginPath(); c.ellipse(62 + s * 5, 27 + y, 0.9, 2.6, 0, 0, TAU); c.fill(); } c.fillStyle = '#7b3a30'; c.beginPath(); c.ellipse(62, 36 + y, 2.4, 2 + breath, 0, 0, TAU); c.fill(); } else { eye(c, 57, 27 + y, 2.4, near ? 0.4 : 0); eye(c, 67, 27 + y, 2.4, stir ? 0.4 : 0); }
  c.strokeStyle = 'rgba(214, 203, 178, .9)'; c.lineWidth = 1.5; for (let x = 46; x < 90; x += 8) { c.beginPath(); c.moveTo(x, 13); c.lineTo(x, 49); c.stroke(); }
}
