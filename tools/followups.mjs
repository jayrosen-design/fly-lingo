// Checks run after the main experiment, to see how far two of its results reach. Numbers quoted in reader/README.md.
//   practice   do the circuit's losses at 12 mm last when practice goes on four times as long?
//   width      is unseen lettering hard at 5 mm because of its shapes, or because its words are wider?
//   node followups.mjs practice|width [--flies 8]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
import { loadStimuli, train, test, flySeed, Reader } from './reader-lib.mjs';
const which = process.argv[2], i = process.argv.indexOf('--flies'), flies = i < 0 ? 8 : Number(process.argv[i + 1]), ARMS = { 'full circuit': {}, 'no Kenyon cells': { direct: true }, 'no inhibition': { active: 1 } }, SETS = ['sans', 'sans-wide', 'serif', 'serif-fit', 'mono', 'mono-fit', 'upper', 'upper-fit'];
if (!isMainThread) { const S = loadStimuli(); for (const [arm, s] of workerData.jobs) {
  if (workerData.which === 'width') { const fly = new Reader({ distance: 5 }, s), r = flySeed(s); train(fly, S, 1200, r); SETS.forEach(set => parentPort.postMessage([set, test(fly, S, 300, r, { set })])); } else { const fly = new Reader({ distance: 12, ...ARMS[arm] }, s), r = flySeed(s); for (const more of [1200, 3600]) { train(fly, S, more, r); parentPort.postMessage([`${arm}, ${more === 1200 ? '1,200' : '4,800'} answers`, test(fly, S, 300, r)]); } } } } else {
  if (which !== 'practice' && which !== 'width') throw new Error('node followups.mjs practice|width');
  const seeds = Array.from({ length: flies }, (_, k) => 3001 + k), jobs = which === 'width' ? seeds.map(s => ['', s]) : Object.keys(ARMS).flatMap(a => seeds.map(s => [a, s])), W = os.cpus().length, got = {}, t0 = Date.now();
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((res, rej) => { const q = new Worker(fileURLToPath(import.meta.url), { workerData: { which, jobs: jobs.filter((_, k) => k % W === w) } }); q.on('message', ([k, v]) => (got[k] ||= []).push(v)); q.on('error', rej); q.on('exit', res); })));
  console.log(`${flies} flies each, seeds 3001 to ${3000 + flies}, ${Math.round((Date.now() - t0) / 1000)} s`); for (const [k, v] of Object.entries(got)) { const m = v.reduce((a, b) => a + b) / v.length, se = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1) / v.length); console.log(`${k.padEnd(32)} ${(m * 100).toFixed(1)}% ± ${(se * 100).toFixed(1)}`); }
}
