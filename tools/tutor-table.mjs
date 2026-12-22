// Writes the tables in tutor/README.md from tutor/results.json and tutor/memory.json, so the note cannot drift from the data.
//   node tutor-table.mjs [--lessons lessons.json]     with the first round of lessons, first adds their summary to results.json
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const at = f => fileURLToPath(new URL(`../tutor/${f}`, import.meta.url)), read = f => JSON.parse(fs.readFileSync(f)), i = process.argv.indexOf('--lessons'), results = read(at('results.json')), { eyesight } = results.meta, PX = [44, 34, 26, 20, 16, 12];
const mean = a => a.reduce((s, v) => s + v, 0) / a.length, r4 = v => Math.round(v * 1e4) / 1e4, total = a => a.reduce((s, v) => s + v, 0);
const correlate = (a, b) => { const x = mean(a), y = mean(b); return total(a.map((v, k) => (v - x) * (b[k] - y))) / Math.sqrt(total(a.map(v => (v - x) ** 2)) * total(b.map(v => (v - y) ** 2))); };
if (i > 0) {
  const all = read(process.argv[i + 1]);
  results.lessons = { count: all.length, rows: eyesight.map(mm => { const L = all.filter(l => l.distance === mm), by = k => PX.map((_, s) => r4(mean(L.flatMap(l => l[k].filter((_, t) => l.level[t] === s))))); return { mm, learned: by('learned'), dopamine: by('dopamine'), together: r4(correlate(L.map(l => total(l.learned)), L.map(l => total(l.dopamine)))) }; }) };
  fs.writeFileSync(at('results.json'), JSON.stringify(results) + '\n');
}
const pc = v => (v * 100).toFixed(1), minus = s => s.replace('-', '−'), span = ([m, a, b], f = pc) => `${minus(f(m))} (${minus(f(a))} to ${minus(f(b))})`, best = a => a.indexOf(Math.max(...a)), NAMES = { learning: '**Trained teacher, aims for learning**', dopamine: '**Trained teacher, aims for dopamine**' };
const tables = {
  lessons: () => `Points of reading ability gained per word, by the size it was shown at (${results.lessons.count.toLocaleString('en-US')} lessons under hand-written rules with random slips). The largest gain in each row is bold.

| Reads from | ${PX.map(p => `${p} px`).join(' | ')} | Most dopamine at |
| --- | ${PX.map(() => '---').join(' | ')} | --- |
${results.lessons.rows.map(r => `| ${r.mm} mm | ${r.learned.map((v, k) => { const s = minus((v * 100).toFixed(2)); return k === best(r.learned) ? `**${s}**` : s; }).join(' | ')} | ${PX[best(r.dopamine)]} px |`).join('\n')}`,
  results: () => `${results.meta.flies} new flies at each eyesight, the same flies for every teacher (seeds ${results.meta.seeds}, used for nothing else). Mean and 95% interval.

| Teacher | Reading ability, % | Ahead of “${results.meta.against}”, points | ${eyesight.map(mm => `${mm} mm`).join(' | ')} | Dopamine |
| --- | --- | --- | ${eyesight.map(() => '---').join(' | ')} | --- |
${Object.entries(results.teachers).sort((a, b) => b[1].ability[0] - a[1].ability[0]).map(([n, o]) => `| ${NAMES[n] || n[0].toUpperCase() + n.slice(1)} | ${span(o.ability)} | ${o.lead ? span(o.lead) : '–'} | ${o.byEyesight.map(v => pc(v)).join(' | ')} | ${o.dopamine[0].toFixed(1)} |`).join('\n')}`,
  memory: () => { const m = read(at('memory.json')); return `| Predictor | Loss, lower is better | AUC, chance is 0.5 |\n| --- | --- | --- |\n${Object.entries(m.results).map(([n, o]) => `| ${n} | ${o.loss.toFixed(3)} | ${o.auc.toFixed(3)} |`).join('\n')}\n\n${m.held} held-out lessons, ${(m.held * 288).toLocaleString('en-US')} answers.`; },
};
let note = fs.readFileSync(at('README.md'), 'utf8');
for (const [name, make] of Object.entries(tables)) { const parts = note.split(new RegExp(`(<!-- /?${name} -->)`)); if (parts.length !== 5) throw new Error(`tutor/README.md needs one pair of ${name} marks`); parts[2] = `\n${make()}\n`; note = parts.join(''); }
fs.writeFileSync(at('README.md'), note); console.log('tutor/README.md updated');
