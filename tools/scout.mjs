// Looks for good trips on one map:  node tools/scout.mjs SEED COLS ROWS [key=value ...]
// Prints the towns and what's at each junction, then trips worth taking, each with its calls, turns, minutes and seconds,
// and whether the quickest way would wake somebody. The ones in js/trips.js were picked from this by hand.
import { makeWorld } from '../js/world.js';
import { par } from '../js/trip.js';
import { placeName, leaving } from '../js/trips.js';
const [seed, cols, rows, ...rest] = process.argv.slice(2);
const spec = { seed, cols: +cols, rows: +rows, ...Object.fromEntries(rest.map(a => { const [k, v] = a.split('='); return [k, JSON.parse(v)]; })) };
const w = makeWorld(spec), out = [];
console.log(seed, 'go', w.go, '|', w.nodes.map(n => placeName(w, n.id) && `${n.id} ${placeName(w, n.id)}`).filter(Boolean).join(', '));
for (const a of w.nodes) for (const b of w.nodes) {
  if (a === b || !placeName(w, a.id) || !placeName(w, b.id)) continue;
  for (const arm of a.arms) {
    const s = { from: a.id, first: arm.edge, to: b.id }, p = par(w, s);
    if (p && new Set(p.path).size === p.path.length && p.calls > 1) out.push({ ...s, p, y: b.y - a.y });
  }
}
out.sort((a, b) => (b.p.shortcut ? 3 : 0) + b.p.turns + b.p.calls * 0.7 - ((a.p.shortcut ? 3 : 0) + a.p.turns + a.p.calls * 0.7));
const line = o => `{ from: ${o.from}, first: ${o.first}, to: ${o.to} }`.padEnd(34) + `calls ${o.p.calls} turns ${o.p.turns} ${o.p.minutes.toFixed(0)} min ${o.p.secs.toFixed(0)} s, low ${o.p.low.toFixed(0)}${o.p.shortcut ? `, SHORTCUT ${o.p.quick.minutes.toFixed(0)} min${o.p.quick.woke ? ' wakes them' : ' low ' + o.p.quick.low.toFixed(0)}` : ''} | ${leaving(w, o)} → ${placeName(w, o.to)}`;
for (const n of [2, 3, 4, 5, 6, 7]) { console.log(`-- ${n} calls`); const some = out.filter(o => o.p.calls === n); for (const o of some.slice(0, 7)) console.log(line(o)); }
