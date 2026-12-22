// The whole page in a real browser: every view, all twenty experiments, the Reading lab and the learner switch.
// Fails on any script error, missing file, request to another site, or lost cross-origin isolation, and if the fly does not learn.
//   node smoke.mjs [--shots dir]
import fs from 'node:fs'; import path from 'node:path'; import { serve } from './serve.mjs'; import { launch } from './browser.mjs';
const KNOWN_MISSING = ['/docs/research/Embodied_Connectomics_Slideshow.pdf']; // the About page probes for this deck and says it is not there yet
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null; if (shots) fs.mkdirSync(shots, { recursive: true });
const problems = [], check = (ok, m) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${m}`); if (!ok) problems.push(m); };
const srv = await serve(), b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); let where = 'load';
  p.on('pageerror', e => problems.push(`${where}: script error: ${e.message}`));
  p.on('response', r => { const u = new URL(r.url()); if (r.status() >= 400 && !KNOWN_MISSING.includes(u.pathname)) problems.push(`${where}: ${r.status()} ${u.pathname}`); });
  p.on('request', r => { if (/^https?:/.test(r.url()) && !r.url().startsWith(srv.url)) problems.push(`${where}: request to another site: ${r.url()}`); });
  await p.goto(srv.url + '/'); await p.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 60000 });
  check(await p.evaluate(() => crossOriginIsolated), 'the page is cross-origin isolated');
  const wait = ms => p.waitForTimeout(ms), view = async v => { where = v; await p.click(`.tabs [data-view="${v}"]`); await wait(700); if (shots) await p.screenshot({ path: path.join(shots, `${v}.png`) }); };
  for (const v of ['home', 'dash', 'about']) { await view(v); check(await p.isVisible(`#view-${v}`), `view ${v} opens`); }
  check(await p.waitForFunction(() => document.querySelector('#archDiagrams .mermaid svg'), null, { timeout: 30000 }).then(() => true, () => false), 'the architecture diagrams are drawn');
  await view('simulate');
  for (let n = 1; n <= 20; n++) { where = `experiment ${n}`; await p.evaluate(n => document.querySelector(`[data-exp="${n}"]`).click(), n); await wait(500); }
  check((await p.textContent('#expDropName')).trim() === 'Caterpillar maze', 'all twenty experiments start');

  await view('lab'); check(await p.isVisible('#labTiles .lab-tile'), 'the lab shows a trial'); check(await p.waitForSelector('#figCurve', { timeout: 10000 }).then(() => true, () => false), 'the lab shows the results');
  await p.click('#labFast'); await p.waitForFunction(() => __lab.pupil.answers >= 500, null, { timeout: 60000 });
  const learned = await p.evaluate(() => { const h = __lab.pupil.history, m = a => a.reduce((x, y) => x + y, 0) / a.length; return [m(h.slice(0, 60)), m(h.slice(-100))]; });
  check(learned[1] > 0.8 && learned[1] > learned[0] + 0.2, `a fly learns in the page: ${Math.round(learned[0] * 100)}% of its first 60 answers, ${Math.round(learned[1] * 100)}% of its last 100`);
  await p.fill('#labText', 'play'); check((await p.textContent('#labGuess strong')) === 'play', 'it recognises a word it was taught'); if (shots) { await wait(600); await p.screenshot({ path: path.join(shots, 'lab-taught.png') }); }

  await view('simulate'); where = 'learner switch'; await p.evaluate(() => document.querySelector('[data-exp="1"]').click()); await p.click('#learnerBtn'); await p.click('[data-speed="4"]'); const before = await p.evaluate(() => __lab.pupil.answers);
  check(await p.waitForFunction(n => __lab.pupil.answers >= n + 2, before, { timeout: 90000 }).then(() => true, () => false), 'the taught fly answers on the phone'); if (shots) await p.screenshot({ path: path.join(shots, 'simulate-eye.png') });
  await p.setViewportSize({ width: 390, height: 844 }); await view('lab'); check(await p.evaluate(() => document.getElementById('view-lab').scrollWidth <= innerWidth), 'the lab fits a phone screen'); if (shots) await p.screenshot({ path: path.join(shots, 'lab-phone.png') });
} finally { await b.close(); srv.close(); }
if (problems.length) { console.error(`\n${problems.length} problem(s):\n` + [...new Set(problems)].map(x => '  ' + x).join('\n')); process.exit(1); }
console.log('\nsmoke test passed');
