// The neural reader: a fly that learns to recognise word parts from what its compound eye sees.
// Pure module with no DOM and no dependencies, so the page and tools/reader-experiment.mjs run the same code.
//
//   tile image → ommatidia → ON and OFF channels, one set per head movement → Kenyon cells → one output neuron per meaning
//
// What is measured biology, what is a simplification:
//   · 750 ommatidia 4.5° apart, and glimpses shifted by a fraction of that: the project's requirement document, after Juusola et al. 2017.
//   · about 2,000 Kenyon cells with random inputs, few active at once: Caron et al. 2013; Lin et al. 2014. Six inputs each and a 5° blur
//     are assumptions; those papers and Juusola et al. give 2 to 11 inputs, 7 on average, and 4.0° to 8.1°.
//   · learning is the project's rule Δw = η(R − V), η = 0.22, applied to the synapses of the active Kenyon cells only.
//   · In a real fly only about 8% of Kenyon cells are mainly visual (Ganguly et al. 2024). Here all of them are, unless `kcs` is lowered.
//   · The wiring is random unless `fields` holds the wiring traced from a real fly's eye to its visual Kenyon cells (tools/eye-wiring.py).
//     Then every cell answers on every head movement, and compares its input with its own usual level.

export const DEFAULTS = {
  spacing: 4.5,      // degrees between neighbouring ommatidia
  acceptance: 5.0,   // full width at half maximum of one ommatidium, degrees
  ommatidia: 750,
  distance: 5,       // eye to glass, mm
  glimpses: 6,       // head movements per tile
  sweep: 2.25,       // how far the head moves each time, degrees (half the spacing); 0 holds the head still
  sustain: 0,        // 0: early visual neurons signal only change, so a still image fades; 1: they signal the image itself
  aim: 1.5,          // standard deviation of the aiming error on each axis, degrees
  noise: 0.08,       // photoreceptor noise, in units of contrast
  kcs: 2000,         // Kenyon cells
  claws: 6,          // inputs per Kenyon cell
  active: 0.05,      // fraction of Kenyon cells left active by inhibition
  eta: 0.22,         // learning rate of Δw = η(R − V)
  temperature: 0.08, // softness of the choice between tiles
  fields: null,      // traced wiring: for each cell, a weight for ON and for OFF at every ommatidium; sets `kcs`, and replaces the random claws
  direct: false,     // true skips the Kenyon cells and learns straight from the ON and OFF channels
};

// mulberry32: a small seeded generator, so every simulated fly can be reproduced from its seed
export function rng(seed) {
  let a = seed >>> 0;
  const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let spare = null;
  u.normal = () => { if (spare !== null) { const s = spare; spare = null; return s; } const r = Math.sqrt(-2 * Math.log(1 - u())), th = 2 * Math.PI * u(); spare = r * Math.sin(th); return r * Math.cos(th); };
  u.int = n => Math.floor(u() * n);
  return u;
}

// ---------- the eye ----------
// The `n` lattice points nearest the axis, on a hexagonal grid `spacing` degrees apart, with each one's six neighbours.
export function hexLattice(n, spacing) {
  const pts = [], R = Math.ceil(Math.sqrt(n)) + 2;
  for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) pts.push({ q, r, x: spacing * (q + r / 2), y: spacing * r * Math.sqrt(3) / 2 });
  pts.sort((a, b) => (a.x * a.x + a.y * a.y) - (b.x * b.x + b.y * b.y) || a.r - b.r || a.q - b.q); pts.length = n;
  const at = new Map(pts.map((p, i) => [`${p.q},${p.r}`, i]));
  const neighbours = pts.map(p => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([a, b]) => at.get(`${p.q + a},${p.r + b}`)).filter(i => i !== undefined));
  // the same list six to a row, padded with index n, which always holds zero, so the inner loops need no bounds checks
  const six = new Int32Array(n * 6).fill(n); neighbours.forEach((q, i) => q.forEach((j, k) => { six[i * 6 + k] = j; }));
  return { x: Float32Array.from(pts, p => p.x), y: Float32Array.from(pts, p => p.y), neighbours, six, count: Float32Array.from(neighbours, q => q.length), n };
}

