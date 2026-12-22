// Psychometrics from stored xAPI statements: the file the dashboard's "Save statements" writes, or an export from a Learning Record Store.
//   node analyze-statements.mjs statements.jsonl [--guess 0.25] [--threshold 0.5]
// Prints item difficulties with standard errors, items flagged for misfit (S-X² divided by its degrees of freedom at 1.5 or more), and
// what is due for review. Calibration needs many learners who each answered every item; the review list needs repeated answers.
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { parseJSONL, responses } from '../telemetry/xapi.js'; import { calibrate, itemFit, reviewAlerts } from '../telemetry/psychometrics.js';

export function analyze(statements, { guess = 0, threshold = 0.5, now } = {}) {
  const rows = responses(statements), items = [...new Set(rows.map(r => r.item))], people = new Map();
  rows.forEach(r => { if (!people.has(r.person)) people.set(r.person, new Map()); const p = people.get(r.person); if (!p.has(r.item)) p.set(r.item, r.correct ? 1 : 0); });   // first answer to each item
  const complete = [...people.values()].filter(p => p.size === items.length).map(p => items.map(i => p.get(i)));
  const out = { answers: rows.length, learners: people.size, items: items.length, complete: complete.length, calibration: null, alerts: rows.length ? reviewAlerts(rows, now ?? Math.max(...rows.map(r => r.time)), threshold) : [] };
  if (complete.length >= 100 && items.length >= 5) { const model = calibrate(complete, { guess }), fit = itemFit(complete, model); out.calibration = { spread: model.sd, items: items.map((item, i) => ({ item, difficulty: model.difficulty[i], se: model.se[i], ...fit[i] })) }; }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2], opt = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : Number(process.argv[i + 1]); }; if (!file) { console.error('usage: node analyze-statements.mjs statements.jsonl [--guess 0.25] [--threshold 0.5]'); process.exit(2); }
  const r = analyze(parseJSONL(fs.readFileSync(file, 'utf8')), { guess: opt('--guess', 0), threshold: opt('--threshold', 0.5) });
  console.log(`${r.answers} answers, ${r.learners} learners, ${r.items} items`);
  if (r.calibration) { console.log('\nitem            difficulty   SE    S-X²/df'); r.calibration.items.sort((a, b) => a.difficulty - b.difficulty).forEach(i => console.log(`${i.item.padEnd(16)}${i.difficulty.toFixed(2).padStart(9)}${i.se.toFixed(2).padStart(7)}${i.ratio.toFixed(2).padStart(9)}${i.flagged ? '  flagged' : ''}`)); } else console.log('not calibrated: that needs at least 100 learners who answered all of at least 5 items');
  console.log(`\n${r.alerts.length} due for review`); r.alerts.slice(0, 20).forEach(a => console.log(`${a.person}  ${a.item}  P(fail) ${a.failure.toFixed(2)}`));
}
