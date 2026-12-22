// The leg circuit of a real fly's nerve cord as a walking controller. The wiring
// is the MaleCNS v1.0 connectome and never changes; tools/train-cord.py trained
// each neuron's excitability, gain and leak, and how senses and motors attach.
// cord.md says what it is and how well it walks. Works in Node and in a worker.
//
//   leg senses → sensory neurons ─────┐
//   stride, turn, press → descending ┴→ nerve cord, one synapse every 4 ms → leg motor neurons → motor targets
//
// A neuron's state x follows its input with its own leak; its firing rate is
// tanh(max(x, 0)), from 0 to 1. An input counts in proportion to its synapses.

export const STEP = 0.004; // s
export const FEELINGS = 15; // per leg: seven joint angles, seven joint speeds, the load on the foot
const LEGS = 6;

// Groups that can be silenced to see what the walk loses, as fly labs do with light. i is a neuron: sensory, descending, ascending,
// intrinsic and motor neurons are numbered in that order.
const S = m => m.tiers.S;
const D = m => S(m) + m.tiers.D;
const A = m => D(m) + m.tiers.A;
const I = m => A(m) + m.tiers.I;
export const GROUPS = {
  'leg senses': (m, i) => i < S(m),
  'neurons from the brain': (m, i) => i >= S(m) && i < D(m),
  'neurons to the brain': (m, i) => i >= D(m) && i < A(m),
  'inhibitory neurons': (m, i) => m.sign[i] < 0,
  'the middle legs’ segment': (m, i) => m.region[i] === 13 && i >= A(m) && i < I(m),
  'right front leg’s motor neurons': (m, i) => i >= I(m) && m.motorTo[m.motorOf.indexOf(i)] >> 3 === 1,
  'every tenth neuron': (m, i) => i % 10 === 0,
};
const OUT = 8; // per leg: seven joint angles and the grip

export function unpackCord(head, buffer) {
  const kinds = { u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array, f32: Float32Array };
  const at = Object.fromEntries(Object.entries(head.arrays).map(([name, [kind, from, length]]) => [name, new kinds[kind](buffer, from, length)]));
  return { ...head, ...at };
}

export class Cord {
  constructor(model, compiled) { // compiled: cord.wasm, which does the loops of step() faster; without it they run here
    this.model = model;
    this.x = new Float32Array(model.neurons);
    this.rate = new Float32Array(model.neurons);
    this.input = new Float32Array(model.neurons);
    this.goal = new Float32Array(LEGS * OUT);
    this.silent = [];
    this.senses = new Float32Array(LEGS * FEELINGS + 5);
    if (compiled) this.speedUp(new WebAssembly.Instance(compiled).exports);
  }

  // cord.wasm works in its own memory: the wiring is copied there, and this fly's state moves in.
  speedUp({ memory, step }) {
    const { model: m } = this;
    const state = ['senses', 'input', 'x', 'rate'];
    const arrays = [m.from, m.to, m.synapses, m.sign, m.gain, m.leak, m.excite, m.senseTo, m.senseBy, m.senseOf, ...state.map(name => this[name])];
    const room = a => Math.ceil(a.byteLength / 8) * 8;
    let at = 65536 * memory.grow(Math.ceil(arrays.reduce((sum, a) => sum + room(a), 0) / 65536));
    const places = arrays.map(a => {
      const there = new a.constructor(memory.buffer, at, a.length);
      there.set(a);
      at += room(a);
      return there;
    });
    state.forEach((name, i) => { this[name] = places[places.length - state.length + i]; });
    this.loops = () => step(m.neurons, m.senseTo.length, ...places.map(a => a.byteOffset));
  }

  restart() { this.x.fill(0); this.rate.fill(0); }

  silence(group) { this.silent = group ? Array.from(this.rate.keys()).filter(i => GROUPS[group](this.model, i)) : []; }

  step(feel, stride, turn, walking, press) {
    const { model: m, x, rate, input, goal, senses } = this;
    for (let i = 0; i < LEGS * FEELINGS; i += 1) senses[i] = Math.min(4, Math.max(-4, (feel[i] - m.usual[i]) / m.spread[i]));
    senses[90] = stride * 10; senses[91] = turn * 10; senses[92] = walking ? 1 : 0; senses[93] = press[0]; senses[94] = press[1];

    if (this.loops) this.loops();
    else { // the same as tools/cord-step.c, to the last bit
      input.fill(0);
      for (let j = 0; j < m.neurons; j += 1) { // each firing neuron reaches every neuron it synapses on
        const r = rate[j] * m.sign[j];
        if (r) for (let e = m.from[j]; e < m.from[j + 1]; e += 1) input[m.to[e]] += r * m.synapses[e];
      }
      for (let i = 0; i < m.neurons; i += 1) input[i] *= m.gain[i];
      for (let e = 0; e < m.senseTo.length; e += 1) input[m.senseTo[e]] += m.senseBy[e] * senses[m.senseOf[e]];
      for (let i = 0; i < m.neurons; i += 1) {
        x[i] += m.leak[i] * (m.excite[i] + input[i] - x[i]);
        rate[i] = x[i] > 0 ? Math.tanh(x[i]) : 0;
      }
    }
    this.silent.forEach(i => { rate[i] = 0; });

    goal.set(m.rest);
    for (let e = 0; e < m.motorTo.length; e += 1) goal[m.motorTo[e]] += m.motorBy[e] * rate[m.motorOf[e]];
    return goal;
  }
}
