// Measures the physics fly and prints the tables in body/README.md. About 40 seconds.
import { walker, sum } from './body-lib.mjs';

const row = (...cells) => console.log(`| ${cells.join(' | ')} |`);
const head = (...cells) => { console.log(); row(...cells); row(...cells.map(() => '---')); };

function walk(options, drive, seconds = 1) {
  const fly = walker(options);
  Object.assign(fly.drive, drive);
  fly.advance(0.5);
  const a = fly.read();
  const from = performance.now();
  let adhesion = 0; let torque = 0; let n = 0; let low = 1;
  for (; n < seconds * 100; n += 1) {
    fly.advance(0.01);
    const now = fly.read();
    adhesion += sum(now.feet.map(f => f.adhesion));
    torque += sum(now.feet.flatMap(f => f.torque.map(Math.abs)));
    low = Math.min(low, now.up);
  }
  const b = fly.read();
  const cost = (performance.now() - from) / 1000 / seconds;
  fly.free();
  return { speed: Math.hypot(b.x - a.x, b.y - a.y) / seconds, drift: ((b.yaw - a.yaw) * 180) / Math.PI / seconds, adhesion: adhesion / n, torque: torque / n, low, cost };
}

const plain = { stride: 0.1, hz: 8, turn: 0 };
head('Physics rate', 'Speed, mm/s', 'Drift, °/s', 'Adhesion, µN', 'Leg torque, nN·m', 'Computing per simulated second, s');
[0.0001, 0.0002, 0.0004, 0.0005, 0.001, 0.00125].forEach(dt => {
  const r = walk({ dt }, plain);
  const hz = `${Math.round(1 / dt).toLocaleString('en-US')} Hz`;
  if (r.low < 0.5) row(hz, 'thrown off its feet', '', '', '', r.cost.toFixed(2));
  else row(hz, r.speed.toFixed(1), r.drift.toFixed(1), r.adhesion.toFixed(0), r.torque.toFixed(0), r.cost.toFixed(2));
});

head('Stride', 'Steps a second', 'Speed, mm/s', 'Drift, °/s');
[[0.05, 8], [0.1, 6], [0.1, 10], [0.15, 10]].forEach(([stride, hz]) => {
  const r = walk({}, { stride, hz, turn: 0 });
  row(`${stride * 10} mm`, hz, r.speed.toFixed(1), r.drift.toFixed(1));
});

head('Standing on', 'With grip', 'Without grip');
[[0, 'a table'], [45, 'a 45° slope'], [90, 'a wall'], [180, 'a ceiling']].forEach(([slope, name]) => {
  row(name, ...[true, false].map(grip => {
    const fly = walker({ slope, grip });
    const a = fly.read();
    fly.advance(1);
    const b = fly.read();
    fly.free();
    const moved = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    return moved < 0.5 ? `holds, moves ${moved.toFixed(2)} mm in 1 s` : 'falls';
  }));
});

const fly = walker();
let seed = 7;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
let low = 1;
for (let i = 0; i < 60; i += 1) {
  Object.assign(fly.drive, { stride: random() < 0.2 ? 0 : 0.05 + random() * 0.1, turn: (random() * 2 - 1) * 0.1, hz: 6 + random() * 5 });
  fly.advance(0.5);
  low = Math.min(low, fly.read().up);
}
console.log(`\n30 s of random starts, stops and turns: least upright ${low.toFixed(3)} (1 is level).`);
