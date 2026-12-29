// Draws the picture on the front of each map in the glovebox:  node tools/covers.mjs  →  covers/*.webp
// Each is one of that map's own landmarks, seen from the road.
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve, playwright } from './serve.mjs';
// The landmark, which one of that kind, how many metres short of it to stand, and what minute it is (for the sun).
const AT = { barlow: ['barn', 0, 46, 700], lakes: ['light', 0, 34, 700], ridge: ['lookout', 0, 34, 700], pickett: ['silo', 0, 66, 1050], percolator: ['pump', 0, 40, 420], vesper: ['ferris', 0, 52, 1260], ...JSON.parse(process.argv[2] ?? '{}') };
const site = await serve(), browser = await playwright.chromium.launch(), page = await browser.newPage();
await page.goto(site.base + 'index.html'); await page.evaluate(() => document.fonts.ready);
mkdirSync(new URL('../covers', import.meta.url), { recursive: true });
for (const [id, [kind, nth, back, clock]] of Object.entries(AT)) {
  const url = await page.evaluate(async ([id, kind, nth, back, clock]) => {
    const { Scene } = await import('./js/scene.js'), { MAPS } = await import('./js/trips.js'), { makeWorld, bearing, norm, along } = await import('./js/world.js'), { M } = await import('./js/trip.js');
    const m = MAPS.find(x => x.id === id), w = makeWorld(m.world), k = w.marks.filter(x => x.kind === kind)[nth]; w.signs = 0;
    let best = null; // the stretch of road that looks most nearly at it
    for (const e of w.edges) for (let i = 2; i < e.pts.length - 2; i++) for (const s of [1, -1]) {
      const [x, y] = e.pts[i], d = Math.hypot(k.x - x, k.y - y) * M; if (Math.abs(d - back) > 7) continue;
      const h = bearing((e.pts[i + 1][0] - e.pts[i - 1][0]) * s, (e.pts[i + 1][1] - e.pts[i - 1][1]) * s), off = norm(bearing(k.x - x, k.y - y) - h); if (!best || Math.abs(off) < Math.abs(best.off)) best = { x, y, h, off };
    }
    const cv = document.createElement('canvas'), s = new Scene(cv), a = best.h * Math.PI / 180;
    s.show(w, m.all.look); s.resize(160, 330, 2.4); s.render({ x: best.x * M + Math.cos(a) * 1.7, y: best.y * M + Math.sin(a) * 1.7, h: best.h + best.off * 0.72 }, { t: 2, clock, shake: 0, cars: [], horizon: 0.62 });
    return cv.toDataURL('image/webp', 0.86);
  }, [id, kind, nth, back, clock]);
  writeFileSync(new URL(`../covers/${id}.webp`, import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close(); site.close();
