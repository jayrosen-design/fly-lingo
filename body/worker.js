// Runs the physics fly off the page's main thread. Each message asks for some
// seconds of walking; the answer is where the body and feet are, and their forces.
// { cord: true } hands the walk to the nerve cord in cord.js, { cord: false } gives
// it back to the hand-written gait. Either way the fly starts again from rest.
// { silence: group } stops a group of its neurons from firing; null lets them again.
import loadMujoco from '../lib/mujoco/mujoco.js';
import { createWalker } from './walker.js';
import { Cord, GROUPS, STEP, unpackCord } from './cord.js';

const load = name => fetch(new URL(name, import.meta.url)).then(r => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r; });
const [mj, xml] = await Promise.all([loadMujoco(), load('./fruitfly-light.xml').then(r => r.text())]);
let fly = createWalker(mj, xml);
let cord = null;
let model = null;
let compiled = null; // its loops, compiled
let cost = 0; // ms of computing per simulated second

const read = () => ({ ...fly.read(), cost, rates: cord && Uint8Array.from(cord.rate, r => r * 255) }); // firing rates, 255 for a neuron at its fastest

async function hand(over) {
  if (over && !model) {
    const [head, wiring, loops] = await Promise.all([load('./cord.json').then(r => r.json()), load('./cord.bin').then(r => r.arrayBuffer()), load('./cord.wasm').then(r => r.arrayBuffer())]);
    compiled = await WebAssembly.compile(loops);
    model = unpackCord(head, wiring);
  }
  cord = over ? new Cord(model, compiled) : null;
  fly.free();
  fly = createWalker(mj, xml, cord ? { cord, control: STEP } : {});
  cost = 0;
  fly.advance(0.05); // let the feet take hold before the first reading
}

onmessage = async ({ data }) => {
  if ('silence' in data) { cord?.silence(data.silence); return; }
  if ('cord' in data) {
    try { await hand(data.cord); } catch { postMessage({ ...read(), noCord: true }); return; }
    postMessage({ ...read(), cord: cord && { neurons: model.neurons, tiers: model.tiers, edges: model.edges, synapses: model.contacts, place: model.place, region: model.region, sign: model.sign, motorTo: model.motorTo, motorOf: model.motorOf, groups: Object.keys(GROUPS) }, swapped: true });
    return;
  }
  Object.assign(fly.drive, data.drive);
  const from = performance.now();
  fly.advance(data.seconds);
  cost += ((performance.now() - from) / data.seconds - cost) * (cost ? 0.05 : 1);
  postMessage(read());
};
fly.advance(0.05);
postMessage(read());
