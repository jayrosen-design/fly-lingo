// One lesson: a new fly practises 96 words (288 answers) while a teacher picks the print size of every word.
// The teacher sees only what a teacher would: which words and sizes came before, and which answers were right. It is not told how well
// the fly sees. The class is mixed: a fly that reads from further away sees every size smaller, so eyesight is set by viewing distance.
import { Reader, flySeed, lineup } from './reader-lib.mjs'; import { GOALS, PARTS, kindOf } from '../reader/stimuli.js'; import { WORDS } from '../curriculum/words.js'; import { Teacher, TURNS, LEVELS } from '../tutor/tutor.js';
export { TURNS, LEVELS }; export const EYESIGHT = [4, 6, 8, 11]; // mm from eye to tile
export const tile = (S, level, label) => S[`${level ? `level${level + 1}` : 'sans'}|${label}`];

// policy(history, random, turn, fly) → level 0 to 5. A turn records the word, the level, the three answers, the dopamine Σ(R − V) they
// released and, when `gauge` is on, how much the fly's reading ability rose. Teachers may not use the fly or the ability.
export function lesson(seed, S, policy, { gauge = false, distance = 5 } = {}) {
  const r = flySeed(seed), fly = new Reader({ distance }, seed), history = [], meter = gauge && abilityMeter(fly, S); let before = gauge && meter();
  for (let t = 0; t < TURNS; t++) {
    const word = t % WORDS.length, level = policy(history, r, t, fly), right = []; let dopamine = 0;
    for (const goal of WORDS[word].parts) { const four = lineup(goal, r), { pick, codes } = fly.choose(goal, four.map(l => tile(S, level, l))), ok = four[pick] === goal; right.push(+ok); dopamine += fly.learn(goal, codes[pick], +ok).surprise; }
    const turn = { word, level, right, dopamine }; if (gauge) { const now = meter(); turn.learned = now - before; before = now; } history.push(turn);
  }
  return { history, dopamine: history.reduce((s, h) => s + h.dopamine, 0), ability: (gauge ? meter : abilityMeter(fly, S))() };
}
// Reading ability without the luck of one test: over every part at every size, the exact chance that the right tile outscores three
// wrong ones drawn from its kind. It looks at two fixed views of each tile. Used to train and to judge, never shown to a teacher.
function abilityMeter(fly, S, views = 2) {
  const bank = {}; for (let level = 0; level < LEVELS; level++) for (const l of Object.values(PARTS).flat()) bank[level + l] = Array.from({ length: views }, () => fly.look(tile(S, level, l)));
  const choose3 = n => n * (n - 1) * (n - 2) / 6, pairs = n => n * (n - 1) / 2;
  return () => { let sum = 0;
    for (const goal of GOALS) { const wrong = PARTS[kindOf(goal)].filter(p => p !== goal), all = choose3(wrong.length); for (let level = 0; level < LEVELS; level++) for (let v = 0; v < views; v++) {
      const x = fly.value(goal, bank[level + goal][v]); let less = 0, same = 0; for (const w of wrong) { const y = fly.value(goal, bank[level + w][v]); if (y < x) less++; else if (y === x) same++; }
      sum += (choose3(less) + pairs(less) * same / 2 + less * pairs(same) / 3 + choose3(same) / 4) / all; } }
    return sum / (GOALS.length * LEVELS * views); };
}
// hand-written teaching rules to compare with
const clamp = l => Math.max(0, Math.min(LEVELS - 1, l));
const fewest = (h, r, t) => { const c = Array(LEVELS).fill(0); h.forEach((w, i) => { if (i % WORDS.length === t % WORDS.length) c[w.level] += w.right.reduce((a, b) => a + b); }); const low = Math.min(...c), k = c.flatMap((v, l) => v === low ? [l] : []); return k[r.int(k.length)]; };
const mastered = need => h => { let level = 0, seen = []; for (const w of h) { seen.push(...w.right); const last = seen.slice(-9); if (last.length === 9 && last.reduce((a, b) => a + b) >= need) { level = (level + 1) % LEVELS; seen = []; } } return level; };
export const RULES = {
  'largest print only': () => 0,
  'random sizes': (h, r) => r.int(LEVELS),
  'large to small, once': (h, r, t) => Math.floor(t / TURNS * LEVELS),
  'a new size every word': (h, r, t) => (t + Math.floor(t / 6)) % LEVELS,
  'a new size every 6 words': (h, r, t) => Math.floor(t / 6) % LEVELS,
  'staircase, 3 right in a row': h => { let level = 0, run = 0; for (const w of h) for (const ok of w.right) { run = ok ? run + 1 : 0; if (run >= 3) { level = clamp(level + 1); run = 0; } } return level; },
  'move on when mastered': mastered(7),
  'move on sooner, 6 of 9': mastered(6),
  'fewest right so far': fewest, // the size at which this word has been read right least often, ties at random
};
export const HELD_BACK = ['fewest right so far', 'move on sooner, 6 of 9']; // only for comparison: the models never see a lesson taught by these
// a trained model as a teaching rule, one for each lesson. It asks for the return-to-go that the best lessons in its training still had at
// that turn, against the return a middling lesson had.
export function taughtBy(model, { wanted = '0.9', focus = 2 } = {}) {
  const teacher = new Teacher(model), high = model.wanted[wanted], usual = model.wanted['0.5'];
  return (history, r, t) => { const last = history[t - 1]; if (last) teacher.record(last.word, last.level, last.right); return teacher.choose(t % WORDS.length, high[t], usual[t], r, focus).level; };
}
