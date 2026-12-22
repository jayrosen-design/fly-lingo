// The physics fly in Node: the same files the page's worker loads.
import fs from 'node:fs';
import loadMujoco from '../lib/mujoco/mujoco.js';
import { createWalker } from '../body/walker.js';
import { Cord, unpackCord } from '../body/cord.js';

const mj = await loadMujoco();
const xml = fs.readFileSync(new URL('../body/fruitfly-light.xml', import.meta.url), 'utf8');
export const walker = options => createWalker(mj, xml, options);
const compiled = new WebAssembly.Module(fs.readFileSync(new URL('../body/cord.wasm', import.meta.url)));
export function loadCord(name) { // name.json and name.bin, as train-cord.py writes them
  const b = fs.readFileSync(`${name}.bin`);
  return new Cord(unpackCord(JSON.parse(fs.readFileSync(`${name}.json`)), b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), compiled);
}
export const sum = list => list.reduce((a, b) => a + b, 0);
