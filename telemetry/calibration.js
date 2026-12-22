// The calibrated Wright map in the Psychometric dashboard: 600 simulated readers who sat one 30-question test (reader/cohort.json),
// measured with telemetry/psychometrics.js in the page. Loaded the first time the dashboards open.
import { calibrate, ability, itemFit, chiSquareTail } from './psychometrics.js';

const COL = { blue: '#0021a5', navy: '#002657', red: '#d32737', soft: '#a9b6e3', grid: '#ece9e3', ink: '#3c4658' };
const W = 940, H = 416, TOP = 34, BOTTOM = 388, LOW = -4, HIGH = 4;
const y = l => TOP + (BOTTOM - TOP) * (HIGH - Math.max(LOW, Math.min(HIGH, l))) / (HIGH - LOW);
const text = (x, yy, s, more = '') => `<text x="${x}" y="${yy}" ${more}>${s}</text>`;

export function measure(cohort) {
  const rows = cohort.people.map(p => [...p.answers].map(Number)), guess = 1 / cohort.meta.choices;
  const run = g => { const model = calibrate(rows, { guess: g }); return { model, fit: itemFit(rows, model) }; };
  const plain = run(0), floor = run(guess); return { rows, plain, floor, people: rows.map(r => ability(r, floor.model)) };
}

function wrightMap(cohort, { floor, people }) {
  const out = [], step = 0.25, bins = new Map(); people.forEach(p => { const b = Math.floor(p.theta / step); bins.set(b, (bins.get(b) || 0) + 1); });
  for (let l = LOW; l <= HIGH; l++) out.push(`<line x1="56" x2="${W - 10}" y1="${y(l)}" y2="${y(l)}" stroke="${COL.grid}"/>`, text(48, y(l) + 4, (l > 0 ? '+' : l < 0 ? '−' : '') + Math.abs(l), 'text-anchor="end"'));
  const most = Math.max(...bins.values()), barH = y(0) - y(step) - 2; bins.forEach((n, b) => out.push(`<rect x="60" y="${y((b + 1) * step) + 1}" width="${200 * n / most}" height="${barH}" fill="${COL.soft}"><title>${n} flies near ${(b * step + step / 2).toFixed(2)}</title></rect>`));
  // a column for each meaning, its two questions side by side at their own height
  cohort.items.forEach((q, i) => {
    const d = floor.model.difficulty[i], se = floor.model.se[i], first = i < 15, x = 352 + (i % 15) * 39.5 + (first ? -7 : 7), c = floor.fit[i].flagged ? COL.red : COL.blue;
    out.push(`<g><title>${q.goal} ${first ? 'A' : 'B'}: difficulty ${d.toFixed(2)} ± ${se.toFixed(2)}, S-X²/df ${floor.fit[i].ratio.toFixed(2)}, against ${q.tiles.filter(t => t !== q.goal).join(', ')}</title><line x1="${x}" x2="${x}" y1="${y(d + 1.96 * se)}" y2="${y(d - 1.96 * se)}" stroke="${c}" stroke-width="2"/><circle cx="${x}" cy="${y(d)}" r="4.5" fill="${first ? c : '#fff'}" stroke="${c}" stroke-width="2"/></g>`);
    if (first) out.push(text(x + 7, BOTTOM + 18, q.goal, 'text-anchor="middle"'));
  });
  out.push(text(60, 18, `${people.length} flies, by ability`, 'font-weight="700"'), text(332, 18, 'Questions, by difficulty: ● A, ○ B, with 95% intervals; red is flagged', 'font-weight="700"'));
  return `<div style="overflow-x:auto"><svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;min-width:700px" role="img" aria-label="Wright map: ability of ${people.length} simulated flies beside the difficulty of ${cohort.items.length} questions" font-family="system-ui, sans-serif" font-size="12" fill="${COL.ink}">${out.join('')}</svg></div>`;
}

export async function draw(host) {
  const cohort = await (await fetch('reader/cohort.json')).json();
  const m = await new Promise((res, rej) => { const w = new Worker(new URL('./calibration-worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { w.terminate(); res(e.data); }; w.onerror = rej; w.postMessage(cohort); });
  const flags = f => f.filter(x => x.flagged).length, n = cohort.items.length, d = m.floor.model.difficulty;
  const name = i => cohort.items[i].goal, hard = d.indexOf(Math.max(...d)), easy = d.indexOf(Math.min(...d)), se = m.people.reduce((s, p) => s + p.se, 0) / m.people.length;
  const byChance = m.floor.fit.reduce((s, f) => s + chiSquareTail(1.5 * f.df, f.df), 0), flagged = m.floor.fit.map((f, i) => ({ ...f, i })).filter(f => f.flagged).sort((a, b) => b.ratio - a.ratio);
  host.style.cssText = 'display:flex;flex-direction:column;gap:8px'; host.innerHTML = `${wrightMap(cohort, m)}
    <div class="alert ${flags(m.plain.fit) ? 'bad' : 'ok'}">Plain Rasch model: ${flags(m.plain.fit)} of ${n} questions flagged, S-X² at 1.5 or more per degree of freedom</div>
    <div class="alert ${flagged.length ? 'bad' : 'ok'}">With a 25% floor for guessing: ${flagged.length} of ${n} flagged${flagged.length ? `: ${flagged.slice(0, 6).map(f => `${name(f.i)} ${f.i < 15 ? 'A' : 'B'} (${f.ratio.toFixed(1)})`).join(', ')}` : ''}</div>
    <p class="sub">Even if the model were exactly right, about ${Math.round(byChance)} of ${n} would pass the 1.5 mark by chance, so a flag here means “look at this question”, not “this question is bad”. The questions are nearly equal in difficulty, from ${d[easy].toFixed(1).replace('-', '−')} to ${d[hard].toFixed(1).replace('-', '−')} logits, while the flies spread over ${(Math.max(...m.people.map(p => p.theta)) - Math.min(...m.people.map(p => p.theta))).toFixed(0)}: this test says little about the strongest and weakest readers. A fly’s ability is known to about ± ${se.toFixed(2)} logits from ${n} questions; the true error is somewhat larger, because questions A and B on one meaning use the same synapses and so tend to go right or wrong together, which the model does not know. ${m.floor.model.logLik > m.plain.model.logLik ? 'The guessing floor describes these four-choice answers better than the plain Rasch model the specification names' : 'The plain Rasch model describes these answers at least as well as one with a guessing floor'} (log-likelihood ${Math.round(m.floor.model.logLik).toLocaleString('en-US').replace('-', '−')} against ${Math.round(m.plain.model.logLik).toLocaleString('en-US').replace('-', '−')}).</p>`;
}
