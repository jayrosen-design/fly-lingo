// Lessons for the teacher models to learn from: many flies, each taught by a different imperfect rule. One worker for each eyesight.
// Writes one JSON file.
//   node tutor-data.mjs --lessons 4000 --out lessons.json [--seed 100001] [--teacher model.json]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { loadStimuli } from './reader-lib.mjs'; import { rng } from '../reader/reader.js'; import { unpack } from '../tutor/tutor.js'; import { lesson, taughtBy, RULES, HELD_BACK, LEVELS, EYESIGHT } from './tutor-lib.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };

// a teaching rule drawn at random: one of the hand-written ones, a habit of staying at a size, or a fixed taste for some sizes, each
// ignoring itself on some words, so that every size gets tried in every situation
export function anyRule(seed) {
  const r = rng(seed * 31 + 5), names = Object.keys(RULES).filter(n => !HELD_BACK.includes(n)), kind = r.int(names.length + 2), slip = 0.5 * r(), stay = r(), taste = Array.from({ length: LEVELS }, () => Math.exp(1.5 * r.normal())), sum = taste.reduce((a, b) => a + b, 0);
  const tasteful = q => { let u = q() * sum, l = 0; while (l < LEVELS - 1 && (u -= taste[l]) > 0) l++; return l; };
  return (h, q, t) => q() < slip ? q.int(LEVELS) : kind < names.length ? RULES[names[kind]](h, q, t) : kind === names.length ? (h.length && q() < stay ? h.at(-1).level : q.int(LEVELS)) : tasteful(q);
}
// or, for a second round, a model trained on the first, followed loosely or strictly, that also tries a random size now and then
const trained = (model, seed) => { const r = rng(seed * 31 + 5), focus = 32 * r(), slip = 0.4 * r(), policy = taughtBy(model, { focus }); return (h, q, t) => { const level = policy(h, q, t); return q() < slip ? q.int(LEVELS) : level; }; };
if (!isMainThread) { const S = loadStimuli(), model = workerData.teacher && unpack(JSON.parse(fs.readFileSync(workerData.teacher))); for (const s of workerData.seeds) { const { distance } = workerData, e = lesson(s, S, model ? trained(model, s) : anyRule(s), { gauge: true, distance }); parentPort.postMessage({ seed: s, distance, level: e.history.map(h => h.level), right: e.history.map(h => h.right.join('')), dopamine: e.history.map(h => +h.dopamine.toFixed(3)), learned: e.history.map(h => +h.learned.toFixed(5)) }); } } else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = Number(arg('lessons', 4000)), first = Number(arg('seed', 100001)), W = EYESIGHT.length, t0 = Date.now(), all = [];
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((res, rej) => { const q = new Worker(fileURLToPath(import.meta.url), { workerData: { seeds: Array.from({ length: n }, (_, i) => first + i).filter((_, i) => i % W === w), distance: EYESIGHT[w], teacher: arg('teacher') } }); q.on('message', m => all.push(m)); q.on('error', rej); q.on('exit', res); })));
  all.sort((a, b) => a.seed - b.seed); fs.writeFileSync(arg('out', 'lessons.json'), JSON.stringify(all)); const mean = k => all.reduce((s, e) => s + e[k].reduce((a, b) => a + b, 0), 0) / all.length;
  console.log(`${all.length} lessons, ${Math.round((Date.now() - t0) / 1000)} s, mean dopamine ${mean('dopamine').toFixed(1)}, mean rise in ability ${(100 * mean('learned')).toFixed(1)} points`);
}
