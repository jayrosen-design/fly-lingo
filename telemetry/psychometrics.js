// Item response estimation for stored answers. Pure module, no dependencies; checked against data with known answers in tools/unit.
//   calibrate     the Rasch model by marginal maximum likelihood, with an optional fixed guessing floor
//   ability       a person's position with its standard error
//   itemFit       Orlando and Thissen's S-X² (2000): observed against expected success at every total score
//   halfLives     Half-Life Regression's forgetting curve, one half-life per word part, fitted by maximum likelihood
// Responses are rows of 0 and 1: one row per person, one column per item, no gaps.

const POINTS = 61, LIMIT = 6;
const logistic = x => 1 / (1 + Math.exp(-x));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const nodes = Array.from({ length: POINTS }, (_, k) => -LIMIT + 2 * LIMIT * k / (POINTS - 1));
const normalWeights = sd => { const w = nodes.map(t => Math.exp(-t * t / (2 * sd * sd))), s = w.reduce((a, b) => a + b, 0); return w.map(v => v / s); };
export const probability = (theta, difficulty, guess = 0) => guess + (1 - guess) * logistic(theta - difficulty);

export function calibrate(rows, { guess = 0, iterations = 200, tolerance = 1e-5 } = {}) {
  const n = rows.length, m = rows[0].length, difficulty = Array.from({ length: m }, (_, i) => { const p = clamp(rows.reduce((s, r) => s + r[i], 0) / n, 0.02, 0.98); return -Math.log(p / (1 - p)); });
  // with a common slope and floor every person's likelihood depends on the whole pattern only when guess > 0; keep the general form
  let sd = 1, weights = normalWeights(sd), logLik = -Infinity, used = 0, right, total;
  for (used = 1; used <= iterations; used++) {
    const P = difficulty.map(b => nodes.map(t => clamp(probability(t, b, guess), 1e-9, 1 - 1e-9))), logP = P.map(r => r.map(Math.log)), logQ = P.map(r => r.map(v => Math.log(1 - v)));
    right = difficulty.map(() => new Float64Array(POINTS)); total = new Float64Array(POINTS); let ll = 0, second = 0;
    for (const row of rows) {
      const post = new Float64Array(POINTS); let top = -Infinity;
      for (let k = 0; k < POINTS; k++) { let s = Math.log(weights[k] + 1e-300); for (let i = 0; i < m; i++) s += row[i] ? logP[i][k] : logQ[i][k]; post[k] = s; if (s > top) top = s; }
      let sum = 0; for (let k = 0; k < POINTS; k++) { post[k] = Math.exp(post[k] - top); sum += post[k]; } ll += top + Math.log(sum);
      for (let k = 0; k < POINTS; k++) { const w = post[k] / sum; total[k] += w; second += w * nodes[k] * nodes[k]; for (let i = 0; i < m; i++) if (row[i]) right[i][k] += w; }
    }
    // M-step: one difficulty at a time by Fisher scoring, then the spread of ability
    for (let i = 0; i < m; i++) for (let step = 0; step < 8; step++) { const { gradient, information } = score(difficulty[i], right[i], total, guess), d = clamp(gradient / information, -1, 1); difficulty[i] = clamp(difficulty[i] + d, -LIMIT, LIMIT); if (Math.abs(d) < 1e-7) break; }
    sd = clamp(Math.sqrt(second / n), 0.05, LIMIT); weights = normalWeights(sd);
    if (Math.abs(ll - logLik) < tolerance * n / 100) { logLik = ll; break; } logLik = ll;
  }
  const se = standardErrors(rows, difficulty, right, total, sd, weights, guess);
  return { difficulty, se, sd, guess, logLik, iterations: used, persons: n, items: m };
}
// Standard errors from the observed information of the marginal likelihood (Louis 1982): the information there would be if abilities
// were known, less what is lost because each is only known as a spread. Covers the difficulties and the spread of ability together.
function standardErrors(rows, difficulty, right, total, sd, weights, guess) {
  const m = difficulty.length, H = 1e-4, info = Array.from({ length: m + 1 }, () => new Float64Array(m + 1));
  difficulty.forEach((b, i) => { info[i][i] = (score(b - H, right[i], total, guess).gradient - score(b + H, right[i], total, guess).gradient) / (2 * H); }); info[m][m] = 2 * rows.length / (sd * sd);
  const P = difficulty.map(b => nodes.map(t => clamp(probability(t, b, guess), 1e-9, 1 - 1e-9))), slope = difficulty.map(b => nodes.map(t => { const L = logistic(t - b); return -(1 - guess) * L * (1 - L); })), spread = nodes.map(t => t * t / sd ** 3 - 1 / sd);
  for (const row of rows) {
    const post = nodes.map((_, k) => { let l = weights[k]; for (let i = 0; i < m; i++) l *= row[i] ? P[i][k] : 1 - P[i][k]; return l; }), sum = post.reduce((a, b) => a + b, 0);
    const s = Array.from({ length: m + 1 }, (_, i) => i === m ? spread : nodes.map((_, k) => slope[i][k] / (row[i] ? P[i][k] : P[i][k] - 1))), mean = s.map(v => v.reduce((a, x, k) => a + x * post[k], 0) / sum);
    for (let i = 0; i <= m; i++) for (let j = 0; j <= i; j++) { let c = 0; for (let k = 0; k < POINTS; k++) c += post[k] * s[i][k] * s[j][k]; c = c / sum - mean[i] * mean[j]; info[i][j] -= c; if (i !== j) info[j][i] -= c; }
  }
  const inverse = invert(info); return difficulty.map((_, i) => Math.sqrt(Math.max(0, inverse[i][i])));
}
function invert(a) {   // Gauss–Jordan elimination with row swaps
  const n = a.length, M = a.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => +(i === j))]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c]; for (let j = c; j < 2 * n; j++) M[c][j] /= d; for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; if (f) for (let j = c; j < 2 * n; j++) M[r][j] -= f * M[c][j]; }
  }
  return M.map(r => r.slice(n));
}
function score(b, right, total, guess) {   // derivative of the expected log-likelihood with respect to difficulty, and its expected information
  let gradient = 0, information = 0;
  for (let k = 0; k < POINTS; k++) { const L = logistic(nodes[k] - b), p = clamp(guess + (1 - guess) * L, 1e-9, 1 - 1e-9), dp = -(1 - guess) * L * (1 - L); gradient += dp * (right[k] - total[k] * p) / (p * (1 - p)); information += total[k] * dp * dp / (p * (1 - p)); }
  return { gradient, information: Math.max(information, 1e-9) };
}
// posterior mean and standard deviation of one person's ability
export function ability(row, model) {
  const w = normalWeights(model.sd); let s0 = 0, s1 = 0, s2 = 0;
  nodes.forEach((t, k) => { let l = w[k]; for (let i = 0; i < row.length; i++) { const p = probability(t, model.difficulty[i], model.guess); l *= row[i] ? p : 1 - p; } s0 += l; s1 += l * t; s2 += l * t * t; });
  const theta = s1 / s0; return { theta, se: Math.sqrt(Math.max(0, s2 / s0 - theta * theta)) };
}

