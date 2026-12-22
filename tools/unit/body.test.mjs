import test from 'node:test';
import assert from 'node:assert/strict';
import { walker, sum } from '../body-lib.mjs';

const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);

test('standing without grip, the feet carry the fly\'s weight', () => {
  const fly = walker({ grip: false });
  fly.advance(0.3);
  near(sum(fly.read().feet.map(f => f.load)), 9.66, 0.3); // 0.985 mg × 9.81 m/s²
});

test('the walk does not depend on how often the page asks', () => {
  const speed = step => { const fly = walker(); fly.drive.stride = 0.1; for (let t = 0; t < 1.5; t += step) fly.advance(step); return fly.read().x / 1.5; };
  const often = speed(0.01);
  [1 / 60, 1 / 144, 0.05].forEach(step => near(speed(step) / often, 1, 0.03));
});

test('with grip, the floor pushes back by the weight plus the adhesion', () => {
  const fly = walker();
  fly.advance(0.3);
  const { feet } = fly.read();
  near(sum(feet.map(f => f.adhesion)), 6 * 9.85, 0.1);
  near(sum(feet.map(f => f.load)), 6 * 9.85 + 9.66, 1);
});

test('it walks forward, level and nearly straight', () => {
  const fly = walker();
  Object.assign(fly.drive, { stride: 0.1, hz: 8 });
  fly.advance(1.5);
  const now = fly.read();
  assert.ok(now.x > 8 && Math.abs(now.y) < 1.5 && now.up > 0.95, JSON.stringify([now.x, now.y, now.up]));
});

test('it turns on the spot, to the side it is told to', () => {
  [1, -1].forEach(side => {
    const fly = walker();
    fly.drive.turn = 0.08 * side;
    fly.advance(0.8);
    const now = fly.read();
    assert.ok(now.yaw * side > 0.4 && Math.hypot(now.x, now.y) < 1, JSON.stringify([now.yaw, now.x, now.y]));
  });
});

test('its grip holds it to a wall, and without grip it falls', () => {
  const moved = grip => { const fly = walker({ slope: 90, grip }); fly.advance(0.5); return Math.hypot(fly.read().x, fly.read().z); };
  assert.ok(moved(true) < 0.5);
  assert.ok(moved(false) > 10);
});

test('after stopping mid-step every foot is on the ground', () => {
  const fly = walker();
  Object.assign(fly.drive, { stride: 0.1, hz: 8 });
  fly.advance(0.53);
  fly.drive.stride = 0;
  fly.advance(0.6);
  assert.ok(fly.read().feet.every(f => f.load > 3), JSON.stringify(fly.read().feet.map(f => f.load)));
});

test('told to press, a front foot reaches out, pushes on the glass and comes back', () => {
  [0, 1].forEach(k => {
    const fly = walker();
    fly.advance(0.3);
    fly.drive.press[k] = 1;
    fly.advance(0.12);
    assert.equal(fly.read().feet[k].load, 0);
    fly.advance(0.28);
    const out = fly.read();
    near(out.feet[k].move[0], 0.8, 0.1);
    assert.ok(out.feet[k].load > 1 && out.feet[k].adhesion === 0 && out.up > 0.99, JSON.stringify(out.feet[k]));
    fly.drive.press[k] = 0;
    fly.advance(0.4);
    const back = fly.read();
    assert.ok(back.feet[k].load > 3 && Math.hypot(...back.feet[k].move) < 0.3 && Math.hypot(back.x, back.y) < 0.2, JSON.stringify([back.x, back.y, back.feet[k].move]));
  });
});
