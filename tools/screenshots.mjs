// Renders the README screenshots (docs/*.png) and the link preview (og.png):  node tools/screenshots.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { serve, playwright } from './serve.mjs';
// With upng-js (npm install) the pictures are saved in 256 colours, about a third of the size.
let UPNG = null; try { UPNG = createRequire(import.meta.url)('upng-js'); } catch { console.log('no upng-js: saving the pictures full size'); }
const at = f => new URL('../' + f, import.meta.url), site = await serve(), browser = await playwright.chromium.launch();
async function save(page, name) { let png = await page.screenshot({ animations: 'disabled' }); if (UPNG) { const img = UPNG.decode(png); png = Buffer.from(UPNG.encode([UPNG.toRGBA8(img)[0]], img.width, img.height, 256)); } await writeFile(at(name), png); }
await mkdir(at('docs'), { recursive: true });
// The same pictures every time, so a new one means something's changed: the clock's stopped, the dice are loaded, and nothing's halfway through moving.
const still = async page => { await page.clock.install({ time: new Date('2027-01-05T10:00:00') }); await page.clock.pauseAt(new Date('2027-01-05T10:00:01')); await page.addInitScript(() => { let s = 1; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; }); };
async function open(id, viewport = { width: 390, height: 760 }, scale = 2, kept = {}) {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: scale, hasTouch: true, serviceWorkers: 'block' })).newPage(); await still(page);
  await page.addInitScript(s => localStorage.setItem('left-at-the-barn.v1', JSON.stringify(s)), { drove: 3, sound: false, ...kept });
  await page.goto(site.base + (id ? '#' + id : '')); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(250); return page;
}
// Down the road with every call made right, until `far` metres short of the junction after `turns` of them.
const drive = (page, turns, far, extra) => page.evaluate(([turns, far, extra]) => {
  document.activeElement?.blur(); const { car } = barn, I = car.inside, t = I.trip, path = I.built.par.path; I.stop(); let n = 0;
  for (let k = 0; k < 9000 && I.phase === 'drive'; k++) { if (t.ready && !t.call && t.node !== t.to && n < turns) { const o = t.ways(); const w = Object.keys(o).find(x => o[x] === path[path.indexOf(t.e.id) + 1]); if (w && t.left < 60) car.call(w); } const was = t.e.id, big = t.ready; car.tick(1 / 30); if (t.e.id !== was && big) n++; if (n === turns && t.left < far && t.ready) break; }
  if (extra?.penny) { const p = t.spot(0); I.map.copy.penny = [p[0] + 0.1, p[1] + 0.1]; } I.map.draw(); I.draw(); I.dials();
}, [turns, far, extra]).then(() => page.waitForTimeout(400));
const setOff = page => page.evaluate(() => barn.car.setOff()); // with the clock stopped, a tap would always be too soon after the buttons changed
if (!process.argv[2] || process.argv[2] === 'docs') {
  { const page = await open('barlow-2'); await setOff(page); await drive(page, 1, 58); await save(page, 'docs/phone-junction.png'); await page.context().close(); }
  { const page = await open('vesper-2'); await setOff(page); await drive(page, 1, 70); await save(page, 'docs/phone-night.png'); await page.context().close(); }
  { const page = await open('', undefined, 2, { last: 'lakes-1', done: { 'barlow-1': 7, 'barlow-2': 7, 'barlow-3': 7, 'barlow-4': 7, 'lakes-1': 3 }, best: { 'barlow-1': 11, 'barlow-2': 8, 'barlow-4': 14 } }); await page.evaluate(() => scrollTo(0, document.querySelector('h2').offsetTop - 14)); await page.waitForTimeout(150); await save(page, 'docs/phone-glovebox.png'); await page.context().close(); }
}
// The link preview: the view out of the windshield, the name on a road sign, and a corner of the map.
{
  const page = await open('barlow-1', { width: 1200, height: 900 }, 1);
  const [view, map] = await page.evaluate(async () => {
    const { Scene } = await import('./js/scene.js'), { PaperMap } = await import('./js/map.js'), { MAPS, tripSpec, buildTrip } = await import('./js/trips.js'), { M } = await import('./js/trip.js'), { bearing } = await import('./js/world.js');
    const b = buildTrip(tripSpec('barlow', 0)), w = b.w, k = w.marks.find(m => m.kind === 'barn' && m.node === 14) ?? w.marks.find(m => m.kind === 'barn'); w.signs = 0; let best = null;
    for (const e of w.edges) for (let i = 2; i < e.pts.length - 2; i++) for (const s of [1, -1]) { const [x, y] = e.pts[i], d = Math.hypot(k.x - x, k.y - y) * M; if (d < 66 || d > 88) continue; const h = bearing((e.pts[i + 1][0] - e.pts[i - 1][0]) * s, (e.pts[i + 1][1] - e.pts[i - 1][1]) * s), off = ((bearing(k.x - x, k.y - y) - h + 540) % 360) - 180, want = Math.abs(off + 19); if (!best || want < best.want) best = { x, y, h, off, want }; }
    const cv = document.createElement('canvas'), s = new Scene(cv), a = best.h * Math.PI / 180; s.show(w, 'clear'); s.resize(1200, 630, 1); s.render({ x: best.x * M + Math.cos(a) * 1.7, y: best.y * M + Math.sin(a) * 1.7, h: best.h + best.off + 19 }, { t: 2, clock: 1000, shake: 0, cars: [], horizon: 0.63 });
    const holder = document.createElement('canvas'); holder.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:880px'; document.body.append(holder); const pm = new PaperMap(holder); pm.resize(); pm.show(w, { ...b.copy }); pm.draw(); return [cv.toDataURL(), holder.toDataURL()];
  });
  const font = `data:font/woff2;base64,${(await readFile(at('fonts/overpass.woff2'))).toString('base64')}`;
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(`<style>@font-face { font-family: Overpass; src: url(${font}); font-weight: 400 900; }
    body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: url(${view}); font-family: Overpass; color: #fff8e2; }
    .sign { position: absolute; left: 56px; top: 44px; display: flex; align-items: center; gap: 24px; padding: 30px 44px 20px 32px; border-radius: 26px; background: #24664f; box-shadow: inset 0 0 0 8px #24664f, inset 0 0 0 14px #fff8e2, 0 14px 40px rgba(20, 30, 20, .4); font-weight: 800; font-size: 92px; line-height: .98; letter-spacing: -.012em; }
    .sign svg { height: 172px; margin-top: -12px; } .map { position: absolute; width: 900px; left: 590px; top: 228px; transform: rotate(-9deg); }
    p { position: absolute; left: 60px; bottom: 34px; margin: 0; width: 520px; padding: 13px 20px 7px; border-radius: 12px; background: rgba(30, 27, 25, .86); font-weight: 600; font-size: 28px; line-height: 1.26; text-wrap: balance; }
  </style><img class="map" src="${map}"><div class="sign"><svg viewBox="0 0 48 60"><path d="M38 58V30a11 11 0 0 0-11-11H17" fill="none" stroke="currentColor" stroke-width="8.5"/><path d="M20 4v30L2 19z" fill="currentColor"/></svg><span>Left at<br>the Barn</span></div><p>You’ve got the paper map, there’s no blue dot, and somebody’s asleep in the back.</p>`);
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200); await save(page, 'og.png'); await page.context().close();
}
await browser.close(); site.close(); console.log('screenshots written');
