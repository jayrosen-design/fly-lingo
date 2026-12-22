// What the page says about an answer, against what the fly did. On the test page's clock, the fly answers in Walking (posed, and on the physics body with each gait), Flying and Touch, and
// after each answer: the outlined tile is the word it chose, in the right colour; one statement was added for the answer; and a foot
// touched that word. All statements must pass a published xAPI validator.
//   node answers.mjs [--answers 8]
import { createRequire } from 'node:module'; import { serve } from './serve.mjs'; import { launch } from './browser.mjs'; import { buildTestPage } from './build-test-page.mjs';
const validate = createRequire(import.meta.url)('@learninglocker/xapi-validation').default, i = process.argv.indexOf('--answers'), wanted = i < 0 ? 8 : Number(process.argv[i + 1]), problems = [];
const srv = await serve({ extra: { '/test.html': buildTestPage() } });
await Promise.all([[1], [1, 'physics body'], [1, 'connectome'], [2], [3]].map(async ([n, body]) => {
  const b = await launch();
  try {
    const p = await b.newPage({ viewport: { width: 640, height: 480 } }); p.on('pageerror', e => problems.push(`experiment ${n}: script error: ${e.message}`));
    await p.goto(`${srv.url}/test.html#simulate`, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.__app, null, { timeout: 60000, polling: 100 });
    const r = await p.evaluate(async ([n, wanted, body]) => {
      const A = __app, bad = []; A.renderer.render = () => {}; A.setExperiment(n);
      const line = new MessageChannel(), beat = () => new Promise(done => { line.port1.onmessage = done; line.port2.postMessage(0); }); // the physics runs in a worker, on a clock of its own. One channel for all: a new one each time takes gigabytes
      if (body) { document.getElementById('bodyBtn').click(); while (!A.phys.now) await beat(); }
      if (body === 'connectome') { document.getElementById('gaitBtn').click(); while (!A.nerve.info) { __step(1000 / 30); await beat(); } }
      const from = A.statements.items.length, answers = () => A.statements.counts.answered || 0; let seen = A.game.taps, said = answers(), right = 0;
      for (let k = 0, done = 0; k < 20000 && done < wanted; k++) {
        const at = A.statements.items.length; __step(1000 / 30); if (body) while (A.phys.busy) await beat(); if (A.game.taps === seen) continue; seen = A.game.taps; done++;
        const t = A.tele.trials.at(-1), f = A.game.flash, shown = f && A.game.tiles[f.i], fresh = A.statements.items.slice(at), who = `answer ${done}, “${t.chosen}” for “${t.needed}”`; if (t.correct) right++;
        if (!shown || shown.label !== t.chosen) bad.push(`${who}: the outline is on “${shown && shown.label}”`); else if (f.ok !== (t.chosen === t.needed)) bad.push(`${who}: the outline has the wrong colour`);
        if (answers() !== ++said) bad.push(`${who}: ${answers()} statements for ${said} answers`);
        if (!fresh.some(s => s.verb.id.endsWith('/contacted') && s.object.definition.name['en-US'] === t.chosen)) bad.push(`${who}: no foot recorded on that word`);
        if (n === 2 && fresh.filter(s => s.verb.id.endsWith('/contacted')).length !== 6) bad.push(`${who}: ${fresh.length - 1} feet recorded for a landing`);
      }
      return { bad, right, said, items: A.statements.items.slice(from), name: A.EXP[n].name + (body ? `, on the ${body}` : ''), walked: !body || A.phys.on && (body === 'connectome') === !!A.phys.now.rates };
    }, [n, wanted, body]);
    problems.push(...r.bad.map(m => `${r.name}, ${m}`)); const invalid = r.items.filter(s => validate(s).length); if (invalid.length) problems.push(`${r.name}: ${invalid.length} statements are not valid xAPI`); if (!r.walked) problems.push(`${r.name}: something else moved the legs`); if (r.said < wanted) problems.push(`${r.name}: only ${r.said} answers`);
    console.log(`${r.bad.length || invalid.length ? 'FAIL' : 'ok  '} ${r.name}: ${wanted} answers, ${r.right} right, ${r.items.length} statements`);
  } finally { await b.close(); }
}));
srv.close();
if (problems.length) { console.error(`\n${problems.length} problem(s):\n` + problems.map(x => '  ' + x).join('\n')); process.exit(1); }
