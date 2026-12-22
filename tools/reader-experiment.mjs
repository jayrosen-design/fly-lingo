// Can the fly learn to read word parts from its own eye? The controlled experiment behind the Reading lab.
//   node reader-experiment.mjs            all conditions, 20 flies each, on every core; writes ../reader/results.json
//   node reader-experiment.mjs --flies 3  a quick look; prints, does not write
// The conditions, the 1,200 training answers, the 300 test answers and the seeds 1 to 20 were fixed after exploring with seeds
// 1001 to 1003 and before any of the seeds below were run. Nothing was changed afterwards.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'; import os from 'node:os'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { execSync } from 'node:child_process';
import { loadStimuli, train, test, spelling, flySeed, Reader } from './reader-lib.mjs'; import { DEFAULTS } from '../reader/reader.js'; import { GOALS, kindOf, PARTS } from '../reader/stimuli.js';

const TRAIN = 1200, TEST = 300, DISTANCES = [3, 5, 8, 12, 16, 20, 28, 40], MOVES = [0, 0.1, 0.25, 0.5, 1, 2.25, 4.5, 9];
const C = [];
for (const d of DISTANCES) {
  C.push({ id: `distance/moving/${d}`, options: { distance: d }, transfer: d === 5, confusions: d === 12 });
  C.push({ id: `distance/sustained-moving/${d}`, options: { distance: d, sustain: 1 } }, { id: `distance/sustained-still/${d}`, options: { distance: d, sustain: 1, sweep: 0 } });
}
for (const m of MOVES) if (m !== DEFAULTS.sweep) C.push({ id: `movement/${m}`, options: { distance: 12, sweep: m } });
C.push({ id: 'sharp/moving', options: { distance: 12, sustain: 1, acceptance: 2.5 } }, { id: 'sharp/still', options: { distance: 12, sustain: 1, acceptance: 2.5, sweep: 0 } },
  { id: 'ablation/direct', options: { distance: 12, direct: true } }, { id: 'ablation/dense', options: { distance: 12, active: 1 } }, { id: 'ablation/visual-share', options: { distance: 12, kcs: 160 } },
  { id: 'ablation/random-reward', options: { distance: 12 }, reward: 'random' }, { id: 'ablation/no-dopamine', options: { distance: 12 }, reward: 'none' },
  { id: 'noise/half', options: { distance: 12, noise: 0.04 } }, { id: 'noise/double', options: { distance: 12, noise: 0.16 } });

function runFly(c, seed, S) {
  const r = flySeed(seed), fly = new Reader(c.options, seed), conf = {}, out = { curve: train(fly, S, TRAIN, r, { reward: c.reward }) };
  out.accuracy = test(fly, S, TEST, r, { onTrial: c.confusions ? t => { const k = `${t.goal}>${t.chosen}`; conf[k] = (conf[k] || 0) + 1; } : undefined }); if (c.confusions) out.confusions = conf;
  if (c.transfer) out.transfer = { serif: test(fly, S, TEST, r, { set: 'serif' }), mono: test(fly, S, TEST, r, { set: 'mono' }), upper: test(fly, S, TEST, r, { set: 'upper' }), bars: test(fly, S, TEST, r, { set: 'bars' }), swap: spelling(fly, S, TEST, r, 'swap'), replace: spelling(fly, S, TEST, r, 'replace') };
  return out;
}

if (!isMainThread) {
  const S = loadStimuli(); parentPort.on('message', job => { if (!job) return process.exit(0); parentPort.postMessage({ job, out: runFly(C[job.c], job.seed, S) }); }); parentPort.postMessage({ ready: true });
} else {
  const arg = n => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; }, flies = Number(arg('--flies') || 20), only = arg('--only');
  const jobs = []; C.forEach((c, i) => { if (!only || c.id.includes(only)) for (let s = 1; s <= flies; s++) jobs.push({ c: i, seed: s }); });
  jobs.sort((a, b) => (C[a.c].options.distance - C[b.c].options.distance) || a.c - b.c || a.seed - b.seed);   // one distance at a time keeps the image cache warm
  const results = C.map(() => []), t0 = Date.now(), total = jobs.length; let done = 0;
  await Promise.all(Array.from({ length: Math.min(Number(arg('--workers') || os.cpus().length), jobs.length) }, () => new Promise((res, rej) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: {} }); w.on('error', rej); w.on('exit', res);
    w.on('message', m => { if (m.job) { results[m.job.c][m.job.seed - 1] = m.out; if (++done % 40 === 0) console.error(`${done}/${total} flies, ${Math.round((Date.now() - t0) / 1000)} s`); } w.postMessage(jobs.shift() || null); });
  })));
  // mean and 95% bootstrap interval over flies; a fly, not an answer, is the unit
  let a = 20261222; const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r3 = x => Math.round(x * 1000) / 1000, mean = v => v.reduce((x, y) => x + y, 0) / v.length;
  const ci = v => { const b = Array.from({ length: 4000 }, () => { let s = 0; for (let i = 0; i < v.length; i++) s += v[Math.floor(u() * v.length)]; return s / v.length; }).sort((x, y) => x - y); return [r3(mean(v)), r3(b[100]), r3(b[3899])]; };
  const out = { conditions: {} };
  C.forEach((c, i) => { const R = results[i]; if (!R.length) return; const o = out.conditions[c.id] = { accuracy: ci(R.map(x => x.accuracy)), flies: R.map(x => r3(x.accuracy)) };
    if (c.transfer) { o.transfer = Object.fromEntries(Object.keys(R[0].transfer).map(k => [k, ci(R.map(x => x.transfer[k]))])); o.curve = R[0].curve.map((_, j) => ci(R.map(x => x.curve[j]))); }
    if (c.confusions) { o.curve = R[0].curve.map((_, j) => ci(R.map(x => x.curve[j]))); const conf = {}; R.forEach(x => Object.entries(x.confusions).forEach(([k, n]) => { conf[k] = (conf[k] || 0) + n; })); o.confusions = conf; } });
  for (const [k, v] of Object.entries(out.conditions)) console.log(k.padEnd(34), v.accuracy.map(x => x.toFixed(3)).join('  '), v.transfer ? JSON.stringify(v.transfer) : '');
  if (flies >= 20 && !only) {
    const meta = { generated: new Date().toISOString().slice(0, 10), flies, seeds: `1 to ${flies}`, training: TRAIN, testing: TEST, chance: 0.25, chanceSpelling: 0.5, meanings: GOALS.length, parts: Object.values(PARTS).flat().length, defaults: DEFAULTS, interval: '95% bootstrap over flies, 4,000 resamples', seconds: Math.round((Date.now() - t0) / 1000) };
    fs.writeFileSync(fileURLToPath(new URL('../reader/results.json', import.meta.url)), JSON.stringify({ meta, ...out }, null, 1) + '\n'); console.log('wrote reader/results.json');
  }
  console.log(Math.round((Date.now() - t0) / 1000) + ' s');
}
