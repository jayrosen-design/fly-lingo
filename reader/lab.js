// The Reading lab: watch the neural reader learn, try to fool it, and read the experiment's results.
// Loaded the first time the view opens. The circuit is reader.js, exactly as tools/reader-experiment.mjs runs it.
import { Reader, DEFAULTS, rng, unpackFields } from './reader.js';
import { PARTS, GOALS, GLOSS, PRINT, tileImage, kindOf } from './stimuli.js';

const FAMILY = '"neulis-sans","Trebuchet MS","Segoe UI",system-ui,sans-serif', $ = id => document.getElementById(id);
const COL = { blue: '#0021a5', navy: '#002657', amber: '#b06f00', gold: '#f2a900', green: '#22884c', red: '#d32737', soft: '#8b98cf', grid: '#ece9e3', ink: '#3c4658' };
const pct = v => `${v >= 0.995 && v < 1 ? (v * 100).toFixed(1) : Math.round(v * 100)}%`, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- the fly being taught, shared with the Simulate view ----------
const canvas = document.createElement('canvas'), images = new Map();
const image = (label, size = PRINT[0]) => { const k = `${size}|${label}`; let im = images.get(k); if (!im) images.set(k, im = tileImage(canvas, label, { family: FAMILY, size })); return im; };
export const pupil = { fly: null, seed: 0, settings: { distance: DEFAULTS.distance, sweep: DEFAULTS.sweep, kcs: DEFAULTS.kcs, real: false, dopamine: true }, answers: 0, history: [], last: null };
let fields = null;   // the wiring traced from a real fly, once it has loaded
export let bodies = null;   // where those cells' bodies sit in the brain panel
export function hatch() { const s = pupil.settings; pupil.seed++; pupil.fly = new Reader({ distance: s.distance, sweep: s.sweep, kcs: s.kcs, fields: s.real ? fields : null }, pupil.seed); pupil.order = rng(pupil.seed * 31 + 7); pupil.answers = 0; pupil.history = []; pupil.last = null; }
hatch();
// The eye's view of a new tile takes about a tenth of a second to work out. `expect` names the tiles of the coming question and each `ready`
// call prepares one, so that the page does not stop when the fly decides.
let coming = [];
export function expect(labels, size) { coming = labels.map(l => [l, size]); }
export function ready() { if (coming.length) pupil.fly.eye.sample(image(...coming.pop()), 0, 0); }
// one answer: `labels` are the tiles on offer, `size` their print; the caller may delay the reward, as the walking fly does
export function answer(goal, labels, size) { const { pick, values, codes } = pupil.fly.choose(goal, labels.map(l => image(l, size))); return { fly: pupil.fly, goal, labels, pick, values, code: codes[pick], codes }; }
export function reward(a, right) {
  const out = pupil.settings.dopamine ? pupil.fly.learn(a.goal, a.code, right ? 1 : 0) : { V: a.values[a.pick], surprise: (right ? 1 : 0) - a.values[a.pick] };
  pupil.last = { goal: a.goal, code: a.code, learned: pupil.settings.dopamine };   // for the dopamine card on Dashboard 2
  pupil.answers++; pupil.history.push(right ? 1 : 0); return { ...out, eta: pupil.settings.dopamine ? pupil.fly.p.eta : 0, after: i => pupil.fly.value(a.goal, a.codes[i]) };
}
export const recent = (n = 50) => { const h = pupil.history.slice(-n); return h.length ? h.reduce((a, b) => a + b, 0) / h.length : null; };

function lineup() {
  const r = pupil.order, goal = GOALS[r.int(GOALS.length)], pool = PARTS[kindOf(goal)].filter(p => p !== goal), mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return { goal, labels: mix([goal, ...mix(pool).slice(0, 3)]) };
}

