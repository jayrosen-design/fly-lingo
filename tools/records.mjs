// The saved record of every kind of answer must agree with itself, and survive what a visitor does. On the test page's clock:
//   · in each experiment that asks questions, `success` is true exactly when the response is the expected answer
//   · a pause adds nothing to an answer's duration, and the class and the student are different people
//   · the Stored answers card reads a saved file back, and refuses one with answers not marked as simulated
//   · hatching a different fly while an answer is on its way, or resetting, leaves no broken memory behind
//   node records.mjs [--answers 12] [--only words]
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs'; import { launch } from './browser.mjs'; import { buildTestPage } from './build-test-page.mjs';
const validate = createRequire(import.meta.url)('@learninglocker/xapi-validation').default, i = process.argv.indexOf('--answers'), wanted = i < 0 ? 12 : Number(process.argv[i + 1]), problems = [];
const srv = await serve({ extra: { '/test.html': buildTestPage() } });
async function onPage(name, work) {
  const b = await launch(), t0 = Date.now();
  try {
    const p = await b.newPage({ viewport: { width: 640, height: 480 } }); p.on('pageerror', e => problems.push(`${name}: script error: ${e.message}`));
    await p.goto(`${srv.url}/test.html#simulate`, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.__app, null, { timeout: 60000, polling: 100 });
    await p.evaluate(() => { const g = WebGL2RenderingContext.prototype; g.drawElements = g.drawArrays = g.drawElementsInstanced = g.drawArraysInstanced = () => {}; __app.renderer.render = () => {}; }); const bad = await work(p); problems.push(...bad.map(m => `${name}: ${m}`)); console.log(`${bad.length ? 'FAIL' : 'ok  '} ${name}, ${Math.round((Date.now() - t0) / 1000)} s`);
  } finally { await b.close(); }
}
const asks = n => async p => {
  const S = await p.evaluate(([n, wanted]) => { const A = __app; A.setExperiment(n); const said = () => A.statements.items.filter(s => s.verb.id.endsWith('/answered')); for (let k = 0; k < 60000 && said().length < wanted; k++) __step(1000 / 20); return said(); }, [n, wanted]);
  const bad = S.length < wanted ? [`only ${S.length} answers`] : []; if (S.some(s => validate(s).length)) bad.push('not valid xAPI');
  for (const s of S) { const want = s.object.definition.correctResponsesPattern, got = s.result.response; if (s.result.success ? want && got !== want[0] : want && got === want[0]) bad.push(`“${s.object.definition.name['en-US']}” wants “${want}”, got “${got}”, success ${s.result.success}`); }
  return [...new Set(bad)].slice(0, 4);
};
const jobs = [...[4, 7, 8, 9, 10, 11, 12, 15, 16, 17].map(n => [`experiment ${n}, answers agree with their marks`, asks(n)]),
  ['a pause is not part of an answer', p => p.evaluate(() => {
    const A = __app, bad = [], said = () => A.statements.items.filter(s => s.verb.id.endsWith('/answered')), run = n => { const from = said().length; for (let k = 0; k < 20000 && said().length < from + n; k++) __step(1000 / 30); return said().slice(from); }, secs = s => Number(/PT([\d.]+)S/.exec(s.result.duration || 'PT0S')[1]);
    run(2); document.getElementById('playBtn').click(); for (let k = 0; k < 600; k++) __step(1000); document.getElementById('playBtn').click(); const after = secs(run(1)[0]); if (after > 60) bad.push(`an answer after a 10-minute pause took ${after} s`);
    A.setExperiment(7); for (let k = 0; k < 3000; k++) __step(100); if (said().some(s => s.actor.name === 'Fly_01' && s.context.contextActivities.parent[0].id.endsWith('/7'))) bad.push('a classroom fly has the student’s name');
    A.setExperiment(1); const back = secs(run(1)[0]); if (back > 60) bad.push(`the first answer after 5 minutes in Classroom took ${back} s`); return bad; })],
  ['a saved file opens in the Stored answers card', async p => {
    const said = await p.evaluate(() => { const A = __app; A.setExperiment(3); for (let k = 0; k < 20000 && (A.statements.counts.answered || 0) < 20; k++) __step(1000 / 20); return A.statements.counts.answered; });
    const [file] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => document.getElementById('xaSave').click())]), text = fs.readFileSync(await file.path(), 'utf8'), open = async t => { await p.setInputFiles('#stFile', { name: 'saved.jsonl', mimeType: 'application/x-ndjson', buffer: Buffer.from(t) }); for (let k = 0; k < 300; k++) { const said = await p.evaluate(() => { const c = document.getElementById('stored'), t = c.querySelector('.alert') && c.textContent; if (t) c.textContent = ''; return t; }); if (said) return said; await new Promise(r => setTimeout(r, 100)); } return 'nothing'; };
    const bad = [], good = await open(text), real = await open(text.replace('/ext/simulated":true', '/ext/simulated":false')); if (!good.startsWith(`${said} answers from 1 learner`)) bad.push(`${said} answers saved, but the card says “${good.slice(0, 60)}”`); if (!real.includes('Not opened')) bad.push('it opened a record not marked as simulated'); return bad; }],
  ['a new fly in the lab while an answer is on its way', p => p.evaluate(async () => {
    const A = __app, bad = [], L = await import('/reader/lab.js'), broken = () => [...A.game.memory].filter(([, v]) => !Number.isFinite(v)).map(([k]) => k), until = f => { for (let k = 0; k < 20000 && !f(); k++) __step(1000 / 30); };
    document.getElementById('learnerBtn').click(); await new Promise(r => { const c = new MessageChannel(); let n = 0; c.port1.onmessage = () => (++n > 50 ? r() : c.port2.postMessage(0)); c.port2.postMessage(0); });
    const taps = A.game.taps; until(() => A.game.taps > taps); until(() => A.agent.phase === 'walk'); L.pupil.settings.kcs = 160; L.hatch(); const now = A.game.taps; until(() => A.game.taps > now + 3);
    if (broken().length) bad.push(`memory of ${broken()} is not a number`); if ([...L.pupil.fly.outputs.values()].some(w => w.some(v => !Number.isFinite(v)))) bad.push('the new fly has synapses that are not numbers');
    if (!L.pupil.answers) bad.push('the eye learner never answered'); document.getElementById('resetBtn').click(); if (L.pupil.answers) bad.push(`Reset memory left the reader with ${L.pupil.answers} answers`); return bad; })]];
if (process.argv.includes('--only')) jobs.splice(0, jobs.length, ...jobs.filter(j => j[0].includes(process.argv[process.argv.indexOf('--only') + 1])));
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await onPage(...jobs.shift()); }));
srv.close(); if (problems.length) { console.error(`\n${problems.length} problem(s):\n` + problems.map(x => '  ' + x).join('\n')); process.exit(1); }
