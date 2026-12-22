// The whole page in a real browser: every view, all twenty experiments, the Reading lab and the learner switch.
// Fails on any script error, missing file, request to another site, or lost cross-origin isolation, and if the fly does not learn.
//   node smoke.mjs [--shots dir]
import fs from 'node:fs'; import path from 'node:path'; import { serve } from './serve.mjs'; import { launch } from './browser.mjs'; import { parseJSONL } from '../telemetry/xapi.js';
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
  const spills = v => p.evaluate(v => { const q = document.getElementById(`view-${v}`); return q.scrollWidth > q.clientWidth + 1; }, v);
  const wait = ms => p.waitForTimeout(ms), view = async v => { where = v; await p.click(`.tabs [data-view="${v}"]`); await wait(700); if (shots) await p.screenshot({ path: path.join(shots, `${v}.png`) }); };
  for (const v of ['home', 'dash', 'about']) { await view(v); check(await p.isVisible(`#view-${v}`) && !await spills(v), `view ${v} opens and fits`); }
  check(await p.waitForFunction(() => document.querySelector('#archDiagrams .mermaid svg'), null, { timeout: 30000 }).then(() => true, () => false), 'the architecture diagrams are drawn');
  await view('dash'); check(await p.waitForSelector('#calibration svg circle', { timeout: 30000 }).then(() => true, () => false), 'the calibrated Wright map is drawn');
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
  await p.click('#bodyBtn'); check(await p.waitForFunction(() => document.getElementById('physPill').textContent.startsWith('MuJoCo') && document.getElementById('kTorTitle').textContent === 'Leg joint torque', null, { timeout: 60000 }).then(() => true, () => false), 'the physics body loads');
  await p.click('#gaitBtn'); check(await p.waitForFunction(() => document.getElementById('gaitBtn').textContent === 'Gait: connectome' && document.getElementById('nvN').textContent === '18,064', null, { timeout: 60000 }).then(() => true, () => false), 'the connectome takes over the gait');
  await view('dash'); const [file] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#xaSave')]), saved = parseJSONL(fs.readFileSync(await file.path(), 'utf8'));
  check(saved.length > 0 && saved.every(s => s.actor && s.verb && s.object), `Save statements writes a file of ${saved.length} statements`);
  await p.setViewportSize({ width: 390, height: 844 }); for (const v of ['home', 'dash', 'about', 'lab']) { await view(v); check(!await spills(v), `view ${v} fits a phone screen`); } if (shots) await p.screenshot({ path: path.join(shots, 'lab-phone.png') });
  for (const wide of [false, true]) for (const insect of ['butterfly', 'fly']) for (const width of [820, 390, 360, 320]) {   // the page's own font, then a wide one: the visitor's device chooses
    await p.click(`[data-species="${insect}"]`); if (wide) await p.addStyleTag({ content: ':root{--display:Verdana,"DejaVu Sans",sans-serif}' }); await p.setViewportSize({ width, height: 740 }); await wait(200); const clash = await p.evaluate(() => { const box = [...document.querySelectorAll('header button, header a, header summary, header select')].filter(e => e.offsetParent && !e.closest('[role="menu"], [role="listbox"], .menu')).map(e => ({ name: e.matches('select') ? e.title : e.textContent.trim() || e.getAttribute('aria-label'), r: e.getBoundingClientRect() })).filter(x => x.r.width);
      const out = box.filter(x => x.r.right > innerWidth + 0.5 || x.r.left < -0.5).map(x => `${x.name} is cut off`); box.forEach((a, i) => box.slice(i + 1).forEach(c => { if (Math.min(a.r.right, c.r.right) - Math.max(a.r.left, c.r.left) > 0.5 && Math.min(a.r.bottom, c.r.bottom) - Math.max(a.r.top, c.r.top) > 0.5) out.push(`${a.name} overlaps ${c.name}`); })); return out; });
    check(!clash.length, `the header's buttons are clear of each other at ${width} px, ${insect}${wide ? ', wide font' : ''}${clash.length ? `: ${clash.slice(0, 3).join('; ')}` : ''}`);
  }
  // a part of the app that cannot load says so, and the rest carries on
  where = 'failed loads'; const q = await b.newPage({ viewport: { width: 1000, height: 700 } }); await q.route(/mujoco\.wasm|reader\/lab\.js/, r => r.abort()); await q.goto(srv.url + '/#simulate'); await q.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 60000 });
  await q.click('#bodyBtn'); check(await q.waitForFunction(() => document.getElementById('bodyBtn').textContent.includes('did not load'), null, { timeout: 15000 }).then(() => true, () => false), 'without its physics file, the Body button says so');
  await q.click('#learnerBtn'); check(await q.waitForFunction(() => document.getElementById('learnerBtn').textContent.includes('did not load'), null, { timeout: 15000 }).then(() => true, () => false), 'without the reader, the Learner button says so');
  await q.click('.tabs [data-view="lab"]'); check(await q.waitForFunction(() => document.getElementById('view-lab').textContent.includes('did not load'), null, { timeout: 15000 }).then(() => true, () => false), 'without the reader, the lab says so');
  await q.unrouteAll(); await q.route(/cord\.bin/, r => r.abort()); await q.click('.tabs [data-view="simulate"]'); await q.click('#bodyBtn'); await q.waitForFunction(() => document.getElementById('bodyBtn').textContent === 'Body: physics', null, { timeout: 60000 });
  await q.click('#gaitBtn'); check(await q.waitForFunction(() => document.getElementById('gaitBtn').textContent === 'Gait: hand-written · connectome did not load', null, { timeout: 15000 }).then(() => true, () => false), 'without the connectome, the Gait button says so and the gait carries on'); await q.close();
} finally { await b.close(); srv.close(); }
if (problems.length) { console.error(`\n${problems.length} problem(s):\n` + [...new Set(problems)].map(x => '  ' + x).join('\n')); process.exit(1); }
console.log('\nsmoke test passed');
