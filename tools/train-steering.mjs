// Teaches the fly where to walk and when to press, by reward alone, and writes body/steering-weights.js.
//   node train-steering.mjs ../body/steering-weights.js [--seed 1] [--updates 800]
// 128 flies practise at once on a stand-in for the physics body: speed and turning follow the commands with a lag, a press lands
// 0.24 s later, 0.8 mm ahead of the foot (all measured on the physics body), and every fly's body answers a little differently. A quarter of the flies
// answer like the app's posed fly: slower, with no lag.
// Touching the chosen word pays a half at its very edge, rising to 1 where the foot lands 4 units (about 3 mm) or more inside it.
// Touching another word, or leaving the glass, pays nothing and ends the try. Nothing says how to walk there.
// The rule is actor-critic: a change in the expected reward (the dopamine signal) strengthens or weakens whatever each output just tried.
import fs from 'node:fs'; import { Steering, OUTPUTS } from '../body/steering.js'; import { rng } from '../reader/reader.js';
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : +process.argv[i + 1]; };
const PX = 390 / 64, DT = 0.05, N = 750;
export const UNIT = 1.2, GLASS = [0, 0, 390, 844].map(v => v / PX), WORDS = [[16, 400, 187, 550], [203, 400, 374, 550], [16, 566, 187, 716], [203, 566, 374, 716]].map(r => r.map(v => v / PX));
export const FOOT = { left: 1.7, ahead: 1.6 + 0.79 * UNIT }, within = (r, x, z, m = 0) => x >= r[0] - m && x <= r[2] + m && z >= r[1] - m && z <= r[3] + m;

export class Practice { // one fly, one word at a time
  constructor(rand) { this.rand = rand; this.start(); }
  start(near = this.rand() < 0.6) { const { rand } = this, g = () => rand.normal(), u = () => rand(); Object.assign(this, { goal: Math.floor(u() * 4), v: 0, spin: 0, t: 0, pressing: 0, foot: 0, yaw: u() * 2 * Math.PI, speed: 0.75 + 0.35 * u(), agility: 0.5 + 0.6 * u(), lag: 0.15 + 0.2 * u(), drift: 0.1 * g() }); if (u() < 0.25) Object.assign(this, { speed: 0.52, agility: 0.94, lag: 1, drift: 0 });
    const r = near ? WORDS[Math.floor(u() * 4)] : [GLASS[0] + 2, GLASS[1] + 2, GLASS[2] - 2, GLASS[3] - 2]; this.x = r[0] + u() * (r[2] - r[0]); this.z = r[1] + u() * (r[3] - r[1]); }
  // returns the reward, and sets `over` when the try has ended
  step({ stride, turn, press }) { const { rand } = this; this.over = null; this.t += DT; if (press !== null && !this.pressing) { this.pressing = 5; this.foot = press; }
    const go = this.pressing ? 0 : stride * 113 * UNIT * this.speed, spin = this.pressing ? 0 : turn * 42.5 * this.agility + (stride ? this.drift : 0);
    this.v += this.lag * (go - this.v); this.spin += this.lag * (spin - this.spin); const v = this.v + (Math.abs(this.v) > 1 ? 2 * rand.normal() : 0), side = 0.06 * this.v * rand.normal(); this.yaw += (this.spin + 0.05 * this.spin * rand.normal()) * DT; const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.x += (v * s + side * c) * DT; this.z += (v * c - side * s) * DT;
    if (this.pressing && --this.pressing === 0) { const l = (this.foot ? -1 : 1) * FOOT.left + 0.1 * rand.normal(), f = FOOT.ahead + 0.15 * rand.normal(), x = this.x + f * s + l * c, z = this.z + f * c - l * s, on = WORDS.findIndex(r => within(r, x, z)); if (on >= 0) { const w = WORDS[on]; this.over = on === this.goal ? 'right' : 'wrong'; this.depth = Math.min(x - w[0], w[2] - x, z - w[1], w[3] - z); return on === this.goal ? 0.5 + 0.5 * Math.min(1, this.depth / 4) : 0; } }
    if (!within(GLASS, this.x, this.z)) this.over = 'fell off'; else if (this.t > 12) this.over = 'too slow'; return 0; }
}
export function score(steering, tries = 2000, seed = 99, near) { // near: start on one of the words, as in the page, or (false) anywhere on the glass
  const rand = rng(seed), fly = new Practice(rand), n = {}; let t = 0, depth = 0; for (let k = 0; k < tries; k++) { fly.start(near); while (true) { steering.look(fly.x, fly.z, fly.yaw, WORDS[fly.goal]); fly.step(steering.act()); if (fly.over) break; } n[fly.over] = (n[fly.over] || 0) + 1; if (fly.over === 'right') { t += fly.t; depth += fly.depth; } } return { share: (n.right || 0) / tries, seconds: t / (n.right || 1), depth: depth / (n.right || 1), ...n }; }

