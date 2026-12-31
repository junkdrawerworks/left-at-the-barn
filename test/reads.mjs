// Somebody who's never seen js/paper.js, reading what the note says off the map: every place on it that could be meant. It's for the tests.
import { KINDS } from '../js/world.js';

export function reads(w, text) {
  const kind = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [v.name, k])), far = (e, n) => (e.a === n ? e.b : e.a), printed = w.edges.filter(e => !e.unmapped), out = n => printed.filter(e => e.a === n || e.b === n), marks = w.marks.filter(m => !m.fresh);
  const along = (e, n) => { const run = [e]; for (let at = far(e, n); !w.nodes[at].town && out(at).length === 2 && at !== n;) { e = out(at).find(x => x !== e); run.push(e); at = far(e, at); } return { run, end: run.reduce((n, e) => far(e, n), n) }; };
  const town = name => w.nodes.find(n => n.town?.name === name)?.id, comes = (n, name) => n !== town(name) && out(n).some(e => along(e, n).end === town(name)), nums = (n, r) => out(n).filter(e => e.routes.includes(+r)).length, COUNT = { one: 1, two: 2, three: 3, four: 4 };
  const some = (n, f) => out(n).some(e => along(e, n).run.some(f));
  const RULES = [
    [/^the road from (.+) meets the road from (.+)$/, (n, a, b) => comes(n, a) && comes(n, b)], [/^the road from (.+) comes in$/, (n, a) => comes(n, a)],
    [/^Route (\d+) goes through$/, (n, r) => nums(n, r) === 2], [/^Route (\d+) runs out$/, (n, r) => nums(n, r) === 1], [/^Route (\d+) meets Route (\d+)$/, (n, a, b) => nums(n, a) && nums(n, b)],
    [/^there’s an? (.+) on the corner$/, (n, k) => marks.some(m => m.node === n && m.kind === kind[k])], [/^(three|four) roads meet$/, (n, c) => out(n).length === COUNT[c]],
    [/^one of (?:the roads|them) goes over the tracks$/, n => some(n, e => e.crossings.some(c => c.kind === 'rail'))], [/^one of (?:the roads|them) goes over the river$/, n => some(n, e => e.crossings.some(c => c.kind === 'river'))], [/^one of (?:the roads|them) goes over the covered bridge$/, n => some(n, e => e.crossings.some(c => c.covered))],
    [/^one of (?:the roads|them) goes past an? (.+)$/, (n, k) => some(n, e => marks.some(m => m.edge === e.id && m.kind === kind[k]))], [/^(one|two|three) of (?:the roads|them) (?:is|are) gravel$/, (n, c) => out(n).filter(e => e.cls === 'gravel').length === COUNT[c]], [/^(?:every road’s|they’re all) gravel$/, n => out(n).every(e => e.cls === 'gravel')],
  ];
  const [, only, said] = text.match(/^(the town )?where (.+)$/), parts = said.replace(/^the roads from (.+), (.+) and (.+) meet$/, 'the road from $1 comes in, the road from $2 comes in and the road from $3 comes in').split(/, | and /), tests = parts.map(p => { for (const [re, f] of RULES) { const m = p.match(re); if (m) return n => f(n, ...m.slice(1)); } throw new Error('what’s that mean: ' + p); });
  return { parts, places: w.nodes.filter(n => (!only || n.town) && tests.every(t => t(n.id))).map(n => n.id) };
}
