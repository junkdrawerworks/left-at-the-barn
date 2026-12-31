// The map on real paper: one page with the note, the map and its key on it, to fold and draw on and put a penny on. It's the copy that's in your lap, so whatever's happened to that has happened to this.
import { drawPaper } from './map.js';
import { PAPER } from './paper.js';
import { key, towns } from './key.js';
import { framed } from './buzz.js';

// In inches: what goes on a sheet of Letter and on a sheet of A4, one being the wider and the other the taller, with a little to spare for a browser that keeps wider margins. And how many dots to a pixel, which makes it 288 to an inch.
const WIDE = 7.4, HIGH = 9.9, DOTS = 3;
const PRINT = 78; // pixels to a mile, as far as the size of the print goes: a town's name comes out about as big as this page's own words
// Inside somebody else's page a browser won't, and nor will one that's never heard of it.
export const can = () => typeof window.print === 'function' && !framed();

let page = null, laid = false, began = false;
// Puts the page together. `note` is what's on the note, a line to an element, and `went` is how they went, once they've been: what each line's called.
export function lay({ w, copy, labels, note, went }) {
  clear(); page = document.createElement('div'); page.id = 'paper'; page.lang = 'en'; const add = (tag, cls, ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; };
  const map = document.createElement('canvas'), top = add('div', 'top', ...note), ways = add('p', 'ways'), foot = add('div', 'keys', ...key(DOTS));
  went?.forEach((said, i) => { const s = add('span', ''); s.innerHTML = `<svg viewBox="0 0 26 10" aria-hidden="true"><path d="M1 5h24" stroke="${i ? '#ffdb45' : '#24539c'}" stroke-width="${i ? 9 : 3}"/></svg>`; s.append(said); ways.append(s); }); if (went) top.append(ways);
  page.append(top, map, foot, towns(w)); document.body.append(page); document.documentElement.classList.add('printing');
  // The note's as tall as what's on it, and the map has whatever's left. The page is the same width here as it'll be on paper, so it can be measured here.
  map.style.height = '0'; page.style.display = 'block'; const rest = HIGH * 96 - page.offsetHeight; page.style.display = '';
  const W = w.W + PAPER.l + PAPER.r, H = w.H + PAPER.t + PAPER.b, k = Math.min(WIDE * 96 / W, rest / H); map.style.width = `${W * k}px`; map.style.height = `${H * k}px`; map.width = Math.round(W * k * DOTS); map.height = Math.round(H * k * DOTS);
  const c = map.getContext('2d'); c.setTransform(k * DOTS, 0, 0, k * DOTS, PAPER.l * k * DOTS, PAPER.t * k * DOTS); drawPaper(c, w, copy, labels, PRINT);
}
export function clear() { page?.remove(); page = null; document.documentElement.classList.remove('printing'); }
// The browser's own Print goes by this as well as the button does: `what` is what to lay out, or null when there's no map to print, and then it's whatever's on the screen.
export function listen(what) { addEventListener('beforeprint', () => { began = true; if (!laid) { const it = what(); if (it) lay(it); else clear(); } }); }
// -> whether it's got as far as the browser's own page about printing. Some say they can, and then nothing happens.
export function print(it) {
  lay(it); laid = true; began = false; window.print(); return new Promise(done => setTimeout(() => { laid = false; done(began); }, 1000)); // it stays laid out, since a phone goes on looking at it for as long as its own page is up
}
