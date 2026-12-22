// One simulated fly, from naive to tested. Shared by the experiment and its unit tests.
import fs from 'node:fs'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { Reader, rng } from '../reader/reader.js'; import { PARTS, GOALS, TILE, kindOf, luminance } from '../reader/stimuli.js';

export function loadStimuli() {
  const { images } = JSON.parse(zlib.gunzipSync(fs.readFileSync(fileURLToPath(new URL('./stimuli.json.gz', import.meta.url))))), surround = luminance(251, 250, 248);
  return Object.fromEntries(Object.entries(images).map(([k, b]) => { const u = Buffer.from(b, 'base64'); return [k, { w: TILE.w, h: TILE.h, mmPerPx: TILE.mmPerPx, surround, data: Float32Array.from(u, v => v / 255) }]; }));
}
// four tiles: the right part and three wrong ones of the same kind, so neither the hyphen nor its side gives the answer away
export function lineup(goal, r) {
  const pool = PARTS[kindOf(goal)].filter(p => p !== goal); for (let i = pool.length - 1; i > 0; i--) { const j = r.int(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const four = [goal, ...pool.slice(0, 3)]; for (let i = 3; i > 0; i--) { const j = r.int(i + 1); [four[i], four[j]] = [four[j], four[i]]; } return four;
}
export function train(fly, S, trials, r, { set = 'sans', reward = 'true', bin = 100, onTrial } = {}) {
  const curve = []; let hit = 0;
  for (let t = 0; t < trials; t++) {
    const goal = GOALS[r.int(GOALS.length)], four = lineup(goal, r), { pick, codes, values } = fly.choose(goal, four.map(l => S[`${set}|${l}`])), ok = four[pick] === goal;
    hit += ok; if (reward !== 'none') fly.learn(goal, codes[pick], reward === 'random' ? (r() < 0.25 ? 1 : 0) : ok ? 1 : 0);
    if (onTrial) onTrial({ t, goal, four, pick, ok, values }); if ((t + 1) % bin === 0) { curve.push(hit / bin); hit = 0; }
  }
  return curve;
}
// accuracy with learning switched off and the best-valued tile chosen; chance is one in four
export function test(fly, S, trials, r, { set = 'sans', onTrial } = {}) {
  let hit = 0; for (let t = 0; t < trials; t++) { const goal = GOALS[t % GOALS.length], four = lineup(goal, r), { pick } = fly.choose(goal, four.map(l => S[`${set}|${l}`]), true), ok = four[pick] === goal; hit += ok; if (onTrial) onTrial({ goal, chosen: four[pick], ok }); }
  return hit / trials;
}
// the learned part against a misspelling of itself; chance is one in two
export function spelling(fly, S, trials, r, foil) {
  let hit = 0; for (let t = 0; t < trials; t++) { const goal = GOALS[t % GOALS.length], first = r() < 0.5, a = S[`sans|${goal}`], b = S[`${foil}|${goal}`], { pick } = fly.choose(goal, first ? [a, b] : [b, a], true); hit += (pick === 0) === first; }
  return hit / trials;
}
export const flySeed = seed => rng(seed * 15485863 + 5);
export { Reader };
