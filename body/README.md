# The physics body

In Walking, the Body button swaps the posed fly for one that walks and presses under real physics. The body is [flybody](https://github.com/TuragaLab/flybody), a model of an adult fruit fly built from microscope images (Vaxenburg et al., 2025, [doi 10.1038/s41586-025-09029-4](https://doi.org/10.1038/s41586-025-09029-4)). [MuJoCo](https://mujoco.org) 4.2.0 steps it in the browser: 67 bodies, 108 degrees of freedom, 78 motors, gravity, contact, friction and sticky feet.

It covers part of the ticket. What is real and what is not:

- **Physics:** how the body moves, whether it stays up, how hard each foot pulls and presses, and the torque at each leg joint.
- **Written by hand:** the gait and the press. `walker.js` says where each foot should go, in a tripod pattern, and the model's own motors try to get there. The Gait button hands the legs to a trained controller wired like a real fly's nerve cord instead: see [`cord.md`](cord.md).
- **Learned:** the steering, on this body and the posed one. One layer from the fly's eye sets the stride, the turn and the press. It was trained by reward alone: see [`steering.md`](steering.md).
- **Still posed:** every other experiment, and butterfly mode. The app draws its own fly, at 1.2 times the model's size, on the model's movements.

## What it does

One millimetre strides at 8 a second, over one second, after half a second to get going. Speeds are for the simulated fly at its true size.

| Physics rate | Speed, mm/s | Drift, °/s | Adhesion, µN | Leg torque, nN·m | Computing per simulated second, s |
| --- | --- | --- | --- | --- | --- |
| 10,000 Hz | 11.0 | 1.3 | 30 | 290 | 1.92 |
| 5,000 Hz | 11.1 | 1.5 | 29 | 286 | 1.04 |
| **2,500 Hz, used here** | 11.0 | 1.6 | 29 | 273 | 0.53 |
| 2,000 Hz | 10.8 | 1.0 | 28 | 270 | 0.45 |
| 1,000 Hz | 10.4 | −59.0 | 25 | 258 | 0.29 |
| 800 Hz | thrown off its feet | | | | 0.48 |

**800 Hz is too slow for the physics.** The requirement document asks for 800 Hz. At that rate the contacts blow up within a second and throw the fly into the air, with new motor targets every 2 ms or every 2.5 ms. At 1,000 Hz it walks but veers. From 2,000 Hz up, the speed is the same to within 3%; torque falls by about 7% from 10,000 to 2,000 Hz. In every row the motors get new targets 500 times a second, flybody's own control rate.

**It runs in real time.** One simulated second takes 0.53 s of one core of a 2.1 GHz server processor, in a worker, so drawing never waits for it. Dashboard 1 shows the figure for the computer you are on. No laptop or phone has been tried.

| Stride | Steps a second | Speed, mm/s | Drift, °/s |
| --- | --- | --- | --- |
| 0.5 mm | 8 | 5.1 | 0.4 |
| 1 mm | 6 | 8.7 | 0.0 |
| 1 mm | 10 | 12.5 | 2.6 |
| 1.5 mm | 10 | 19.0 | 4.5 |

**It presses with its own leg.** Told to press, a front foot lifts, reaches ahead and pushes on the glass while the other five stand. In the page, whatever word that foot touches is the fly's answer; if it lands between two words, the fly walks on.

| Press | Lands after, ms | Ahead of its resting place, mm | Most it pushes, µN | Holds, µN |
| --- | --- | --- | --- | --- |
| left front foot | 235 | 0.84 | 2.1 | 2.0 |
| right front foot | 245 | 0.84 | 2.2 | 1.9 |

That push is about a fifth of the fly's weight.

**The grip matters, but not on a table.** Each foot can pull with at most 9.85 µN, about the fly's own weight (9.66 µN).

| Standing on | With grip | Without grip |
| --- | --- | --- |
| a table | holds | holds |
| a 45° slope | holds | falls |
| a wall | holds | falls |
| a ceiling | holds | falls |

**It cannot climb yet.** On a slope of 45° or more it falls within a second of starting to walk: one set of feet lets go before the other has a hold. Making each foot wait until the others hold got it up a 45° slope but not a wall, so that was left out.

These are single runs. The simulation has no randomness, so a repeat gives the same numbers.

## Checks

`node tools/body-check.mjs` prints these tables in about half a minute. `tools/unit/body.test.mjs` checks the forces against the fly's weight, walking, turning on the spot, pressing, the grip on a wall, and that a stop leaves every foot down. `tools/answers.mjs` has it answer eight questions in the page, once with each gait.

## Files

| File | What it is |
| --- | --- |
| `walker.js` | The gait, the press and the readings, for Node and the browser |
| `cord.js`, `cord.wasm`, `cord.json`, `cord.bin` | The nerve cord controller, its loops compiled, and its wiring, 2.3 MB, loaded only when Gait is set to connectome. Method, results and limits are in `cord.md`; `cord-check.json` is for its test |
| `regions.js` | Synapses between the 16 regions the app draws, counted from MaleCNS v1.0 by `../tools/region-matrix.py`, for Dashboard 2 |
| `steering.js`, `steering-weights.js` | The learned steering. Method, results and limits are in `steering.md` |
| `worker.js` | Runs the walker off the main thread |
| `fruitfly-light.xml` | flybody's model without its 134 MB of display meshes. Each body keeps the mass and inertia computed from them; after 0.3 s of simulation, joint positions differ from the original's by at most 3 × 10⁻¹¹ |
| `LICENSE-flybody` | Apache License 2.0 |
| `../lib/mujoco/` | The official `@mujoco/mujoco` 4.2.0 package, single-threaded build, Apache License 2.0. 6.3 MB, loaded only when Body is switched on |
