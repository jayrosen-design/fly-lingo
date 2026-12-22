// Lets walking controllers drive the physics fly by themselves and prints the table in body/cord.md.
//   node cord-check.mjs gait ../body/cord [more controllers]    about 15 seconds each; --json for the raw numbers
//   node cord-check.mjs --silence ../body/cord                  what each silenced group costs the walk, 45 seconds
// Every controller gets the same twelve walks: a second to get going, then two seconds measured. Nothing corrects it on the way.
import { pathToFileURL } from 'node:url'; import { loadCord, walker, sum } from './body-lib.mjs'; import { GROUPS, STEP } from '../body/cord.js';
const DRIVES = [[0.1, 0], [0.1, 0], [0.1, 0], [0.05, 0], [0.05, 0], [0.08, 0], [0.08, 0], [0.1, 0.03], [0.1, -0.03], [0, 0.1], [0, -0.1], [0, 0]];

// `push` is a small random error on every joint target, so that no two walks at the same drive are the same
export function trial(cord, [stride, turn], seed = 1, seconds = 2) {
  let s = seed * 7919; const random = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  cord?.restart(); const fly = walker(cord ? { cord, control: STEP } : { control: STEP }); fly.advance(0.1 + 0.02 * (random() + 0.5)); Object.assign(fly.drive, { stride, turn }); fly.advance(0.9);
  const a = fly.read(); let low = a.up, lifts = 0, down = a.feet.map(f => f.load > 0.5), yaw = 0, last = a.yaw;
  for (let i = 0; i < seconds * 100; i++) { fly.advance(0.01); const r = fly.read(); low = Math.min(low, r.up); yaw += Math.atan2(Math.sin(r.yaw - last), Math.cos(r.yaw - last)); last = r.yaw; r.feet.forEach((f, k) => { const d = f.load > 0.5; if (down[k] && !d) lifts++; down[k] = d; }); }
  const b = fly.read(); fly.free(); return { stride, turn, speed: (Math.cos(a.yaw) * (b.x - a.x) + Math.sin(a.yaw) * (b.y - a.y)) / seconds, path: Math.hypot(b.x - a.x, b.y - a.y) / seconds, yaw: yaw * 180 / Math.PI / seconds, low, steps: lifts / 6 / seconds };
}

// from standing, a front foot is told to press for 0.45 s, then to come back
export function press(cord, foot, seed = 1) {
  cord?.restart(); const fly = walker(cord ? { cord, control: STEP } : { control: STEP }); fly.advance(0.3 + 0.013 * seed); fly.drive.press[foot] = 1; let lifted = false, lands = null, force = 0, low = 1;
  for (let i = 1; i <= 85; i++) { if (i === 46) fly.drive.press[foot] = 0; fly.advance(0.01); const r = fly.read(), F = r.feet[foot]; low = Math.min(low, r.up); if (F.load === 0) lifted = true; if (i <= 45 && lifted && F.load > 0.2 && lands === null) lands = { ms: i * 10, reach: F.move[0] }; if (i > 35 && i <= 45) force += F.load / 10; }
  const F = fly.read().feet[foot]; fly.free(); return { landed: !!lands && lands.reach > 0.4, ...lands, force, low, back: Math.hypot(...F.move) < 0.35 && F.load > 1 };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href && process.argv[2] === '--silence') {
  const cord = loadCord(process.argv[3]); console.log('| Silenced | Neurons | Walk, mm/s | Drift, °/s | Steps per second | Least upright | Turn left, °/s | Turn right, °/s |\n| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const group of [null, ...Object.keys(GROUPS)]) { cord.silence(group); const [ahead, left, right] = [[0.1, 0], [0, 0.1], [0, -0.1]].map((d, i) => trial(cord, d, i + 1, 1.5)); console.log(`| ${group || 'nothing'} | ${cord.silent.length.toLocaleString('en-US')} | ${ahead.speed.toFixed(1)} | ${ahead.yaw.toFixed(0)} | ${ahead.steps.toFixed(1)} | ${Math.min(ahead.low, left.low, right.low).toFixed(2)} | ${left.yaw.toFixed(0)} | ${right.yaw.toFixed(0)} |`); }
} else if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mean = l => sum(l) / l.length, names = process.argv.slice(2).filter(n => !n.startsWith('--')), out = {};
  if (!process.argv.includes('--json')) console.log('| Controller | Stride 1 mm, mm/s | Stride 0.8 mm | Stride 0.5 mm | Steps per second | Turn left, °/s | Turn right, °/s | Standing still, mm/s | Stayed up | Presses that landed | Reach, mm | Push, µN |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const name of names) { const cord = name === 'gait' ? null : loadCord(name), r = DRIVES.map((d, i) => trial(cord, d, i + 1)), q = [1, 2, 3].flatMap(s => [press(cord, 0, s), press(cord, 1, s)]); out[name] = { walks: r, presses: q }; const at = (s, t) => r.filter(x => x.stride === s && x.turn === t), f = (l, k, d = 1) => (l.length ? mean(l.map(x => x[k])).toFixed(d) : '–');
    if (!process.argv.includes('--json')) console.log(`| ${name} | ${f(at(0.1, 0), 'speed')} | ${f(at(0.08, 0), 'speed')} | ${f(at(0.05, 0), 'speed')} | ${f(at(0.1, 0), 'steps')} | ${f(at(0, 0.1), 'yaw', 0)} | ${f(at(0, -0.1), 'yaw', 0)} | ${f(at(0, 0), 'path')} | ${r.filter(x => x.low > 0.7).length} of ${r.length} | ${q.filter(x => x.landed && x.back && x.low > 0.9).length} of ${q.length} | ${f(q.filter(x => x.landed), 'reach', 2)} | ${f(q, 'force')} |`); }
  if (process.argv.includes('--json')) console.log(JSON.stringify(out));
}
