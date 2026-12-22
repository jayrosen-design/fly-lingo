import fs from 'node:fs'; import test from 'node:test'; import assert from 'node:assert/strict';
import { Reader, Eye, DEFAULTS, hexLattice, glimpsePath, angularMap, rng } from '../../reader/reader.js'; import { GOALS, FOILS, PARTS, kindOf, TILE } from '../../reader/stimuli.js';
import { loadStimuli, lineup } from '../reader-lib.mjs';
import { wiring } from '../wiring-experiment.mjs';
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''} ${a} is not within ${tol} of ${b}`);
const blank = (f, w = 400, h = 400, mmPerPx = 0.1) => { const data = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = f((x + 0.5 - w / 2) * mmPerPx, (y + 0.5 - h / 2) * mmPerPx); return { w, h, data, mmPerPx, surround: 0 }; };

test('the eye has 750 ommatidia, each 4.5 degrees from its neighbours, six of them inside the edge', () => {
  const L = hexLattice(750, 4.5); assert.equal(L.n, 750); assert.equal(L.neighbours[0].length, 6);
  L.neighbours.forEach((q, i) => q.forEach(j => near(Math.hypot(L.x[i] - L.x[j], L.y[i] - L.y[j]), 4.5, 1e-4)));
});
test('every head movement is one sweep long, and a still head does not move', () => {
  const P = glimpsePath(6, 2.25); for (let i = 1; i < P.length; i++) near(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), 2.25, 1e-9); assert.ok(glimpsePath(6, 0).flat().every(v => Math.abs(v) < 1e-12));
});
test('a wide bright edge lands at atan(offset / distance)', () => {
  const edge = 5, d = 5, m = angularMap(blank(x => x > edge ? 1 : 0), d, 1), side = Math.sqrt(m.length), mid = (side - 1) / 2; // half brightness marks the edge
  let i = mid; while (m[mid * side + i] < 0.5) i++; near((i - mid) * 0.5, Math.atan(edge / d) * 180 / Math.PI, 0.6, 'edge angle');
});
test('one ommatidium blurs a point to its acceptance width', () => {
  const m = angularMap(blank((x, y) => Math.hypot(x, y) < 0.15 ? 1 : 0), 20, 5), side = Math.sqrt(m.length), mid = (side - 1) / 2, peak = m[mid * side + mid]; let i = 0; while (m[mid * side + mid + i] > peak / 2) i++; near(2 * i * 0.5, 5, 1, 'full width at half maximum');
});
test('a letter stroke 1 mm wide spans about 11 degrees at 5 mm and 2 degrees at 28 mm', () => {
  const span = d => { const m = angularMap(blank(x => Math.abs(x) < 0.5 ? 1 : 0), d, 0.8), side = Math.sqrt(m.length), mid = (side - 1) / 2, row = m.slice(mid * side, (mid + 1) * side), peak = Math.max(...row); return row.filter(v => v > peak / 2).length * 0.5; };
  near(span(5), 11.4, 0.8); near(span(28), 2.05, 0.8);
});
test('learning is the project rule: after an answer, the same view is worth V + eta (R - V)', () => {
  const S = loadStimuli(), f = new Reader({}, 3), code = f.look(S['sans|lock']);
  let V = 0; for (const R of [1, 1, 0, 1]) { const out = f.learn('lock', code, R); near(out.V, V, 1e-5); V += DEFAULTS.eta * (R - V); near(f.value('lock', code), V, 1e-5); }
  assert.equal(f.value('view', code), 0, 'another meaning is untouched');
});
test('inhibition leaves 5% of Kenyon cells active', () => { const S = loadStimuli(), f = new Reader({}, 4), c = f.look(S['sans|play']); assert.equal(c.idx.length, 100); assert.equal(new Set(c.idx).size, 100); });
test('with the head still, a change-only eye sees nothing but noise', () => {
  const S = loadStimuli(), run = o => { const f = new Reader({ noise: 0, aim: 0, ...o }, 5); f.look(S['sans|play']); return Math.max(...f.channels); };
  assert.equal(run({ sweep: 0 }), 0); assert.ok(run({}) > 0.1); assert.ok(run({ sweep: 0, sustain: 1 }) > 0.1);
});
test('the same seed gives the same fly', () => { const S = loadStimuli(), go = () => { const f = new Reader({}, 9); return f.choose('re-', ['re-', 'un-', 'pre-', 'dis-'].map(l => S[`sans|${l}`])); }; const a = go(), b = go(); assert.equal(a.pick, b.pick); assert.deepEqual([...a.codes[0].idx], [...b.codes[0].idx]); });
test('a lineup holds the right part once and three wrong ones of the same kind', () => { const r = rng(1); for (let i = 0; i < 200; i++) { const g = GOALS[i % GOALS.length], four = lineup(g, r); assert.equal(new Set(four).size, 4); assert.equal(four.filter(x => x === g).length, 1); assert.ok(four.every(x => kindOf(x) === kindOf(g))); } });
test('misspellings differ from the word as described', () => {
  for (const g of GOALS) { const [swap, rep] = FOILS[g], sort = s => [...s].sort().join(''); assert.notEqual(swap, g); assert.equal(sort(swap), sort(g), `${swap} must use the letters of ${g}`); assert.equal(rep.length, g.length); assert.equal([...rep].filter((c, i) => c !== g[i]).length, 1, `${rep} must differ from ${g} by one letter`); }
  assert.ok(GOALS.every(g => Object.values(PARTS).flat().includes(g)));
});
test('the tile is drawn at the size of the phone screen', () => { near(TILE.w * TILE.mmPerPx, 28.1, 0.1); near(44 * TILE.mmPerPx, 7.2, 0.1); });
test('the traced wiring: one row per visual Kenyon cell, each summing to 1, and as many cells as its summary says', () => {
  const about = JSON.parse(fs.readFileSync(new URL('../../reader/wiring.json', import.meta.url), 'utf8')).sides;
  for (const side of ['right', 'left']) {
    const w = wiring(side), n = w.length / 1500; assert.equal(n, about[side].cells); assert.equal(about[side].cellBodies.length, n); assert.equal(Object.values(about[side].types).reduce((a, b) => a + b), n);
    for (let k = 0; k < n; k++) near(w.slice(k * 1500, (k + 1) * 1500).reduce((a, v) => a + Math.abs(v), 0), 1, 1e-4);
  }
});
test('the controls change only what they say: weights kept, places moved, and likeness between cells kept only by one shared move', () => {
  const row = (w, k) => w.slice(k * 1500, (k + 1) * 1500), sorted = w => [...w].sort((a, b) => a - b), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), real = wiring('right', 1), apart = wiring('scattered', 1), alike = wiring('scattered alike', 1), chance = wiring('random places', 1);
  for (const w of [apart, alike]) { assert.deepEqual(sorted(row(w, 5)), sorted(row(real, 5))); assert.notDeepEqual(row(w, 5), row(real, 5)); }
  let kept = 0, lost = 0; for (let k = 1; k < 40; k++) { const r = dot(row(real, 0), row(real, k)); kept += Math.abs(dot(row(alike, 0), row(alike, k)) - r); lost += Math.abs(dot(row(apart, 0), row(apart, k)) - r); } assert.ok(kept < 1e-6 && lost > 1e-3, `${kept} ${lost}`);
  for (let k = 0; k < 172; k++) { const n = row(chance, k).filter(v => v).length; assert.ok(n <= 6 && n >= 4, `${n} inputs`); near(row(chance, k).reduce((a, v) => a + v, 0), 1, 1e-5); }
});
test('with the traced wiring 9 of 172 cells fire on each of six looks, and learning follows the same rule', () => {
  const S = loadStimuli(), f = new Reader({ fields: wiring('right') }, 3); assert.equal(f.p.kcs, 172); let code; for (const l of ['lock', 'view', 'play', 'read']) code = f.look(S[`sans|${l}`]);
  const unit = Math.min(...code.val), spikes = code.val.reduce((a, v) => a + Math.round(v / unit), 0); assert.ok(code.idx.length >= 9 && code.idx.length <= 54); assert.equal(spikes, 54); near(code.val.reduce((a, v) => a + v * v, 0), 1, 1e-5);
  let V = 0; for (const R of [1, 0, 1]) { near(f.learn('lock', code, R).V, V, 1e-5); V += DEFAULTS.eta * (R - V); } assert.equal(f.value('view', code), 0);
});
