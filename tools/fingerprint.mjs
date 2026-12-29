// Sets FILES in sw.js to match the files it keeps, after changing any of them:  node tools/fingerprint.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const at = f => new URL('../' + (f.endsWith('/') ? f + 'index.html' : f), import.meta.url), sw = readFileSync(at('sw.js'), 'utf8'), all = createHash('sha1');
for (const [, f] of sw.match(/SHELL = \[([^\]]*)\]/)[1].matchAll(/'([^']*)'/g)) all.update(createHash('sha1').update(readFileSync(at(f))).digest());
const files = all.digest('hex').slice(0, 8);
writeFileSync(at('sw.js'), sw.replace(/const FILES = '[0-9a-f]*'/, `const FILES = '${files}'`));
console.log('FILES is', files);
