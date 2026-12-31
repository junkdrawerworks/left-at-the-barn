// What you feel, on a phone that can do it: the tracks, a plank bridge, somebody honking and each stamp as it lands. Never a button you've pressed, since you know about that one.
// A phone's motor is only ever on or off, so a harder knock is a longer one.
import { kept } from './store.js';
// Three of them say they can and then nothing happens: a computer, Firefox on Android, which has it switched off, and anything inside a page from somewhere else.
export const framed = () => { try { return !top.location.href; } catch { return true; } };
export const can = () => !!navigator.vibrate && matchMedia('(pointer: coarse)').matches && !/Firefox/.test(navigator.userAgent) && !framed();
export const on = () => kept.buzz ?? !matchMedia('(prefers-reduced-motion: reduce)').matches; // till they've said, it goes by what they've told the phone about moving things
let busy = 0; // when the last one's over
function go(...ms) { if (!can() || !on()) return; busy = performance.now() + ms.reduce((a, b) => a + b); navigator.vibrate(ms); }
export function still() { if (performance.now() < busy) navigator.vibrate(0); busy = 0; }
export const tracks = ({ hit, pace, slowed }) => { if (pace === 'easy' && slowed) return; const ms = Math.round(16 + hit * 0.8); go(ms, 160 - ms, ms); }; // the front wheels and the back
export const planks = (secs = 0.9) => go(...Array.from({ length: Math.min(48, Math.max(1, Math.floor(secs * 10))) * 2 - 1 }, (_, i) => (i % 2 ? 88 : 12)));
export const honk = () => go(600);
export const stamp = () => go(30);
