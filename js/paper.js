// What the paper says, and what can still be read on it. On Good luck the place you're going isn't circled. The note says how to find it, the way a friend would:
// "where the road from Ember comes in and there's a church on the corner". Only what's printed goes into that, there or not, and only what hasn't been torn off, rubbed
// away or drowned in coffee. It has to fit one place and no other, however loosely it's read. If nothing does, the place is circled as usual.
import { KINDS, along, other } from './world.js';

export const PAPER = { l: 0.42, r: 0.42, t: 0.42, b: 1.05 }; // the border round the county, in miles; the title sits in the bottom one
export const folds = w => ({ x: [1 / 3, 2 / 3].map(t => (w.W + PAPER.l + PAPER.r) * t - PAPER.l), y: [(w.H + PAPER.t + PAPER.b) / 2 - PAPER.t] }); // two up the sheet, and one across
// Which square of the map a place is in, by the letters and numbers js/map.js prints round the edge: B5.
export const square = (w, { x, y }) => String.fromCharCode(65 + Math.floor(x / w.W * w.cols)) + (Math.floor(y / w.H * w.rows) + 1);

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

// ---- An old map, once you're there ----
// What had changed since it was printed, as far as they saw for themselves: `track` is where they went, a point at a time. The other trips on the same map have
// changes of their own to come across, so the ones they didn't go by aren't given away. It's null if there weren't any.
export function sinceThen(w, track) {
  const off = (x, y) => Math.min(...track.map((p, i) => { const [a, b] = i ? track[i - 1] : p, dx = p[0] - a, dy = p[1] - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a - dx * t, y - b - dy * t); }));
  const far = (n, [x, y]) => Math.hypot(w.nodes[n].x - x, w.nodes[n].y - y), came = n => { const i = track.findIndex(p => far(n, p) > 0.3); return i >= 0 && track.slice(i).some(p => far(n, p) < 0.2); }; // up to it, and not only away from it
  const by = m => (m.node !== undefined ? came(m.node) : (p => off(p.x, p.y) < 0.06)(along(w.edges[m.edge], m.s))), real = n => w.nodes[n].arms.length !== 2, shut = [], done = new Set();
  for (const e of w.edges) if (e.closed && !done.has(e)) { // shut all the way from one junction to the next is one road shut, however many bends there are in it
    const run = [e]; done.add(e); let seen = false; for (const end of ['a', 'b']) for (let on = e, n = e[end]; ; n = other(on, n)) { if (real(n)) { seen ||= came(n); break; } on = w.edges[w.nodes[n].arms.find(a => a.edge !== on.id).edge]; if (done.has(on)) break; done.add(on); run[end === 'a' ? 'unshift' : 'push'](on); }
    if (!seen) continue; let left = run.reduce((t, e) => t + e.len, 0) / 2, k = 0; while (left > run[k].len) left -= run[k++].len; const p = along(run[k], left); shut.push([p.x, p.y]); // it's crossed out halfway along
  }
  const road = w.edges.find(e => e.unmapped && [e.a, e.b].some(came)), gone = w.marks.filter(m => m.gone && by(m)), fresh = w.marks.filter(m => m.fresh && by(m));
  return shut.length || road || gone.length || fresh.length ? { shut, built: road?.pts ?? null, gone, fresh } : null;
}
// And in words, for the card. If there's more than one of something on the map, it's one of them that's gone. Two lines is all there's room for, so if it won't go in that it's how many, and which they are is on the map.
export function inWords(w, { shut, built, gone, fresh }) {
  const many = kind => (/y$/.test(KINDS[kind].name) ? KINDS[kind].name.slice(0, -1) + 'ies' : KINDS[kind].name + (/ch$/.test(KINDS[kind].name) ? 'es' : 's')), list = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]);
  const names = (l, one) => [...new Set(l.map(m => m.kind))].map(k => { const n = l.filter(m => m.kind === k).length; return n > 1 ? `${NUMBER[n]} ${many(k)}` : one(k); }), lost = names(gone, k => (w.marks.filter(m => m.kind === k && !m.fresh).length > 1 ? a(k) : KINDS[k].the)), found = names(fresh, a);
  const roads = [...(shut.length ? [`${NUMBER[shut.length]} road${shut.length > 1 ? 's' : ''} shut`] : []), ...(built ? [shut.length ? 'one built' : 'one road built'] : [])], say = (...parts) => `Since 1958: ${roads.length === 2 && !parts.length ? roads.join(' and ') : roads.length + parts.length > 1 ? `${[...roads, ...parts].slice(0, -1).join(', ')}, and ${[...roads, ...parts].at(-1)}` : [...roads, ...parts][0]}.`;
  const full = say(...(lost.length ? [`${list(lost)}${gone.length > 1 ? ' are' : '’s'} gone`] : []), ...(found.length ? [`there’s ${list(found)}`] : [])); if (full.length <= 88) return full;
  const some = (l, what) => `${NUMBER[l.length]} ${what}landmark${l.length > 1 ? 's' : ''}`; return say(...(gone.length ? [some(gone, '') + ' gone', ...(fresh.length ? [`${NUMBER[fresh.length]} new`] : [])] : [some(fresh, 'new ')]));
}
