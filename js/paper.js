// What the paper says, and what can still be read on it. On Good luck the place you're going isn't circled. The note says how to find it, the way a friend would:
// "where the road from Ember comes in and there's a church on the corner". Only what's printed goes into that, there or not, and only what hasn't been torn off, rubbed
// away or drowned in coffee. It has to fit one place and no other, however loosely it's read. If nothing does, the place is circled as usual.
import { KINDS, other } from './world.js';

export const PAPER = { l: 0.42, r: 0.42, t: 0.42, b: 1.05 }; // the border round the county, in miles; the title sits in the bottom one
export const folds = w => ({ x: [1 / 3, 2 / 3].map(t => (w.W + PAPER.l + PAPER.r) * t - PAPER.l), y: [(w.H + PAPER.t + PAPER.b) / 2 - PAPER.t] }); // two up the sheet, and one across

// Every junction on the paper, with what there is to say about it. Two roads that meet at a bend are one road, so each road out goes on till it meets another or comes to a town.
function read(w) {
  const arms = n => n.arms.filter(a => !w.edges[a.edge].unmapped).map(a => w.edges[a.edge]), marks = w.marks.filter(m => !m.fresh), corner = id => marks.filter(m => m.node === id);
  return w.nodes.map(n => ({ n, corner: corner(n.id), close: marks.filter(m => Math.abs(m.x - n.x) < 0.7 && Math.abs(m.y - n.y) < 0.7), roads: arms(n).map(first => {
    const run = [first]; let e = first, at = w.nodes[other(e, n.id)];
    while (!at.town && arms(at).length === 2 && at !== n) { e = arms(at).find(x => x !== e); run.push(e); at = w.nodes[other(e, at.id)]; }
    return { first, last: e, end: at, crossings: run.flatMap(e => e.crossings), marks: marks.filter(m => run.some(e => e.id === m.edge)) };
  }) }));
}
const a = kind => `${/^[aeiou]/.test(KINDS[kind].name) ? 'an' : 'a'} ${KINDS[kind].name}`, NUMBER = ['', 'one', 'two', 'three', 'four'];

export function facts(w, id, all = read(w)) {
  const { n, corner, roads } = all[id], out = [], has = (p, num) => p.roads.filter(r => r.first.routes.includes(num)).length, add = (kind, say, fits, at = [], nums = []) => out.push({ kind, say, fits, at, nums });
  // The road from a town is the one straight from it. Somebody could think it's still that road further on, if it has the same number.
  const from = (p, t) => p.roads.some(r => r.end === t || (r.last.routes.length && r.end !== p.n && !r.end.town && all[r.end.id].roads.some(s => s.end === t && s.first !== r.last && s.first.routes.some(k => r.last.routes.includes(k)))));
  for (const t of new Set(roads.map(r => r.end).filter(t => t.town && t !== n))) add('town', t.town.name, p => p.n !== t && from(p, t), [[t.x, t.y, 'name']]);
  const nums = [...new Set(roads.flatMap(r => r.first.routes))];
  for (const num of nums) {
    if (has(all[id], num) === 2) add('route', `Route ${num} goes through`, p => has(p, num) > 0, [], [num]);
    else if (roads.every(r => !r.first.routes.includes(num) || r.first.routes.length === 1)) add('route', `Route ${num} runs out`, p => has(p, num) === 1, [], [num]);
  }
  for (const [i, x] of nums.entries()) for (const y of nums.slice(i + 1)) if (roads.some(r => r.first.routes.includes(x) && !r.first.routes.includes(y)) && roads.some(r => r.first.routes.includes(y) && !r.first.routes.includes(x))) add('meet', `Route ${Math.min(x, y)} meets Route ${Math.max(x, y)}`, p => has(p, x) && has(p, y), [], [x, y]);
  for (const m of corner) add('corner', `there’s ${a(m.kind)} on the corner`, p => p.close.some(k => k.kind === m.kind), [[m.mx, m.my]]);
  for (const r of roads) {
    for (const c of r.crossings) if (c.kind === 'rail') add('one', 'one of the roads goes over the tracks', p => p.roads.some(r => r.crossings.some(c => c.kind === 'rail')), [[c.x, c.y]]);
      else add('one', `one of the roads goes over ${c.covered ? 'the covered bridge' : 'the river'}`, p => p.roads.some(r => r.crossings.some(x => x.kind === 'river' && (!c.covered || x.covered))), [[c.x, c.y]]);
    for (const m of r.marks) add('one', `one of the roads goes past ${a(m.kind)}`, p => p.close.some(k => k.kind === m.kind) || p.roads.some(r => r.marks.some(k => k.kind === m.kind) || all[r.end.id].corner.some(k => k.kind === m.kind)), [[m.mx, m.my]]);
  }
  const rough = p => p.roads.filter(r => r.first.cls === 'gravel').length, g = rough(all[id]); if (g) add('one', g === 1 ? 'one of the roads is gravel' : g === roads.length ? 'every road’s gravel' : `${NUMBER[g]} of the roads are gravel`, p => rough(p) >= g || (g === roads.length && rough(p) === p.roads.length));
  if (roads.length > 2) add('shape', `${NUMBER[roads.length]} roads meet`, p => p.roads.length === roads.length);
  return out;
}

