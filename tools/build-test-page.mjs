// Builds test.html (gitignored) from index.html, which stays as it is. Two additions:
//   · before any of the page's code: a clock that moves only when told to, and a seeded Math.random;
//   · at the end of the page's module: window.__app, the handles a script needs to drive and film the simulation.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { ROOT } from './serve.mjs';

const CLOCK = `<script>
(() => {
  let now = 0, id = 0; const frames = new Map(), timers = new Map(), epoch = 1767225600000;
  performance.now = () => now; Date.now = () => epoch + now;
  window.requestAnimationFrame = f => { frames.set(++id, f); return id; }; window.cancelAnimationFrame = i => frames.delete(i);
  const add = (f, ms, args, every) => { timers.set(++id, { f, at: now + Math.max(0, ms || 0), args, every }); return id; };
  window.setTimeout = (f, ms, ...a) => add(f, ms, a, 0); window.setInterval = (f, ms, ...a) => add(f, ms, a, Math.max(1, ms)); window.clearTimeout = window.clearInterval = i => timers.delete(i);
  let a = Number(new URLSearchParams(location.search).get('seed') || 1) >>> 0;
  Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // one frame: timers that have come due, in order, then every waiting animation frame
  window.__step = ms => {
    now += ms;
    [...timers].filter(([, t]) => t.at <= now).sort((x, y) => x[1].at - y[1].at || x[0] - y[0]).forEach(([i, t]) => { if (!timers.has(i)) return; if (t.every) t.at += t.every; else timers.delete(i); t.f(...t.args); });
    const due = [...frames.values()]; frames.clear(); due.forEach(f => f(now)); return now;
  };
})();
</script>
`;
const HOOKS = `
window.__app = {
  setExperiment, setView, renderer, scene, camera, controls, fly, flyState, agent, game, tele, statements, phys, nerve, act, EXP, WORDS, eyeRT, head,
  get experiment() { return experiment; }, get speed() { return speed; }, set speed(v) { speed = v; }, get playing() { return playing; }, set playing(v) { playing = v; }, get camMode() { return camMode; }, set camMode(v) { camMode = v; },
};
`;
export function buildTestPage() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), end = html.lastIndexOf('</script>'), first = html.indexOf('<head>') + '<head>'.length;
  if (first < 10 || end < first) throw new Error('index.html is not laid out as expected');
  return html.slice(0, first) + '\n' + CLOCK + html.slice(first, end) + HOOKS + html.slice(end);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { fs.writeFileSync(path.join(ROOT, 'test.html'), buildTestPage()); console.log('wrote test.html'); }
