// Psychometrics from stored xAPI statements: a file that "Save statements" wrote, or an export from a Learning Record Store in the same
// form, one statement a line. Used by the Stored answers card and by tools/analyze-statements.mjs.
import { EXT, parseJSONL, responses } from './xapi.js'; import { calibrate, itemFit, reviewAlerts } from './psychometrics.js';

export function analyze(statements, { guess = 0, threshold = 0.5, now } = {}) {
  const rows = responses(statements), items = [...new Set(rows.map(r => r.item))], people = new Map();
  rows.forEach(r => { if (!people.has(r.person)) people.set(r.person, new Map()); const p = people.get(r.person); if (!p.has(r.item)) p.set(r.item, r.correct ? 1 : 0); });   // first answer to each item
  const complete = [...people.values()].filter(p => p.size === items.length).map(p => items.map(i => p.get(i)));
  const out = { answers: rows.length, learners: people.size, items: items.length, complete: complete.length, calibration: null, alerts: rows.length ? reviewAlerts(rows, now ?? Math.max(...rows.map(r => r.time)), threshold) : [] };
  if (complete.length >= 100 && items.length >= 5) { const model = calibrate(complete, { guess }), fit = itemFit(complete, model); out.calibration = { spread: model.sd, items: items.map((item, i) => ({ item, difficulty: model.difficulty[i], se: model.se[i], ...fit[i] })) }; }
  return out;
}

// what the card says about a file. Names in it are text from outside, so they are escaped.
const safe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), list = (n, one, more = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;
export function report(text, threshold) {
  let statements; try { statements = parseJSONL(text); } catch { return '<div class="alert bad">This file is not a list of xAPI statements, one a line.</div>'; }
  if (!statements.every(s => s?.verb && s.context?.extensions?.[`${EXT}/simulated`] === true)) return '<div class="alert bad">Not opened: this card takes simulated learners only, and some records here are not marked as simulated.</div>';
  const a = analyze(statements, { threshold }), flagged = a.calibration?.items.filter(i => i.flagged) ?? [];
  return `<p><strong>${list(a.answers, 'answer')}</strong> from ${list(a.learners, 'learner')} on ${list(a.items, 'skill')}.</p>
    <div class="alert ${flagged.length ? 'bad' : 'ok'}">${a.calibration ? `${list(flagged.length, 'skill')} flagged, S-X² at 1.5 or more per degree of freedom${flagged.length ? `: ${flagged.map(i => `${safe(i.item)} (${i.ratio.toFixed(1)})`).join(', ')}` : ''}` : `No calibration: that needs 100 learners who each met every skill, of at least 5. This file has ${a.complete}.`}</div>
    <div class="alert ${a.alerts.length ? 'bad' : 'ok'}">${list(a.alerts.length, 'review')} due, P(fail) above ${threshold.toFixed(2)}${a.alerts.length ? `: ${a.alerts.slice(0, 8).map(r => `${safe(r.person)}, ${safe(r.item)} (${r.failure.toFixed(2)})`).join('; ')}${a.alerts.length > 8 ? '…' : ''}` : ''}</div>
    ${a.calibration ? `<div style="overflow-x:auto"><table class="q"><thead><tr><th>Skill</th><th>Difficulty, logits</th><th>Standard error</th><th>S-X² per degree of freedom</th></tr></thead><tbody>${a.calibration.items.sort((x, y) => x.difficulty - y.difficulty).map(i => `<tr><td>${safe(i.item)}</td><td>${i.difficulty.toFixed(2).replace('-', '−')}</td><td>${i.se.toFixed(2)}</td><td>${i.ratio.toFixed(2)}${i.flagged ? ' · flagged' : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}