// Can what's printed there still be made out? A name's written beside its town, wherever there's room, so it needs more space round it than a picture does.
export function legible(w, wear, x, y, name) {
  const { x: up, y: across } = folds(w), { spot } = wear ?? {};
  if (spot && Math.sqrt((x - spot.x) ** 2 + (y - spot.y) ** 2) < spot.r + (name ? 1 : 0.35)) return false;
  return !wear?.worn || (across.every(f => Math.abs(y - f) > (name ? 0.95 : 0.4)) && (name || up.every(f => Math.abs(x - f) > 0.4))); // a fold up the sheet only takes a letter or two out of a name
}

const ORDER = ['town', 'route', 'meet', 'corner', 'shape', 'one'], COST = { town: 0, meet: 0.2, route: 0.3, one: 0.4, corner: 0.8, shape: 0.1 };
// How to find it, in as few words as will do, or null if there aren't any. `from` is where they start, which is on the note already.
export function describe(w, to, r, wear, from) {
  const all = read(w), here = all[to], places = here.n.town ? all.filter(p => p.n.town) : all, start = w.nodes[from]?.town?.name;
  const known = new Set(), can = facts(w, to, all).filter(f => f.at.every(([x, y, name]) => legible(w, wear, x, y, name)) && !(f.kind === 'town' && f.say === start) && !known.has(f.say) && known.add(f.say)).map(f => ({ ...f, fit: places.filter(f.fits) }));
  const only = set => places.filter(p => set.every(f => f.fit.includes(p))).length === 1, sets = can.map(f => [f]), goes = (set, f) => !set.some(o => (o.kind === 'one' && f.kind === 'one') || o.nums.some(n => f.nums.includes(n))) && !set.some((_, i) => only([...set.filter((_, j) => j !== i), f]));
  let best = null;
  for (const set of sets) { // the ones that do it by themselves, then two together, then three, and never one with something in it that isn't needed
    if (only(set)) {
      const start = Math.min(...set.map(f => f.fit.length)), bad = [0, 0.9, 0, 1.4][set.length] + set.reduce((t, f) => t + COST[f.kind], 0) + Math.max(0, start - 3) * 0.5 + r() * 0.8; // it ought to have something in it to start looking from
      if (!best || bad < best.bad) best = { bad, set }; continue;
    }
    if (set.length < 3) for (const f of can.slice(can.indexOf(set.at(-1)) + 1)) if (goes(set, f)) sets.push([...set, f]);
  }
  if (!best) return null;
  const said = best.set.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)), towns = said.filter(f => f.kind === 'town').map(f => f.say), counted = said.some(f => f.kind === 'shape');
  const parts = [...(towns.length ? [towns.length > 2 ? `the roads from ${towns[0]}, ${towns[1]} and ${towns[2]} meet` : `the road from ${towns.join(' meets the road from ')}${towns.length > 1 ? '' : ' comes in'}`] : []), ...said.filter(f => f.kind !== 'town').map(f => (!counted ? f.say : f.say.replace('of the roads', 'of them').replace('every road’s', 'they’re all')))];
  return `${here.n.town ? 'the town ' : ''}where ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]}`;
}
