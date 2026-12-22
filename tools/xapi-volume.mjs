// How many xAPI statements one minute of each experiment makes, at normal speed. Simulated minutes on the test page's clock, nothing drawn.
//   node xapi-volume.mjs 1 2 3 [--minutes 3]
import { serve } from './serve.mjs'; import { launch } from './browser.mjs'; import { buildTestPage } from './build-test-page.mjs';
const i = process.argv.indexOf('--minutes'), minutes = i < 0 ? 3 : Number(process.argv[i + 1]), exps = process.argv.slice(2, i < 0 ? undefined : i).map(Number);
const srv = await serve({ extra: { '/test.html': buildTestPage() } });
for (const n of exps) {
  const b = await launch();   // a fresh browser each time
  const p = await b.newPage({ viewport: { width: 640, height: 480 } }); await p.goto(`${srv.url}/test.html#simulate`, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.__app, null, { timeout: 60000, polling: 100 });
  const r = await p.evaluate(([n, minutes]) => {
    __app.renderer.render = () => {}; __app.setExperiment(n); for (let k = 0; k < 60; k++) __step(1000 / 30); const s = __app.statements, a = { ...s.counts }, bytes = s.bytes;
    for (let k = 0; k < minutes * 1800; k++) __step(1000 / 30); const d = v => ((s.counts[v] || 0) - (a[v] || 0)) / minutes; return { name: __app.EXP[n].name, answered: d('answered'), contacted: d('contacted'), kb: (s.bytes - bytes) / minutes / 1024 };
  }, [n, minutes]);
  console.log(`${String(n).padStart(2)} ${r.name.padEnd(18)} answers ${r.answered.toFixed(1).padStart(6)}  contacts ${r.contacted.toFixed(0).padStart(5)}  ${r.kb.toFixed(0).padStart(5)} KB`); await b.close();
}
srv.close();