// where the head points: straight ahead, then around a small ring; with six movements every step is `sweep` degrees long
export function glimpsePath(count, sweep) {
  return Array.from({ length: count + 1 }, (_, k) => k === 0 ? [0, 0] : [sweep * Math.cos((k - 1) * 2 * Math.PI / count), sweep * Math.sin((k - 1) * 2 * Math.PI / count)]);
}

// An image is { w, h, data, mmPerPx, surround }: data is luminance 0 to 1, row by row; outside it the page is `surround`.
// Each tile is projected once into the eye's own angular coordinates and blurred once by the ommatidium's Gaussian acceptance
// function; every ommatidium on every glimpse then reads one interpolated value from that map.
const STEP = 0.5, HALF = 84, SIDE = 2 * HALF / STEP + 1;   // the map covers ±84° in half-degree steps
const maps = new WeakMap();
export function angularMap(img, distance, acceptance) {
  const key = distance + '/' + acceptance, kept = maps.get(img); if (kept && kept.key === key) return kept.map;   // one view per tile: each map is 0.45 MB
  const { w, h, data, mmPerPx, surround } = img, d = distance / mmPerPx, D2R = Math.PI / 180, SUB = 3, m = new Float32Array(SIDE * SIDE);
  const at = (u, v) => {   // flat screen: distance from the axis grows as tan(angle)
    const ecc = Math.hypot(u, v); if (ecc > 85) return surround; const g = ecc < 1e-6 ? d * D2R : d * Math.tan(ecc * D2R) / ecc, px = w / 2 + u * g - 0.5, py = h / 2 + v * g - 0.5, x0 = Math.floor(px), y0 = Math.floor(py);
    if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) return surround; const fx = px - x0, fy = py - y0, o = y0 * w + x0;
    return (data[o] * (1 - fx) + data[o + 1] * fx) * (1 - fy) + (data[o + w] * (1 - fx) + data[o + w + 1] * fx) * fy;
  };
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {   // average 3 × 3 rays per cell, so fine strokes are not skipped from far away
    let s = 0; for (let b = 0; b < SUB; b++) for (let a = 0; a < SUB; a++) s += at((i + (a - 1) / SUB) * STEP - HALF, (j + (b - 1) / SUB) * STEP - HALF); m[j * SIDE + i] = s / (SUB * SUB);
  }
  const sigma = acceptance / 2.3548 / STEP, R = Math.ceil(3 * sigma), k = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * sigma * sigma))), sum = k.reduce((x, y) => x + y, 0), t = new Float32Array(SIDE * SIDE);
  const clamp = i => i < 0 ? 0 : i >= SIDE ? SIDE - 1 : i;
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { let s = 0; for (let q = -R; q <= R; q++) s += k[q + R] * m[j * SIDE + clamp(i + q)]; t[j * SIDE + i] = s / sum; }
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { let s = 0; for (let q = -R; q <= R; q++) s += k[q + R] * t[clamp(j + q) * SIDE + i]; m[j * SIDE + i] = s / sum; }
  maps.set(img, { key, map: m }); return m;
}
export class Eye {
  constructor(p) { this.p = p; this.lattice = hexLattice(p.ommatidia, p.spacing); }
  // luminance caught by every ommatidium with the head turned by (yaw, pitch) degrees, `distance` mm above the image centre
  sample(img, yaw, pitch, out = new Float32Array(this.lattice.n)) {
    const { x, y, n } = this.lattice, m = angularMap(img, this.p.distance, this.p.acceptance);
    for (let i = 0; i < n; i++) {
      const u = Math.min(SIDE - 2, Math.max(0, (x[i] + yaw + HALF) / STEP)), v = Math.min(SIDE - 2, Math.max(0, (y[i] + pitch + HALF) / STEP)), x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, o = y0 * SIDE + x0;
      out[i] = (m[o] * (1 - fx) + m[o + 1] * fx) * (1 - fy) + (m[o + SIDE] * (1 - fx) + m[o + SIDE + 1] * fx) * fy;
    }
    return out;
  }
}

