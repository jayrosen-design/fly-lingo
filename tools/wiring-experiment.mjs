// Does a real fly's wiring from eye to memory read better than random wiring? The experiment behind reader/wiring-results.json.
//   node wiring-experiment.mjs            every condition, 20 flies each, on every core; writes the results
//   node wiring-experiment.mjs --flies 2  a quick look; prints, does not write
// The wirings: the right and left side of one real fly (tools/eye-wiring.py), and three controls made from the right side.
//   scattered         each cell keeps its weights, but every one is moved to a random place in the eye, for each cell differently
//   scattered alike   the same, with one random move shared by all cells, so cells that see alike still do
//   random places     as many cells, six random places each, as in the lab's own fly
// Fixed after exploring with seeds 1001 and 1002, and before seeing a result for any seed below: the conditions, 1,200 training answers,
// 300 test answers, seeds 1 to 20. Comparing input with a cell's own usual level came out of that exploration; `no usual level` takes it away.
import { Worker, isMainThread, parentPort } from 'node:worker_threads'; import os from 'node:os'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { loadStimuli, train, test, flySeed, Reader } from './reader-lib.mjs'; import { rng, unpackFields } from '../reader/reader.js';
const file = name => fileURLToPath(new URL(`../reader/${name}`, import.meta.url)), fly = side => unpackFields(new Uint8Array(fs.readFileSync(file(`wiring-${side}.bin`))).buffer), N = 750, TRAIN = 1200, TEST = 300;
const real = { right: fly('right'), left: fly('left') }, order = u => { const p = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = u.int(i + 1); [p[i], p[j]] = [p[j], p[i]]; } return p; };
export function wiring(kind, seed) {
  if (real[kind]) return real[kind]; const from = real.right, w = new Float32Array(from.length), u = rng(seed * 6007 + 11); let p = order(u);
  for (let a = 0; a < w.length; a += 2 * N) {
    if (kind === 'random places') { for (let k = 0; k < 6; k++) w[a + u.int(2 * N)] += 1 / 6; continue; }
    if (kind === 'scattered') p = order(u); for (let j = 0; j < N; j++) { w[a + j] = from[a + p[j]]; w[a + N + j] = from[a + N + p[j]]; }
  }
  return w;
}
const C = [5, 12].flatMap(distance => ['right', 'left', 'scattered', 'scattered alike', 'random places'].map(kind => ({ id: `${kind}/${distance}`, kind, distance })));
C.push({ id: 'no usual level/12', kind: 'right', distance: 12, fixed: true }, { id: 'random rewards/12', kind: 'right', distance: 12, reward: 'random' }, { id: 'no dopamine/12', kind: 'right', distance: 12, reward: 'none' });
class Fixed extends Reader { encodeTraced() { this.usual.fill(0); this.tiles = 1e9; return super.encodeTraced(); } }   // every cell is compared with zero

if (!isMainThread) {
  const S = loadStimuli(); parentPort.on('message', job => {
    if (!job) process.exit(0); const c = C[job.c], r = flySeed(job.seed), f = new (c.fixed ? Fixed : Reader)({ distance: c.distance, fields: wiring(c.kind, job.seed) }, job.seed), curve = train(f, S, TRAIN, r, { reward: c.reward }); parentPort.postMessage({ job, curve, accuracy: test(f, S, TEST, r) });
  }); parentPort.postMessage({});
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--flies'), flies = i < 0 ? 20 : Number(process.argv[i + 1]), jobs = C.flatMap((_, c) => Array.from({ length: flies }, (_, s) => ({ c, seed: s + 1 }))), got = C.map(() => []), t0 = Date.now(), all = jobs.length; let done = 0;
  await Promise.all(Array.from({ length: os.cpus().length }, () => new Promise((res, rej) => { const w = new Worker(fileURLToPath(import.meta.url)); w.on('error', rej); w.on('exit', res); w.on('message', m => { if (m.job) { got[m.job.c][m.job.seed - 1] = m; if (++done % 40 === 0) console.error(`${done}/${all} flies, ${Math.round((Date.now() - t0) / 1000)} s`); } w.postMessage(jobs.shift() || null); }); })));
  // mean and 95% bootstrap interval over flies
  const u = rng(20261222), r3 = x => Math.round(x * 1000) / 1000, mean = v => v.reduce((a, b) => a + b, 0) / v.length, ci = v => { const b = Array.from({ length: 4000 }, () => { let s = 0; for (let k = 0; k < v.length; k++) s += v[u.int(v.length)]; return s / v.length; }).sort((x, y) => x - y); return [r3(mean(v)), r3(b[100]), r3(b[3899])]; };
  const conditions = Object.fromEntries(C.map((c, k) => [c.id, { accuracy: ci(got[k].map(x => x.accuracy)), curve: got[k][0].curve.map((_, j) => r3(mean(got[k].map(x => x.curve[j])))), flies: got[k].map(x => r3(x.accuracy)) }]));
  for (const [k, v] of Object.entries(conditions)) console.log(k.padEnd(22), v.accuracy.map(x => `${(x * 100).toFixed(1)}%`).join('  '), '  first and last 100 answers', v.curve[0], v.curve.at(-1));
  if (flies >= 20) { fs.writeFileSync(file('wiring-results.json'), JSON.stringify({ meta: { flies, seeds: `1 to ${flies}`, training: TRAIN, testing: TEST, chance: 0.25, cells: real.right.length / (2 * N), cellsLeft: real.left.length / (2 * N), interval: '95% bootstrap over flies, 4,000 resamples', seconds: Math.round((Date.now() - t0) / 1000) }, conditions }, null, 1) + '\n'); console.log('wrote reader/wiring-results.json'); }
  console.log(Math.round((Date.now() - t0) / 1000) + ' s');
}
