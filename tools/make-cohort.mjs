// A class of simulated readers sits one test: 30 four-choice questions, two for each of the 15 meanings, the same for every fly.
// Each fly had a different amount of practice (20 to 1,200 answers) and reads from its own distance (3 to 24 mm), so abilities spread.
// Writes reader/cohort.json, the data behind the calibrated Wright map in the Psychometric dashboard. All of it is simulated.
//   node make-cohort.mjs [--flies 600]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import os from 'node:os'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { loadStimuli, lineup, train, flySeed, Reader } from './reader-lib.mjs'; import { rng } from '../reader/reader.js'; import { GOALS } from '../reader/stimuli.js';

const FIRST_SEED = 5001, form = rng(77), ITEMS = [0, 1].flatMap(() => GOALS.map(goal => ({ goal, tiles: lineup(goal, form) })));
// every fly meets the four tiles in its own order: when it knows nothing, `choose` breaks the tie in favour of later tiles
const shuffled = (tiles, r) => { const t = [...tiles]; for (let i = t.length - 1; i > 0; i--) { const j = r.int(i + 1); [t[i], t[j]] = [t[j], t[i]]; } return t; };
function sit(seed, S) {
  const r = flySeed(seed), practice = Math.round(20 * 60 ** r()), distance = Math.round((3 * 8 ** r()) * 10) / 10, fly = new Reader({ distance }, seed), order = rng(seed * 31 + 9); train(fly, S, practice, r, { bin: 1e9 });
  return { practice, distance, answers: ITEMS.map(q => { const tiles = shuffled(q.tiles, order); return tiles[fly.choose(q.goal, tiles.map(l => S[`sans|${l}`]), true).pick] === q.goal ? 1 : 0; }).join('') };
}
if (!isMainThread) { const S = loadStimuli(); parentPort.postMessage(workerData.seeds.map(s => sit(s, S))); } else {
  const i = process.argv.indexOf('--flies'), flies = i < 0 ? 600 : Number(process.argv[i + 1]), W = os.cpus().length, t0 = Date.now(), parts = Array.from({ length: W }, (_, w) => Array.from({ length: flies }, (_, k) => FIRST_SEED + k).filter((_, k) => k % W === w));
  const done = await Promise.all(parts.map(seeds => new Promise((res, rej) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { seeds } }); w.on('message', res); w.on('error', rej); })));
  const people = Array.from({ length: flies }, (_, k) => done[k % W][Math.floor(k / W)]);
  fs.writeFileSync(fileURLToPath(new URL('../reader/cohort.json', import.meta.url)), JSON.stringify({ meta: { simulated: true, flies, seeds: `${FIRST_SEED} to ${FIRST_SEED + flies - 1}`, choices: 4, practice: '20 to 1,200 answers, log-uniform', distance: '3 to 24 mm, log-uniform' }, items: ITEMS, people }) + '\n');
  console.log(`${flies} flies, ${Math.round((Date.now() - t0) / 1000)} s, mean score ${(people.reduce((s, p) => s + [...p.answers].filter(c => c === '1').length, 0) / flies).toFixed(1)} of ${ITEMS.length}`);
}
