// What's kept on this device, and nowhere else: the stamps you've earned, the most minutes you've had to spare earning all three on a trip (`best`), the days you've
// driven, and your settings. By itself, under a name of its own, there's the drive you're in the middle of.
const KEY = 'left-at-the-barn.v1';
const blank = () => ({ done: {}, days: {}, best: {}, sound: true, relaxed: false, honked: false, last: null, drove: 0 });
// There's a `buzz` as well once they've switched it on or off. Till then it goes by the phone (see js/buzz.js). And there's `words`, for the road in words, once they've had that on.
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function read() {
  const s = blank();
  try {
    const was = JSON.parse(localStorage.getItem(KEY)); if (!isObj(was)) return s;
    for (const k of ['done', 'days']) if (isObj(was[k])) for (const [id, v] of Object.entries(was[k])) if (Number.isInteger(v) && v >= 0 && v < 8) s[k][id] = v;
    if (isObj(was.best)) for (const [id, v] of Object.entries(was.best)) if (Number.isInteger(v) && v >= 0 && v < 1440) s.best[id] = v;
    for (const k of ['sound', 'relaxed', 'honked', 'buzz', 'words']) if (typeof was[k] === 'boolean') s[k] = was[k];
    if (typeof was.last === 'string') s.last = was.last;
    if (Number.isInteger(was.drove) && was.drove > 0) s.drove = was.drove;
  } catch { /* nothing kept, or not allowed to look */ }
  return s;
}
export const kept = read();
function merge({ done = {}, days = {}, best = {}, drove = 0 }) { // the stamps from both, so nothing earned is ever lost
  for (const [to, from] of [[kept.done, done], [kept.days, days]]) for (const id in from) to[id] = (to[id] ?? 0) | from[id];
  for (const id in best) kept.best[id] = Math.max(kept.best[id] ?? 0, best[id]);
  kept.drove = Math.max(kept.drove, drove);
}
export const takeIn = () => merge(read()); // whatever another tab has earned since
let held = true;
export const keeping = () => held; // false when the last write didn't take: it's full, or not allowed
export function keep({ done, days, best, drove, ...rest }) {
  takeIn(); merge({ done, days, best, drove }); Object.assign(kept, rest);
  try { localStorage.setItem(KEY, JSON.stringify(kept)); held = true; } catch { held = false; }
}

// The drive that's going on, so that loading the page again doesn't lose it. There's only ever the one, the last there was, and it goes when it's over. What's in it is for js/car.js to say, and
// to make sense of. It's nothing to do with the stamps: without it, or if it can't be read, a trip opens at the note.
export const DRIVE = 'left-at-the-barn.drive';
const put = (name, d) => { try { localStorage.setItem(name, JSON.stringify(d)); } catch { /* there's no room, or it's not allowed */ } };
const get = (name, id) => { try { const d = JSON.parse(localStorage.getItem(name)); return isObj(d) && d.id === id ? d : null; } catch { return null; } }, drop = (name, id) => { if (get(name, id)) try { localStorage.removeItem(name); } catch { /* it wasn't kept, then */ } };
export const keepDrive = d => put(DRIVE, d);
export const keptDrive = id => get(DRIVE, id);
export const dropDrive = id => drop(DRIVE, id);
// With two in the car, whoever has the map has it by itself, from a link. What they've drawn on it is kept the same way, under a name of its own, till they go to the glovebox.
export const MAP = 'left-at-the-barn.map';
export const keepMap = d => put(MAP, d);
export const keptMap = id => get(MAP, id);
export const dropMap = id => drop(MAP, id);
// And whoever has the road is in the car without one, on this trip, for as long as the page is open, however often it's loaded.
const LENT = 'left-at-the-barn.lent';
export const lentOn = () => { try { return sessionStorage.getItem(LENT); } catch { return null; } };
export const lendOn = id => { try { if (id) sessionStorage.setItem(LENT, id); else sessionStorage.removeItem(LENT); } catch { /* then it's till the page is loaded again */ } };

// The three stamps, as bits: got there on time, never woke anybody, never went wrong.
export const STAMPS = [
  { key: 'time', name: 'On time', color: '#24539c', d: 'M12 7.2V12l3.2 2.2' },
  { key: 'nap', name: 'Nobody woke', color: '#7a4b8c', d: 'M7.4 8.6h4.4l-4.4 5.6h4.4M13.6 11.6h3l-3 4h3' },
  { key: 'way', name: 'Never lost', color: '#c8341f', d: 'M12 17V7.4M8.2 11L12 7.2 15.8 11' },
];
export const bits = stamps => STAMPS.reduce((n, s, i) => n | (stamps[s.key] ? 1 << i : 0), 0);
export const count = mask => STAMPS.filter((_, i) => mask >> i & 1).length;
export const stamp = (i, has, at) => `<svg class="st${has ? ' has' : ''}" viewBox="0 0 24 24" aria-hidden="true" style="--k:${STAMPS[i].color}"><circle class="bg" cx="12" cy="12" r="10.6"/><path class="ic" d="${STAMPS[i].d}"/></svg>`;
export const row = mask => `<span class="got" role="img" aria-label="${mask ? STAMPS.filter((_, i) => mask >> i & 1).map(s => s.name).join(', ') : 'No stamps yet'}">${STAMPS.map((_, i) => `<i>${stamp(i, mask >> i & 1)}</i>`).join('')}</span>`;
