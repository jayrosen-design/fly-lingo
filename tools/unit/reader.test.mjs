import test from 'node:test'; import assert from 'node:assert/strict';
import { Reader, Eye, DEFAULTS, hexLattice, glimpsePath, angularMap, rng } from '../../reader/reader.js'; import { GOALS, FOILS, PARTS, kindOf, TILE } from '../../reader/stimuli.js';
import { loadStimuli, lineup } from '../reader-lib.mjs';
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
