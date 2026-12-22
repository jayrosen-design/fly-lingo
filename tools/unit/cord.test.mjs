import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadCord } from '../body-lib.mjs';
import { press, trial } from '../cord-check.mjs';
import { Cord } from '../../body/cord.js';

const at = name => new URL(`../../body/${name}`, import.meta.url).pathname;
const cord = loadCord(at('cord'));
const { model } = cord;

test('the page works out the same motor targets as the trainer', () => {
  const { feel, goal } = JSON.parse(fs.readFileSync(at('cord-check.json')));
  cord.restart();
  feel.forEach((f, t) => cord.step(f.slice(0, 90), f[90], f[91], f[92] > 0.5, f.slice(93)).forEach((g, i) => assert.ok(Math.abs(g - goal[t][i]) < 1e-3, `step ${t}, target ${i}: ${g} here, ${goal[t][i]} there`)));
});

test('the compiled loops give the same numbers as the readable ones, to the last bit', () => {
  const plain = new Cord(model);
  assert.ok(cord.loops && !plain.loops);
  cord.restart();
  for (let t = 0; t < 400; t += 1) {
    const feel = Float32Array.from(model.usual, (v, i) => v + model.spread[i] * 2 * Math.sin(t * 0.05 + i));
    const drive = [feel, 0.1, 0.1 * Math.sin(t / 40), t > 40, [t > 300 ? 1 : 0, 0]];
    assert.deepEqual(cord.step(...drive), plain.step(...drive), `motor targets at step ${t}`);
    if (t % 20 === 19) { assert.deepEqual(cord.x, plain.x); assert.deepEqual(cord.rate, plain.rate); }
  }
});

test('the wiring is whole: every connection joins two neurons of the circuit, by ten synapses or more', () => {
  assert.equal(model.from[model.neurons], model.edges);
  assert.equal(model.synapses.reduce((a, b) => a + b, 0), model.contacts);
  assert.ok(model.to.every(i => i < model.neurons) && model.synapses.every(n => n >= 10));
  assert.equal(Object.values(model.tiers).reduce((a, b) => a + b, 0), model.neurons);
});

test('no sense reaches a motor neuron except through the wiring', () => {
  const { S, D, M } = model.tiers;
  assert.ok(model.senseTo.every(i => i < S + D));
  assert.ok(model.motorOf.every(i => i >= model.neurons - M));
});

test('it walks the physics fly by itself, turns it both ways and stops', () => {
  const ahead = trial(cord, [0.1, 0]);
  assert.ok(ahead.speed > 7 && ahead.low > 0.9, `${ahead.speed} mm/s, uprightness ${ahead.low}`);
  assert.ok(trial(cord, [0, 0.1]).yaw > 90);
  assert.ok(trial(cord, [0, -0.1]).yaw < -90);
  assert.ok(trial(cord, [0, 0]).path < 1);
});

test('it presses the glass with either front foot and comes back', () => {
  [0, 1].forEach(foot => {
    const p = press(cord, foot);
    assert.ok(p.landed && p.back && p.low > 0.9, JSON.stringify(p));
  });
});

test('it needs its leg senses: silenced, it stands still, and it walks again when they return', () => {
  cord.silence('leg senses');
  const numb = trial(cord, [0.1, 0], 1, 1);
  cord.silence(null);
  assert.ok(Math.abs(numb.speed) < 2, `${numb.speed} mm/s without leg senses`);
  assert.ok(trial(cord, [0.1, 0], 1, 1).speed > 7);
});
