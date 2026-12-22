// Lets the trained steering walk the physics fly to words and press them, and prints the table in body/steering.md.
//   node steering-check.mjs [--cord ../body/cord] [--tries 24] [--seed 1] [--anywhere] [--blind | --script | other-weights.js]
// One fly makes all the tries, one after the other, as in the page. Each is a random one of the four words, starting on one of them, or with --anywhere from anywhere on the glass, facing any way. The first word touched is the answer.
import path from 'node:path'; import { loadCord, walker } from './body-lib.mjs'; import { STEP } from '../body/cord.js'; import { AGAIN, Steering } from '../body/steering.js'; import { rng } from '../reader/reader.js'; import { FOOT, GLASS, UNIT, WORDS, within } from './train-steering.mjs';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// what the page did before: turn toward the middle of the word, walk, stop within reach, press
const script = () => { let side = 0; return (x, z, yaw, r) => { const dx = (r[0] + r[2]) / 2 - x, dz = (r[1] + r[3]) / 2 - z, left = Math.hypot(dx, dz) - Math.hypot(FOOT.left, FOOT.ahead), ahead = wrap(Math.atan2(dx, dz) - yaw); if (!side && left < 0.3) side = ahead < 0 ? -1 : 1; const dy = wrap(ahead - side * Math.atan2(FOOT.left, FOOT.ahead)); return { turn: Math.max(-0.1, Math.min(0.1, dy * 0.15)), stride: Math.abs(dy) > 0.6 ? 0 : Math.max(-0.05, Math.min(0.1, left * 0.1)), press: Math.abs(left) < 0.15 && Math.abs(dy) < 0.1 ? (side > 0 ? 0 : 1) : null }; }; };

export function newFly(cord = null) { cord?.restart(); const fly = walker(cord ? { cord, control: STEP } : {}); fly.advance(0.2); return fly; }
export function answer(steering, { fly, rand, limit = 15, blind = false, anywhere = false }) { // steering: null for the script
  const goal = rand.int(4), r = anywhere ? GLASS : WORDS[rand.int(4)], at = { x: r[0] + 2 + rand() * (r[2] - r[0] - 4), z: r[1] + 2 + rand() * (r[3] - r[1] - 4), yaw: rand() * 2 * Math.PI }, old = steering ? null : script(), from = fly.read(), out = { goal };
  const place = P => { const turn = at.yaw - from.yaw, f = P.x - from.x, l = P.y - from.y; return { x: at.x + UNIT * (f * Math.sin(turn) + l * Math.cos(turn)), z: at.z + UNIT * (f * Math.cos(turn) - l * Math.sin(turn)), yaw: turn + P.yaw }; };
  let t = 0, press = null, since = 0, lifted = false, missed = -1; for (; t < limit && !out.end; t += 1 / 30) {
    const P = fly.read(), { x, z, yaw } = place(P); out.up = Math.min(out.up ?? 1, P.up); if (P.up < 0.5) out.end = 'fell over'; else if (!within(GLASS, x, z)) out.end = 'left the glass';
    if (press === null) { let act; if (old) act = old(x, z, yaw, WORDS[goal]); else { if (blind) steering.light.fill(0, 0, 750); else steering.look(x, z, yaw, WORDS[goal]); act = steering.act(); } if (t < missed + AGAIN) act.press = null; Object.assign(fly.drive, { stride: act.stride, turn: act.turn }); if (act.press !== null) { press = act.press; since = t; lifted = false; Object.assign(fly.drive, { stride: 0, turn: 0 }); fly.drive.press[press] = 1; } }
    else { const F = P.feet[press]; if (F.load === 0) lifted = true; else if (lifted) { const w = WORDS[goal], l = (press ? -1 : 1) * FOOT.left + F.move[1] * UNIT, f = 1.6 + F.move[0] * UNIT, X = x + f * Math.sin(yaw) + l * Math.cos(yaw), Z = z + f * Math.cos(yaw) - l * Math.sin(yaw), on = WORDS.findIndex(w => within(w, X, Z)); if (on >= 0) { out.end = on === goal ? 'right' : 'wrong'; out.depth = Math.min(X - w[0], w[2] - X, Z - w[1], w[3] - Z) / UNIT; } else { fly.drive.press[press] = 0; press = null; missed = t; } } if (press !== null && t - since > 1.5) { fly.drive.press[press] = 0; press = null; missed = t; } }
    fly.advance(1 / 30); }
  Object.assign(fly.drive, { stride: 0, turn: 0 }); fly.advance(0.17); fly.drive.press = [0, 0]; fly.advance(1.3); return { ...out, end: out.end || 'too slow', seconds: t }; // the foot goes back, and the page waits for a new word
}

if (process.argv[1].endsWith('steering-check.mjs')) {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; }, file = process.argv.slice(2).find(f => f.endsWith('.js')), cord = arg('cord') && loadCord(arg('cord')), blind = process.argv.includes('--blind'), steering = process.argv.includes('--script') ? null : new Steering(file && (await import(path.resolve(file))).default.weights), rand = rng(1000 + +arg('seed', 1)), n = {}, times = [], depths = [], mean = v => +(v.reduce((a, b) => a + b, 0) / (v.length || 1)).toFixed(2); let up = 1, fly = newFly(cord);
  const tries = +arg('tries', 24); for (let k = 0; k < tries; k++) { const a = answer(steering, { fly, rand, blind, anywhere: process.argv.includes('--anywhere') }); n[a.end] = (n[a.end] || 0) + 1; up = Math.min(up, a.up); if (a.end === 'fell over') { fly.free(); fly = newFly(cord); } if (a.end === 'right') { times.push(a.seconds); depths.push(a.depth); } }
  console.log(JSON.stringify({ tries, ...n, seconds: mean(times), slowest: +Math.max(0, ...times).toFixed(1), mmInside: mean(depths), leastUpright: +up.toFixed(2) }));
}