// ---------- page ----------
const HTML = `
<div class="lab">
  <section>
    <span class="eyebrow">Reading lab</span>
    <h2>Can a fly learn to read from what its own eye sees?</h2>
    <p class="lead" id="labAnswer"></p>
  </section>

  <section class="lab-live" aria-label="A fly learning now">
    <div class="lab-step">
      <h4>1. The question</h4>
      <div class="lab-goal"><span class="muted">Find the part that means</span><strong id="labGoal"></strong></div>
      <div class="lab-tiles" id="labTiles"></div>
      <p class="lab-says" id="labSays" aria-live="off"></p>
    </div>
    <div class="lab-step">
      <h4>2. What its eye sends in</h4>
      <canvas id="labEye" class="lab-eye" role="img" aria-label="The tile as 750 ommatidia see it"></canvas>
      <p class="muted" id="labEyeNote"></p>
    </div>
    <div class="lab-step">
      <h4>3. What its mushroom body does with it</h4>
      <canvas id="labKc" class="lab-kc" role="img" aria-label="Kenyon cells, with the active few lit"></canvas>
      <p class="muted" id="labKcNote"></p>
      <canvas id="labCurve" style="height:130px" role="img" aria-label="Share of right answers over time"></canvas>
    </div>
  </section>

  <section class="lab-card">
    <h3>Teach it</h3>
    <div class="lab-ctl">
      <button type="button" class="btn btn-primary" id="labPlay">Pause</button>
      <button type="button" class="btn btn-tertiary" id="labFast">Practise 500 answers</button>
      <button type="button" class="btn btn-tertiary" id="labNew">Hatch a new fly</button>
      <label>Eye to screen <span id="labDistOut"></span><input type="range" id="labDist" min="2" max="40" step="1"></label>
      <label class="check"><input type="checkbox" id="labMove" checked>Head moves</label>
      <label class="check"><input type="checkbox" id="labDopa" checked>Dopamine</label>
      <label>Memory cells<select id="labCells"><option value="2000">2,000, wired at random</option><option value="160">160, wired at random</option><option value="real">172, wired as in a real fly</option></select></label>
    </div>
    <p class="muted">The real wiring is traced from the eye to the visual memory cells in MaleCNS v1.0, a map of one fly’s nervous system. Changing the distance, the head or the cells hatches a new, untaught fly. Dopamine can be switched on and off while it learns. The fly you teach here can walk the phone: in Simulate, set the learner to “Its own eye”.</p>
  </section>

  <section class="lab-card">
    <h3>Try to fool it</h3>
    <p>Type anything on the tile. The fly says which of its 15 meanings the shape stands for, and how sure it is. Teach it first, then try <button type="button" class="linkish" data-try="play">play</button>, <button type="button" class="linkish" data-try="PLAY">PLAY</button>, <button type="button" class="linkish" data-try="paly">paly</button> and <button type="button" class="linkish" data-try="plan">plan</button>.</p>
    <div class="lab-ctl"><label>On the tile<input type="text" id="labText" maxlength="7" value="play" autocomplete="off" spellcheck="false"></label></div>
    <div class="lab-guess" id="labGuess" aria-live="polite"></div>
  </section>

  <section id="labResults" hidden>
    <h3>What the experiment found</h3>
    <p class="muted" id="labMeta" style="margin:6px 0 16px"></p>
    <div class="lab-figs" id="labFigs"></div>
  </section>

  <section class="lab-two">
    <div class="lab-card">
      <h3>How it works</h3>
      <ul>
        <li><strong>Eye.</strong> 750 ommatidia, 4.5° apart, each blurring over 5°. The phone is drawn to scale, so a letter stroke is about 1 mm wide.</li>
        <li><strong>Early vision.</strong> Each point signals how its contrast changed since the last head movement, compared with its neighbours, split into brighter and darker.</li>
        <li><strong>Mushroom body.</strong> 2,000 Kenyon cells listen to six random signals each. Inhibition leaves the strongest 5% active. With the real wiring there are 172 cells, each listening to the places a real one does.</li>
        <li><strong>Learning.</strong> Each meaning has one output neuron. After an answer, dopamine carries the surprise R − V, and only the synapses of active cells change: Δw = η(R − V), η = 0.22. It is the rule the rest of the app uses, now at every synapse.</li>
      </ul>
    </div>
    <div class="lab-card">
      <h3>What it does not show</h3>
      <ul>
        <li>It is a model. No real fly was tested, and these are simulation outputs, not findings about animals.</li>
        <li>The wiring is random unless you choose the real fly’s. That one is a sketch from counted synapses: which cells reach which, not how each one responds. Its outputs, one per meaning, are still ours.</li>
        <li>In a real fly about 8% of Kenyon cells are mainly visual. The 2,000 cells wired at random are all visual.</li>
        <li>Each tile is shown alone, straight below the eye. Finding a word on a page is not modelled.</li>
        <li>Each meaning has its own synapses, so knowing the letters of one word cannot help with another. That is a property of this circuit, and people who read do not share it.</li>
      </ul>
    </div>
  </section>
  <section class="lab-card">
    <h3>Check it yourself</h3>
    <p>The experiment is one command, seeded, and uses the same circuit file as this page: <code>node tools/reader-experiment.mjs</code>. <a href="reader/results.json" download>Download the results</a> or read <a href="https://github.com/jayrosen-design/fly-lingo/blob/main/reader/README.md">the methods</a>.</p>
  </section>
</div>`;

