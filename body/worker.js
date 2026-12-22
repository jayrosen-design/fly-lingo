// Runs the physics fly off the page's main thread. Each message asks for some
// seconds of walking; the answer is where the body and feet are, and their forces.
import loadMujoco from '../lib/mujoco/mujoco.js';
import { createWalker } from './walker.js';

const [mj, xml] = await Promise.all([loadMujoco(), fetch(new URL('./fruitfly-light.xml', import.meta.url)).then(r => r.text())]);
const fly = createWalker(mj, xml);
let cost = 0; // ms of computing per simulated second

onmessage = ({ data }) => {
  Object.assign(fly.drive, data.drive);
  const from = performance.now();
  fly.advance(data.seconds);
  cost += ((performance.now() - from) / data.seconds - cost) * (cost ? 0.05 : 1);
  postMessage({ ...fly.read(), cost });
};
fly.advance(0.05); // let the feet take hold before the first reading
postMessage(fly.read());
