// A line for each trip in test/trips.txt: its address, and a fingerprint of everything that makes it that trip and not another. Chromium can run this as well as Node.
// They're the 24 in the glovebox, sixty days, and thirty random roads at each level: ten with short addresses, ten with longer ones and ten with twelve letters, like the ones the game makes now. Then the six drives home.
// After a change that's meant to give people different trips, this writes the file again:  node test/prints.mjs
import { MAPS, DAY_ONE, tripSpec, homeSpec, daySpec, randomSpec, buildTrip } from '../js/trips.js';
import { hash } from '../js/rng.js';

export const specs = () => [
  ...MAPS.flatMap(m => m.trips.map((_, i) => tripSpec(m.id, i))),
  ...Array.from({ length: 60 }, (_, i) => daySpec(new Date(Date.parse(DAY_ONE + 'T12:00:00Z') + i * 864e5).toISOString().slice(0, 10))),
  ...[0, 1, 2].flatMap(level => ['road', 'longroad', 'twelveroads'].flatMap(name => Array.from({ length: 10 }, (_, i) => randomSpec(name + i, level)))),
  ...MAPS.map(m => homeSpec(m.id)),
];
export const print = ({ id, w, setup, look, wear, signs, nod, sleeper, note, circle, copy, where }) =>
  `${id} ${hash(JSON.stringify([w.seed, w.go, setup.from, setup.first, setup.to, setup.start, setup.due, look, wear, signs, nod, sleeper, note, circle, copy.title, ...(where ? [where] : [])])).toString(16).padStart(8, '0')}`;

if (globalThis.process?.argv[1]?.endsWith('prints.mjs')) (await import('node:fs')).writeFileSync(new URL('trips.txt', import.meta.url), specs().map(s => print(buildTrip(s)) + '\n').join(''));
