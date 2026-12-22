// Walks the physics fly and writes down what its legs felt, what the controller asked for and what the hand-written gait would have
// asked for at that point of the step. Training data for train-cord.py.
//   node cord-rollout.mjs --out file.bin [--cord folder/cord] [--episodes 16] [--seconds 3] [--seed 1] [--noise 0.05] [--lead 0] [--page]
// `lead` is the share of the motors' targets that comes from the gait (1 without --cord); the rest comes from the cord.
// With --page the trained steering leads the fly from word to word as in the page: walk, press, pause, and on to the next. Without it, it is told random things.
import fs from 'node:fs'; import { loadCord, walker } from './body-lib.mjs'; import { rng } from '../reader/reader.js'; import { STEP } from '../body/cord.js'; import { Steering } from '../body/steering.js'; import { answer } from './steering-check.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; }, episodes = +arg('episodes', 16), steps = Math.round(+arg('seconds', 3) / STEP), noise = +arg('noise', 0.05), file = arg('cord'), HZ = 8, WIDE = 90 + 5 + 48 + 4;
const cord = file && loadCord(file), lead = file ? +arg('lead', 0) : 1, page = process.argv.includes('--page') && new Steering(), all = new Float32Array(episodes * steps * WIDE), wrap = v => v - Math.round(v);
let falls = 0;
for (let ep = 0; ep < episodes; ep++) {
  const r = rng(+arg('seed', 1) * 1000 + ep), wobble = new Float32Array(48); let fly, phase = 0, was = false, t = 0; const pressed = [0, 0]; cord?.restart();
  const mind = { step(feel, stride, turn, walking, press) {
    if (!walking) phase = 0; else if (was) phase = (phase + HZ * STEP) % 1; was = walking; pressed.forEach((p, k) => { pressed[k] = Math.min(1, Math.max(0, p + (press[k] ? 1 : -1) * STEP / 0.25)); });
    const own = cord && cord.step(feel, stride, turn, walking, press);
    if (own && lead < 1 && walking) { // the gait keeps step with the cord, so that it corrects the movement and not the timing
      let best = 0, low = Infinity; for (let k = 0; k < 40; k++) { const g = fly.gait(k / 40, true, stride, turn); let s = 0; for (let i = 0; i < 48; i++) s += (g[i] - own[i]) ** 2 * (i % 8 === 7 ? 0.05 : 1); if (s < low) { low = s; best = k / 40; } }
      phase = (phase + 0.05 * (1 - lead) * wrap(best - phase) + 1) % 1; }
    const goal = fly.gait(phase, walking, stride, turn, pressed), out = goal.map((g, i) => { wobble[i] += STEP / 0.05 * -wobble[i] + noise * Math.sqrt(2 * STEP / 0.05) * r.normal(); return lead * g + (own ? (1 - lead) * own[i] : 0) + (i % 8 === 7 ? 0 : wobble[i]); });
    if (t < steps) { const at = (ep * steps + t) * WIDE; all.set(feel, at); all.set([stride, turn, +walking, ...press], at + 90); all.set(goal, at + 95); const b = fly.read(); all.set([phase, b.up, b.x, b.yaw], at + 143); } t++;
    return out; } };
  fly = walker({ control: STEP, cord: { step: (...a) => (fly ? mind.step(...a) : new Float32Array(48)) } });
  if (page) { fly.advance(0.2); while (t < steps && answer(page, { fly, rand: r, limit: 8 }).end !== 'fell over'); if (fly.read().up < 0.5) falls++; fly.free(); continue; }
  let next = 0.06 + 0.1 * r(), start = Infinity, stop = Infinity; const s = +arg('seconds', 3);
  for (let at = 0; at < s; at += 0.02) { if (at >= next) { const u = r(), d = fly.drive; if (u < 0.45) { d.stride = 0; d.turn = 0; if (u > 0.08) { start = at + 0.3 * r(); stop = start + 0.3 + 0.3 * r(); next = stop + 0.3; } } else if (u < 0.6) { d.stride = 0; d.turn = 0.2 * r() - 0.1; } else { d.stride = 0.15 * r() - 0.03; d.turn = 0.06 * r() - 0.03; } next = Math.max(next, at + 0.5 + r()); } if (at >= start) { fly.drive.press[+(r() < 0.5)] = 1; start = Infinity; } if (at >= stop) { fly.drive.press.fill(0); stop = Infinity; } fly.advance(0.02); }
  if (fly.read().up < 0.5) falls++; fly.free();
}
fs.writeFileSync(arg('out'), Buffer.from(all.buffer)); console.log(JSON.stringify({ episodes, steps, falls }));
