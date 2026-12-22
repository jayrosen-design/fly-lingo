// The teacher: a small Decoupled Decision Transformer that picks the print size of the next word.
// Pure module with no DOM and no dependencies, so the page and tools/tutor-experiment.mjs run the same code. Trained by tools/train-tutor.py.
//
//   one token a word: which word, the word before it, the size that was shown, which of its three parts were read right
//   → two layers of causal attention → layer norm scaled and shifted by the latest return-to-go → one score for each of six sizes
//
// "Decoupled" (Wang et al. 2026, arXiv 2601.15953): the layers never see the return-to-go. Only its latest value is used, at the last step.

export const WORDS = 6, LEVELS = 6, TURNS = 96, INPUTS = 2 * WORDS + LEVELS + 3;

// The lesson so far, as the model sees it. `history` holds { word, level, right: [1, 0, 1] } for every finished word.
export function token(history, t, word) {
  const x = new Float32Array(INPUTS), last = history[t - 1]; x[word] = 1;
  if (last) { x[WORDS + last.word] = 1; x[2 * WORDS + last.level] = 1; last.right.forEach((ok, i) => { x[2 * WORDS + LEVELS + i] = ok; }); }
  return x;
}

export const affine = (x, { w, b }) => { const n = b.length, y = Float64Array.from(b); for (let i = 0; i < x.length; i++) { const v = x[i]; if (v) for (let j = 0; j < n; j++) y[j] += v * w[i * n + j]; } return y; };
const norm = x => { let m = 0, s = 0; for (const v of x) m += v; m /= x.length; for (const v of x) s += (v - m) ** 2; s = Math.sqrt(s / x.length + 1e-5); return x.map(v => (v - m) / s); };
const scaled = (x, { g, b }) => norm(x).map((v, i) => v * g[i] + b[i]);
export const gelu = x => x.map(v => 0.5 * v * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (v + 0.044715 * v ** 3))));

// Reads one word at a time and keeps the keys and values of the words before it, so each choice costs one step, not a whole lesson.
export class Teacher {
  constructor(model) { this.model = model; this.restart(); }
  restart() { this.history = []; this.past = this.model.layers.map(() => []); this.state = null; }
  // scores for the six print sizes of `word`, given everything recorded so far and the return still wanted
  scores(word, toGo) {
    const { model, history, past } = this, t = history.length, H = model.heads;
    if (!this.state || this.state.t !== t) {
      let x = affine(token(history, t, word), model.input).map((v, i) => v + model.place[t * model.width + i]);
      model.layers.forEach((L, l) => {
        const n = scaled(x, L.norm1), q = affine(n, L.q), d = q.length / H; past[l][t] = { k: affine(n, L.k), v: affine(n, L.v) }; const out = new Float64Array(q.length);
        for (let h = 0; h < H; h++) {
          const e = past[l].map(({ k }) => { let s = 0; for (let i = h * d; i < (h + 1) * d; i++) s += q[i] * k[i]; return s / Math.sqrt(d); }), top = Math.max(...e), p = e.map(v => Math.exp(v - top)), sum = p.reduce((a, b) => a + b, 0);
          past[l].forEach(({ v }, j) => { for (let i = h * d; i < (h + 1) * d; i++) out[i] += p[j] / sum * v[i]; });
        }
        const a = affine(out, L.out); x = x.map((v, i) => v + a[i]); const f = affine(gelu(affine(scaled(x, L.norm2), L.up)), L.down); x = x.map((v, i) => v + f[i]);
      });
      this.state = { t, x: norm(x) };
    }
    const c = affine(gelu(affine([toGo], model.wish)), model.steer), w = model.width; // the only place the return-to-go comes in
    return affine(this.state.x.map((v, i) => v * (1 + c[i]) + c[w + i]), model.size);
  }
  // Pick a size for `word`. The scores say which size was shown before a return like this one, which mixes two things: what the teachers in
  // the training lessons tended to do, and which sizes good returns follow. Taking away the scores for a middling return (`usual`) leaves
  // the second. `focus` says how strictly to follow it: 0 picks at random. Both returns are in the model's own units.
  choose(word, wanted, usual, random, focus) {
    const high = this.scores(word, wanted), mid = this.scores(word, usual), s = high.map((v, i) => focus * (v - mid[i])), top = Math.max(...s), p = Array.from(s, v => Math.exp(v - top)), sum = p.reduce((a, b) => a + b, 0);
    let u = random() * sum, level = 0; while (level < p.length - 1 && (u -= p[level]) > 0) level++;
    return { level, chances: p.map(v => v / sum) };
  }
  record(word, level, right) { this.scores(word, 0); this.history.push({ word, level, right }); }
  get full() { return this.history.length >= TURNS; }
}

// the model files keep every matrix as { f32: base64 of little-endian Float32 }
export function unpack(json) {
  const floats = s => new Float32Array((typeof Buffer === 'undefined' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : Uint8Array.from(Buffer.from(s, 'base64'))).buffer);
  const walk = v => !v || typeof v !== 'object' ? v : v.f32 ? floats(v.f32) : Array.isArray(v) ? v.map(walk) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
  return walk(json);
}
