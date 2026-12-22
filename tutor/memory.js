// The memory of the student: a trained mLSTM, the matrix-memory cell of xLSTM (Beck et al. 2024, arXiv 2405.04517), with a few heads.
// It reads the fly's answers one by one and says, before each answer, how likely the fly is to get it right (knowledge tracing).
// Pure module with no DOM and no dependencies. Trained by tools/train-memory.py; the specification's equations, with its stabiliser:
//
//   C ← f C + i v kᵀ      n ← f n + i k      m ← max(log f + m, log i)      read-out o · C q / max(|nᵀ q|, 1)

import { affine, gelu } from './tutor.js';

const LEVELS = 6, sigmoid = x => 1 / (1 + Math.exp(-x));

export class Memory {
  constructor(model) { this.model = model; this.restart(); }
  restart() { const { heads: H, key: d } = this.model; this.C = new Float64Array(H * d * d); this.n = new Float64Array(H * d); this.m = new Float64Array(H).fill(-30); this.last = null; }
  // the chance of a right answer to `part` at `level`, given every answer recorded so far. Reading the question also files the last answer.
  expect(part, level) {
    const { model, C, n, m } = this, { parts, heads: H, key: d } = model, P = parts.length, x = new Float32Array(2 * (P + LEVELS) + 2); x[parts.indexOf(part)] = 1; x[P + level] = 1;
    if (this.last) { const at = P + LEVELS; x[at + parts.indexOf(this.last.part)] = 1; x[at + P + this.last.level] = 1; x[at + P + LEVELS + (this.last.right ? 0 : 1)] = 1; }
    const e = gelu(affine(x, model.embed)), [q, k, v, i, f, o] = ['q', 'k', 'v', 'input', 'forget', 'output'].map(g => affine(e, model[g])), y = new Float64Array(H * d + e.length);
    for (let h = 0; h < H; h++) { // each head is a memory of its own
      const at = h * d, stay = m[h] - Math.log1p(Math.exp(-f[h])); m[h] = Math.max(stay, i[h]); const keep = Math.exp(stay - m[h]), add = Math.exp(i[h] - m[h]); let nq = 0;
      for (let b = at; b < at + d; b++) { n[b] = keep * n[b] + add * k[b]; nq += n[b] * q[b]; }
      const under = Math.max(Math.abs(nq), Math.exp(-m[h]));
      for (let a = 0; a < d; a++) { let s = 0; for (let b = 0; b < d; b++) { const c = (at + a) * d + b; C[c] = keep * C[c] + add * v[at + a] * k[at + b]; s += C[c] * q[at + b]; } y[at + a] = sigmoid(o[at + a]) * s / under; }
    }
    y.set(e, H * d); return sigmoid(affine(gelu(affine(y, model.mix)), model.answer)[0]);
  }
  record(part, level, right) { this.last = { part, level, right }; }
}
