import test from 'node:test';
import assert from 'node:assert/strict';
import { Steering, OUTPUTS } from '../../body/steering.js';
import { score } from '../train-steering.mjs';
import { answer, newFly } from '../steering-check.mjs';
import { rng } from '../../reader/reader.js';
import learned from '../../body/steering-weights.js';

const { weights } = learned;
const steering = new Steering();
const square = (x, z, half = 12) => [x - half, z - half, x + half, z + half];
const act = word => { steering.look(0, 0, 0, word); return steering.act(); }; // the fly faces +z, its left is +x

test('each output reads all 750 ommatidia and a resting level', () => {
  assert.equal(weights.length, OUTPUTS.length);
  assert.ok(weights.every(row => row.length === 751 && row.every(Number.isFinite)));
});

test('the eye sees a word in front of it and nothing behind it', () => {
  steering.look(0, 0, 0, square(0, 20));
  assert.ok(steering.light.slice(0, 750).some(v => v > 0.5));
  steering.look(0, 0, Math.PI, square(0, 20));
  assert.ok(steering.light.slice(0, 750).every(v => v === 0));
});

test('it turns toward a word on either side and does not press from afar', () => {
  const left = act(square(25, 25));
  const right = act(square(-25, 25));
  assert.ok(left.turn > 0 && right.turn < 0, JSON.stringify([left, right]));
  assert.ok(left.press === null && right.press === null);
});

test('in practice it touches the chosen word, and with its eye covered it does not', () => {
  assert.ok(score(steering, 300, 1, true).share > 0.95);
  const covered = new Steering();
  covered.look = () => covered.light.fill(0, 0, 750);
  assert.ok(score(covered, 300, 1, true).share < 0.3);
});

test('it walks the physics fly to the chosen word and presses it', () => {
  const rand = rng(7);
  const fly = newFly();
  const ends = [1, 2, 3, 4].map(() => answer(steering, { fly, rand }).end);
  assert.ok(ends.every(end => end === 'right'), ends.join(', '));
});
