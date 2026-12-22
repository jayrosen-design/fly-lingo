import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
import { answered, contacted, responses, parseJSONL, StatementLog, uuid } from '../../telemetry/xapi.js';
const validate = createRequire(import.meta.url)('@learninglocker/xapi-validation').default;
const session = { registration: uuid(), fly: 'Fly_01' }, walking = { id: 1, name: 'Walking' };
// one trial shaped like each kind the page records, awkward text included
export const TRIALS = [
  { t: 12.3456, exp: 1, correct: true, needed: 're-', chosen: 're-', R: 1, V: 0.2, dw: 0.176, dwell: 4.321, word: 'recountable', learner: 'eye' },
  { t: 1, exp: 9, correct: false, needed: 'comprehension', chosen: 'It was “too hot” & <dry>', R: 0, V: 0.5, dw: 0, dwell: 0, word: 3 },
  { t: 2, exp: 16, correct: true, needed: 'x = −4', chosen: 'x = −4', R: 1, V: 0.4, dw: 0.13, dwell: 0, word: 'linear' },
  { t: 3, exp: 15, correct: false, needed: 'Côte d’Ivoire', chosen: 'São Tomé and Príncipe', R: 0, V: 0.1, dw: -0.02, dwell: 1e-9, word: 'Côte d’Ivoire' },
];
const all = () => [...TRIALS.map(t => answered(session, t, walking)), contacted(session, { t: 3.2, leg: 'Left fore', px: [101.6, 452.2], label: 'un-' }, walking), contacted(session, { t: 3.3, leg: 'Right hind', px: [4, 9] }, walking)];

test('every kind of statement is valid xAPI', () => all().forEach(s => { const e = validate(JSON.parse(JSON.stringify(s))); assert.equal(e.length, 0, JSON.stringify(e.slice(0, 2))); }));
test('the validator does reject broken statements', () => { const s = all()[0]; delete s.actor; assert.ok(validate(s).length > 0); const t = all()[0]; t.verb = { ...t.verb, id: 'answered' }; assert.ok(validate(t).length > 0); });
test('statements read as Actor, Verb, Object with millisecond time, and say they are simulated', () => {
  const s = all()[4]; assert.equal(`${s.actor.name} ${s.verb.display['en-US']} ${s.object.definition.name['en-US']}`, 'Fly_01 contacted un-'); assert.match(s.timestamp, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  all().forEach(x => assert.equal(Object.entries(x.context.extensions).find(([k]) => k.endsWith('/simulated'))[1], true));
});
test('ids are unique version 4 UUIDs', () => { const ids = Array.from({ length: 2000 }, uuid); assert.equal(new Set(ids).size, 2000); ids.forEach(i => assert.match(i, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)); });
test('answers survive the trip to a file and back; contacts are not mistaken for answers', () => { const log = new StatementLog(); all().forEach(s => log.add(s)); const back = responses(parseJSONL(log.toJSONL())); assert.deepEqual(back.map(r => [r.person, r.item, r.correct]), TRIALS.map(t => ['Fly_01', t.needed, t.correct])); });
test('a full log drops foot contacts before answers, and keeps its full count', () => { const log = new StatementLog(4), [touch] = all().slice(4); for (let k = 0; k < 9; k++) log.add(touch); all().forEach(s => log.add(s)); assert.equal(log.items.length, 4); assert.equal(responses(log.items).length, 4); assert.equal(log.total, 15); assert.deepEqual(log.counts, { answered: 4, contacted: 11 }); });
test('a question whose answer is not the skill it practises says both', () => { const s = answered(session, { ...TRIALS[0], item: 'what bio means', needed: 'bio', answer: 'life', response: 'life' }, walking); assert.deepEqual([s.object.definition.name['en-US'], s.object.definition.correctResponsesPattern, s.result.response, responses([s])[0].item], ['what bio means', ['life'], 'life', 'bio']); const free = answered(session, { ...TRIALS[0], answer: null, response: null }, walking); assert.ok(!('correctResponsesPattern' in free.object.definition) && !('response' in free.result)); assert.equal(validate(JSON.parse(JSON.stringify(free))).length, 0); });