// probability of every total score at every ability node (Lord and Wingersky's recursion)
function scoreDistribution(P) { let f = nodes.map(() => [1]); for (const p of P) f = f.map((row, k) => { const out = new Array(row.length + 1).fill(0); row.forEach((v, x) => { out[x] += v * (1 - p[k]); out[x + 1] += v * p[k]; }); return out; }); return f; }
export function itemFit(rows, model, { minExpected = 5, limit = 1.5 } = {}) {
  const m = model.items, w = normalWeights(model.sd), P = model.difficulty.map(b => nodes.map(t => probability(t, b, model.guess))), all = scoreDistribution(P), scores = rows.map(r => r.reduce((a, b) => a + b, 0));
  return model.difficulty.map((_, i) => {
    const rest = scoreDistribution(P.filter((_, j) => j !== i)), cells = [];
    for (let x = 1; x < m; x++) {
      let num = 0, den = 0; for (let k = 0; k < POINTS; k++) { num += w[k] * P[i][k] * rest[k][x - 1]; den += w[k] * all[k][x]; }
      let n = 0, right = 0; scores.forEach((s, r) => { if (s === x) { n++; right += rows[r][i]; } }); if (n) cells.push({ n, right, expected: n * num / den });
    }
    // neighbouring scores are merged until at least `minExpected` right and wrong answers are expected in each group
    const groups = []; let g = null; for (const c of cells) { g = g ? { n: g.n + c.n, right: g.right + c.right, expected: g.expected + c.expected } : { ...c }; if (g.expected >= minExpected && g.n - g.expected >= minExpected) { groups.push(g); g = null; } }
    if (g && groups.length) { const l = groups[groups.length - 1]; l.n += g.n; l.right += g.right; l.expected += g.expected; }
    const statistic = groups.reduce((s, c) => { const e = c.expected / c.n; return s + c.n * (c.right / c.n - e) ** 2 / (e * (1 - e)); }, 0), df = Math.max(1, groups.length - 1), ratio = statistic / df;
    return { statistic, df, ratio, p: chiSquareTail(statistic, df), flagged: groups.length > 1 && ratio >= limit };
  });
}
// upper tail of the chi-square distribution: 1 minus the regularised lower incomplete gamma function
export function chiSquareTail(x, df) {
  if (x <= 0) return 1; const a = df / 2, z = x / 2, lg = logGamma(a);
  if (z < a + 1) { let t = 1 / a, s = t; for (let k = 1; k < 1000; k++) { t *= z / (a + k); s += t; if (t < s * 1e-14) break; } return clamp(1 - s * Math.exp(-z + a * Math.log(z) - lg), 0, 1); }
  let b = z + 1 - a, c = 1e300, d = 1 / b, h = d; for (let k = 1; k < 1000; k++) { const q = -k * (k - a); b += 2; d = 1 / (q * d + b || 1e-300); c = b + q / c || 1e-300; const e = d * c; h *= e; if (Math.abs(e - 1) < 1e-14) break; } return clamp(h * Math.exp(-z + a * Math.log(z) - lg), 0, 1);
}
function logGamma(x) { const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.001208650973866179, -0.000005395239384953]; let s = 1.000000000190015; g.forEach((c, j) => { s += c / (x + j + 1); }); return (x + 0.5) * Math.log(x + 5.5) - x - 5.5 + Math.log(2.5066282746310005 * s / x); }

