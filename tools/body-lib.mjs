// The physics fly in Node: the same files the page's worker loads.
import fs from 'node:fs';
import loadMujoco from '../lib/mujoco/mujoco.js';
import { createWalker } from '../body/walker.js';

const mj = await loadMujoco();
const xml = fs.readFileSync(new URL('../body/fruitfly-light.xml', import.meta.url), 'utf8');
export const walker = options => createWalker(mj, xml, options);
export const sum = list => list.reduce((a, b) => a + b, 0);
