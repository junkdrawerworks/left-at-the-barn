// The key to the map: what everything printed on it is, and the index of its towns. It's in the car, down by the pencil, and along the foot of the map when it's printed for real.
import { KINDS } from './world.js';
import { drawIcon } from './icons.js';
import { PRINT } from './map.js';
import { square } from './paper.js';

const W = 40, H = 34, u = 1.35, el = (tag, text) => { const e = document.createElement(tag); if (text) e.textContent = text; return e; };
// A picture and what it's of, for each thing there can be, `sharp` dots to a pixel.
export function key(sharp) {
  const all = [], cell = (name, draw) => { const d = el('div'), c = el('canvas'); c.width = W * sharp; c.height = H * sharp; const x = c.getContext('2d'); x.scale(sharp, sharp); x.lineJoin = x.lineCap = 'round'; PRINT.land(x, W, H); draw(x); d.append(c, el('span', name[0].toUpperCase() + name.slice(1))); all.push(d); };
  const across = Array.from({ length: 13 }, (_, i) => [-3 + i * 46 / 12, 21 - Math.sin(i / 12 * 2.6) * 9]), up = [[14, 37], [26, -3]], round = (r, wide = 1) => Array.from({ length: 9 }, (_, i) => [20 + Math.cos(i * 0.698) * r * wide * (i % 3 ? 1 : 0.84), 17 + Math.sin(i * 0.698) * r]);
  cell('Highway', x => PRINT.hwy(x, [across], u)); cell('County road', x => PRINT.road(x, [across], u)); cell('Gravel road', x => PRINT.gravel(x, [across], u)); cell('Railroad', x => PRINT.rail(x, across, u));
  for (const covered of [false, true]) cell(covered ? 'Covered bridge' : 'Bridge', x => { PRINT.river(x, [[-3, 17], [43, 17]], u); PRINT.road(x, [up], u); PRINT.bridge(x, 20, 17, 16.7, covered, u); });
  cell('River', x => PRINT.river(x, across, u)); cell('Lake', x => PRINT.lake(x, round(11, 1.3), u));
  cell('Town', x => { PRINT.road(x, [across], u); PRINT.town(x, 20, 12.2, 2, u); }); cell('Big town', x => { PRINT.road(x, [across], u); PRINT.town(x, 20, 12.2, 3, u); });
  cell('Woods', x => PRINT.woods(x, round(13, 1.25))); cell('Mountains', x => { for (const [a, b, s] of [[14, 12, 8], [28, 13, 7], [20, 24, 8]]) PRINT.hill(x, a, b, s, u); });
  for (const [k, v] of Object.entries(KINDS)) cell(v.name, x => drawIcon(x, k, 20, 17, 27));
  return all;
}
// The index, the way it's printed on the back of a road map. It's off the press and not off this copy, so a town that's under the coffee is still in it.
export function towns(w) {
  const t = el('dl'); t.className = 'towns';
  for (const n of w.nodes.filter(n => n.town).sort((a, b) => a.town.name.localeCompare(b.town.name, 'en'))) { const d = el('div'); d.append(el('dt', n.town.name), el('dd', square(w, n))); t.append(d); }
  return t;
}
