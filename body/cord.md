# The nerve cord that walks

In Walking, on the physics body, the Gait button hands the legs from the hand-written gait to a controller wired like a real fly's nerve cord. Its wiring comes from the MaleCNS v1.0 connectome, the map of every neuron and synapse in the brain and nerve cord of one adult male fly.

It walks the physics fly by itself. Each controller took the same twelve walks and six presses, with nothing correcting it:

| Controller | Stride 1 mm, mm/s | Stride 0.8 mm | Stride 0.5 mm | Steps per second | Turn left, °/s | Turn right, °/s | Standing still, mm/s | Stayed up | Presses that landed | Reach, mm | Push, µN |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hand-written gait | 10.9 | 8.7 | 5.5 | 8.5 | 224 | −234 | 0.1 | 12 of 12 | 6 of 6 | 0.79 | 1.9 |
| **Connectome, the one used** | 10.2 | 8.3 | 5.3 | 8.1 | 182 | −168 | 0.0 | 12 of 12 | 6 of 6 | 0.77 | 1.2 |
| Connectome, trained again from another start | 10.4 | 8.2 | 4.5 | 8.3 | 167 | −179 | 0.0 | 12 of 12 | 6 of 6 | 0.76 | 1.7 |
| Connectome, glutamate made to excite | 10.8 | 8.5 | 5.5 | 8.2 | 192 | −158 | 0.0 | 12 of 12 | 6 of 6 | 0.78 | 1.2 |
| **Shuffled wiring** | 10.1 | 8.4 | 4.9 | 8.2 | 142 | −224 | 0.0 | 12 of 12 | 6 of 6 | 0.79 | 2.0 |

**The real wiring is not what makes it walk.** In the shuffled control every neuron makes and receives as many connections as before, but with partners drawn at random from the same kinds of neuron, and after the same training it walks as well. So this shows that a fly's leg circuit *can* carry this gait. It does not show that the fly's wiring is better for it than another of the same size.

Steered by the fly's eye ([`steering.md`](steering.md)), it reached and pressed the right word 100 times out of 100 in one unbroken session, in 2.4 s on average. So did the other three, in 2.2 to 2.3 s. The hand-written gait took 2.1 s. In the page itself it gave 120 answers in three sessions, the slowest in 6.8 s with the pauses for looking.

**It only just runs in real time here.** The body and the network together take about 0.87 s of one 2.1 GHz server core for each simulated second; the body alone takes 0.56 s. In the page here, sharing the processor with graphics drawn in software, it took 1.13 s. When it takes more than a second, the fly walks in slow motion. No laptop has been tried. The network's loops are compiled (`cord.wasm`, from `tools/cord-step.c`). The same loops in `cord.js`, which are easier to read, give the same numbers to the last bit but take the total to 1.05 s, and 1.3 to 1.6 s in the page.

## What the walk leans on

The page and the script can silence a group of neurons while the fly walks:

| Silenced | Neurons | Walk, mm/s | Drift, °/s | Steps per second | Turn left, °/s | Turn right, °/s |
| --- | --- | --- | --- | --- | --- | --- |
| Nothing | 0 | 10.2 | 6 | 8.4 | 177 | −156 |
| Leg senses | 2,453 | 0.0 | −1 | 0.0 | 1 | 1 |
| Neurons from the brain | 1,282 | 0.2 | −5 | 1.6 | −5 | −5 |
| Neurons to the brain | 1,645 | 0.3 | 29 | 2.6 | −1 | 2 |
| Inhibitory neurons | 7,866 | 0.0 | 0 | 0.0 | 0 | 0 |
| The middle legs' segment | 4,206 | −0.2 | −6 | 5.4 | −20 | 2 |
| Right front leg's motor neurons | 67 | 9.2 | −16 | 10.7 | 174 | −122 |
| Every tenth neuron | 1,807 | −0.1 | 0 | 3.1 | 16 | 0 |

