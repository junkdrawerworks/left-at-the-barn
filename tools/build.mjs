// The whole game as one HTML file, for places that take a single page:  node tools/build.mjs  →  dist/left-at-the-barn.html
// dist/artifact.html is the same with a description for the place it's published. The site itself doesn't need this.
// With a folder after it, the files go there instead (test/single.test.mjs does that).
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const read = (f, how = 'utf8') => readFileSync(new URL('../' + f, import.meta.url), how);
const done = new Map(), order = [];
function add(name) { // each module becomes a function that returns what it exported
  if (done.has(name)) return;
  done.set(name, true);
  let src = read('js/' + name + '.js');
  const names = [];
  src = src.replace(/^import \* as (\w+) from '\.\/([\w-]+)\.js';$/gm, (_, as, from) => { add(from); return `const ${as} = MODULES[${JSON.stringify(from)}];`; })
    .replace(/^import (\{[^}]+\}) from '\.\/([\w-]+)\.js';$/gm, (_, what, from) => { add(from); return `const ${what} = MODULES[${JSON.stringify(from)}];`; })
    .replace(/^export (const|function|class|async function) (\w+)/gm, (_, kind, n) => { names.push(n); return `${kind} ${n}`; })
    // `export const A = 1, B = 2;` on one line
    .replace(/^(const \w+ = [\w./ ]+, )(\w+)( = [\w./ ]+;)/gm, (all, a, n, z) => { names.push(n); return all; })
    // `export { A, B };` on the last line
    .replace(/^export (\{[^}]+\});$/gm, (_, what) => { names.push(...what.match(/\w+/g)); return ''; });
  if (/^(import|export) /m.test(src)) throw new Error('missed an import or export in ' + name + ': ' + src.match(/^(import|export) .*/m)[0]);
  order.push(`MODULES[${JSON.stringify(name)}] = (() => {\n${src}\nreturn { ${[...new Set(names)].join(', ')} };\n})();`);
}
add('app');
const pictures = Object.fromEntries(readdirSync(new URL('../covers', import.meta.url)).map(f => [f.replace('.webp', ''), `data:image/webp;base64,${read('covers/' + f, 'base64')}`]));
if (!order.at(-1).includes('const COPY = false;')) throw new Error('missed what says it’s a copy');
const js = `const MODULES = {}, PICTURES = ${JSON.stringify(pictures)};\n${order.join('\n')}`.replace('const COPY = false;', 'const COPY = true;').replace('url(covers/${m.id}.webp)', 'url(${PICTURES[m.id]})').replace(/<\/script/g, '<\\/script');
if (js.includes('url(covers/')) throw new Error('missed a picture');
const css = read('css/app.css').replace(/url\(\.\.\/(fonts\/[\w-]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${read(f, 'base64')})`);
const html = read('index.html');
const body = html.match(/<body>([\s\S]*)<\/body>/)[1].replace(/ *<script type="module" src="js\/app\.js"><\/script>\n/, '');
const inside = `<style>\n${css}\n</style>\n${body}<script type="module">\n${js}\n</script>\n`;
const out = process.argv[2] ?? fileURLToPath(new URL('../dist', import.meta.url)); mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'artifact.html'), `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<title>Left at the Barn</title>\n<meta name="claude:search" content="Left at the Barn is a map-reading game. You sit in the passenger seat with a folded paper road map and no blue dot, watch for barns, silos and water towers through the windshield, and tell the driver left, straight or right at every junction, without waking whoever is asleep in the back. There are six road maps, a trip a day and endless back roads. A cosy navigation puzzle with an illustrated 1970s road-map look.">\n</head>\n<body>\n${inside}</body>\n</html>\n`);
writeFileSync(join(out, 'left-at-the-barn.html'), `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<title>Left at the Barn</title>\n</head>\n<body>\n${inside}</body>\n</html>\n`);
console.log('built', Math.round(inside.length / 1024), 'KB');