// ---------- drawing ----------
function fit(cv, h) { const r = cv.getBoundingClientRect(), pr = Math.min(devicePixelRatio || 1, 2), w = r.width, hh = h || r.height; if (cv.width !== Math.round(w * pr) || cv.height !== Math.round(hh * pr)) { cv.width = Math.round(w * pr); cv.height = Math.round(hh * pr); } const g = cv.getContext('2d'); g.setTransform(pr, 0, 0, pr, 0, 0); g.clearRect(0, 0, w, hh); return { g, w, h: hh }; }
function drawEye(img, glimpse) {
  const { g, w, h } = fit($('labEye')), f = pupil.fly, L = f.eye.lattice, lum = f.raw[glimpse], ch = f.channels, N = L.n, R = 68, sc = Math.min(w, h) / 2 / R, rad = 2.25 * sc * 1.02, o = Math.max(0, glimpse - 1) * f.perGlimpse; let top = 1e-6; for (let i = 0; i < N * 2; i++) top = Math.max(top, ch[o + i]);
  for (let i = 0; i < N; i++) {
    const v = Math.min(1, Math.sqrt(lum[i])), on = ch[o + i] / top, off = ch[o + N + i] / top; g.beginPath(); g.arc(w / 2 + L.x[i] * sc, h / 2 + L.y[i] * sc, rad, 0, 7);
    g.fillStyle = `rgb(${Math.round(4 + 236 * v)},${Math.round(16 + 226 * v)},${Math.round(46 + 200 * v)})`; g.fill();
    if (glimpse > 0 && Math.max(on, off) > 0.3 && f.p.sweep) { g.lineWidth = Math.max(1, rad * 0.4); g.strokeStyle = on > off ? `rgba(242,169,0,${on})` : `rgba(86,140,255,${off})`; g.beginPath(); g.arc(w / 2 + L.x[i] * sc, h / 2 + L.y[i] * sc, rad * 0.7, 0, 7); g.stroke(); }
  }
}
function drawCells(code) {
  const { g, w, h } = fit($('labKc')), n = pupil.fly.p.kcs, cols = Math.ceil(Math.sqrt(n * w / h)), rows = Math.ceil(n / cols), sx = (w - 16) / cols, sy = (h - 16) / rows, r = Math.min(sx, sy) * 0.36, lit = new Map(code ? [...code.idx].map((k, i) => [k, code.val[i]]) : []), top = Math.max(...lit.values());
  for (let i = 0; i < n; i++) { const on = lit.has(i); g.beginPath(); g.arc(8 + (i % cols + 0.5) * sx, 8 + (Math.floor(i / cols) + 0.5) * sy, on ? r * (1 + 0.5 * lit.get(i) / top) : r, 0, 7); g.fillStyle = on ? '#f2a900' : 'rgba(140,160,235,.28)'; g.fill(); }
}
function axes(cv, { x, y, xt, yt, xf = String, yf = pct, xl, chance, pad = {}, log, quiet }) {
  const { g, w, h } = fit(cv), p = { l: 44, r: 14, t: 14, b: xl ? 44 : 24, ...pad }, fx = v => log ? Math.log(v) : v, X = v => p.l + (w - p.l - p.r) * (fx(v) - fx(x[0])) / (fx(x[1]) - fx(x[0])), Y = v => h - p.b - (h - p.t - p.b) * (v - y[0]) / (y[1] - y[0]);
  g.font = '12px system-ui, sans-serif'; g.textBaseline = 'middle'; g.lineWidth = 1;
  yt.forEach(v => { g.strokeStyle = COL.grid; g.beginPath(); g.moveTo(p.l, Y(v)); g.lineTo(w - p.r, Y(v)); g.stroke(); g.fillStyle = COL.ink; g.textAlign = 'right'; g.fillText(yf(v), p.l - 6, Y(v)); });
  g.textAlign = 'center'; g.fillStyle = COL.ink; xt.forEach(v => g.fillText(xf(v), X(v), h - p.b + 14)); if (xl) g.fillText(xl, (p.l + w - p.r) / 2, h - 10);
  if (chance != null) { g.setLineDash([5, 4]); g.strokeStyle = COL.ink; g.beginPath(); g.moveTo(p.l, Y(chance)); g.lineTo(w - p.r, Y(chance)); g.stroke(); g.setLineDash([]); g.textAlign = 'right'; if (!quiet || w >= 440) g.fillText(`guessing, ${pct(chance)}`, w - p.r, Y(chance) + 10); }
  return { g, w, h, p, X, Y };
}
const text = (g, s, x, y, color = COL.navy, align = 'left', weight = 700) => { g.font = `${weight} 12px system-ui, sans-serif`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
function series(A, pts, color, dash = [], marks = true) {   // pts: [x, [mean, low, high]]
  const { g, X, Y } = A; g.fillStyle = color; g.globalAlpha = 0.14; g.beginPath(); pts.forEach(([x, v], i) => i ? g.lineTo(X(x), Y(v[2])) : g.moveTo(X(x), Y(v[2]))); [...pts].reverse().forEach(([x, v]) => g.lineTo(X(x), Y(v[1]))); g.fill(); g.globalAlpha = 1;
  g.strokeStyle = color; g.lineWidth = 2.5; g.setLineDash(dash); g.beginPath(); pts.forEach(([x, v], i) => i ? g.lineTo(X(x), Y(v[0])) : g.moveTo(X(x), Y(v[0]))); g.stroke(); g.setLineDash([]);
  if (marks) pts.forEach(([x, v]) => { g.fillStyle = color; g.beginPath(); g.arc(X(x), Y(v[0]), 3.5, 0, 7); g.fill(); });
}
function bars(cv, rows) {   // rows: { name, v: [mean, low, high], chance, color }
  const { g, w, h } = fit(cv), narrow = w < 440, l = narrow ? 2 : Math.min(250, w * 0.46), X = v => l + (w - l - 56) * v, rh = h / rows.length, t = narrow ? 11 : rh * 0.56;
  rows.forEach(({ name, v, chance, color }, i) => {
    const mid = rh * i + (narrow ? 24 : rh / 2); text(g, name, narrow ? l : l - 12, narrow ? rh * i + 9 : mid, COL.navy, narrow ? 'left' : 'right', 400); g.fillStyle = color; g.fillRect(X(0), mid - t / 2, X(v[0]) - X(0), t);
    g.strokeStyle = '#111'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(v[1]), mid); g.lineTo(X(v[2]), mid); g.stroke(); g.strokeStyle = COL.red; g.lineWidth = 2.5; g.beginPath(); g.moveTo(X(chance), mid - t * 0.7); g.lineTo(X(chance), mid + t * 0.7); g.stroke(); text(g, pct(v[0]), X(Math.max(v[2], v[0])) + 8, mid);
  });
}
function drawCurve() {
  const h = pupil.history, W = 50, pts = []; for (let i = 0; i < h.length; i += Math.max(1, Math.floor(h.length / 200))) { const a = h.slice(Math.max(0, i - W + 1), i + 1); pts.push([i + 1, a.reduce((x, y) => x + y, 0) / a.length]); }
  const A = axes($('labCurve'), { x: [0, Math.max(200, h.length)], y: [0, 1], xt: [0, Math.max(200, h.length)], yt: [0, 0.5, 1], chance: 0.25, pad: { b: 22 } }), g = A.g;
  g.strokeStyle = COL.blue; g.lineWidth = 2.5; g.beginPath(); pts.forEach(([x, v], i) => i ? g.lineTo(A.X(x), A.Y(v)) : g.moveTo(A.X(x), A.Y(v))); g.stroke();
}

