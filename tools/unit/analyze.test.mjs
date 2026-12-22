import test from 'node:test'; import assert from 'node:assert/strict';
import { analyze } from '../analyze-statements.mjs'; import { answered, uuid } from '../../telemetry/xapi.js'; import { rng } from '../../reader/reader.js';
const walking = { id: 1, name: 'Walking' }, say = (fly, item, correct, ms) => { const s = answered({ registration: uuid(), fly }, { t: ms / 1000, needed: item, chosen: correct ? item : 'other', correct, R: correct ? 1 : 0, V: 0, dw: 0, word: item }, walking); s.timestamp = new Date(ms).toISOString(); return s; };

test('from stored statements: a bad item is flagged, good ones are not, and difficulty comes out in order', () => {
  const r = rng(41), items = Array.from({ length: 12 }, (_, i) => ({ id: `item-${i}`, b: -1.65 + 0.3 * i })), out = [];
  for (let p = 0; p < 900; p++) { const theta = r.normal(); items.forEach(({ id, b }, i) => out.push(say(`Fly_${p}`, id, r() < (i === 5 ? 0.45 : 1 / (1 + Math.exp(b - theta))), 1e12 + p * 1000 + i))); }
  const a = analyze(out), byId = Object.fromEntries(a.calibration.items.map(x => [x.item, x])); assert.equal(a.complete, 900); assert.ok(byId['item-5'].flagged, `ratio ${byId['item-5'].ratio}`); assert.ok(a.calibration.items.filter(x => x.flagged && x.item !== 'item-5').length <= 2); assert.ok(byId['item-0'].difficulty < byId['item-11'].difficulty - 2);
});
test('from stored statements: a review alert appears only once P(fail) passes the threshold', () => {
  const r = rng(42), hour = 3.6e6, out = []; for (let p = 0; p < 40; p++) { let t = 1e12; for (let k = 0; k < 14; k++) { const gap = k ? hour * (1 + 8 * r()) : 0; t += gap; out.push(say(`Fly_${p}`, 're-', !k || r() < 2 ** (-gap / (4 * hour)), t)); } }
  const end = Math.max(...out.map(s => Date.parse(s.timestamp))); out.push(say('Fly_new', 're-', true, end)); const due = h => analyze(out, { now: end + h * hour }).alerts.some(x => x.person === 'Fly_new'); assert.equal(due(2), false); assert.equal(due(7), true);
});
test('too little data gives no calibration instead of a made-up one', () => { assert.equal(analyze([say('Fly_01', 're-', true, 1e12)]).calibration, null); });
