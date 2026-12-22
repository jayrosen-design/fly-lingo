// Films the simulation one frame at a time. The clock only moves between frames, so a slow machine drops nothing and the same
// command gives the same pictures.
//   node capture.mjs --exp 1 --frames 30 --out ../frames          30 PNGs of Experiment 1 at 30 frames a second
//   node capture.mjs --exp 1 --frames 30 --check                  records twice and fails unless every frame is identical
// Also: --fps 30  --warmup 2 (seconds simulated first)  --cam follow|phone|back  --seed 1  --size 1280x720
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { serve } from './serve.mjs'; import { launch } from './browser.mjs'; import { buildTestPage } from './build-test-page.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const exp = Number(arg('exp', 1)), frames = Number(arg('frames', 30)), fps = Number(arg('fps', 30)), warmup = Number(arg('warmup', 2)), cam = arg('cam', 'follow'), seed = arg('seed', '1'), [width, height] = arg('size', '1280x720').split('x').map(Number), out = arg('out', null);

async function record(save) {
  const srv = await serve({ extra: { '/test.html': buildTestPage() } }), b = await launch(), hashes = [];
  try {
    const p = await b.newPage({ viewport: { width, height } }); p.on('pageerror', e => { throw e; });
    await p.goto(`${srv.url}/test.html?seed=${seed}#simulate`, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready.then(() => true));
    await p.evaluate(([n, c]) => { __app.setExperiment(n); __app.camMode = c; }, [exp, cam]);
    await p.evaluate(([n, ms]) => { for (let i = 0; i < n; i++) __step(ms); }, [Math.round(warmup * fps), 1000 / fps]);
    for (let f = 0; f < frames; f++) {   // read in the same task as the draw, while the canvas still holds the picture
      const png = Buffer.from((await p.evaluate(ms => { __step(ms); return __app.renderer.domElement.toDataURL('image/png'); }, 1000 / fps)).split(',')[1], 'base64');
      hashes.push(crypto.createHash('sha256').update(png).digest('hex')); if (save) fs.writeFileSync(path.join(save, `frame-${String(f + 1).padStart(4, '0')}.png`), png);
    }
  } finally { await b.close(); srv.close(); }
  return hashes;
}
if (out) fs.mkdirSync(out, { recursive: true });
const one = await record(out), digest = h => crypto.createHash('sha256').update(h.join()).digest('hex').slice(0, 16);
console.log(`${one.length} frames, ${new Set(one).size} of them different, digest ${digest(one)}`);
if (process.argv.includes('--check')) { const two = await record(null), bad = one.findIndex((h, i) => h !== two[i]); if (bad >= 0) { console.error(`the second recording differs from frame ${bad + 1}`); process.exit(1); } console.log('a second recording is identical'); }
