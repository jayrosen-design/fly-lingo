// Where to walk and when to press, decided by what the fly's eye sees. One layer: each of
// the 750 ommatidia of the app's fly eye reports how much of its view the chosen word fills,
// saturating as a photoreceptor does, and four outputs read them all: stride, turn, and a
// press with either front foot.
// The weights were learned from reward alone (tools/train-steering.mjs).
// Lengths are in the app's units, 1.2 to a millimetre of the model.
import { hexLattice } from '../reader/reader.js';
import learned from './steering-weights.js';

const N = 750;
const EYE = { up: 1.35, ahead: 1.95, down: 0.6 }; // the eye camera on the app's fly; `down` is its tilt, rad
export const AGAIN = 0.3; // s to walk on after a press that touched no word; without it, a press that misses can miss in the same way for ever
const BLUR = 5 / 2.355; // degrees: each ommatidium's view is a Gaussian 5° wide at half height
const HALF = 0.1; // the share of its view that brings an ommatidium to half its response
const FAR = 200; // nothing on the phone is further than this
export const OUTPUTS = ['stride', 'turn', 'press left', 'press right'];

// where each ommatidium looks at the glass: seven rays that sum up its Gaussian view, [ommatidium, weight, left, ahead], nearest first
const rays = [];
export const lattice = hexLattice(N, 4.5); // degrees right and up from the eye's axis
for (let i = 0; i < N; i += 1) {
  for (let r = 0; r < 7; r += 1) {
    const a = r * Math.PI / 3;
    const right = lattice.x[i] + (r ? 2 * BLUR * Math.cos(a) : 0);
    const up = lattice.y[i] + (r ? 2 * BLUR * Math.sin(a) : 0);
    const off = Math.hypot(right, up) || 1e-9;
    const s = Math.sin(off * Math.PI / 180) / off;
    const c = Math.cos(off * Math.PI / 180);
    const fall = Math.sin(EYE.down) * c - Math.cos(EYE.down) * s * up; // how steeply the ray goes down
    const far = EYE.up / fall;
    if (fall > 0 && far < FAR) rays.push([i, r ? 1 / 12 : 1 / 2, -far * s * right, EYE.ahead + far * (Math.cos(EYE.down) * c + Math.sin(EYE.down) * s * up)]);
  }
}
const RAYS = Float32Array.from(rays.sort((a, b) => a[3] - b[3]).flat());

export class Steering {
  constructor(weights = learned.weights) { // four rows of 751: every ommatidium, then the resting level
    this.w = weights.map(row => Float32Array.from(row));
    this.light = new Float32Array(N + 1);
    this.light[N] = 1;
    this.out = new Float32Array(4);
  }

  // the word's edges on the glass, [x0, z0, x1, z1], from a fly at x, z that faces along (sin yaw, cos yaw)
  look(x, z, yaw, word) {
    const { light } = this;
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const corners = [0, 2].flatMap(i => [1, 3].map(j => (word[i] - x) * s + (word[j] - z) * c)); // how far ahead each is
    const near = Math.min(...corners);
    const far = Math.max(...corners);
    let k = 0;
    for (let step = 4 << 12; step >= 4; step >>= 1) if (k + step <= RAYS.length && RAYS[k + step - 1] < near) k += step;
    light.fill(0, 0, N);
    for (; k < RAYS.length && RAYS[k + 3] <= far; k += 4) {
      const px = x + RAYS[k + 3] * s + RAYS[k + 2] * c;
      const pz = z + RAYS[k + 3] * c - RAYS[k + 2] * s;
      if (px >= word[0] && px <= word[2] && pz >= word[1] && pz <= word[3]) light[RAYS[k]] += RAYS[k + 1];
    }
    for (let i = 0; i < N; i += 1) light[i] *= (1 + HALF) / (light[i] + HALF);
  }

  // stride and turn in cm a step, as walker.js takes them; press is null, 0 for the left front foot or 1 for the right
  act() {
    const { light, out } = this;
    this.w.forEach((row, o) => { let sum = 0; for (let i = 0; i <= N; i += 1) sum += row[i] * light[i]; out[o] = sum; });
    const best = out[2] > out[3] ? 0 : 1;
    return { stride: 0.025 + 0.075 * Math.tanh(out[0]), turn: 0.1 * Math.tanh(out[1]), press: out[2 + best] > 0 ? best : null };
  }
}