// ---------- the live fly ----------
const state = { open: false, playing: true, stage: 'look', trial: null, tile: 0, glimpse: 0, at: 0, fast: 0, timer: 0 };
function renderTiles() {
  const t = state.trial; $('labGoal').textContent = `“${GLOSS[t.goal]}”`;
  $('labTiles').innerHTML = t.labels.map((l, i) => { const v = t.done || state.tile > i ? Math.max(0, Math.min(1, t.values[i])) : 0, c = t.done ? (l === t.goal ? 'right' : i === t.pick ? 'wrong' : '') : state.tile === i ? 'looking' : ''; return `<div class="lab-tile ${c}"><b>${l}</b><div class="meter"><span style="width:${v * 100}%"></span></div><small>${t.done || state.tile > i ? `value ${t.values[i].toFixed(2)}${t.done && i === t.pick ? ' · chosen' : ''}` : state.tile === i ? 'looking' : ' '}</small></div>`; }).join('');
}
function status() {
  const a = recent(100), p = pupil.fly.p;
  $('labEyeNote').textContent = `${p.distance} mm from the glass. ${p.sweep ? 'Gold and blue rings mark points that got brighter or darker as the head moved.' : 'The head is still, so nothing changes and the image fades.'}`;
  $('labKcNote').textContent = `${Math.max(1, Math.round(p.kcs * p.active))} of ${p.kcs.toLocaleString('en-US')} Kenyon cells active${p.fields ? ' on each head movement, wired as in a real fly; bigger dots fired more often' : ''}. ${pupil.answers.toLocaleString('en-US')} answers so far${a == null ? '' : `, ${pct(a)} right in the last ${Math.min(100, pupil.answers)}`}.`;
}
function nextTrial() { const { goal, labels } = lineup(); state.trial = { goal, labels, values: [], codes: [], done: false }; state.tile = 0; state.glimpse = 0; state.stage = 'look'; lookAt(0); renderTiles(); }
function lookAt(i) { const t = state.trial, code = pupil.fly.look(image(t.labels[i])); t.codes[i] = code; t.values[i] = pupil.fly.value(t.goal, code); drawCells(code); }
function decide() {   // the same soft choice as Reader.choose, from the values just shown
  const t = state.trial, m = Math.max(...t.values), e = t.values.map(v => Math.exp((v - m) / pupil.fly.p.temperature)); let u = pupil.fly.rand() * e.reduce((a, b) => a + b, 0), pick = 0; while (pick < 3 && (u -= e[pick]) > 0) pick++;
  t.pick = pick; t.done = true; const ok = t.labels[pick] === t.goal, o = reward({ goal: t.goal, pick, values: t.values, code: t.codes[pick], codes: t.codes }, ok);
  $('labSays').innerHTML = `Last answer: ${ok ? 'right' : `wrong, it chose <strong>${t.labels[pick]}</strong>`}. It expected ${o.V.toFixed(2)} and got ${ok ? 1 : 0}, so the surprise is ${o.surprise >= 0 ? '+' : '−'}${Math.abs(o.surprise).toFixed(2)}${o.eta ? '.' : ', but without dopamine nothing changes.'}`; drawCells(t.codes[pick]); renderTiles(); drawCurve(); status();
}
function quick(budget) { const t0 = performance.now(); while (state.fast > 0 && performance.now() - t0 < budget) { const q = lineup(), a = answer(q.goal, q.labels); reward(a, q.labels[a.pick] === q.goal); state.fast--; } }
function tick(now) {
  if (!state.open) return; requestAnimationFrame(tick);
  if (state.fast > 0) { quick(22); $('labFast').textContent = state.fast > 0 ? `${state.fast} to go` : 'Practise 500 answers'; if (now - state.at > 200 || !state.fast) { state.at = now; drawCurve(); status(); } if (!state.fast) { const last = pupil.history.slice(-100); $('labSays').textContent = `It has practised ${pupil.answers.toLocaleString('en-US')} answers, and got ${last.reduce((x, y) => x + y, 0)} of the last ${last.length} right.`; guess(); nextTrial(); } return; }
  if (!state.playing || now - state.at < (state.stage === 'look' ? (reduced ? 400 : 110) : 1900)) return; state.at = now;
  if (state.stage === 'rest') return nextTrial();
  drawEye(null, state.glimpse); if (++state.glimpse <= pupil.fly.p.glimpses) return;
  state.glimpse = 0; if (++state.tile < 4) { lookAt(state.tile); renderTiles(); } else { state.stage = 'rest'; decide(); }
}
function guess() {
  const s = $('labText').value, box = $('labGuess'); if (!s) { box.innerHTML = ''; return; }
  const im = tileImage(canvas, s, { family: FAMILY }), n = 5, sum = new Map(GOALS.map(g => [g, 0])); for (let k = 0; k < n; k++) { const c = pupil.fly.look(im); GOALS.forEach(g => sum.set(g, sum.get(g) + pupil.fly.value(g, c) / n)); }
  const best = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 3);
  box.innerHTML = pupil.answers < 100 ? '<span style="grid-column:1/-1">This fly is nearly untaught. Give it some practice first.</span>' : best.map(([g, v]) => `<strong>${g}</strong><div class="meter"><span style="width:${Math.max(0, Math.min(1, v)) * 100}%"></span></div><span>${Math.max(0, v).toFixed(2)} · ${GLOSS[g]}</span>`).join('');
}
function rebuild() { pupil.settings.distance = Number($('labDist').value); pupil.settings.sweep = $('labMove').checked ? DEFAULTS.sweep : 0; const cells = $('labCells').value; pupil.settings.real = cells === 'real'; pupil.settings.kcs = cells === 'real' ? DEFAULTS.kcs : Number(cells); hatch(); state.fast = 0; $('labFast').textContent = 'Practise 500 answers'; $('labSays').textContent = 'A new fly, untaught. It starts by guessing.'; status(); drawCurve(); nextTrial(); guess(); }