if (process.argv[1].endsWith('train-steering.mjs')) {
  const FLIES = 128, STEPS = 40, GAMMA = 0.99, LAMBDA = 0.95, M = N + 1, seed = arg('seed', 1), rand = rng(seed), S = new Steering(OUTPUTS.map((_, o) => { const r = new Float32Array(M); if (o > 1) r[N] = -4; return r; })), out = process.argv[2];
  const value = new Float32Array(M), W = [...S.w, value], adam = W.map(() => [new Float32Array(M), new Float32Array(M)]), flies = Array.from({ length: FLIES }, () => new Practice(rand));
  const seen = () => { const at = [], much = []; S.light.forEach((v, i) => { if (v) { at.push(i); much.push(v); } }); return { at, much }; }, A = Array.from({ length: FLIES * STEPS }), all = arg('updates', 800), history = []; const curve = []; let updates = 0;
  const dot = (w, { at, much }) => { let s = 0; for (let i = 0; i < at.length; i++) s += w[at[i]] * much[i]; return s; }, sig = v => 1 / (1 + Math.exp(-v));
  while (updates < all) {
    const left = Math.min(1, (1 - updates / all) / 0.8), vary = 0.12 + 0.38 * left, doubt = 0.2 + 0.8 * left; // tries things out less and less over the last four fifths: how much stride and turn vary, and how unsure a press is
    for (let t = 0; t < STEPS; t++) for (let k = 0; k < FLIES; k++) { const f = flies[k], busy = f.pressing > 0; S.look(f.x, f.z, f.yaw, WORDS[f.goal]); const x = seen(), o = S.w.map(w => dot(w, x)), a = [o[0] + vary * rand.normal(), o[1] + vary * rand.normal()], p = [sig(o[2] / doubt), sig(o[3] / doubt)], pl = p[0] * (1 - p[1] / 2), pr = p[1] * (1 - p[0] / 2), u = rand(), press = busy ? null : u < pl ? 0 : u < pl + pr ? 1 : null;
      const r = f.step({ stride: 0.025 + 0.075 * Math.tanh(a[0]), turn: 0.1 * Math.tanh(a[1]), press }); A[k * STEPS + t] = { x, o, a, p, press, busy, r, over: f.over, v: dot(value, x) }; if (f.over) { history.push(f.over); f.start(); } }
    // advantage: how much better things went than the critic expected
    let sum = 0, sq = 0; for (let k = 0; k < FLIES; k++) { const f = flies[k]; S.look(f.x, f.z, f.yaw, WORDS[f.goal]); let next = dot(value, seen()), adv = 0; for (let t = STEPS - 1; t >= 0; t--) { const a = A[k * STEPS + t], live = a.over ? 0 : 1; adv = a.r + GAMMA * next * live - a.v + GAMMA * LAMBDA * live * adv; a.adv = adv; next = a.v; sum += adv; sq += adv * adv; } }
    const n = FLIES * STEPS, mean = sum / n, sd = Math.sqrt(sq / n - mean * mean) + 1e-6, G = W.map(() => new Float32Array(M));
    for (let j = 0; j < n; j++) { const a = A[j], d = (a.adv - mean) / sd, g = [0, 0, 0, 0, a.adv * 2]; if (!a.busy) { for (const i of [0, 1]) g[i] = d * (a.a[i] - a.o[i]) / vary ** 2; const [p, q] = a.p, pl = p * (1 - q / 2), pr = q * (1 - p / 2), no = Math.max(1e-6, 1 - pl - pr), dp = a.press === 0 ? 1 / p : a.press === 1 ? -q / 2 / pr : (-(1 - q / 2) + q / 2) / no, dq = a.press === 1 ? 1 / q : a.press === 0 ? -p / 2 / pl : (-(1 - p / 2) + p / 2) / no; g[2] = d * dp * p * (1 - p) / doubt; g[3] = d * dq * q * (1 - q) / doubt; }
      const { at, much } = a.x; for (let i = 0; i < at.length; i++) for (let o = 0; o < 5; o++) G[o][at[i]] += g[o] * much[i] / n; }
    updates++; const rate = arg('rate', 0.004) * Math.max(0.1, left);
    // One update may not move an output by more than a fifth of how much it varies from try to try. A near word fills hundreds of ommatidia, so without this limit one bad update can undo everything.
    W.forEach((w, o) => { const [m, v] = adam[o], step = new Float32Array(M), most = 0.2 * [vary, vary, doubt, doubt, 0.5][o]; let moved = 0;
      for (let i = 0; i < M; i++) { m[i] = 0.9 * m[i] + 0.1 * G[o][i]; v[i] = 0.999 * v[i] + 0.001 * G[o][i] ** 2; step[i] = rate * (o === 4 ? 0.3 : 1) * m[i] / (1 - 0.9 ** updates) / (Math.sqrt(v[i] / (1 - 0.999 ** updates)) + 1e-8); }
      for (let j = 0; j < n; j += 8) moved += dot(step, A[j].x) ** 2 / (n / 8); const cut = Math.min(1, most / Math.sqrt(moved)); for (let i = 0; i < M; i++) w[i] += cut * step[i]; });
    if (updates % 100 === 0) { const h = history.splice(0), c = k => h.filter(x => x === k).length / h.length; const e = score(S, 100, 5); curve.push([updates * n, +e.share.toFixed(3)]); console.log(`${updates} updates, practice: right ${c('right').toFixed(2)} wrong ${c('wrong').toFixed(2)} off ${c('fell off').toFixed(2)} slow ${c('too slow').toFixed(2)} | on its own: ${e.share.toFixed(2)}, ${e.seconds.toFixed(1)} s`); }
  }
  fs.writeFileSync(out, `export default ${JSON.stringify({ made: 'tools/train-steering.mjs', seed, steps: updates * FLIES * STEPS, curve, weights: S.w.map(r => Array.from(r, v => +v.toFixed(3))) })};\n`); console.log(JSON.stringify(score(S)));
}
