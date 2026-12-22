// Writes the results tables in reader/README.md from the results beside it, so the note cannot drift from the data.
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
const { sides } = JSON.parse(fs.readFileSync(at('wiring.json'))), { conditions: W } = JSON.parse(fs.readFileSync(at('wiring-results.json'))), num = v => v.toLocaleString('en-US'), each = f => `${f(sides.right)} | ${f(sides.left)}`, w = id => pct(W[id].accuracy);
const wiring = `| | Right side | Left side |
| --- | --- | --- |
| Visual Kenyon cells: γd, α/βp | ${each(s => `${s.cells}: ${s.types['KCg-d']}, ${s.types['KCab-p']}`)} |
| Share of all Kenyon cells there | ${each(s => `${(100 * s.cells / s.kenyonCells).toFixed(1)}%`)} |
| Ommatidia of the reader, of 750, that have a real column | ${each(s => s.ommatidiaWithColumn)} |
| Cells of four types with a published column, for which the trace finds that column or one beside it | ${each(s => { const v = Object.values(s.columnFoundAgain); return `${Math.round(100 * Math.min(...v))}% to ${Math.round(100 * Math.max(...v))}% by type`; })} |
| Neurons on the way, and connections between them | ${each(s => `${num(s.pathNeurons)}, ${num(s.pathConnections)}`)} |
| Share of the traced weight that falls inside the reader's eye | ${each(s => `${Math.round(100 * s.weightInView)}%`)} |
| Synapses onto these cells from PAM neurons, and from PPL1 neurons, which signal punishment | ${each(s => `${num(s.synapsesFromPAM)}, ${num(s.synapsesFromPPL1)}`)} |
`;
const wirings = `Share of right answers after 1,200 practice answers, mean and 95% interval over 20 flies. Guessing is 25%.

| Wiring from eye to memory | At 5 mm | At 12 mm |
| --- | --- | --- |
${[['Real fly, right side, 172 cells', 'right'], ['Real fly, left side, 163 cells', 'left'], ['Places scattered, each cell its own way', 'scattered'], ['Places scattered, all cells alike', 'scattered alike'], ['172 cells with six random places each', 'random places']].map(([n, id]) => `| ${n} | ${w(`${id}/5`)} | ${w(`${id}/12`)} |`).join('\n')}
${[['Real, right side: input compared with zero, not with the cell’s usual level', 'no usual level'], ['Real, right side: random rewards', 'random rewards'], ['Real, right side: no dopamine', 'no dopamine']].map(([n, id]) => `| ${n} | – | ${w(`${id}/12`)} |`).join('\n')}
`;
let s = fs.readFileSync(at('README.md'), 'utf8');
for (const [name, text] of Object.entries({ results: table, wiring, wirings })) { const a = `<!-- ${name} -->\n`, i = s.indexOf(a), j = s.indexOf(`<!-- /${name} -->`); if (i < 0 || j < i) throw new Error(`markers for ${name} missing in reader/README.md`); s = s.slice(0, i + a.length) + text + s.slice(j); }
fs.writeFileSync(at('README.md'), s); console.log('reader/README.md updated');
