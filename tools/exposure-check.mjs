// Why do randomly rewarded flies score a little above guessing? Run after the main experiment, to test one suspicion: the right part
// is in every one of its own lineups and a wrong one only in some, so the fly simply meets it more often.
//   node exposure-check.mjs         20 flies a side, seeds 2001 to 2020, at 5 mm; about a minute and a half
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
import { loadStimuli, train, test, flySeed, Reader } from './reader-lib.mjs'; import { GOALS, PARTS, kindOf } from '../reader/stimuli.js';

function fly(seed, even, S) {
  const r = flySeed(seed), f = new Reader({ distance: 5 }, seed);
  if (!even) train(f, S, 1200, r, { reward: 'random' });
  else for (let t = 0; t < 1200; t++) {   // practise on any four parts of the right kind, the needed one included only by chance
    const g = GOALS[r.int(GOALS.length)], pool = [...PARTS[kindOf(g)]]; for (let i = pool.length - 1; i > 0; i--) { const j = r.int(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const { pick, codes } = f.choose(g, pool.slice(0, 4).map(l => S[`sans|${l}`])); f.learn(g, codes[pick], r() < 0.25 ? 1 : 0);
  }
  return test(f, S, 600, r);
}
if (!isMainThread) { const S = loadStimuli(); parentPort.postMessage(workerData.seeds.map(s => fly(s, workerData.even, S))); } else {
  const run = (even, from) => new Promise((res, rej) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { even, seeds: Array.from({ length: 10 }, (_, i) => from + i) } }); w.on('message', res); w.on('error', rej); });
  const [a, b, c, d] = await Promise.all([run(false, 2001), run(false, 2011), run(true, 2001), run(true, 2011)]);
  [['right part in every lineup', [...a, ...b]], ['every part equally often', [...c, ...d]]].forEach(([n, v]) => { const m = v.reduce((x, y) => x + y) / v.length, se = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1) / v.length); console.log(`${n.padEnd(28)} ${(m * 100).toFixed(1)}% ± ${(se * 100).toFixed(1)}`); });
}