// ---------- the circuit ----------
// the traced wiring as stored, one signed byte per weight, with every cell's weights adding up to 1 in size
export function unpackFields(bytes, ommatidia = DEFAULTS.ommatidia) {
  const row = 2 * ommatidia, f = Float32Array.from(new Int8Array(bytes)); for (let a = 0; a < f.length; a += row) { let s = 0; for (let j = 0; j < row; j++) s += Math.abs(f[a + j]); for (let j = 0; j < row; j++) f[a + j] /= s; }
  return f;
}
export class Reader {
  constructor(options = {}, seed = 1) {
    const p = this.p = { ...DEFAULTS, ...options }; if (p.fields) p.kcs = p.fields.length / (2 * p.ommatidia);
    this.seed = seed; this.wiring = rng(seed * 7919 + 13); this.rand = rng(seed * 104729 + 71);
    this.eye = new Eye(p); this.path = glimpsePath(p.glimpses, p.sweep);
    this.perGlimpse = p.ommatidia * 2; this.channels = new Float32Array(this.perGlimpse * p.glimpses);
    this.raw = this.path.map(() => new Float32Array(p.ommatidia));   // luminance on each glimpse, kept for display
    // each Kenyon cell listens to `claws` random channels: any place, ON or OFF, any glimpse
    this.claws = new Uint32Array(p.kcs * p.claws); for (let i = 0; i < this.claws.length; i++) this.claws[i] = this.wiring.int(this.channels.length);
    this.drive = new Float32Array(p.kcs); this.usual = new Float32Array(p.kcs); this.tiles = 0; this.outputs = new Map();   // meaning → synapse weights from every Kenyon cell
    this.taps = 0;
    this.grain = Float32Array.from({ length: 1 << 16 }, () => p.noise * this.rand.normal());   // photoreceptor noise, read from a random place on every glimpse
  }
  weights(meaning) { let w = this.outputs.get(meaning); if (!w) this.outputs.set(meaning, w = new Float32Array(this.p.direct ? this.channels.length : this.p.kcs)); return w; }

