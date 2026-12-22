// Writes the results tables in reader/README.md from reader/results.json, so the note cannot drift from the data.
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const at = f => fileURLToPath(new URL(`../reader/${f}`, import.meta.url)), { conditions: C } = JSON.parse(fs.readFileSync(at('results.json'))), pct = v => `${(v[0] * 100).toFixed(1)}% (${(v[1] * 100).toFixed(1)}–${(v[2] * 100).toFixed(1)})`, acc = id => pct(C[id].accuracy);
const D = [3, 5, 8, 12, 16, 20, 28, 40], M = [0, 0.1, 0.25, 0.5, 1, 2.25, 4.5, 9], t = C['distance/moving/5'].transfer;
const table = `Share of right answers, mean and 95% interval over 20 flies. Guessing is 25%.

| Eye to screen | Eye signals change, head moves | Eye holds the image, head moves | Eye holds the image, head still |
| --- | --- | --- | --- |
${D.map(d => `| ${d} mm | ${acc(`distance/moving/${d}`)} | ${acc(`distance/sustained-moving/${d}`)} | ${acc(`distance/sustained-still/${d}`)} |`).join('\n')}

| At 12 mm | Right |
| --- | --- |
${[['Full circuit', 'distance/moving/12'], ['No Kenyon cells: the eye’s channels wired to the output', 'ablation/direct'], ['No inhibition: every Kenyon cell active', 'ablation/dense'], ['160 Kenyon cells', 'ablation/visual-share'], ['Random rewards', 'ablation/random-reward'], ['No dopamine', 'ablation/no-dopamine'], ['Half the noise', 'noise/half'], ['Twice the noise', 'noise/double'], ['Facets twice as sharp, eye holds the image, head moves', 'sharp/moving'], ['Facets twice as sharp, eye holds the image, head still', 'sharp/still'], ...M.map(m => [`Head movements of ${m}°`, m === 2.25 ? 'distance/moving/12' : `movement/${m}`])].map(([n, id]) => `| ${n} | ${acc(id)} |`).join('\n')}

| Trained in one font at 5 mm, then shown | Right | Guessing |
| --- | --- | --- |
| The same font | ${acc('distance/moving/5')} | 25% |
| A serif font | ${pct(t.serif)} | 25% |
| A monospaced font | ${pct(t.mono)} | 25% |
| Capitals | ${pct(t.upper)} | 25% |
| A blank bar as long as the word | ${pct(t.bars)} | 25% |
| The word beside itself with two letters swapped | ${pct(t.swap)} | 50% |
| The word beside itself with one letter replaced | ${pct(t.replace)} | 50% |
`;
const s = fs.readFileSync(at('README.md'), 'utf8'), a = '<!-- results -->\n', b = '<!-- /results -->', i = s.indexOf(a), j = s.indexOf(b); if (i < 0 || j < i) throw new Error('markers missing in reader/README.md');
fs.writeFileSync(at('README.md'), s.slice(0, i + a.length) + table + s.slice(j)); console.log('reader/README.md updated');
