# The physics body

In Walking, the Body button swaps the posed gait for a fly that walks under real physics. The body is [flybody](https://github.com/TuragaLab/flybody), a model of an adult fruit fly built from microscope images (Vaxenburg et al., 2025, [doi 10.1038/s41586-025-09029-4](https://doi.org/10.1038/s41586-025-09029-4)). [MuJoCo](https://mujoco.org) 4.2.0 steps it in the browser: 67 bodies, 108 degrees of freedom, 78 motors, gravity, contact, friction and sticky feet.

It covers part of the ticket. What is real and what is not:

- **Physics:** how the body moves, whether it stays up, how hard each foot pulls and presses, and the torque at each leg joint.
- **Written by hand:** the gait. `walker.js` says where each foot should go, in a tripod pattern, and the model's own motors try to get there. No controller is learned, and no connectome is involved.
- **Still posed:** the press on a tile, every other experiment, and butterfly mode. The app draws its own fly, at 1.2 times the model's size, on the model's movements.

## What it does

One millimetre strides at 8 a second, over one second, after half a second to get going. Speeds are for the simulated fly at its true size.

| Physics rate | Speed, mm/s | Drift, °/s | Adhesion, µN | Leg torque, nN·m | Computing per simulated second, s |
| --- | --- | --- | --- | --- | --- |
| 10,000 Hz | 11.0 | 0.9 | 28 | 294 | 2.06 |
| 5,000 Hz | 11.1 | 1.5 | 29 | 288 | 1.10 |
| **2,500 Hz, used here** | 11.0 | 1.6 | 29 | 273 | 0.48 |
| 2,000 Hz | 10.8 | 2.5 | 28 | 270 | 0.42 |
| 1,000 Hz | 10.9 | 18.9 | 23 | 232 | 0.28 |
| 800 Hz | 0.5 | 6.7 | 18 | 320 | 0.60 |

**800 Hz is too slow for the physics.** The requirement document asks for 800 Hz. At that rate this fly does not walk. From 2,000 Hz up, the walk is the same to within 3%; torque falls by about 8% from 10,000 to 2,000 Hz. The motors get new targets at 500 Hz, flybody's own control rate.

**It runs in real time.** One simulated second takes 0.48 s of one core of a 2.1 GHz server processor, in a worker, so drawing never waits for it. Dashboard 1 shows the figure for the computer you are on. No laptop or phone has been tried.

| Stride | Steps a second | Speed, mm/s | Drift, °/s |
| --- | --- | --- | --- |
| 0.5 mm | 8 | 5.1 | 0.4 |
| 1 mm | 6 | 8.7 | 0.0 |
| 1 mm | 10 | 12.5 | 2.6 |
| 1.5 mm | 10 | 19.0 | 4.5 |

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

`node tools/body-check.mjs` prints these tables in about half a minute. `tools/unit/body.test.mjs` checks the forces against the fly's weight, walking, turning on the spot, the grip on a wall, and that a stop leaves every foot down. `tools/answers.mjs` has it answer eight questions in the page.

## Files

| File | What it is |
| --- | --- |
| `walker.js` | The gait and the readings, for Node and the browser |
| `worker.js` | Runs the walker off the main thread |
| `fruitfly-light.xml` | flybody's model without its 134 MB of display meshes. Each body keeps the mass and inertia computed from them; after 0.3 s of simulation, joint positions differ from the original's by at most 3 × 10⁻¹¹ |
| `LICENSE-flybody` | Apache License 2.0 |
| `../lib/mujoco/` | The official `@mujoco/mujoco` 4.2.0 package, single-threaded build, Apache License 2.0. 6.3 MB, loaded only when Body is switched on |