It is brittle. Losing one neuron in ten stops it, because it never practised with neurons missing. It also needs its leg senses more than a fly does: flies that cannot feel their leg joints are reported to keep a nearly normal tripod gait ([Mendes et al., 2013](https://elifesciences.org/articles/00231)). The likely reason is that this network learned to keep time from its senses.

## What is the fly's and what was trained

**From the connectome, and never changed:** which neurons there are, which connects to which, by how many synapses, and whether each excites or inhibits, from its predicted transmitter.

| Neurons | Count | What they do here |
| --- | --- | --- |
| Sensory | 2,453 | Feel the legs: joint angles and speeds (position sensors), load on the foot (position and touch sensors) |
| Descending | 1,282 | Carry the wanted stride, turn and press down from the brain |
| Ascending | 1,645 | Run from the cord to the brain; here only their connections inside the cord count |
| Intrinsic | 12,303 | The cord's own neurons |
| Motor | 381 | Move the joints that their muscles act on |
| **All** | **18,064** | **437,637 connections, 12.3 million synapses** |

That is a part of the whole: MaleCNS v1.0 has 166,691 neurons and 124 million synapses between its traced neurons. `tools/cord-graph.py` cut it out. A connection counts from 10 synapses up, and a neuron stays if it lies on some path from a sensor or a descending neuron to a leg motor neuron.

**Trained:** how easily each neuron fires, how strongly it answers its input as a whole, how fast it forgets, how each sensory and descending neuron reads its input, and how strongly each motor neuron pulls on its joints. That is about 73,000 numbers. No connection was added, removed or reweighted.

**Not known, so assumed:**

- Which sensor measures what. The connectome says which leg a sensor serves and whether it feels position or touch, not its tuning, so training chose that.
- What a motor neuron's muscle does to flybody's motors. The muscle's name gives the joint; training chose the direction and strength.
- That a neuron's input adds up in proportion to synapse counts, and that its output is a rate. Real neurons spike, and synapses differ in strength.
- That dopamine, serotonin, octopamine and unidentified transmitters (311 neurons) have no fast effect.

## How it learned

The teacher is the gait written by hand. The network first copied it: 48 walks of three seconds, with random speeds, turns, stops, presses and disturbances. Then it walked the physics fly itself, and learned what the gait would have done from wherever it had got to (DAgger, Ross et al., 2011, [arXiv 1011.0686](https://arxiv.org/abs/1011.0686)): 20 rounds of 16 walks.

That was not enough. Every one of those walks was short and began from rest, and none asked for a full stride and a sharp turn at once, which is how the steering in the page likes to walk. In the page the fly sometimes got caught: a foot hovered over the glass, or it trod on the spot for half a minute. So a second stage has it practise the page's own task in sessions of 12 seconds, walking to a word, pressing it, pausing and going on to the next, again with the gait correcting it: 6 rounds of 8 sessions, 1,100 more updates.

So the steps it takes are the gait's steps. What the network adds is that a real fly's circuit produces them, from its own senses and rhythm, with no clock telling it where in the step it is.

`tools/train-cord.py` does this on one processor core, in a little over two hours with four trainings side by side. It works out how each of the 73,000 numbers should change by running the network backwards through 64 steps (0.26 s) of walking.

## What this is not

- **Not a fly's gait.** The steps copy a gait written by hand. The connectome decides which neurons can pass signals to which, not what the walk looks like.
- **Not the whole nervous system.** It is the leg circuit of the cord with the brain's neurons that reach it. The brain itself is not simulated. The wanted stride, turn and press come from one small trained layer that reads the fly's eye ([`steering.md`](steering.md)).
- **Not a test of real neurons.** Silencing a group here shows what this network leans on. It is not a prediction for a real fly, which may well keep walking.
- Torques: the network sets targets for 48 of flybody's 59 motors (seven joints and the grip of each leg). MuJoCo's motor models turn those into torques. The head, wings, mouthparts and abdomen hold still.

## Data and licence

The wiring comes from the MaleCNS v1.0 release by the FlyEM project at Janelia and its partners, which its [project page](https://male-cns.janelia.org/) shares under CC-BY. Changes made: cut to the leg circuit, connections under 10 synapses dropped, transmitters turned into signs, cell body positions rounded and scaled to the app's brain panel.

Berg S. et al. (2026). Sexual dimorphism in the complete connectome of the *Drosophila* male central nervous system. Project page: [male-cns.janelia.org](https://male-cns.janelia.org/). Preprint: [10.1101/2025.10.09.680999](https://doi.org/10.1101/2025.10.09.680999).

## Make it again

1. Download the three files named at the top of `tools/cord-graph.py` (565 MB) into one folder and run it. It writes the graph.
2. `python tools/train-cord.py graph-folder out-folder` trains the controller. Add `--shuffle` for the rewired control, or `--glutamate 1` to make glutamate excite. Run it again with `--updates 0 --more 1100` and the same options for the second stage.
3. `node tools/cord-check.mjs gait ../body/cord` prints the walking table; `--silence ../body/cord` prints the silencing table. `node tools/steering-check.mjs --cord ../body/cord --tries 100` runs one long session of answers.
4. Copy `cord.json`, `cord.bin` and `cord-check.json` into `body/`. `tools/unit/cord.test.mjs` checks that the page and the trainer agree and that the fly walks, turns, stops and presses.