// ---------- forgetting ----------
export const failure = (elapsed, halfLife) => 1 - 2 ** (-elapsed / halfLife);
// One half-life per item from its owner's repeated answers: recall after a gap of Δ is 2^(−Δ/h). Golden-section search on log h.
export function halfLives(rows) {
  const last = new Map(), gaps = new Map(); [...rows].sort((a, b) => a.time - b.time).forEach(r => { const k = `${r.person}\u0000${r.item}`; if (last.has(k)) { if (!gaps.has(r.item)) gaps.set(r.item, []); gaps.get(r.item).push([r.time - last.get(k), r.correct]); } last.set(k, r.time); });
  const out = new Map(); gaps.forEach((g, item) => {
    const used = g.filter(([d]) => d > 0); if (used.length < 5) return; const mid = used.map(x => x[0]).sort((a, b) => a - b)[used.length >> 1];
    const loss = lh => used.reduce((s, [d, ok]) => { const p = clamp(2 ** (-d / Math.exp(lh)), 1e-6, 1 - 1e-6); return s - Math.log(ok ? p : 1 - p); }, 0);
    let a = Math.log(mid) - 7, b = Math.log(mid) + 7; const r = (Math.sqrt(5) - 1) / 2; for (let k = 0; k < 60; k++) { const c = b - r * (b - a), d = a + r * (b - a); if (loss(c) < loss(d)) b = d; else a = c; }
    out.set(item, { halfLife: Math.exp((a + b) / 2), answers: used.length });
  }); return out;
}
// what is due for review at `now`: every person and item whose chance of failing has passed `threshold`
export function reviewAlerts(rows, now, threshold = 0.5) {
  const h = halfLives(rows), last = new Map(); rows.forEach(r => { const k = `${r.person}\u0000${r.item}`; if (!last.has(k) || last.get(k).time < r.time) last.set(k, r); });
  return [...last.values()].filter(r => h.has(r.item)).map(r => ({ person: r.person, item: r.item, failure: failure(now - r.time, h.get(r.item).halfLife) })).filter(a => a.failure > threshold).sort((a, b) => b.failure - a.failure);
}
