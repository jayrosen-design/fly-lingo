// The teacher in the page: the level of every word comes from the model. A large divergence resets the difficulty to level 1 and the
// teacher then goes on. A fly that reads by eye sees the level as print size, on the kind of question the model was trained on; the
// memory rule's print stays large. The page must teach the way it was tested, so the focus comes from tutor/results.json.
//   node teacher.mjs
import { serve } from './serve.mjs'; import { launch } from './browser.mjs'; import { buildTestPage } from './build-test-page.mjs';
const srv = await serve({ extra: { '/test.html': buildTestPage() } }), b = await launch(), problems = [];
try {
  const p = await b.newPage({ viewport: { width: 640, height: 480 } }); p.on('pageerror', e => problems.push(`script error: ${e.message}`));
  await p.goto(`${srv.url}/test.html#simulate`, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.__app && __app.tele.ddt.teacher && __app.tele.xl.memory, null, { timeout: 60000, polling: 100 });
  problems.push(...await p.evaluate(async () => {
    const { focus } = (await (await fetch('tutor/results.json')).json()).meta, { Teacher } = await import('./tutor/tutor.js'), { PRINT, kindOf } = await import('./reader/stimuli.js'), A = __app, d = A.tele.ddt, bad = [], sizes = new Set(), say = m => bad.push(m); A.renderer.render = () => {};
    const draw = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { if (A.game.tiles.some(x => x.label === t) && this.fillStyle === '#ffffff') sizes.add(parseFloat(this.font.match(/([\d.]+)px/)[1])); return draw.call(this, t, ...a); };
    const until = f => { for (let k = 0; k < 30000; k++) { __step(1000 / 30); if (f()) return true; } say('the fly stopped answering'); return false; }, pause = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
    // a lesson of `words` words, beside a second copy of the model that hears the same answers
    const teach = (words, eye) => {
      const twin = new Teacher(d.teacher.model), good = twin.model.wanted, who = eye ? 'by eye' : 'memory rule';
      for (let w = 1; w <= words; w++) {
        if (!until(() => d.history.length === w)) return; const h = d.history[w - 1]; if (h.right.length !== 3) say(`${who}, word ${w} has ${h.right.length} first tries`); twin.record(h.word, h.level, h.right);
        const n = A.game.lesson; until(() => { if (A.game.lesson !== n) return sizes.size; sizes.clear(); return false; }); const c = twin.choose(A.game.wordIdx, good['0.9'][w], good['0.5'][w], () => 0.5, focus), px = eye ? PRINT[d.level - 1] : PRINT[0]; seen.add(d.level);
        if (A.game.wordIdx !== w % 6) say(`${who}, word ${w + 1} of the lesson is number ${A.game.wordIdx}`); if (Math.max(...c.chances.map((v, l) => Math.abs(v - d.chances[l]))) > 1e-9) say(`${who}, word ${w + 1}: the page's chances are not the model's`);
        if (![...sizes].every(s => Math.abs(s - px) < 0.6 || Math.abs(s - px * 34 / 44) < 0.6)) say(`${who}, word ${w + 1}: level ${d.level} should print at ${px} px, not ${[...sizes]}`);
      }
    }, seen = new Set();
    teach(8, false); if (seen.size < 2) say('the level never changed');
    // send the ideal path far away, so the next answer has diverged
    const resets = d.resets, done = d.history.length; until(() => { if (A.agent.ghost) A.agent.ghost.forEach(g => { g.x = 500; }); return d.resets > resets; }); if (d.level !== 1) say(`after a reset the level is ${d.level}`);
    until(() => d.history.length > done); if (d.history.at(-1).level !== 0) say('the word that was reset is not in the lesson at level 1'); if (d.history.length !== done + 1) say('a reset lost the lesson');
    if (A.tele.xl.calls.length < 24 || A.tele.xl.calls.some(c => !(c.p > 0 && c.p < 1))) say('the memory did not foresee every first try');
    // a fly that reads by eye is a new pupil for the teacher
    document.getElementById('learnerBtn').click(); await import('./reader/lab.js'); while (!document.getElementById('learnerBtn').textContent.includes('its own eye ·')) await pause();
    until(() => !d.history.length); seen.clear(); teach(8, true); if (seen.size < 2) say('by eye, the level never changed'); if (A.tele.trials.at(-1).learner !== 'eye') say('the eye learner did not answer');
    const kinds = new Set(A.game.tiles.map(t => kindOf(t.label))); if (kinds.size !== 1) say(`by eye, the wrong tiles are of ${kinds.size} kinds`);
    return bad;
  }));
} finally { await b.close(); srv.close(); }
problems.forEach(m => console.log(`FAIL ${m}`)); console.log(problems.length ? `${problems.length} problem(s)` : 'the teacher check passed'); process.exitCode = problems.length ? 1 : 0;
