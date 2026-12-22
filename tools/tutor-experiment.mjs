// Which teacher leaves a class of mixed eyesight reading best? Every teacher gets the same new flies, none of them used in training.
//   node tutor-experiment.mjs [--models a.json,b.json] [--wanted 0.9] [--focus 2] [--flies 40] [--seed 30001] [--rules all|none|name] [--out file]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { loadStimuli } from './reader-lib.mjs'; import { rng } from '../reader/reader.js'; import { unpack } from '../tutor/tutor.js'; import { lesson, taughtBy, RULES, EYESIGHT, LEVELS } from './tutor-lib.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; }, r4 = v => Math.round(v * 1e4) / 1e4, mean = a => a.reduce((s, v) => s + v, 0) / a.length;

function teachers({ models, wanted, focus, rules }) {
  const loaded = models.map(f => [path.basename(f, '.json'), unpack(JSON.parse(fs.readFileSync(f)))]), one = wanted.length * focus.length === 1;
  return [...Object.keys(RULES).filter(n => rules === 'all' || rules === n).map(n => [n, () => RULES[n]]), ...loaded.flatMap(([n, m]) => wanted.flatMap(q => focus.map(T => [one ? n : `${n}, return ${q}, focus ${T}`, () => taughtBy(m, { wanted: q, focus: T })])))];
}
if (!isMainThread) {
  const S = loadStimuli(), { distance, seeds } = workerData;
  for (const [name, make] of teachers(workerData)) for (const seed of seeds) { const e = lesson(seed, S, make(), { distance }); parentPort.postMessage({ name, distance, seed, ability: r4(e.ability), dopamine: r4(e.dopamine), sizes: Array.from({ length: LEVELS }, (_, l) => e.history.filter(h => h.level === l).length) }); }
} else {
  const flies = Number(arg('flies', 40)), first = Number(arg('seed', 30001)), list = (n, d) => arg(n, d).split(',').filter(Boolean), setup = { models: list('models', '').map(f => path.resolve(f)), wanted: list('wanted', '0.9'), focus: list('focus', '2').map(Number), rules: arg('rules', 'all') }, rows = [], t0 = Date.now();
  await Promise.all(EYESIGHT.map(distance => new Promise((res, rej) => { const q = new Worker(fileURLToPath(import.meta.url), { workerData: { ...setup, distance, seeds: Array.from({ length: flies }, (_, k) => first + k) } }); q.on('message', m => rows.push(m)); q.on('error', rej); q.on('exit', res); })));
  // the class average, with a 95% interval from resampling flies within each eyesight; and against the best hand-written rule on the same flies
  const boot = (groups, r = rng(5)) => { const m = Array.from({ length: 4000 }, () => mean(groups.map(g => mean(g.map(() => g[r.int(g.length)]))))).sort((a, b) => a - b); return [mean(groups.map(mean)), m[100], m[3899]].map(r4); };
  const out = {}, of = (name, k) => EYESIGHT.map(d => rows.filter(x => x.name === name && x.distance === d).sort((a, b) => a.seed - b.seed).map(x => x[k]));
  for (const [name] of teachers(setup)) out[name] = { ability: boot(of(name, 'ability')), dopamine: boot(of(name, 'dopamine')), byEyesight: of(name, 'ability').map(g => r4(mean(g))), sizes: of(name, 'sizes').map(g => Array.from({ length: LEVELS }, (_, l) => r4(mean(g.map(s => s[l]))))) };
  const base = arg('against', 'move on sooner, 6 of 9'); if (out[base]) for (const [name, o] of Object.entries(out)) { const a = of(name, 'ability'), b = of(base, 'ability'); if (name !== base) o.lead = boot(a.map((g, i) => g.map((v, k) => v - b[i][k]))); }
  for (const [name, o] of Object.entries(out).sort((a, b) => b[1].ability[0] - a[1].ability[0])) console.log(`${name.padEnd(52)} ${(o.ability[0] * 100).toFixed(1)} (${(o.ability[1] * 100).toFixed(1)} to ${(o.ability[2] * 100).toFixed(1)})  by eyesight ${o.byEyesight.map(v => (v * 100).toFixed(0)).join(' ')}  dopamine ${o.dopamine[0].toFixed(0)}${o.lead ? `  lead ${o.lead.map(v => (v * 100).toFixed(1)).join(' ')}` : ''}  sizes ${Array.from({ length: LEVELS }, (_, l) => mean(o.sizes.map(s => s[l])).toFixed(0)).join('/')}`);
  console.log(`${flies} flies at each of ${EYESIGHT.join(', ')} mm, seeds ${first} to ${first + flies - 1}, ${Math.round((Date.now() - t0) / 1000)} s`);
  if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify({ meta: { flies, focus: setup.focus[0], against: base, seeds: `${first} to ${first + flies - 1}`, eyesight: EYESIGHT }, teachers: out }) + '\n');
}
