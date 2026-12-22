// IEEE 9274.1.1 (xAPI) statements for the simulated flies: Actor, Verb, Object, with millisecond timestamps.
// Pure module with no DOM, shared by the page and the tools. Statements stay in this browser until someone saves them: nothing is sent.
export const SITE = 'https://fly-lingo.vercel.app';
export const EXT = `${SITE}/xapi/ext`;
export const VERBS = {
  answered: { id: 'http://adlnet.gov/expapi/verbs/answered', display: { 'en-US': 'answered' } },
  contacted: { id: `${SITE}/xapi/verbs/contacted`, display: { 'en-US': 'contacted' } },
};
// version 4 UUID; crypto.randomUUID needs https or localhost, and the site is also opened over a plain local network
export const uuid = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); };
const slug = s => encodeURIComponent(String(s).trim().toLowerCase().replace(/\s+/g, '-')) || 'blank';
const round = v => Math.round(v * 1e4) / 1e4;
const duration = s => `PT${Math.max(0, Math.round(s * 100) / 100)}S`;

// `session` is { registration, fly }: one UUID per page visit, and the fly's name, such as Fly_01
function base(session, verb, object, experiment, extensions) {
  return {
    id: uuid(),
    timestamp: new Date().toISOString(),
    actor: { objectType: 'Agent', name: session.fly, account: { homePage: SITE, name: session.fly } },
    verb: VERBS[verb],
    object,
    context: {
      registration: session.registration,
      platform: 'Fruit Fly Lingo',
      language: 'en-US',
      contextActivities: { parent: [{ objectType: 'Activity', id: `${SITE}/xapi/experiments/${experiment.id}`, definition: { name: { 'en-US': experiment.name }, type: 'http://adlnet.gov/expapi/activities/simulation' } }] },
      extensions: { [`${EXT}/simulated`]: true, ...extensions },
    },
  };
}
// A trial, as the dashboards record it: what the fly needed, what it chose, and the reward it learned from. When the skill practised is
// not itself the answer, the trial also says which question it was (`item`) and what was expected (`answer`). A null `answer` or
// `response` is left out: no single right wording, or a word misread without a record of what was said.
export function answered(session, trial, experiment) {
  const { needed: skill, item = skill, answer = skill, response = trial.chosen } = trial, asked = String(item);
  const s = base(session, 'answered', {
    objectType: 'Activity', id: `${SITE}/xapi/items/${slug(asked)}`,
    definition: { name: { 'en-US': asked }, type: 'http://adlnet.gov/expapi/activities/cmi.interaction', interactionType: 'fill-in', ...(answer === null ? {} : { correctResponsesPattern: [String(answer)] }) },
  }, experiment, { [`${EXT}/simulated-seconds`]: round(trial.t), [`${EXT}/word`]: String(trial.word), [`${EXT}/skill`]: String(skill), [`${EXT}/learner`]: trial.learner || 'rule' });
  s.result = { success: !!trial.correct, ...(response === null ? {} : { response: String(response) }), ...(trial.dwell > 0 ? { duration: duration(trial.dwell) } : {}), extensions: { [`${EXT}/reward`]: trial.R, [`${EXT}/expected-value`]: round(trial.V), [`${EXT}/weight-change`]: round(trial.dw) } };
  return s;
}
// one foot coming down on the glass, on a word part or between them
export function contacted(session, contact, experiment) {
  const what = contact.label || 'screen';
  return base(session, 'contacted', { objectType: 'Activity', id: `${SITE}/xapi/surfaces/${slug(what)}`, definition: { name: { 'en-US': what }, type: `${SITE}/xapi/types/surface` } }, experiment,
    { [`${EXT}/simulated-seconds`]: round(contact.t), [`${EXT}/leg`]: contact.leg, [`${EXT}/screen-px`]: contact.px.map(Math.round) });
}

// The latest statements of this visit, with a running count, so a long session cannot fill the memory.
// When it is full the oldest foot contact goes first: contacts outnumber answers by about a hundred to one.
export class StatementLog {
  constructor(limit = 20000) { this.limit = limit; this.items = []; this.total = 0; this.counts = {}; this.bytes = 0; this.started = Date.now(); }

  add(s) {
    this.items.push(s); if (this.items.length > this.limit) this.items.splice(Math.max(0, this.items.findIndex(x => x.verb.id === VERBS.contacted.id)), 1);
    const verb = s.verb.display['en-US']; this.counts[verb] = (this.counts[verb] || 0) + 1; this.total++; this.bytes += JSON.stringify(s).length + 1;
  }

  perMinute() { const m = Math.max(1 / 60, (Date.now() - this.started) / 60000); return { statements: this.total / m, bytes: this.bytes / m }; }

  toJSONL() { return this.items.map(s => JSON.stringify(s)).join('\n') + (this.items.length ? '\n' : ''); }
}
export const parseJSONL = text => text.split('\n').filter(l => l.trim()).map(l => JSON.parse(l));

// back from statements to rows an analysis can use: { person, item (the skill practised), correct, time in ms }
export function responses(statements) {
  return statements.filter(s => s.verb.id === VERBS.answered.id && s.result && typeof s.result.success === 'boolean')
    .map(s => ({ person: (s.actor.account && s.actor.account.name) || s.actor.name, item: s.context?.extensions?.[`${EXT}/skill`] ?? (s.object.definition ? s.object.definition.name['en-US'] : s.object.id), correct: s.result.success, time: Date.parse(s.timestamp) }));
}
