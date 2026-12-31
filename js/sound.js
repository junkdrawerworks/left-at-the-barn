// Every noise in the car, made on the spot: no sound files.
let ac = null, out = null, on = true, bed = null, napT = 0;
export const setSound = v => { on = v; if (!v) quiet(); };
export function wake() { // browsers only allow sound after a tap, so this is called from one
  if (!on) return; clearTimeout(napT);
  if (!ac) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch { return; }
    const squash = ac.createDynamicsCompressor(); squash.threshold.value = -18; squash.ratio.value = 5; out = ac.createGain(); out.gain.value = 0.75; out.connect(squash).connect(ac.destination);
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const hiss = (type, f, q) => { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(out); s.start(); return { l, g }; };
    const e1 = ac.createOscillator(), e2 = ac.createOscillator(), el = ac.createBiquadFilter(), eg = ac.createGain(); e1.type = 'sawtooth'; e2.type = 'triangle'; el.type = 'lowpass'; el.frequency.value = 190; eg.gain.value = 0; e1.connect(el); e2.connect(el); el.connect(eg).connect(out); e1.start(); e2.start();
    bed = { b, e1, e2, el, eg, road: hiss('lowpass', 420, 0.4), stones: hiss('bandpass', 1500, 0.6), rain: hiss('highpass', 2600, 0.3) };
  }
  if (ac.state !== 'closed') ac.resume().catch(() => {}); // it may be suspended, or on its way there, or 'interrupted', which is what iOS calls it after a phone call
}
export const again = () => { if (ac) wake(); }; // for when it isn't a tap that's brought you here: sound that's been allowed before comes back, and any that hasn't waits for a tap
const ease = (p, v, t = 0.12) => p.setTargetAtTime(v, ac.currentTime, t);
export function quiet() { if (bed) for (const g of [bed.eg, bed.road.g, bed.stones.g, bed.rain.g]) ease(g.gain, 0, 0.08); }
export function rest() { quiet(); clearTimeout(napT); napT = setTimeout(() => { if (ac?.state === 'running') ac.suspend().catch(() => {}); }, 1000); } // nobody's in the car: once it's quiet, nothing's left running
export function drive({ v, gravel, rain }) { // called a few times a second with the car's speed
  if (!ac || !on) return;
  const k = Math.min(1, v / 26), hz = 34 + k * 40; ease(bed.e1.frequency, hz); ease(bed.e2.frequency, hz * 1.5); ease(bed.el.frequency, 200 + k * 220); ease(bed.eg.gain, 0.045 + k * 0.03); ease(bed.road.g.gain, k * 0.09); ease(bed.stones.g.gain, gravel ? 0.03 + k * 0.17 : 0); ease(bed.rain.g.gain, rain ? 0.028 : 0);
}
function tone(f, vol, len, { type = 'sine', to = 0, at = 0, wob = 0 } = {}) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  if (wob) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 7; lg.gain.value = wob; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + len); }
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}
function puff(f, vol, len, { type = 'bandpass', q = 1, at = 0, to = 0, up = 0.03 } = {}) { // `up` is how long it takes to come up
  const t = ac.currentTime + at, s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = bed.b; s.loop = true; l.type = type; l.frequency.setValueAtTime(f, t); if (to) l.frequency.exponentialRampToValueAtTime(to, t + len); l.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(up, len / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(l).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + 0.02);
}
const say = fn => (...a) => { if (ac && on && ac.state === 'running') fn(...a); };
export const tick = say(hi => puff(hi ? 2600 : 1900, 0.16, 0.035, { q: 3 }));
export const thump = say(k => { for (const at of [0, 0.16]) { tone(92, 0.32 * k, 0.16, { to: 44, at }); puff(320, 0.3 * k, 0.1, { at }); puff(680, 0.85 * k, 0.09, { at, q: 1.4 }); tone(560, 0.1 * k, 0.07, { type: 'triangle', to: 380, at }); } }); // the knock is all a phone's speaker has of it
export const planks = say((secs = 0.9) => { for (let i = 0; i < Math.min(48, secs * 10); i++) { tone(120 + (i % 2) * 18, 0.1, 0.08, { to: 80, at: i * 0.1 }); puff(500, 0.08, 0.06, { at: i * 0.1 }); puff(i % 2 ? 820 : 700, 0.75, 0.07, { q: 2, at: i * 0.1 }); } });
export const honk = say(() => { for (const at of [0, 0.34]) for (const f of [349, 440]) tone(f, 0.075, at ? 0.5 : 0.22, { type: 'sawtooth', at }); });
export const paper = say(() => { puff(3200, 0.13, 0.2, { q: 0.6, to: 1500 }); puff(4300, 0.08, 0.13, { q: 0.8, at: 0.09 }); });
export const pencil = say((secs = 0.06) => puff(3800, 0.035, secs, { q: 1.4 }));
export const coin = say(() => { tone(2350, 0.05, 0.3); tone(3520, 0.03, 0.22, { at: 0.012 }); });
export const stamp = say(i => { tone(150, 0.32, 0.12, { to: 60 }); puff(900, 0.2, 0.07); tone([523, 659, 784][i] ?? 784, 0.07, 0.5, { type: 'triangle', at: 0.05 }); });
export const bang = say(k => { tone(74, 0.2 * k, 0.5, { to: 38 }); puff(210, 0.3 * k, 0.45); for (let i = 0; i < 6; i++) puff(3200, 0.02 * k, 0.03, { at: 0.35 + i * 0.06 + Math.random() * 0.05 }); }); // a firework, a field or two away
export const horn = say(() => { for (const [at, len] of [[0, 0.8], [1.05, 1.3]]) for (const f of [247, 311, 370, 466]) { tone(f, 0.03, len, { type: 'sawtooth', at }); tone(f * 2, 0.012, len, { type: 'triangle', at }); } }); // a train's, a way off: a chord, and not the one a car makes
export const ding = say(() => { tone(1180, 0.045, 0.35, { type: 'triangle' }); tone(1770, 0.02, 0.22); }); // the bell at the tracks
export const clack = say(() => { for (const at of [0, 0.09, 0.3, 0.39]) { puff(240, 0.22, 0.09, { at }); puff(900, 0.12, 0.05, { at, q: 1.4 }); } puff(150, 0.2, 0.55, { type: 'lowpass', up: 0.2 }); }); // and each car of it going over them
export const chime = say(() => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.075, 0.7, { type: 'triangle', at: i * 0.1 })));
export const door = say(() => { tone(110, 0.35, 0.14, { to: 50 }); puff(700, 0.25, 0.1); });
export const breath = say((who, k = 1) => { if (who === 'grandpa') { puff(340, 0.4 * k, 1, { q: 5, to: 230 }); puff(620, 0.14 * k, 0.8, { at: 1.15, to: 400 }); } else { puff(680, 0.09 * k, 0.9, { to: 460 }); puff(560, 0.065 * k, 0.9, { at: 1.1, to: 360 }); } });
export const scrub = say(stones => { if (stones) for (let i = 0; i < 8; i++) puff(1300 + Math.random() * 900, 0.2 - i * 0.015, 0.09, { q: 1.2, at: i * 0.065 + Math.random() * 0.02 }); else puff(900, 0.21, 0.5, { q: 1.6, to: 500, up: 0.12 }); }); // the tyres, turning round
export const pass = say(under => puff(under ? 420 : 700, under ? 0.34 : 0.23, 0.45, { q: 0.8, to: under ? 210 : 350, up: 0.15 })); // somebody going the other way
export const wipe = say(() => puff(1300, 0.16, 0.34, { q: 0.7, to: 620 }));
export const upset = say(who => {
  if (who === 'baby') for (const at of [0, 0.62]) { tone(430, 0.1, 0.52, { type: 'sawtooth', to: 360, wob: 26, at }); tone(860, 0.045, 0.5, { type: 'triangle', to: 700, wob: 40, at }); }
  else if (who === 'dog') for (const at of [0, 0.26]) { tone(310, 0.18, 0.13, { type: 'sawtooth', to: 130, at }); puff(800, 0.2, 0.1, { at }); }
  else if (who === 'cat') { tone(520, 0.09, 0.6, { type: 'sawtooth', to: 340, wob: 18 }); tone(1040, 0.03, 0.5, { to: 700 }); }
  else { tone(130, 0.14, 0.24, { type: 'sawtooth', to: 104 }); tone(118, 0.14, 0.3, { type: 'sawtooth', to: 92, at: 0.3 }); }
});