  // Look at one tile. Every head movement gives each ommatidium a contrast; early neurons pass on how it changed since the last
  // one (plus `sustain` of the image itself), compare it with their neighbours, pool a little, and split into ON and OFF.
  look(img) {
    const { p, rand, channels } = this, N = p.ommatidia, { six, count } = this.eye.lattice, keep = 1 - p.sustain, ax = p.aim * rand.normal(), ay = p.aim * rand.normal();
    let c = this.c0 ||= new Float32Array(N), before = this.c1 ||= new Float32Array(N); const d = this.d ||= new Float32Array(N + 1), e = this.e ||= new Float32Array(N + 1);
    this.path.forEach(([gx, gy], g) => {
      [c, before] = [before, c];
      const r = this.eye.sample(img, ax + gx, ay + gy, this.raw[g]), q0 = rand.int(this.grain.length - N); let mean = 0; for (let i = 0; i < N; i++) mean += r[i]; mean = mean / N + 0.02;
      for (let i = 0; i < N; i++) c[i] = (r[i] - mean) / mean + this.grain[q0 + i];
      if (g === 0) return;   // the starting view only sets what the next one is compared with
      for (let i = 0; i < N; i++) d[i] = c[i] - keep * before[i];
      for (let i = 0, a = 0; i < N; i++, a += 6) e[i] = d[i] - (d[six[a]] + d[six[a + 1]] + d[six[a + 2]] + d[six[a + 3]] + d[six[a + 4]] + d[six[a + 5]]) / count[i];
      const o = (g - 1) * this.perGlimpse;
      for (let i = 0, a = 0; i < N; i++, a += 6) { const v = (e[i] + 0.5 * (e[six[a]] + e[six[a + 1]] + e[six[a + 2]] + e[six[a + 3]] + e[six[a + 4]] + e[six[a + 5]])) / (1 + 0.5 * count[i]); channels[o + i] = v > 0 ? v : 0; channels[o + N + i] = v < 0 ? -v : 0; }
    });
    return this.encode();
  }
  // Kenyon cells: sum the claws, then inhibition keeps only the most strongly driven few
  encode() {
    const { p, claws, drive, channels } = this;
    if (p.direct) { let q = 0; for (const v of channels) q += v * v; const f = 1 / Math.sqrt(q || 1); return { idx: this.all ||= Uint32Array.from(channels, (_, i) => i), val: Float32Array.from(channels, v => v * f) }; }
    if (p.fields) return this.encodeTraced();
    for (let k = 0, a = 0; k < p.kcs; k++) { let s = 0; for (let j = 0; j < p.claws; j++) s += channels[claws[a++]]; drive[k] = s; }
    const keep = Math.max(1, Math.round(p.active * p.kcs));
    if (keep >= p.kcs) { let q = 0; for (let k = 0; k < p.kcs; k++) q += drive[k] * drive[k]; const f = 1 / Math.sqrt(q || 1); return { idx: Uint32Array.from(drive, (_, k) => k), val: Float32Array.from(drive, v => v * f) }; }
    const sorted = (this.sorted ||= new Float32Array(p.kcs)); sorted.set(drive); sorted.sort(); const bar = sorted[p.kcs - keep], idx = new Uint32Array(keep); let n = 0;
    for (let k = 0; k < p.kcs && n < keep; k++) if (drive[k] > bar) idx[n++] = k;
    for (let k = 0; k < p.kcs && n < keep; k++) if (drive[k] === bar) idx[n++] = k;
    return { idx, val: new Float32Array(keep).fill(1 / Math.sqrt(keep)) };
  }
  // Traced wiring: on each head movement the few cells furthest above their own usual input fire, and the code counts how often each did.
  encodeTraced() {
    const { p, channels, usual } = this, w = p.fields, keep = Math.max(1, Math.round(p.active * p.kcs)), n = this.perGlimpse, share = 1 / Math.min(++this.tiles, 500), val = new Float32Array(p.kcs), sorted = this.sorted ||= new Float32Array(p.kcs);
    const drives = this.drives ||= Array.from({ length: p.glimpses }, () => new Float32Array(p.kcs));
    const at = this.at ||= new Uint32Array(n), v = this.v ||= new Float32Array(n);
    drives.forEach((d, g) => {
      let m = 0; for (let j = 0; j < n; j++) { const c = channels[g * n + j]; if (c) { at[m] = j; v[m++] = c; } }   // at every ommatidium one of the two is zero
      for (let k = 0, a = 0; k < p.kcs; k++, a += n) { let s = 0; for (let j = 0; j < m; j++) s += w[a + at[j]] * v[j]; d[k] = s; }
    });
    for (let k = 0; k < p.kcs; k++) { let s = 0; for (const d of drives) s += d[k]; usual[k] += share * (s / p.glimpses - usual[k]); }
    for (const d of drives) { for (let k = 0; k < p.kcs; k++) d[k] -= usual[k]; sorted.set(d); sorted.sort(); const bar = sorted[p.kcs - keep]; for (let k = 0; k < p.kcs; k++) if (d[k] >= bar) val[k]++; }
    let q = 0; for (const v of val) q += v * v; const idx = Uint32Array.from(val.keys()).filter(k => val[k]), f = 1 / Math.sqrt(q); return { idx, val: Float32Array.from(idx, k => val[k] * f) };
  }
  value(meaning, code) { const w = this.weights(meaning); let v = 0; for (let i = 0; i < code.idx.length; i++) v += w[code.idx[i]] * code.val[i]; return v; }

  // look at every tile, then choose: softly while learning, by the highest value when `greedy`. Tied values favour later tiles,
  // so callers shuffle the tiles.
  choose(meaning, images, greedy = false) {
    const codes = images.map(im => this.look(im)), values = codes.map(c => this.value(meaning, c)); let pick = 0;
    if (greedy) values.forEach((v, i) => { if (v > values[pick] || (v === values[pick] && this.rand() < 0.5)) pick = i; });
    else { const m = Math.max(...values), e = values.map(v => Math.exp((v - m) / this.p.temperature)); let u = this.rand() * e.reduce((a, b) => a + b, 0); while (pick < e.length - 1 && (u -= e[pick]) > 0) pick++; }
    return { pick, values, codes };
  }
  // Dopamine carries the surprise R − V. Codes have unit length, so seeing the same view again gives V + η(R − V): the app's memory rule.
  learn(meaning, code, reward) {
    const V = this.value(meaning, code), w = this.weights(meaning), d = this.p.eta * (reward - V);
    for (let i = 0; i < code.idx.length; i++) w[code.idx[i]] += d * code.val[i];
    this.taps++; return { V, surprise: reward - V };
  }
}
