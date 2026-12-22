import test from 'node:test'; import assert from 'node:assert/strict';
import { analyze, report } from '../../telemetry/stored.js'; import { answered, uuid } from '../../telemetry/xapi.js'; import { rng } from '../../reader/reader.js';
const walking = { id: 1, name: 'Walking' }, say = (fly, item, correct, ms) => { const s = answered({ registration: uuid(), fly }, { t: ms / 1000, needed: item, chosen: correct ? item : 'other', correct, R: correct ? 1 : 0, V: 0, dw: 0, word: item }, walking); s.timestamp = new Date(ms).toISOString(); return s; };

test('from stored statements: a bad item is flagged, good ones are not, and difficulty comes out in order', () => {
  const r = rng(41), items = Array.from({ length: 12 }, (_, i) => ({ id: `item-${i}`, b: -1.65 + 0.3 * i })), out = [];
  for (let p = 0; p < 900; p++) { const theta = r.normal(); items.forEach(({ id, b }, i) => out.push(say(`Fly_${p}`, id, r() < (i === 5 ? 0.45 : 1 / (1 + Math.exp(b - theta))), 1e12 + p * 1000 + i))); }
  const a = analyze(out), byId = Object.fromEntries(a.calibration.items.map(x => [x.item, x])); assert.equal(a.complete, 900); assert.ok(byId['item-5'].flagged, `ratio ${byId['item-5'].ratio}`); assert.ok(a.calibration.items.filter(x => x.flagged && x.item !== 'item-5').length <= 2); assert.ok(byId['item-0'].difficulty < byId['item-11'].difficulty - 2);
});
const hour = 3.6e6, reviews = mark => { const r = rng(42), out = []; for (let p = 0; p < 40; p++) { let t = 1e12; for (let k = 0; k < 14; k++) { const gap = k ? hour * (1 + 8 * r()) : 0; t += gap; out.push(say(`Fly_${p}${mark}`, 're-', !k || r() < 2 ** (-gap / (4 * hour)), t)); } } return out; };
test('from stored statements: a review alert appears only once P(fail) passes the threshold', () => {
  const out = reviews(''), end = Math.max(...out.map(s => Date.parse(s.timestamp))); out.push(say('Fly_new', 're-', true, end)); const due = h => analyze(out, { now: end + h * hour }).alerts.some(x => x.person === 'Fly_new'); assert.equal(due(2), false); assert.equal(due(7), true);
});
test('too little data gives no calibration instead of a made-up one', () => { assert.equal(analyze([say('Fly_01', 're-', true, 1e12)]).calibration, null); });
test('the card refuses answers that are not marked as simulated, or a file of something else, and escapes names', () => {
  const good = say('Fly <b>', 're-', true, 1e12), real = say('A person', 're-', true, 1e12); delete real.context.extensions[Object.keys(real.context.extensions).find(k => k.endsWith('/simulated'))]; const lines = a => a.map(s => JSON.stringify(s)).join('\n');
  assert.match(report(lines([good]), 0.5), /1 answer<.*1 learner on 1 skill/); assert.match(report(lines([good, real]), 0.5), /Not opened/); assert.match(report('name,score\nx,1', 0.5), /not a list/); assert.match(report('{"a":1}', 0.5), /Not opened/);
  const due = report(lines(reviews(' <b>')), 0.2); assert.match(due, /Fly_\d+ &lt;b&gt;, re- \(\d\.\d\d\)/); assert.ok(!due.includes('<b>'));
});