// ---------- results ----------
const fig = (id, title, note, cls = '', h = '') => `<figure class="lab-card ${cls}" style="margin:0"><h3>${title}</h3><p>${note}</p><div style="overflow-x:auto"><canvas id="${id}" class="lab-fig ${h}" role="img" aria-label="${title}"></canvas></div></figure>`;
let results = null, wiring = null;   // the main experiment, and the one that compares wirings
export async function loadFields() {
  if (!fields) try { const [bytes, about] = await Promise.all([fetch('reader/wiring-right.bin').then(r => r.arrayBuffer()), fetch('reader/wiring.json').then(r => r.json())]), f = unpackFields(bytes); if (f.length === about.sides.right.cells * 2 * DEFAULTS.ommatidia) { bodies = about.sides.right.cellBodies; fields = f; } } catch (e) { return false; }
  return !!fields;
}
export async function load() { if (!results) results = await (await fetch('reader/results.json')).json(); return results; }
function drawResults() {
  if (!results || !$('figCurve')) return; drawWiring(); const C = results.conditions, acc = id => C[id].accuracy, D = [3, 5, 8, 12, 16, 20, 28, 40], M = [0.1, 0.25, 0.5, 1, 2.25, 4.5, 9];
  { const c = C['distance/moving/5'].curve, A = axes($('figCurve'), { x: [0, 1200], y: [0, 1], xt: [0, 400, 800, 1200], yt: [0, 0.25, 0.5, 0.75, 1], xl: 'answers given', chance: 0.25 }), bin = results.meta.training / c.length, at = k => k.map((v, i) => [(i + 0.5) * bin, v]); series(A, at(c), COL.blue); series(A, at(C['distance/moving/12'].curve), COL.amber, [7, 4]); text(A.g, '5 mm away', A.X(1190), A.Y(c.at(-1)[0]) + 14, COL.blue, 'right'); text(A.g, '12 mm away', A.X(1190), A.Y(C['distance/moving/12'].curve.at(-1)[0]) + 36, COL.amber, 'right'); }
  { const A = axes($('figDistance'), { x: [3, 40], y: [0, 1], xt: D, yt: [0, 0.25, 0.5, 0.75, 1], xl: 'eye to screen, mm', chance: 0.25, log: true, quiet: true }), k = p => D.map(d => [d, acc(`${p}/${d}`)]); series(A, k('distance/sustained-still'), COL.red, [2, 4]); series(A, k('distance/sustained-moving'), COL.amber, [7, 4]); series(A, k('distance/moving'), COL.blue);
    [['change-only eye, head moving', COL.blue], ['image-holding eye, head moving', COL.amber], ['image-holding eye, head still', COL.red]].forEach(([s, c], i) => text(A.g, s, A.p.l + 8, A.Y(0.17) - 0 + i * 15 - 8, c)); }
  { const zero = acc('movement/0'), pts = M.map(m => [m, m === 2.25 ? acc('distance/moving/12') : acc(`movement/${m}`)]), A = axes($('figMove'), { x: [0.1, 9], y: [0, 1], xt: M, yt: [0, 0.25, 0.5, 0.75, 1], xl: 'size of each head movement, degrees', chance: 0.25, log: true }); series(A, pts, COL.blue); text(A.g, `head still: ${pct(zero[0])}`, A.p.l + 8, A.Y(0.62), COL.red); }
  bars($('figAblate'), [['Full circuit', 'distance/moving/12'], ['No Kenyon cells: eye wired to output', 'ablation/direct'], ['No inhibition: every cell active', 'ablation/dense'], ['Only 160 Kenyon cells', 'ablation/visual-share'], ['Head still', 'movement/0'], ['Rewards given at random', 'ablation/random-reward'], ['No dopamine', 'ablation/no-dopamine']]
    .map(([name, id], i) => ({ name, v: acc(id), chance: 0.25, color: i ? '#3f5c86' : COL.blue })));
  { const t = C['distance/moving/5'].transfer; bars($('figTransfer'), [['Same font, new looks', acc('distance/moving/5'), 0.25], ['Unseen serif font', t.serif, 0.25], ['Solid bar of the same length', t.bars, 0.25], ['CAPITALS', t.upper, 0.25], ['Unseen monospaced font', t.mono, 0.25], ['Against two letters swapped', t.swap, 0.5], ['Against one letter changed', t.replace, 0.5]].map(([name, v, chance]) => ({ name, v, chance, color: chance === 0.5 ? COL.soft : COL.blue }))); }
  { const conf = C['distance/moving/12'].confusions, { g, w, h } = fit($('figConf')), groups = Object.values(PARTS), l = 58, gap = 26, cell = Math.min(34, (w - gap * 2 - l * 3) / groups.reduce((s, p) => s + p.length, 0), (h - 50) / 7); let x = 0;
    groups.forEach(parts => { const goals = parts.filter(p => GOALS.includes(p)); x += l; parts.forEach((c, j) => { g.save(); g.translate(x + (j + 0.5) * cell, 40); g.rotate(-Math.PI / 4); text(g, c, 0, 0, COL.ink, 'left', 400); g.restore(); });
      goals.forEach((goal, i) => { const n = parts.reduce((s, c) => s + (conf[`${goal}>${c}`] || 0), 0); text(g, goal, x - 6, 48 + (i + 0.5) * cell, COL.ink, 'right', 400); parts.forEach((c, j) => { const v = (conf[`${goal}>${c}`] || 0) / n, X = x + j * cell, Y = 48 + i * cell; g.fillStyle = c === goal ? `rgba(0,33,165,${0.06 + 0.9 * v})` : `rgba(211,39,55,${Math.min(0.95, 0.04 + v * 4)})`; g.fillRect(X + 1, Y + 1, cell - 2, cell - 2); if (cell > 25 && (v >= 0.03 || c === goal)) { g.font = '10px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = (c === goal ? v > 0.45 : v > 0.12) ? '#fff' : COL.navy; g.fillText(Math.round(v * 100), X + cell / 2, Y + cell / 2 + 0.5); } }); }); x += parts.length * cell + gap; }); }
}
function drawWiring() {
  const C = wiring.conditions, W = [['Real fly, right side', 'right', COL.blue], ['Real fly, left side', 'left', COL.blue], ['Places scattered, each cell its own way', 'scattered', COL.soft], ['Places scattered, all cells alike', 'scattered alike', COL.soft], ['Six random places', 'random places', COL.soft]];
  bars($('figWiring'), W.map(([name, id, color]) => ({ name, v: C[`${id}/12`].accuracy, chance: 0.25, color })));
  if (!fields) return; const { g, w, h } = fit($('figFields')), L = pupil.fly.eye.lattice, N = L.n, show = [0, 1, 2, 3, 107, 108, 109, 110], cw = w / 4, k = Math.min(cw / 2 - 6, h / 4 - 14) / 68;   // rows of wiring-right.bin: 107 γd cells, then 65 α/βp cells, each type from most synapses with visual neurons down
  show.forEach((cell, i) => { const cx = (i % 4 + 0.5) * cw, cy = h / 2 + (Math.floor(i / 4) - 0.5) * (136 * k + 30) - 8, a = cell * 2 * N, size = Array.from({ length: N }, (_, j) => Math.abs(fields[a + j]) + Math.abs(fields[a + N + j])), top = [...size].sort((x, y) => y - x)[8]; g.fillStyle = '#04102e'; g.beginPath(); g.arc(cx, cy, 68 * k, 0, 7); g.fill();
    for (let j = 0; j < N; j++) { const on = fields[a + j], off = fields[a + N + j], v = Math.min(1, size[j] / top); g.fillStyle = `rgba(${on > off ? '242,169,0' : '86,140,255'},${v})`; g.beginPath(); g.arc(cx + L.x[j] * k, cy + L.y[j] * k, 2.2 * k, 0, 7); g.fill(); } text(g, i < 4 ? `γd cell ${i + 1}` : `α/βp cell ${i - 3}`, cx, cy + 68 * k + 11, COL.ink, 'center', 400); });
}
async function showResults() {
  try { [, wiring] = await Promise.all([load(), fetch('reader/wiring-results.json').then(r => r.json()), loadFields()]); } catch (e) { $('labAnswer').textContent = 'The experiment’s results could not be loaded; the live fly below still works.'; return; }
  const C = results.conditions, a = id => pct(C[id].accuracy[0]), w = id => pct(wiring.conditions[`${id}/12`].accuracy[0]), t = Object.fromEntries(Object.entries(C['distance/moving/5'].transfer).map(([k, v]) => [k, pct(v[0])])), m = results.meta, worst = Object.entries(C['distance/moving/12'].confusions).filter(([k]) => k.split('>')[0] !== k.split('>')[1]).sort((x, y) => y[1] - x[1])[0][0].split('>');
  $('labAnswer').textContent = `In this model, yes, up close: after ${m.training.toLocaleString('en-US')} answers it picks the right word part ${a('distance/moving/5')} of the time from 5 mm away, where guessing gives 25%. But it learns shapes, not letters. Show it the same words in capitals and it falls to ${t.upper}; in an unseen monospaced font, to ${t.mono}.`;
  $('labMeta').textContent = `${m.flies} simulated flies per condition, ${m.training.toLocaleString('en-US')} practice answers, then ${m.testing} test answers with learning off. Bands and lines show 95% confidence intervals over flies. The three wrong tiles are always the same kind of word part as the right one.`;
  $('labFigs').innerHTML = [
    fig('figCurve', 'It learns from reward', `Every fly starts at chance. Each hears only right or wrong for the tile it chose.`),
    fig('figDistance', 'Reading works up close and fails from the air', `${a('distance/moving/3')} at 3 mm, ${a('distance/moving/12')} at 12 mm, ${a('distance/moving/40')} at 40 mm. From about 13 mm the strokes of the letters are narrower than the eye’s 4.5° spacing.`),
    fig('figMove', 'A still head sees nothing', `Early visual neurons signal change, so a still image fades and the fly guesses (${a('movement/0')}). This follows from that assumption. What the curve adds is how much movement is enough: about 2°, half the gap between two facets.`),
    `<div class="lab-card"><h3>Expected, not found: sharper sight from movement</h3><p>The project’s requirements expect small head movements to resolve detail finer than the spacing of the fly’s facets. In this model they do not. When the eye holds the image instead of signalling change, moving and still flies read equally well at 12 mm (${a('distance/sustained-moving/12')} and ${a('distance/sustained-still/12')}), and so do flies given facets twice as sharp (${a('sharp/moving')} and ${a('sharp/still')}). Here movement matters because it stops the image from fading.</p></div>`,
    fig('figAblate', 'What happens when a part is taken away', `At 12 mm, where there is room to get better or worse. Red marks show guessing. Reward and movement are essential. The Kenyon cells are not: without them the fly learns faster.`),
    `<div class="lab-card"><h3>Expected, not found: a better reader from fly wiring</h3><p>The project asks whether a fly’s wiring gives a learner a head start. On this task the mushroom body layer costs accuracy: ${a('distance/moving/12')} with it, ${a('ablation/direct')} when the eye’s signals reach the output directly, ${a('ablation/dense')} when inhibition is removed and every cell stays active. In a follow-up with four times the practice the gap shrank to about 2 points. Fifteen shapes in one font may be too easy to need it. Whether it helps with many more words, or when cells must be shared between meanings, is untested.</p></div>`,
    fig('figFields', 'What a real fly’s memory cells look at', `Eight of the 172 visual Kenyon cells on one side of a real fly’s brain, traced from the eye through the neurons in between. Each disc is the whole eye; bright spots count most, gold where the cell prefers brighter, blue where it prefers darker. Most cells take in much of the view, so none of them watches a single letter.`),
    fig('figWiring', 'A real fly’s wiring can read, but no better than random wiring', `At 12 mm; from 5 mm every wiring reaches about 99%. The real cells pick the right tile ${w('right')} and ${w('left')} of the time. As many cells that each listen to six random places manage ${w('random places')}. Real cells overlap in what they see, which probably costs accuracy. The orderly map of the eye wins some of it back: move the places about, the same way for all cells, and it falls to ${w('scattered alike')}. Red marks show guessing.`),
    fig('figTransfer', 'It remembers shapes; it does not know letters', `Taught in one font at 5 mm, then tested without further learning. Red marks show guessing. A blank bar as long as the word gets ${t.bars}, more than the word itself in capitals. Part of the loss is width: these fonts set longer or shorter words, and a serif font resized to the trained width is read 90% of the time.`),
    `<div class="lab-card"><h3>What a reading teacher would recognise</h3><p>Many children first know a few words by how they look, the way they know a logo, before they use the letters. Linnea Ehri called this phase pre-alphabetic. This fly never leaves it, by design: it has no units for letters, so nothing it learns about the letters of one word can carry over to another. That carrying over is what learning to read adds.</p><p>Critics raised the same point about baboons trained to tell words from nonwords: matching whole patterns can look like reading. The comparison with children is an analogy, not a result.</p></div>`,
    fig('figConf', 'What it mixes up', `Rows are the part it needed, columns the part it chose, in percent, at 12 mm. Its most common mistake is choosing “${worst[1]}” for “${worst[0]}”.`, 'wide', 'matrix'),
    `<div class="lab-card wide"><details><summary>Every condition as a table</summary><div style="overflow-x:auto"><table><thead><tr><th>Condition</th><th>Right</th><th>95% interval</th></tr></thead><tbody>${[...Object.entries(C), ...Object.entries(wiring.conditions).map(([k, v]) => [`wiring/${k}`, v])].map(([k, v]) => `<tr><td>${k}</td><td>${(v.accuracy[0] * 100).toFixed(1)}%</td><td>${(v.accuracy[1] * 100).toFixed(1)} to ${(v.accuracy[2] * 100).toFixed(1)}%</td></tr>`).join('')}</tbody></table></div></details></div>`].join('');
  $('labResults').hidden = false; drawResults();
}

// ---------- view ----------
export function open(host) {
  if (!host.firstChild) {
    host.innerHTML = HTML; $('labDist').value = pupil.settings.distance; const out = () => { $('labDistOut').textContent = `${$('labDist').value} mm`; }; out();
    $('labDist').addEventListener('input', out); ['labDist', 'labMove', 'labCells'].forEach(id => $(id).addEventListener('change', async () => { if ($('labCells').value === 'real' && !await loadFields()) { $('labCells').value = String(pupil.settings.kcs); $('labSays').textContent = 'The real wiring could not be loaded.'; return; } rebuild(); })); $('labDopa').addEventListener('change', e => { pupil.settings.dopamine = e.target.checked; });
    $('labPlay').addEventListener('click', e => { state.playing = !state.playing; e.target.textContent = state.playing ? 'Pause' : 'Play'; }); $('labNew').addEventListener('click', rebuild); $('labFast').addEventListener('click', () => { state.fast += 500; });
    $('labText').addEventListener('input', guess); host.querySelectorAll('[data-try]').forEach(b => b.addEventListener('click', () => { $('labText').value = b.dataset.try; guess(); }));
    $('labSays').textContent = 'A new fly, untaught. It starts by guessing.'; new ResizeObserver(() => { if (state.open) { drawCurve(); drawResults(); drawCells(state.trial && state.trial.codes[Math.min(3, state.tile)]); } }).observe(host); showResults();
  }
  state.open = true; if (!state.trial) nextTrial(); drawCurve(); status(); guess(); requestAnimationFrame(tick);
}
export function close() { state.open = false; state.fast = 0; if ($('labFast')) $('labFast').textContent = 'Practise 500 answers'; }
export function reset() { if ($('labFast')) rebuild(); else hatch(); }
window.__lab = { pupil, state, answer, reward }; // debug hook, like window.__cls
