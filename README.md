[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.23476434.svg)](https://doi.org/10.5281/zenodo.23476434)

# Fruit Fly Lingo

A browser simulation of a fruit fly learning to build words. A procedural three.js fly reads a prefix + root + suffix task off a smartphone screen and answers by touching word-part tiles or typing letters, in four student experiments: walking across the phone, flying up to read and diving down to land on its answer, holding a fly-sized phone to swipe and tap, and spelling the word key by key on a laptop. Two more experiments put flies on the other side of the desk: a teacher grading those students from a fly-sized laptop, and a district admin proctoring nine webcam sessions with a vision overlay and an assistant called FlyAI. A side panel shows its central nervous system as a point cloud whose regions light up with what the fly is doing, and a dopamine reward signal that strengthens its memory of each word part.

It is the interactive front end of the Embodied Drosophila Literacy Simulation (EDLS) described in the project's technical requirement document. Everything here is simulated and runs client side with no build step; the store that telemetry is sent to is the planned back end, and the MuJoCo physics body and the controller wired from a connectome so far carry only Experiment 1 (see [Where this sits in the EDLS](#where-this-sits-in-the-edls)).

![The fly walking across the phone screen onto the re- tile, with the live metrics on the left and the brain panel on the right](docs/screenshots/overview.png)

## Running it

Serve the folder over HTTP and open `index.html`. It uses ES modules, so it needs a server, but there is no build step. three.js and Mermaid are in `lib/`, so it also runs without a network.

```
python3 -m http.server 8000
# then open http://localhost:8000/index.html
```

### Deploying on Vercel

The repository is a static site, so it deploys as is: import it at [vercel.com/new](https://vercel.com/new), leave the framework preset on "Other" with no build command and the output directory at the repository root, and deploy. `vercel.json` sets caching for the research PDFs and screenshots, and the two headers (COOP and COEP) that isolate the page from other origins, which browsers require before they allow WebAssembly threads. With them on, anything the page loads from another site must opt in, which is one more reason the libraries are served from here. Or use the button:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fjayrosen-design%2Ffly-lingo)

From a terminal with the Vercel CLI, `npx vercel` from the repository root does the same.

## Checks, capture and experiments

The site needs none of this. The tools live in `tools/` with their own `package.json`; Node 22 or later.

```
cd tools
npm install && npx playwright install chromium   # once
npm test                                         # unit tests, then the page itself in headless Chromium
```

- **`npm test`** exits with an error if anything fails. After the unit tests, `answers.mjs` has the fly answer in Walking (posed, on the physics body, and with the connectome gait), Flying and Touch and checks that the page outlines the word it chose, in the right colour, and records it. `records.mjs` checks that the saved record of every kind of answer agrees with itself, through pauses, resets and changes of fly. Then the smoke test opens every view, starts all twenty experiments, teaches a fly in the Reading lab and has it answer on the phone. Any script error, failed request or missing diagram on the way is a failure. `node smoke.mjs --shots ../shots` also saves pictures. `.github/workflows/checks.yml` runs the same steps on every push and pull request.
- **`node capture.mjs`** films the simulation one frame at a time. It builds a test page from `index.html` (which stays as it is) with a clock that moves only between frames and a seeded `Math.random`, so a slow machine drops nothing and the same command gives the same pictures. This records 30 frames of Walking, then records them again and fails unless every frame is identical:

  ```
  node capture.mjs --exp 1 --frames 30 --out ../frames --check
  ```

  Also `--fps`, `--warmup` (seconds simulated first), `--cam follow|phone|back`, `--seed` and `--size 1280x720`.
- **`node reader-experiment.mjs`** repeats the Reading lab's experiment and writes `reader/results.json` (about 13 minutes on four cores). `wiring-experiment.mjs` does the same for a real fly's wiring against random wiring (about 20 minutes), and `eye-wiring.py` traces that wiring from the published connectome files. `make-cohort.mjs` makes the 600 readers behind the calibrated Wright map, `results-table.mjs` rewrites the tables in the methods note, and `exposure-check.mjs` is the follow-up on random rewards.
- **`node teacher.mjs`** checks in the page that every level comes from the trained teacher and reaches the phone. `tutor-data.mjs`, `train-tutor.py`, `train-memory.py` and `tutor-experiment.mjs` make the lessons, train the two models and test them (about an hour and a half on four cores; the commands are in [`tutor/README.md`](tutor/README.md)).
- **`node xapi-volume.mjs 1 2 3`** measures how many xAPI statements a minute of each experiment makes, and **`node analyze-statements.mjs file.jsonl`** reads a saved file of them.

## Trailer

[![The trailer's title card: FRUIT FLY LINGO, an embodied Drosophila literacy simulation](docs/trailer/trailer-poster.jpg)](docs/trailer/fruit-fly-lingo-trailer.mp4)

A one-minute trailer ([`docs/trailer/fruit-fly-lingo-trailer.mp4`](docs/trailer/fruit-fly-lingo-trailer.mp4), 1280 × 720, with sound; a WebM copy is the fallback for browsers without H.264) plays on the home page and near the top of About.
- **Cold open:** a typewriter line, "In a world where fruit flies learn to read…".
- **Experiments:** a 2.4-second shot of each of Experiments 1 to 19, every one a planned camera move timed to the moment the insect is at work. It opens on the fly walking onto the tile that says *walk*, then:
  - the page turn with the caterpillar riding it;
  - the globe spun to Algeria;
  - algebra typed with the butterfly's abdomen;
  - the caterpillar holding A for the wave beam.

  Each shot has a lower-third caption with a dry joke and a lab-camera HUD (● REC, timecode, specimen, an invented metric).
- **Dashboards:** the live metrics and brain, then two scrolls through the dashboards (one on Δw = η(R − V)).
- **End card:** the title and the address.

The footage was captured from the app itself. Running in a headless browser on a virtual clock, it advanced one frame at a time at 30 fps, so motion is smooth even on a software renderer. The soundtrack is a synthesised chiptune at 100 BPM, so each experiment is one bar and every cut lands on the beat.

### Butterfly cut

[![Title card: Teaching a Butterfly How to Read](docs/trailer/teaching-a-butterfly-how-to-read-poster.jpg)](docs/trailer/teaching-a-butterfly-how-to-read.mp4)

*Teaching a Butterfly How to Read* ([MP4](docs/trailer/teaching-a-butterfly-how-to-read.mp4), [WebM](docs/trailer/teaching-a-butterfly-how-to-read.webm)) is a one-minute, all-ages cut with no fruit fly in the lead. It plays in the Butterfly mode section of About.
- **Butterflies:** ten experiments, each with a different species, named on its caption.
- **Caterpillars:** after "Then the caterpillars wanted to learn too", six scenes where the caterpillar plays its part: the page turn, math together, retro typing, the arcade, the home console and the maze race.
- **Ending:** the learning dashboards and the maze leaderboard.

### Science poster cut

[![Title card: Can a fruit fly learn how to read?](docs/trailer/can-a-fruit-fly-learn-to-read-poster.jpg)](docs/trailer/can-a-fruit-fly-learn-to-read.mp4)

A second one-minute cut for the science poster, *Can a fruit fly learn how to read?* ([MP4](docs/trailer/can-a-fruit-fly-learn-to-read.mp4), [WebM](docs/trailer/can-a-fruit-fly-learn-to-read.webm)), shows only the fruit fly. It covers the 15 experiments with no butterfly or caterpillar: 1–12, 14, 15 and 17. Each 3.2-second shot sits beside the simulation's own live readouts for that moment:
- the rendered fly brain;
- a bar chart of activity in each neuropil;
- three firing traces (optic lobes, mushroom bodies, leg neuromeres) over the last 3 s;
- the PAM dopamine level that drives learning.

It plays at the top of The student experiments on About. It opens with the question and a method card (one simulated brain from the FlyWire and MaleCNS connectomes, fifteen reading tasks, learning by Δw = η(R − V)). It closes on two dashboard scrolls (connectome and psychometrics) and the question again, over a slower 75 BPM score.

## Five views

The app is one page with five views, switched by the tabs in the header and by hash routes (`#home`, `#simulate`, `#lab`, `#dashboards`, `#about`). The home page explains the project and shows a card for each experiment; picking a card opens that experiment in the simulator.

![The home page: a short explanation of the project and a grid of twenty experiment cards](docs/screenshots/home.png) It works at phone width. The **Hide metrics / Show metrics** button in the arena hides every panel (the dashboard dock, the bottom strip and the scenario panel) so the 3D view fills the screen; phones start with the metrics hidden, and the choice is remembered. With metrics shown on a phone, the strip and the scenario panel sit under the arena, which keeps at least half the screen. The experiment list scrolls on its own line so speed, camera and Play stay in reach, the camera pulls back on a portrait screen, the fly-eye inset gives way on short screens, and a landscape phone shows only the arena. The dashboards stack to one column.

![Phone layout: the Walking experiment filling the screen, the experiment list, speed, camera and Pause above it, and the Show metrics button](docs/screenshots/phone-simulate.png)

| | |
| --- | --- |
| ![The Simulate view: the fly diving to its answer in Experiment 2, live metrics on the left, brain panel on the right](docs/screenshots/app-simulate.png) | ![The Dashboards view: psychometric cards with the Q-matrix, G-DINA mastery, Half-Life Regression and the Wright map](docs/screenshots/dashboards-3.png) |
| **Simulate.** The arena with the fly-eye inset, a scenario panel on the right, an Experiment dropdown in the header, a dockable dashboard panel on the left that switches to the running experiment's dashboard (1 Kinematic, 2 Curriculum, 3 Psychometric, 4 Connectomic, 5 Teacher, 6 Admin, 7 Classroom, 8 Phonics, 9 Reading, 10 Writing, 11 VR, 12 AR, 13 Scrabble, 14 Paper book, 15 Geography; a green dot marks it; pick another with the buttons at its top, or hide it; its header names the dashboard and offers Notes for the explanatory text, Collapse all, and Full view, and each card folds by clicking its title), and a bottom strip of six live charts. The right panel and the strip also change with the experiment; see the table below. | **Dashboards.** The four dashboards of the EDLS psychometric specification and one for each later experiment, fed by telemetry from the running simulation. |
| ![The Dashboards view on a phone: adhesion and contrast cards stacked](docs/screenshots/phone-dashboards.png) | ![The About view: research library with report thumbnails, page images and download buttons](docs/screenshots/about-library.png) |
| **Phone layout.** Single-column cards, header controls in a strip. | **About.** What the app simulates and what it is trying to learn, the research library with downloadable PDFs and page images, and all 187 sources the reports cite. |

### Reading lab

![The Reading lab: four word tiles, one of them as the fly's eye sees it, and the Kenyon cells it sets off](docs/screenshots/reading-lab.png)

In most of the app the fly does not read. It knows which tile is right and flips a coin weighted by a memory number. The Reading lab (`#lab`) asks whether it can do without that help. Its neural reader gets the pixels of four tiles, seen through a model of the compound eye, the meaning to look for, and a reward for the tile it picks. A tile passes through 750 ommatidia during six small head movements, then change-detecting ON and OFF channels, then 2,000 Kenyon cells of which the strongest 5% stay active, then one output neuron per meaning. Learning is the project's own rule, Δw = η(R − V), on the synapses of the active cells.

You can teach a fly in the page, move the phone away, still its head, give it a real fly's wiring from eye to memory, take out its dopamine, and type your own word to fool it. In Walking, Flying and Touch, the **Learner** button hands the fly on the phone the same reader; the memory rule stays the default.

The controlled experiments behind the page (53 conditions, 20 simulated flies each, guessing 25%) found:

- **It learns, up close.** 99% right at 5 mm after 1,200 answers, 86% at 12 mm, close to guessing at 40 mm.
- **A still head reads nothing** when the eye signals only change: 25% at 12 mm against 86% with head movements of 2.25°. That follows from the assumption; with an eye that holds its image, moving and still flies score the same. Movement did not give sight finer than the facet spacing, which the requirement document expects.
- **The mushroom body layer did not help.** 86% with it and 92% with the eye wired straight to the output, on this small task. With four times the practice the gap shrinks to about 2 points.
- **A real fly's wiring can read, but no better than random wiring.** With the path from the eye to its 172 visual memory cells traced in the MaleCNS connectome, it reads 99% at 5 mm and 85% at 12 mm. As many cells wired at random read 90%.
- **It knows shapes, not letters.** Taught in one font, it scores 29% in a monospaced one and 39% in capitals. A blank bar as long as the word scores 46%. Part of that is width: a serif font goes from 72% to 90% when its words are made as wide as the trained ones.

![Eight maps of what a real fly's visual memory cells look at, and bars of how well each wiring reads at 12 mm](docs/screenshots/real-wiring.png)

Everything is simulated; no animal was tested. Methods, full tables and limits are in [`reader/README.md`](reader/README.md).

### Physics body

![Walking with Body set to physics: three feet down, three up, and tarsal adhesion at 30 µN](docs/screenshots/physics-body.png)

In Walking, the Body button swaps the posed fly for the published [flybody](https://github.com/TuragaLab/flybody) model of a fruit fly, stepped by MuJoCo in a worker at 2,500 Hz. It walks at 11 mm/s (at true size) on a tripod gait written by hand, turns on the spot, stops at the tile, and presses it with a front foot; the answer counts when that foot touches the glass. Its sticky feet hold it to a wall or a ceiling; without them it falls. It cannot climb yet.

At the 800 Hz the requirement document asks for, the contacts blow up and throw it into the air; from 2,000 Hz up it walks. One simulated second takes 0.53 s of one core on a 2.1 GHz server, or 0.92 s with the connectome gait below; no laptop has been tried. Tables and limits are in [`body/README.md`](body/README.md).

The Gait button then hands the legs to a controller wired like a real fly's nerve cord: the leg circuit of the MaleCNS v1.0 connectome, 18,064 neurons joined by 437,637 connections. The wiring is the fly's and never changes. How easily each neuron fires, and how senses and muscles attach, was trained by copying the hand-written gait, so the steps are the gait's; the network makes them from its own senses, with no clock. By itself it walks at 10.2 mm/s (the hand-written gait: 10.9), stayed up in 12 of 12 test walks and gave 100 right answers out of 100 in one unbroken session. A control with the same neurons wired at random does as well after the same training, so the walk comes from the training and not from the fly's particular wiring. Dashboard 2 can silence groups of its neurons, as fly labs do with light. The method, the tables and the limits are in [`body/cord.md`](body/cord.md).

![Walking with Gait set to connectome: the brain panel shows the leg circuit's neurons in the nerve cord, amber where they fire](docs/screenshots/connectome-walk.png)

**One trained layer steers the walk, on either body.** It reads how much of the chosen word each of the fly eye's 750 ommatidia sees, and sets the stride, the turn and the press. It learned by reward alone, and Dashboard 1 draws what each ommatidium does. Which word to choose still comes from the learner. See [`body/steering.md`](body/steering.md).

### Controls

The **Experiment** dropdown in the header lists all twenty experiments in a vertical, scrollable menu (arrow keys, Home, End and Escape work). Camera views: **Follow** (third person), the experiment's device or scene view, and **On its back**, which rides just above the fly's or butterfly's thorax, looking forward over its head and eyes at what it is doing; in the classroom it rides on the followed fly. The **Hide fly-eye view** pill hides the compound-eye inset and is remembered. In butterfly mode a species picker beside the logos dresses every butterfly in every scene: Blue Morpho with the six Gainesville species mixed in the classroom (the default), or any one of Blue Morpho, Zebra Longwing, Gulf Fritillary, Monarch, Eastern Tiger Swallowtail, Cloudless Sulphur and Common Buckeye everywhere.

Rendering: the camera sees 6,000 units with fog from 700, the zoom-out limit is 1,400, and the near clipping plane follows the viewing distance so depth precision is not wasted; every screen, page, card and label drawn on a surface is pulled forward with a polygon offset, which removes the flicker where screens met their bodies. The fly's steps lift fast and set down softly, it rolls a little with the tripod gait, banks into turns in flight, draws its legs in on take-off, its antennae twitch and its abdomen breathes, and its beating wings blur. Its wings are shaped and sized like a *Drosophila* wing: as long as the body, hinged on the thorax, folded over the abdomen at rest and reaching just past its tip, clear with the costa, veins L2 to L5 and the two crossveins, and a faint iridescence; the body is slimmer to match.

![A fruit fly from above: wings folded over the abdomen, clear with visible veins](docs/screenshots/fly-wings.png)

| | |
| --- | --- |
| ![On its back: the view just above the fly's thorax, its head and red eyes in front, the phone tiles ahead](docs/screenshots/pov-on-its-back.png) | ![Butterfly mode with Monarch chosen: every classroom butterfly is a Monarch](docs/screenshots/butterfly-monarch-class.png) |
| **On its back.** Head and eyes in front, the task ahead. | **One species everywhere.** Monarch chosen from the picker. |

### Butterfly mode

The two logos at the left of the header switch the insect. The fruit fly is the default. In butterfly mode every fly in every experiment gets butterfly wings and a bigger body: the student and the VR teacher become Blue Morphos at 1.8 times the fly's size, iridescent blue on top with a black margin and white spots, brown with eyespots underneath. The 24 classroom flies, at 1.3 times, become six species common around Gainesville, Florida, four of each and mixed across the tables: Zebra Longwing (*Heliconius charithonia*, Florida's state butterfly), Gulf Fritillary (*Dione vanillae*), Monarch (*Danaus plexippus*), Eastern Tiger Swallowtail (*Papilio glaucus*), Cloudless Sulphur (*Phoebis sennae*) and Common Buckeye (*Junonia coenia*), each with its own wing shape and upper and under side patterns; the classroom card names the followed butterfly's species. The legs, brain and behaviour stay the same, but the wings change how it moves. At rest it holds them closed over its back, showing the brown undersides, and now and then opens them to bask. It flies with slow, deep strokes, about four a second instead of a fly's two hundred, bobbing up with each downstroke and weaving from side to side. In Phonics it sings by holding one blue wing open, and in the classroom its rejection flicks and threat displays open and close the big wings. The choice is remembered in the browser.

| | |
| --- | --- |
| ![Butterfly mode: a Blue Morpho flying over the phone in Experiment 2](docs/screenshots/butterfly-flying.png) | ![Butterfly mode: 24 butterflies of six Gainesville species at the classroom tables](docs/screenshots/butterfly-classroom.png) |
| **Flying.** Slow, deep wingbeats and a bobbing path. | **The classroom.** Six Gainesville species, wings closed at rest, opened to bask. |

![Butterfly mode: one classroom table with four species](docs/screenshots/butterfly-species.png)

#### Caterpillar companion

In butterfly mode a third header button adds a caterpillar to six scenes: walking (on the table beside the phone), reading (on the tablet stand), Scrabble (beside the board), geography (on the desk by the trivia card), the retro computer (on the desk beside the keyboard) and the paper book. In Experiment 16 it is always there, typing on the children's calculator, and in Experiments 18 and 19 it sits by the arcade's A button and fires. It is the larva of the butterfly on display, coloured after the real caterpillar: the Blue Morpho's red-brown with lime-green saddles and hair tufts, the Zebra Longwing's white with black spots and spines, the Gulf Fritillary's orange with dark stripes and spines, the Monarch's black, white and yellow bands with filaments, the Eastern Tiger Swallowtail's green with false eyespots behind a swollen thorax, and the Cloudless Sulphur's yellow-green with a yellow side stripe and blue dots. It crawls with a peristaltic wave from tail to head and rears its front segments to read whenever it stops, keeping clear of the insect.

In the paper book it follows the line being read along the right-hand page. When the butterfly turns the page it clings to the leaf for the whole lift and fall, lands on the new left-hand page, and crawls back over the gutter to the next page of text. The choice is remembered.

| ![The Eastern Tiger Swallowtail caterpillar rearing up to read a line of the paper book](docs/screenshots/caterpillar-book-reading.png) | ![After the page turn: the caterpillar on the picture page, crawling back toward the text](docs/screenshots/caterpillar-book-after-turn.png) |
|---|---|
| **Reading along.** Tiger swallowtail larva, front segments raised. | **After the turn.** It rode the page over and crawls back to the text. |

### Panels by experiment

The left panel docks the most related dashboard. The right panel and the bottom strip show what matters for the scenario in front of you, so the three together cover different ground instead of repeating the same numbers.

| Experiment | Right panel | Bottom strip |
| --- | --- | --- |
| 1 · Walking | Gait card (which of the six feet are down, walking speed, presses), brain, word-part memory | Adhesion, gaze contrast, eye to glass, dopamine, Δw per answer, path divergence |
| 2 · Flying | Flight card (height, airspeed, wings, landing error), brain, memory | Height above glass, airspeed, wings beating, landing error, path divergence, dopamine |
| 3 · Touch | Live copy of the fly-sized phone screen, touch card (scroll, forelegs, taps), brain, memory | Scroll position, gaze contrast, eye to glass, tap offset, Δw per answer, dopamine |
| 4 · Spelling | Live laptop screen, spelling card (letters so far, next part, key accuracy), brain, memory | Letters typed, keys right and wrong, flight speed, height above keys, Δw per letter, dopamine |
| 5 · Teacher | Live gradebook screen, grading queue, the teacher's next actions, cursor and foreleg state; no brain | Cursor path, clicks and misclicks, movement time, grading error, keystrokes, students graded |
| 6 · District admin | Live proctoring screen, open flags, FlyAI's latest recommendation, next actions; no brain | Mean attention, open flags, detections, flag precision, check-ins, response time |
| 20 · Caterpillar maze | Live map of the maze (hedges, leaves and the eight heads), maze card (the leader, the top four and what each is doing, leaves on the board, the latest bite), brain, the eight caterpillars' right-leaf shares | Leaves on the board, words built by each, right leaves by each, dopamine |
| 19 · Videogame | Live copy of the TV screen, game card (word to build, what it is going for, the part needed now, D-pad up, down or released, the caterpillar on A and the beam charge, score, lives and stage, last capsule), brain, word-part memory | Ship height, D-pad presses with what the shots hit, capsules right, dopamine |
| 18 · Arcade | Live copy of the arcade screen, arcade card (word to build, the bug or capsule it is going for, the part needed now, joystick, the caterpillar on A, score and lives, last capsule), brain, word-part memory | Ship position, what the shots hit, capsules right, dopamine |
| 17 · Retro computer | Live copy of the 1-bit screen, typing card (meaning to build, part being typed and its next key, the input line, slots filled, score and lives, last part), brain, word-part memory | Height above the keyboard, letters per minute, parts hit, dopamine |
| 16 · Mathematics | Live copy of the graphing calculator screen (Y= editor, ZOOM and CALC menus, the graph and the result), mathematics card (problem, next key and whether the abdomen tip or a hind leg presses it, keys pressed, last answer, the caterpillar's problem and display), brain, problem-type memory for both learners | Height above the calculator, keys by abdomen and by leg, algebra right, caterpillar right, dopamine |
| 15 · Geography | Live world map with the lit countries, geography card (question, country heading for, globe spin, last answer and distance off, round), brain, country memory | Height above the desk, globe spin, countries right, distance off, country memory, dopamine |
| 14 · Paper book | Live copy of the open spread, reading card (spread, word now, voice, page state while turning, last page's rate and accuracy, last page turn), brain, vocabulary memory | Reading voice, words per minute, height above the page, seconds to lift a page, reading accuracy, dopamine |
| 13 · Scrabble | Live scoreboard (board, both racks, scores, wins), Scrabble card (game, score, turn, word being played, last word, bag, words known), brain, words known by each player | Score over the game, points per word, tiles in the bag, words known by each player, fly walking speed, dopamine |
| 12 · AR | Mixed-reality card (word, next slot, block held, rotation to go, walking around a block, last block), brain, word part memory | Walking speed, holding a block, block rotation error, blocks right, word part memory, dopamine |
| 11 · VR | Live student headset view with the teacher's view as an inset, headset card (what is on the board, where the student looks, ball speed and distance, turns, pencil, last answer), brain, word part memory | Ball speed, where the student looks, pencil on the paper, answers right, word part memory, dopamine |
| 10 · Writing | Live copy of the writing app with the ink, writing card (question, progress, abdomen tip, pitch, motor skill, last answer), brain, Greek root memory | Abdomen tip on the glass, letters per minute, legibility, root memory, answers right, dopamine |
| 9 · Reading | Live copy of the storybook page, reading card (word now, voice, last page's rate and accuracy, hover height), brain, vocabulary memory | Reading voice, words per minute, reading accuracy, vocabulary memory, Stop & Think, dopamine |
| 8 · Phonics | Live copy of the phonics app, wing-song card (sound being sung, song mode, carrier pitch, wing), brain, letter-sound memory | Wing song amplitude, sounds right per attempt, letter-sound memory, Δw per sound, antennal hearing, dopamine |
| 7 · Classroom | Clickable seating chart of all 24 flies, a card for the followed fly, its brain, tablemates | On task, courting now, finished, mean mastery, male courtship drive, followed fly's attention |

### The dashboards

Everything is computed from the live session, except the calibrated Wright map. Where a quantity stands in for a sensor or model the app does not yet have, the card says so.

1. **Kinematic and sensorimotor.** Tarsal adhesion (a stand-in of about 12 µN for each pad in contact; on the [physics body](#physics-body), 9.85 µN for each foot that touches while the gait has its grip switched on), ommatidial contrast sampled from the real screen texture where the head camera's axis meets the glass, joint torque (a proxy from foot speeds; in nN·m from the simulated motors on the physics body), the microsaccadic gaze path drawn on a miniature screen, and viewing distance against the 1 to 10 mm acuity band with an acuity heatmap of where the fly looked while inside it. In Walking it also shows the learned steering: what each ommatidium sees of the chosen word, and how it changes the stride, the turn and the press.
2. **Connectomic and neurophysiological.** Live afferent, intrinsic and efferent activity as a directed graph coloured by neurotransmitter class; the PAM rule Δw = η(R − V) per answer, which is now the rule the fly's memory actually uses, with every synapse it changed drawn while the neural reader is the learner; short-term versus long-term memory traces; a region-to-region connectivity matrix of 122.5 million real synapses, counted from MaleCNS v1.0 by `tools/region-matrix.py` (the FlyWire FAFB view shows the same counts without the nerve cord, which that dataset lacks); a table of which region groups each experiment drives, from the session's mean activity; the walking controller's leg-by-leg firing, with a menu that silences groups of its neurons; and a motivation trace of dopamine against every right and wrong answer.
3. **Psychometric and cognitive diagnosis.** The Q-matrix from the specification, G-DINA attribute posteriors from session proxies, Half-Life Regression forgetting curves per word part with a configurable P(fail) alert, memory curves for every word part over the session, and a Wright map with the fly's ability θ and its standard error against task difficulties, plus an S-X² misfit flag at 1.5. Those cards follow one fly, so they are stand-ins and say so. In the specification's Q-matrix every task needs both α1 and α4, so no pattern of answers could tell those two apart, whatever the model. The **calibrated Wright map** below them ([picture](docs/screenshots/dashboards-3-calibrated.png)) is a real estimate: 600 simulated readers from the Reading lab sat the same 30 questions, and the browser estimates every question's difficulty and every fly's ability, with standard errors, by marginal maximum likelihood. It compares the plain Rasch model with one that allows for guessing among four choices and flags questions whose S-X² is 1.5 or more per degree of freedom.
4. **Curriculum adaptation.** Two small [trained models](tutor/README.md) in Walking, Flying and Touch. A Decision Transformer picks the level of every word, 1 to 6, from the fly's earlier answers. For the fly that reads with its own eye the level is the print size on the phone, from 44 px to 12. The memory rule cannot see print, so there a higher level brings wrong tiles that are closer to the right one, as before. Tested on 160 new simulated flies, the teacher does as well as the best simple rule we found. The version trained to raise dopamine shows the largest print for every word and leaves its flies 8 points worse at reading. An mLSTM with the specification's stabilised update reads every first try and says beforehand how likely it is to be right (C_t heat grid, m_t and n_t traces). When the fly's path strays more than 10 units from the straight line to the right tile, the level drops to 1 for the rest of the word.

### Telemetry

Every right or wrong answer becomes an xAPI statement (IEEE 9274.1.1): the student's, the 24 classroom flies' and the maze's caterpillars'. So does every foot that lands on the phone in Walking, Flying and Touch. Statements name the insect, the question, the skill it practises, the answer expected and the one given, the reward R, its expectation V and the change in memory, and say that the learner is simulated. Durations count simulated seconds, so a pause adds nothing. They stay in the browser. **Save statements** on the Session card writes the latest 20,000 (the oldest foot contacts go first when it is full, so answers are kept) to a file, one per line, which is also the form a Learning Record Store takes in; none is connected. The **Stored answers** card on the Psychometric dashboard opens such a file and measures it: difficulties, misfit flags and reviews due. It refuses records that are not marked as simulated. The unit tests check the statements against a published xAPI validator.

Measured at normal speed, over three simulated minutes each:

| Experiment | Answers a minute | Foot contacts a minute | KB a minute |
| --- | --- | --- | --- |
| Walking | 15 | 721 | 770 |
| Classroom | 274 | 0 | 361 |
| Flying | 9.3 | 56 | 70 |
| Touch | 17 | 37 | 61 |
| Spelling | 38 | 0 | 51 |
| Phonics | 33 | 0 | 44 |
| Caterpillar maze | 28 | 0 | 38 |
| Reading, Writing, VR, AR, Geography, Mathematics, Retro computer, Arcade, Videogame | 1.7 to 11 | none | 14 or less |

Walking makes the most because every step is a contact: a school day of it would be hundreds of megabytes, so a store would want contacts summarised or sampled.

Teacher and District admin do not answer word-part questions. Scrabble and Paper book keep their scores on their own dashboards.

`tools/analyze-statements.mjs` reads a saved file and lists what is due for review: it fits a half-life to each learner's repeated answers and flags parts whose chance of being forgotten has passed 50%. With at least 100 learners who answered the same questions it also calibrates them and flags misfits.

## Experiment 1 in detail

| | |
| --- | --- |
| ![Whole-phone camera: the lesson screen with three slots and four tiles, the fly walking on to the re- tile](docs/screenshots/whole-phone.png) | ![The fly after a wrong tap: it pressed pre- and the tile's edge turns red](docs/screenshots/tap.png) |
| **Whole phone.** The lesson screen is a canvas texture: progress, the meaning to build, three slots, four tiles, a feedback line. Tile pixel rectangles map to world coordinates the fly walks to. | **A wrong tap.** The tile flashes red, the lateral horn and descending neurons fire, the fly flinches, dopamine drops and that word part's memory weakens slightly. |
| ![The fly after a correct tap: the edge of the re- tile turns green, its wings buzz and dopamine jumps to 0.77](docs/screenshots/reward.png) | ![The brain panel: point cloud, dopamine meter, region activity bars and word-part memory](docs/screenshots/brain-panel.png) |
| **A correct tap.** `re-` fills the prefix slot, the mushroom bodies and taste centres fire, dopamine rises, the wings buzz, the proboscis extends, and the memory of `re-` strengthens. | **The brain panel.** About 57,000 points shaped after the FlyWire and MaleCNS neuropils: the lamina, medulla, lobula and lobula plate of each optic lobe, mushroom bodies with calyx, peduncle and α and β/γ lobes, the fan-shaped body, ellipsoid body and protocerebral bridge, antennal lobes built from glomeruli, and paired leg neuropils in the nerve cord. Each neuropil has its own resting hue and turns amber as it fires. Every point behaves as a neuron: region activity sets how often it spikes, and each spike shows as a calcium-imaging flash with a fast rise and slow decay. Circuits with known dynamics follow the research: a heading bump circles the ellipsoid body and the protocerebral bridge as the fly turns (Seelig and Jayaraman 2015), optic-flow waves cross the optic lobes while it moves and the lobula plates answer turns, Kenyon cells fire sparsely, a reward sweeps dopamine along the mushroom-body lobe compartments and a punishment lights the α-lobe tip, each reward brings a new odour that lights its own few antennal-lobe glomeruli, and each leg neuropil hemisegment fires with its own leg's swing. **Name the parts** numbers 16 neuropils, as on the poster. Fibre tracts carry travelling pulses; below are a dopamine meter, per-region activity and per-morpheme memory. With the connectome gait on, the panel adds the controller's own 18,064 neurons at their real cell bodies, lit by how fast each one fires, and the neck and nerve cord bars show the share of them firing; everything else in the panel stays illustrative. Drag to turn it. |

The round inset at the bottom right is the **fly-eye view**: a camera mounted on the fly's head, rendered through a hexagonal ommatidia mosaic (about 750 cells, matching the 4.5° inter-ommatidial angle in the TRD). Letters blur into luminance blocks, which is why the fly has to sweep its head to resolve them.

### Controls

- Experiment: 1 Walking, 2 Flying, 3 Touch.
- Show paths / Show landing heatmap: toggles above the arena, kept per experiment.
- Speed 1×, 2×, 4×.
- Camera: follow the fly, or view the whole phone. Drag to orbit, scroll to zoom.
- Pause / Play.
- Reset memory: clears the Kenyon cell to MBON weights and restarts the curriculum.


## The experiments

Switch with the control at the top left of the header. All three share the same curriculum, memory, brain model and fly; what changes is how the fly reaches the screen and what the phone is.

| | |
| --- | --- |
| ![Experiment 2: the fly hovering above the phone with a green flight path traced behind it](docs/screenshots/exp2-hover.png) | ![Experiment 2 from the phone camera: green and red flight paths converging from the hover point onto tiles, with amber landing heat under the tiles](docs/screenshots/exp2-paths-heatmap.png) |
| **Experiment 2 · Flying, in the air.** The fly takes off, climbs to a hover point above the meaning and slots, and reads with a head sweep. Wings buzz, legs tuck, the body pitches with the dive. | **Paths and landing heatmap.** Each flight is traced from take-off to landing, green for a correct landing and red for a wrong one. Landings also accumulate as amber heat on the screen, so the distribution of where the fly puts down builds up over trials. Both are toggles above the arena. |
| ![Experiment 3: the fly at the bottom edge of a fly-sized phone, forelegs on the glass, answers visible as a scrolled list](docs/screenshots/exp3-swipe.png) | ![Experiment 3: the fly reaching over the phone edge to press a tile](docs/screenshots/exp3-touch.png) |
| **Experiment 3 · Touch, swiping.** The phone is scaled to the fly (about 1.6 body lengths long). The fly stands at the bottom edge with its forelegs on the glass, the way a person holds a phone. The answers are a single column below the fold, so it reads the meaning at the top, then swipes up with a foreleg to scroll them into reach. | **Tapping.** Once the chosen tile sits under its reach it presses with the nearer foreleg. The scroll position is part of the coordinate mapping, so the tap lands on the tile where it is currently drawn. |

| Experiment | Phone | Reading | Answering | Records |
| --- | --- | --- | --- | --- |
| 1 · Walking | Table-sized, lying flat | Head sweep from where it stands | Walks to the tile, presses with a foreleg | Walking paths, press heatmap |
| 2 · Flying | Table-sized, lying flat | Climbs to a hover point over the prompt | Dives and lands on the tile; landing is the answer | Flight paths, landing heatmap |
| 3 · Touch | Fly-sized, held at the bottom edge | Reads at scroll 0 | Swipes the list, then taps | Press heatmap in content coordinates |
| 4 · Spelling | Real-size laptop with a spelling activity | Hovers in front of the screen | Flies key to key and presses each letter with its body | Letter answers into the same trials, memory and dashboards |
| 5 · Teacher | Fly-sized laptop with a gradebook, trackpad only, no touch | Reads from the trackpad | Steers the cursor with one foreleg on the pad, presses the pad to click, steps over to tap keys | Clicks, misclicks, keystrokes, Fitts' law, cursor heatmap, grading error |
| 6 · District admin | Fly-sized laptop with nine webcam sessions, a vision overlay and FlyAI | Watches the grid | Steers to a flagged tile, opens it, clicks the check-in button | Flags scored against seeded cheating, precision, response time, attention, detections |
| 20 · Caterpillar maze | A garden hedge maze with eight caterpillars racing for leaves labelled with word parts | Watches from the scoreboard, turning its head to the latest word or the leader | Nothing to press: it is the audience; each caterpillar chooses, routes and eats on its own | Words built and right leaves for each caterpillar, the race, part memory, a crawl heatmap |
| 19 · Videogame | A 16-bit console and a CRT TV running the side-scrolling home version of Root Blaster, with a gamepad on the rug | Watches the TV out of the side of its eyes | Rocks the D-pad up and down with its forelegs to bring the ship level with the bug it wants, then the capsule; the caterpillar presses A and holds it to charge the beam | Words built, capsules right, D-pad presses, beams, bosses, ship-height trace |
| 18 · Arcade | An upright 80s arcade cabinet with a joystick and A and B buttons, running a 2D pixel shooter | Watches the screen while it plays | Works the joystick with both forelegs to steer the ship under the bug carrying the part it wants, then under the falling capsule; the caterpillar presses A to fire | Words built, capsules right, shots, hits, joystick trace |
| 17 · Retro computer | A 1984 beige all-in-one styled after the original Macintosh, with keyboard and mouse, running a 1-bit typing game | Hovers in front of the screen | Flies to the keyboard, taps each letter of a word part with a foreleg, presses Return to fire at the falling part | Words built, parts hit, letters per minute, shared word-part memory |
| 16 · Mathematics | A graphing calculator styled after the TI-84 and a children's calculator on a desk, each with a problem card | Hovers over the college algebra card | Flies key to key: digits and operators with the tip of its abdomen, nose-up; Y=, CLEAR, ↓, ZOOM, 2nd and TRACE with a hind leg. Graphs the functions and reads the zero, vertex or intersection from CALC | Algebra right per type, keys by abdomen and leg, the caterpillar's 4th grade answers |
| 15 · Geography | A globe with real country outlines on a school desk, and a trivia card | Walks to the card and reads the question | Flies to the globe, sweeps it round with a foreleg, flies to a country and taps it; it lights green or red | Countries right, distance off in km, country memory, rounds of ten |
| 14 · Paper book | A hardback picture book lying open on the table | Flies from word to word above the text, buzzing each word aloud | Grips the page corner with both forelegs, lifts the page with its wings until it falls over | Words per minute and accuracy per page, miscues, seconds to lift each page, vocabulary memory |
| 13 · Scrabble | A 15 by 15 Scrabble board with racks, against a Blue Morpho | Looks over the board and its rack | Walks each tile from its rack to its square and sets it down with a foreleg; the butterfly flies its tiles in | Points per word, wins, words known and learned from the opponent |
| 12 · AR | No screen: a glass AR headset overlays a word frame and holographic blocks on the table | Reads the floating word frame | Walks around the blocks, pinches one with a foreleg, carries it to the frame, rotates it and snaps it into a slot | Blocks right, words built, distance walked, time spent walking around blocks, rotation per block, word part memory |
| 11 · VR | No screen to touch: a VR headset on a ball treadmill, cabled to a laptop that mirrors it; a teacher fly on a second rig teaches the class | Watches the teacher chalk word parts on the board in a virtual third grade class | Looks down at its booklet and writes the answer in pencil; its right foreleg traces the strokes while it walks on an air-supported ball | Answers right, distance walked, turns, where the student looked, word part memory |
| 10 · Writing | Table-sized phone running a cursive writing app | Hovers over the Greek root question | Flies nose-up and writes the answer in cursive with its abdomen tip, then taps Submit | Answers right, legibility, letters per minute, root memory |
| 9 · Reading | Tablet on a stand running an illustrated storybook app | Flies from word to word in front of the page and reads each one aloud as it lights up | Flies up to tap Next, answers Stop & Think questions, taps the next story in the library | Words per minute and accuracy per page, miscues, vocabulary memory, questions right |
| 8 · Phonics | Table-sized phone running a phonics app with a mic | Reads the word, listens to the app say it | Stands on the mic facing the word, holds it down with a foreleg, and sings each sound with one wing | Sounds right per attempt, letter-sound memory, confusion matrix, spectrogram |
| 7 · Classroom | 24 fly-sized tablets on six round tables | Head sweeps over its own tablet, glances at a neighbour's | Taps one of four tiles with a foreleg, twelve items each, between courtship, rejection, rivalry and grooming | Time budget by sex, courtship network, rejections, male courtship drive, lesson completion time in and out of season |

### Spelling

Experiment 4 is a fourth literacy activity. The real-size laptop shows the meaning to spell and the three word-part hints with their glosses, then a row of letter boxes underlined by part. The fly hovers in front of the screen to read, then flies to the key for the next letter and presses it with its whole body. The chance of the right key grows with the memory of the word part the letter belongs to; a wrong choice lands on a neighbouring key, flashes red, and counts as a wrong answer. Each letter is a trial like a tile press, so it feeds the same memory rule, dashboards, and the teacher's roster, where the speller is Fly D.

### Teacher

Experiment 5 turns the study on itself. A teacher fly sits at a fly-sized laptop (smaller than the phone in Experiment 3) running a small learning-management gradebook whose students are Fly A, B, C and D: the walking, flying, touch and spelling flies from Experiments 1 to 4. Their rows are this session's real trials (answers, accuracy, words built, word-part memory), so what the teacher reads is the ongoing study. For each student the teacher reads the gradebook, opens the row, reads the detail page, clicks the grade field, types a grade equal to what it believes the student's accuracy is (it misreads digits less as it practises), presses Enter and clicks Submit; a student with no submission yet is marked Incomplete. When all four are graded a new grading period opens.

The screen is never touched and there is no mouse. The teacher parks at the back of the trackpad and steers the cursor with one foreleg inside a reach window that maps onto the whole screen, so the entire trackpad is covered by moving one leg; a press of the pad is a click, and the movement time of each steer follows the target's index of difficulty. It leaves the pad only to step over to a key, tap it, and walk back.

| | |
| --- | --- |
| ![Experiment 4: a real-size laptop showing the gradebook, the teacher fly on the trackpad](docs/screenshots/exp4-laptop.png) | ![Experiment 5: a fly-sized laptop and mouse, the teacher fly pressing the mouse](docs/screenshots/exp5-laptop.png) |
| **Experiment 4.** Real-size laptop; the speller on a key with the hints and letter boxes on screen. | **Experiment 5.** Fly-sized laptop; the teacher parked at the back of the trackpad, steering with a foreleg. |

![Dashboard 5: grading session counters, Fitts law scatter, cursor heatmap, class roster and time by activity](docs/screenshots/dashboards-5.png)

Dashboard 5, Teacher navigation, measures how it navigates: clicks and misclicks (a miss replans), keystrokes, cursor path length, distance flown and walked, time per student, grading error against the student's real accuracy, a Fitts' law scatter of index of difficulty against movement time with a fitted line, a click heatmap over a miniature of the gradebook, the live class roster, and time split between reading, steering, typing and flying.

### District admin

Experiment 6 puts an admin fly at the same fly-sized laptop, trackpad only, in front of a proctoring screen: a 3 × 3 grid of webcam sessions, three each of walking, flying and touch students, each a lightweight simulation with its own phone, answers and behaviour. Three of the nine are seeded each session with a cheating behaviour: looking away from the task, a helper fly in frame, a second device, or answering while off camera. Honest students still glance away now and then.

A computer-vision overlay runs on every tile: a bounding box on the fly with a confidence score, boxes on both forelegs labelled hands, and a dashed gaze ray with an eye-contact badge that turns red when the gaze leaves the student's own screen, plus badges for a second fly, a second device or an off-camera fly. FlyAI, a rule-based assistant in a chat panel, reads that evidence and posts flags with the student's attention and accuracy and a recommendation. The admin watches the grid, steers the cursor to a flagged tile, opens it, and clicks the check-in button; a check-in stops the behaviour for a while.

Dashboard 6, District proctoring, scores the flags against the hidden seeding: confirmed flags and false alarms, precision, cheaters caught, response time from flag to check-in, attention per student (with the seeded names marked in red, which the admin never sees), detection counts over time, and the FlyAI log.

| | |
| --- | --- |
| ![Experiment 6 screen: the 3 by 3 webcam grid with vision overlay and the FlyAI panel](docs/screenshots/exp6-screen.png) | ![Dashboard 6: proctoring counters, attention by student, detections, FlyAI log](docs/screenshots/dashboards-6.png) |
| **The proctoring screen.** Boxes on flies and hands, gaze rays, eye-contact badges, a red flag on a suspected tile, FlyAI on the right. | **Dashboard 6.** Flags scored against the seeded truth, attention per student, detections over time. |

### Geography

Experiment 15 is trivia on a globe. The globe stands on a school desk, tilted 23.4° in a brass meridian ring and drawn with real country outlines: Natural Earth at 1:110m, vendored from the world-atlas package as `docs/geo/countries-110m.json` (ISC licence, `docs/geo/LICENSE-world-atlas`) and decoded from TopoJSON in the page. A trivia card on the desk asks one of 49 questions, such as "Machu Picchu sits high in the mountains of which country?".

The fly walks to the card and reads it, flies to the globe and sweeps it round with a foreleg until the region it wants faces it, then flies to the country and taps it. The country lights green if it is right; if it is wrong it lights red, the right country lights green, and the distance between them is measured along the Earth's surface. The chance of choosing the right country is 0.3 + 0.65 × its memory, learned with Δw = η(R − V); a wrong choice is one of the four countries nearest the right one. Questions come in rounds of ten. The Globe camera button frames the globe, and Dashboard 15 keeps countries right, distance off, country memory and every answer.

| | |
| --- | --- |
| ![Experiment 15: the globe on the desk with Poland lit green](docs/screenshots/exp15-geography.png) | ![Experiment 15: close view of the globe](docs/screenshots/exp15-globe.png) |
| **Trivia on the globe.** The card, the globe and the lit country. | **The globe.** Natural Earth outlines, tilted on its axis. |

### Arcade

Experiment 18 stands an upright 80s arcade cabinet on the floor: a classic silhouette (kick panel, control panel lip, screen sloping back, marquee overhang), a lit marquee, a coin door with glowing slots and INSERT COIN, a control panel with a ball-top joystick and A and B buttons, and a portrait CRT tilted back in its bezel. It runs **Root Blaster**, a 2D pixel shooter at 224 × 288 with hard pixels, in the style of the formation-and-dive and centipede-in-the-mushrooms classics, with original sprites and no maker's names. A starfield scrolls behind a swaying formation of bug sprites, each carrying a word part; now and then one peels off and dives at the ship. Below them a centipede winds down through a field of coloured mushrooms, turning a row lower at every wall and mushroom, splitting when hit and leaving a mushroom where a segment dies. The meaning to build and three slots sit under the score.

The game borrows from the side-scrolling shooters too, so there is always something happening:
- **Scenery.** A slowly shifting nebula painted in chunky pixels, three layers of stars, a ringed planet drifting past, and organic walls with glowing eye pods scrolling down both edges.
- **Force pod.** An orange pod rides in front of the ship. Shots leave from it as blue ripples, and it soaks up the bugs' return fire.
- **Wave beam.** Holding A charges the BEAM meter at the bottom. On release a twisting beam cuts through everything in its column. Every fourth shot the insect lines up is a charged one, so the caterpillar holds the button down for a second.
- **Boss.** After every second word a WARNING card brings in the Root Hydra: a ribbed carapace with an eye that opens and closes, waving tentacles and a fan of shots. It takes 30 hits (a beam does 6) and goes down in a chain of explosions, then the STAGE 2 card names the next stage.
- **Effects.** Bugs flap their wings, diving bugs leave trails, explosions throw sparks and a shock ring and shake the screen, and points float up where they were scored. Capsules flash, WORD BUILT is in rainbow letters with fireworks, and faint scanlines sit over everything.

Both cabinet sides carry the game's promotional art, painted to the side's shape: a synthwave sky with a striped sun and neon mountains over a pink perspective grid, a giant centipede coiling down the upper column through pixel bugs while the ship blasts it with twin lasers, and a chrome **ROOT BLASTER** logo with the tagline BLAST THE ROOTS · BUILD THE WORDS. The left side mirrors the scene to fit its silhouette but keeps the lettering readable.

The arcade has its own sound effects, synthesised live in the browser with Web Audio and no sound files: a laser zap for every shot, a crack when a bug is hit and an explosion as it bursts, a pop for each centipede segment, a tick on mushrooms, a falling whistle when a bug dives, a chime for the right part, a buzz for the wrong one, a jingle for WORD BUILT, a long crash when the ship is lost, a blip for each enemy shot, a rising whine while the beam charges, a roar when it fires, a siren for the WARNING and a rolling explosion when the boss goes down. Sound turns on when Experiment 18 opens (the browser may wait for a first click); the Sound button turns it off.

The insect stands on the control panel, reared up with both forelegs on the joystick ball; the stick tilts as it pushes and the insect leans with it. It steers the ship under the bug carrying the part it chose (the choice comes from the word-part memory shared with Experiments 1 to 4), and the caterpillar, sitting by the A button, bonks it with its head to fire, two shots at most on screen. A hit bug drops a capsule with its part; the insect steers under its own capsule to collect it and sidesteps any other. The right part fills the next slot, a wrong one shows WRONG PART, and three slots flash WORD BUILT. The caterpillar also likes to fire at the centipede when it comes overhead. As in Experiment 16 the caterpillar is always here, matching the butterfly on display. Dashboard 18 traces the joystick over the last minute with each catch marked, counts what the shots hit (bugs, segments, mushrooms, beams, shots the pod blocked, bosses beaten), and shows the shared memory and a log.

| | |
| --- | --- |
| ![Experiment 18: the arcade cabinet running Root Blaster, a Blue Morpho on the joystick](docs/screenshots/exp18-arcade.png) | ![Experiment 18: the fruit fly reared up with both forelegs on the joystick ball, the caterpillar at the red A button](docs/screenshots/exp18-panel.png) |
| **The cabinet.** Marquee, side art, the screen tilted back. | **Joystick and A button.** The insect steers; the caterpillar fires. |

![Experiment 18: the cabinet's right side, synthwave promotional art for Root Blaster with a giant centipede, the ship firing twin lasers and the chrome logo](docs/screenshots/exp18-side.png)

![Experiment 18: the Root Blaster screen, a capsule reading play falling toward the ship, the bug formation, the centipede and the mushrooms](docs/screenshots/exp18-screen.png)

![Root Blaster in the cabinet, four moments: the wave beam cutting up a column, the Root Hydra with its health bar, the WARNING card, and WORD BUILT](docs/screenshots/exp18-game.png)

### Caterpillar maze

Experiment 20 is more of a game. A garden hedge maze sits on the table, laid out like the grid-maze classics: hedge pillars on a regular grid, some extra hedges, and soil corridors that always connect. The hedges are leafy, with flowers on some of them. Eight caterpillars race through it, one larva of each species: Blue Morpho, Zebra Longwing, Gulf Fritillary, Monarch, Eastern Tiger Swallowtail, Cloudless Sulphur, Common Buckeye and Black Swallowtail. The Buckeye larva is new here and now also dresses the Buckeye's companion caterpillar in other scenes, which before borrowed the Morpho's colours.

Leaves lie in the corridors, each with a word part written large in a white label. Each caterpillar has a meaning to build and must eat its parts in word order: the prefix, then the root, then the suffix. A name tag over each one shows its progress (`un- · ? · ?`).
- **Choosing a leaf.** It goes for the nearest right leaf with a chance of 0.45 + 0.5 × its memory of that part, and otherwise for a nearby decoy.
- **Getting there.** A shortest-path search takes it round the hedges, steering clear of corridors other bodies lie in when there is another way. Its body follows the head's own trail, so it bends round corners.
- **Traffic.** It pauses at a head-on jam. When two meet, the one arriving arches its body over the other.
- **Eating.** It rears up to munch for a moment. The leaf shrinks with each bite, and a green +1 or a red ✗ floats up.
- **Learning.** Each caterpillar has its own word-part memory, updated with Δw = η(R − V), so the eight learn at their own pace.
- **Finishing a word.** It rears up in celebration and the word floats over it, then it gets a new meaning.
- **Restocking.** The board keeps every caterpillar's next part on it, plus decoys. Decoys are often parts another caterpillar needs, so the caterpillars compete for leaves.

The fly watches from the top rail of the ROOT MAZE scoreboard at the far side and turns its head toward the latest word or the leader. The board ranks the eight live by words built. Camera views are Follow, Top view and On its back. The side panel shows a live map of the maze and a card with the top four. Dashboard 20 has:
- a leaderboard;
- the race (words built over time, eight lines);
- the share of right leaves and the average part memory for each caterpillar;
- a heatmap of the cells they crawl through;
- a log.

There is a munching sound on each bite.

| | |
| --- | --- |
| ![Experiment 20: the hedge maze with eight caterpillars, leaves labelled with word parts and the ROOT MAZE scoreboard](docs/screenshots/exp20-maze.png) | ![Experiment 20: caterpillars close up in the corridors, name tags showing their progress, leaves reading lock and view](docs/screenshots/exp20-close.png) |
| **The maze.** Eight racers and the scoreboard. | **Close up.** Name tags show each word so far. |

![Experiment 20: the top view of the maze, every leaf label readable](docs/screenshots/exp20-top.png)

### Videogame

Experiment 19 is Root Blaster's home version. A grey 16-bit console, styled after the early-90s machines, sits on a 90s rug with purple sliders, a red power light and the Root Blaster cartridge in its slot. A cord runs to the gamepad: two round lobes, a D-pad on the left, four coloured face buttons in a diamond on the right, Start and Select, and shoulder buttons. Behind them a wood TV stand holds a CRT TV with rabbit ears, a curved glass tube, knobs and a speaker grille. The names on screen and on the hardware are made up.

The home version is the cabinet's game turned on its side, so it scrolls sideways at 256 × 224: the ship flies right through the organic walls, now a floor and ceiling, with its force pod in front. The bugs swing in from the right in formation and dive across. The centipede winds through the spores, and the Root Hydra comes from the right. Score, stage and the three slots run across the top; ships, the BEAM meter and HOLD A run along the bottom.

The fly stands on the pad facing the D-pad, with one foreleg on the up arm and one on the down arm. It rocks the D-pad toward the arm it presses and leans onto that leg, and watches the TV out of the side of its eyes. The D-pad is digital, so the ship moves at one speed or not at all. The fly holds up or down until the ship is level with its goal (the bug it chose from the shared word-part memory, then the capsule) and lets go. The caterpillar lies across the face buttons with its head on red A: a bonk fires, and holding its head down charges the beam. It has the same sounds as the arcade. Dashboard 19 has the same cards as Dashboard 18, but its chart traces the ship's height on the screen, with a tick for each D-pad press.

| | |
| --- | --- |
| ![Experiment 19: a CRT TV running the side-scrolling home version of Root Blaster, the console with its cartridge, the gamepad on a 90s rug](docs/screenshots/exp19-videogame.png) | ![Experiment 19: the fruit fly with its forelegs on the D-pad and the caterpillar with its head on the red A button](docs/screenshots/exp19-pad.png) |
| **The living room.** TV, console and cartridge, the pad on the rug. | **The gamepad.** The fly on the D-pad, the caterpillar on A. |

![Experiment 19: the TV close up, the home version scrolling sideways with the ship and pod on the left and the formation on the right](docs/screenshots/exp19-screen.png)

![Root Blaster at home, four moments: the wave beam, the Root Hydra coming in from the right, the boss going down, and the STAGE 2 card](docs/screenshots/exp19-game.png)

### Retro computer

Experiment 17 sets a beige all-in-one from 1984 on the desk, styled after the original Macintosh and the Lisa: a 9-inch black and white screen in a tall case with a floppy slot and vents, the keyboard of that era (no arrow keys, Option and the cloverleaf ⌘ key), and a one-button mouse on its cord. There is no maker's name or logo on it. The screen runs the word-part game recreated as an early typing game, **Morpho Typer**, drawn in true 1-bit black and white at the original 512 × 342 and shown with sharp pixels: a dithered grey desktop, a menu bar with a fly where the apple would be, and a window with a striped title bar.

The meaning to build sits at the top with prefix, root and suffix slots. Four word parts fall toward a turret, the one needed now among three others. The fly reads the screen, flies to the keyboard, taps the letters of the part it chooses one by one with a foreleg from a hover just behind each key, and presses Return. The turret fires; the right part bursts and drops into its slot, a wrong one costs a life. Three slots build the word, an alert box celebrates it, and the next word starts. The choice uses the same word-part memory as Experiments 1 to 4, so what the fly learns on the phone carries over to the keyboard, and back. Dashboard 17 shows letters per minute for every part fired, hits by kind of part, the shared memory and a log.

| | |
| --- | --- |
| ![Experiment 17: the beige 1984-style computer with the typing game on its screen, the keyboard and mouse in front, the fly over the keys](docs/screenshots/exp17-retro.png) | ![Experiment 17: the 1-bit screen of Morpho Typer, with re- filled, parts falling toward the turret and the fly typing count](docs/screenshots/exp17-screen.png) |
| **At the keyboard.** A foreleg taps each letter; Return fires. | **Morpho Typer.** 512 × 342, black and white. |

### Mathematics

Experiment 16 puts two calculators on a desk. On the left, a graphing calculator styled after the TI-84 (a generic "X-84", with no maker's name) with a working colour screen: the Y= editor, the ZOOM and CALC menus, curves drawn left to right in blue and red, a marker on the answer and the result line, the way the real one shows it. On the right, a chunky children's calculator.

The insect reads a college algebra problem from its card: the zeros of a quadratic, the vertex of a parabola, a system of two lines, or an exponential equation such as 3ˣ = 27. It flies to the calculator and presses every key. Digits and operators take the tip of its abdomen, pitched nose-up as in the writing experiment; Y=, CLEAR, ↓, ZOOM, 2nd and TRACE take a hind leg. It enters each function in Y=, picks ZStandard (or ZoomFit for the exponential, with the target as Y2), watches the graph draw, then asks CALC for 2:zero, 3:minimum, 4:maximum or 5:intersect. The calculator's answer comes from the functions actually typed, so a slip (one mistyped digit or sign, more likely when that problem type's memory is low) moves the curve and gives a wrong answer, which the card marks against the right one. A big enough typo can push the whole curve off the window, and CALC then reports no sign change, as the real one does.

The caterpillar works beside it on 4th grade problems: times facts, two-digit times one-digit, three-digit addition and subtraction, and division, some as short word problems. It crawls from key to key over the big buttons and presses each with a bonk of its head; its slips hit a neighbouring key. In this experiment it is always there as the second learner: the green Eastern Tiger Swallowtail larva when the insect is a fruit fly, and the larva of the butterfly on display in butterfly mode. Both learners keep a memory per problem type and learn with Δw = η(R − V); the insect's answers drive the dopamine and brain panel. Dashboard 16 shows both: answers by problem type, keys by abdomen and by leg, each learner's memory, a table of problems and a log.

| | |
| --- | --- |
| ![Experiment 16: the graphing calculator showing a parabola with both zeros marked, a Blue Morpho beside it, and the children's calculator with 22 on its display](docs/screenshots/exp16-math.png) | ![Experiment 16: close view of the fruit fly pitched nose-up with the tip of its abdomen on the X,T,θ,n key, the caterpillar on the children's calculator behind](docs/screenshots/exp16-abdomen.png) |
| **Two calculators.** The graph and the zeros on the left; the caterpillar's sum on the right. | **Typing with the abdomen.** Digits and operators take the tip; command keys a hind leg. |

### Paper book

Experiment 14 is the Reading story, *Flynn and the Giant Peach*, with the same text and pictures, printed as a hardback picture book lying open on the table: the picture on the left page, the text on the right, the vocabulary in bold. The fly looks over the picture, then flies from word to word above the text, its position a spring chasing each word with a hop onto it, buzzing every word aloud in the same wing voice as Reading and Phonics (the sound pill above the arena turns it off).

At the foot of the page it flies to the outer corner, grips it with both forelegs and beats its wings. The page comes up slowly, the lift wavering with each wingbeat, and curls up from the spine with the corner leading; the next picture shows on its back. Past upright the fly lets go and the page falls over onto the left, the corner now lagging. After the last page and The End, the pages flip back to the beginning and it reads the book again. The Book camera button looks straight down on the spread, and Dashboard 14 keeps pages and words read, words per minute and accuracy by page, miscues and self-corrections, and the seconds each page took to lift.

| | |
| --- | --- |
| ![Experiment 14: the fly reading over the open picture book](docs/screenshots/exp14-paper-book.png) | ![Experiment 14: the fly lifting a page by its corner](docs/screenshots/exp14-page-turn.png) |
| **Reading aloud.** Word by word over the text page. | **Turning the page.** Both forelegs on the corner, wings beating. |

### Scrabble

Experiment 13 is a match: the fruit fly against a Blue Morpho butterfly on a full 15 by 15 board, with the standard premium squares, letter values and a 98-tile bag (no blanks). The first word goes through the centre star; every later word must cross a word already on the board without touching any other, and using all seven tiles scores 50 more. On its turn the fly walks to its rack, takes a tile with a foreleg, walks it to its square and sets it down, one tile at a time, then walks back to its side. The butterfly flies to its rack, picks a tile up, flies it over the board and drops it on its square.

Each player starts knowing the two- and three-letter words and about half of the rest of a 500-word list, and finds every legal placement of the words it knows. It plays its best-scoring word six times in ten and one of its top five otherwise, swaps three tiles when it finds nothing, and learns seven in ten of the words its opponent plays. A game ends when the bag and one rack are empty, or after four passes in a row; racks left over count against their owners. In this experiment the student is always the fruit fly, whatever the header toggle says. The Board camera button looks straight down, and Dashboard 13 keeps wins, points per word, words known and learned, and every word played.

| | |
| --- | --- |
| ![Experiment 13: the Scrabble board, the butterfly flying a tile, the fruit fly at its rack](docs/screenshots/exp13-scrabble.png) | ![Experiment 13: the board from above](docs/screenshots/exp13-board.png) |
| **The match.** The fly walks its tiles in; the butterfly flies them. | **The board.** Premium squares, racks, and the first words. |

### AR

Experiment 12 swaps the screen for mixed reality, and there is no treadmill: the fly really walks, on the table. Its headset is glass, a clear visor over both eyes under a slim frame with a sensor bar and a projector line, and the overlays it draws are part of the scene, so the arena camera sees them too. A spatial grid covers the table. A word frame floats ahead with a meaning to build and three slots, prefix, root and suffix. Six holographic blocks float at head height around the fly, three carrying the word's parts and three carrying parts of other words, each set at a random angle.

The fly reads the frame, picks a block and walks to it, steering around the other blocks, which are obstacles at head height. It points its right foreleg at the block to pinch it, and the headset draws a ray from the foreleg to the block. It carries the block to the frame, then twists it with a circling foreleg until the label faces out, and snaps it in. A right block locks in green and the next slot lights up; a wrong one flashes red and drifts back. The chance of fetching the right block is 0.35 + 0.6 × the memory of the part the slot needs, learned with Δw = η(R − V). The Headset camera button shows the fly's own view through the glass.

Dashboard 12, AR word blocks, shows words built, blocks right, distance walked, time spent walking around blocks, total rotation, rotation per block, word part memory, every placement and a log.

| | |
| --- | --- |
| ![Experiment 12: the fly in a glass AR headset carrying a holographic block](docs/screenshots/exp12-ar.png) | ![Experiment 12: the view through the glass headset](docs/screenshots/exp12-headset.png) |
| **Mixed reality.** Blocks at head height, the word frame and slots, a foreleg ray. | **Through the headset.** The overlays over the real table. |

### VR

Experiment 11 takes the screen away. The fly wears a headset made for its head: one curved visor wrapped over both compound eyes, with a glossy faceplate, a light strip, a foam gasket and head and top straps. It stands on an air-supported ball, the omnidirectional treadmill used in fly virtual reality rigs, so each step turns the ball instead of moving the fly. A cable runs from the back of the headset up a tether boom and down to a control box, which is also wired to the ball's tracking and to a fly-sized laptop on a stack of books that mirrors the headset.

A teacher fly stands on a second, identical rig, in its own headset, and teaches the same virtual class. While it chalks it steps along the board on its ball, its right foreleg tracing the chalk; then it turns to look across the desks. Its laptop shows the classroom from the teacher's eyes, where the student sits at its desk, and the right panel shows it as an inset in the student's view.

Inside the headset the fly is a student at a desk in a third grade class, with sixteen desks, fidgeting classmates, windows and a teacher at a chalkboard. The teacher chalks one item at a time, either a word to build from its parts (*re + count + able = ?*) or a prefix to define (*pre- means ?*). The student looks down at its open booklet and writes the answer in cursive pencil, using the same Hershey Script letters as Experiment 10, while the fly's right foreleg traces the strokes in small. The teacher marks each answer with a tick or a cross, and after six items the board is erased for a new page. Walking bobs the view, and now and then the fly turns on the ball and the student glances at a classmate.

The chance of a right answer is 0.35 + 0.6 × the memory of the parts on the board, and answers train the same word part memory, with Δw = η(R − V), as the other experiments. Dashboard 11, VR classroom, shows answers right, distance walked on the ball, turns, how long the student looked at the board, the booklet and classmates, word part memory, the booklet's answers and a log.

| | |
| --- | --- |
| ![Experiment 11: the fly in a VR headset on an air-supported ball, a laptop beside it](docs/screenshots/exp11-vr.png) | ![Experiment 11: the headset view of a classroom from a student's desk](docs/screenshots/exp11-laptop.png) |
| **The rigs.** Student and teacher flies, each with a headset, a ball treadmill, a tether boom, a control box and a laptop mirroring its headset. | **The headset view.** The chalkboard, classmates, the booklet and the pencil. |
| ![Experiment 11: close-up of the curved VR visor on the fly's head, its cable rising to the tether boom](docs/screenshots/exp11-headset.png) | ![Dashboard 11: VR session counters, where the student looks, word part memory](docs/screenshots/dashboards-11.png) |
| **The headset.** A curved visor over both eyes, faceplate, light strip, straps and cable. | **Dashboard 11.** Answers, distance walked, where the student looked, word part memory, the booklet. |

### Writing

Experiment 10 is a cursive writing app on the table-sized phone. It asks about twelve Greek roots, alternating between "What does the Greek root *bio* mean?" and "Which Greek root means *light*?", with example words such as *biology* and *photograph*, and gives lined handwriting paper, a readout of what the recogniser read, and Clear and Submit buttons.

The fly answers in joined cursive with the tip of its abdomen, while flying. It hovers over the question to read it, then flies down and pitches about 29° nose-up so that its abdomen tip rests on the glass, and follows each letter's stroke at about 90 px a second, laying ink behind it. It lifts the tip to hop to the dot of an *i* or the cross of a *t*. The letter shapes are the Hershey Script 1-stroke font, a public-domain single-stroke font made for pen plotters (via the MIT-licensed `hersheytext` package); only the 26 lowercase glyphs are embedded, about 3 KB. The abdominal ganglion lights up in the brain panel while it writes.

Hovering flight adds a smooth wobble to the line, which shrinks as the fly's tail control improves with each answer. When it taps Submit the recogniser reads the handwriting; very shaky writing, below about 55 % legibility, can turn one letter into another. Whether the answer itself is right depends on a memory per root, learned with Δw = η(R − V); a wrong answer is another root's meaning, another root, or a dropped letter.

Dashboard 10, Writing Greek roots in cursive, shows answers right, legibility and letters per minute per answer, ink laid down, motor skill and wobble, misreads by the recogniser, a memory per root, a table of the roots, and a writing log.

| | |
| --- | --- |
| ![Experiment 10: the fly flying nose-up, writing in cursive with its abdomen tip](docs/screenshots/exp10-writing.png) | ![Experiment 10: the writing app with a Greek root question and cursive ink](docs/screenshots/exp10-screen.png) |
| **Writing with the tail.** Nose up, abdomen tip on the glass. | **The writing app.** The question, the handwriting lines, the ink, Submit. |

### Reading

Experiment 9 is a storybook app on a tablet standing in a stand, in the style of illustrated readers such as LitLab. Each spread has a picture on the left and a short passage on the right, with the story's vocabulary in bold and a strip of words to know underneath. A Stop & Think question follows page 3 and a comprehension question follows page 6. The app opens on the library, a grid of all four books; the fly looks them over and taps one, choosing the book it has read least. When a story ends, the library shows the other three and it picks the next.

The fly reads aloud at about 110 words a minute, flying to each word as it reads it. Its position is a spring chasing a point just in front of the current word, so it carries momentum from word to word, overshoots a little, hops onto each new word and swoops back to the start of the next line. The current word lights up as it is read. It reads in the same live wing buzz as the phonics lesson: each word is a hum shaped by its vowels, with a pulse at a stop consonant, a rise at a question and a fall at the end of a sentence. The buzz plays only while it reads. To turn a page it flies up to the Next button and taps it with a foreleg; it answers questions and chooses stories the same way.

Bold vocabulary words are read more slowly and misread more often until their memory grows; most misreadings are self-corrected. Each vocabulary memory learns with Δw = η(R − V). Questions are answered right with a probability that rises with the story's vocabulary memory.

The library has four six-page stories for grades 3 to 5, set in a fruit fly's world where a peach is a mountain and a fan is a storm:

| Story | Theme | Grade | Words to know |
| --- | --- | --- | --- |
| Rosa and the Ripening Banana | Patience, change over time | 3–4 | ripen, patient, fragrance, notice, change |
| Flynn and the Giant Peach | Exploration, problem-solving | 3 | explore, discover, careful, helpful, safely |
| Zig, Zag, and the Wind | Persistence, cause and effect | 3–4 | direction, powerful, predict, protect, return |
| Dot and the Mystery Light | Science, investigation | 4–5 | observe, investigate, evidence, experiment, conclusion |

Every page is illustrated with an AI-generated image made from its prompt; the prompts are collected in [docs/stories/prompts.md](docs/stories/prompts.md). The full-size originals are in `docs/stories` under each story's title, and the app loads web-sized copies named `<story>-p<page>.jpg` (about 140 KB each) that are listed in `docs/stories/manifest.json`. To replace an image, overwrite its copy, or add a new file and list it in the manifest. A page without an image falls back to a painting made in the browser from a scene description.

These books are structured like decodable readers but are not aligned to a phonics scope and sequence. Mapping them to a grade 3 to 5 morphology progression is the next step.

Dashboard 9, Reading stories aloud, shows stories finished, words read, words per minute and accuracy per page, miscues and self-corrections, questions answered, a vocabulary memory per bold word, the library and a reading log.

| | |
| --- | --- |
| ![Experiment 9: the fly hovering in front of the tablet, reading a page aloud](docs/screenshots/exp9-reading.png) | ![Experiment 9: the library with three stories to choose from](docs/screenshots/exp9-library.png) |
| **Reading aloud.** The word being read lights up; bold words are vocabulary. | **The library.** Three more stories after The End. |

### Phonics

Experiment 8 is a phonics lesson on the table-sized phone. The app shows a word split into letter boxes with the sound each spells (c a t, /k/ /æ/ /t/), a hint, a Listen button, a spectrogram panel, a row for what it heard, and a mic button. The fly reads the word and listens while the app plays it (the Listen button animates). The fly stands on the mic button facing up the screen, so the word stays in view while it answers. It presses the mic with a foreleg, holds it down like push-to-talk, and says the word back, its eyes moving across the letter boxes as it goes.

A fly cannot speak, so it sings. Male Drosophila make their courtship song by extending one wing and vibrating it: a pulse song with pulses about 35 ms apart and a sine song humming near 150 Hz. The simulation borrows that. Each sound is buzzed with Web Audio and drawn on the spectrogram from the same model:

- **Stops** (/b d g k p t/): pulse song, three pulses 35 ms apart, band-passed at the consonant's burst frequency.
- **Vowels** (/æ ɛ ɪ ɒ ʌ/): a sawtooth hum at 165 to 205 Hz through two band-pass filters at the vowel's first two formants.
- **Fricatives** (/f s ʃ tʃ h/): noise band-passed around the sound's frequency and fluttered at the wingbeat.
- **Nasals and liquids** (/m n l r/): a low muffled hum, or a gliding one.

In the scene, one wing swings out and vibrates with the sound, and ripples coloured by sound kind spread across the glass. Each sound is right with probability 0.3 + 0.65 × its letter-sound memory. A wrong sound is a plausible confusion (/t/ for /k/, /s/ for /ʃ/, /ɛ/ for /æ/). Each memory learns with Δw = η(R − V). A word gets two attempts; a perfect one earns a dopamine pulse and a celebratory buzz. You hear the buzz while the fly sings, and only then: it is muted between sounds and attempts, when paused, when you switch experiments or views, and when the tab is hidden. The voice is one live synth: a sawtooth wingbeat near 200 Hz, a second wing detuned by under 1 % so the two beat, a wingstroke tremolo, formant filters for vowels, a noise band for fricatives and gated bursts for pulse song. Sound turns on when you open Phonics, since that click lets the browser play audio; the pill above the arena turns it off.

Dashboard 8, Phonics and wing song, shows words said right, sounds right, attempts and retries, a letter-sound memory per phoneme with its accuracy, a confusion matrix of target sounds against heard sounds, the last attempt's spectrogram, and a table of how each kind of sound is sung.

| | |
| --- | --- |
| ![Experiment 8: the fly at the mic with one wing extended](docs/screenshots/exp8-phonics.png) | ![Dashboard 8: phonics counters, letter-sound memory, confusions](docs/screenshots/dashboards-8.png) |
| **Singing the word.** One wing out, ripples on the glass, the spectrogram filling on the screen. | **Dashboard 8.** Letter-sound memory, confusions and the last spectrogram. |

### Classroom

Experiment 7 fills a fly-sized classroom: six round tables, four seats each, a tablet in front of every seat, and a whiteboard that tracks the lesson. Twenty-four students, twelve female and twelve male, are seated at random, so some tables are balanced and some are not. The females are drawn larger with a striped, pointed abdomen; the males are smaller, with a dark abdomen tip and sex combs on the forelegs. Every fly has to finish the same twelve word-part items. A lesson ends only when the last fly finishes, then the bell rings and the next lesson starts.

It is mating season, and the flies behave like flies. Each student is a lightweight copy of the procedural fly with its own gait, wings and tapping foreleg, and its own state machine:

- **On task.** It reads its tablet with head sweeps and taps an answer. The chance of a right answer rises with its mastery, learned with the same Δw = η(R − V) rule, and falls when its attention drops.
- **Courtship.** Between items a male may turn toward a female, walk after her (or fly, if she sits at another table), tap her with a foreleg and sing by extending and vibrating one wing.
- **Rejection.** A busy, unreceptive female usually ignores him and keeps tapping, or flicks her wings and kicks, or decamps on a short flight around the room. A female who has finished is more tolerant and may let him stay beside her for a moment. Nothing further happens; he goes back to his tablet.
- **Courtship conditioning.** Each rejection cuts a male's courtship drive by about a third, so the room settles as a lesson goes on. Drive recovers a little between lessons.
- **Rivals.** Two males courting the same female square off with raised wings and lunges, and the loser goes back to his seat.
- **Grooming and glancing.** Flies groom between trials. A fly may glance at a tablemate who is further ahead, which raises the chance that its next answer is right.
- **Co-action.** Attention rises when tablemates are on task and falls when courtship happens at the table or when a male is singing beside you.

Rings under the flies show what each one is doing: blue on task, red courting, pink being courted, amber grooming or glancing, green finished, grey away from the tablet. Dashed red lines join courting pairs, and small badges mark a song, a rejection, a fight or a finished lesson. Toggle that overlay and mating season from the pills above the arena.

With twenty-four flies there is no single fly-eye inset here. Instead, a third pill turns on a computer-vision overlay like the district admin's screen: a bounding box with name and confidence on every fly, its forelegs boxed as hands (filled while tapping), a dashed gaze ray from its head with an eye-contact badge (green on its own tablet, amber on a neighbour's, red when lost to a suitor or rival, grey once done), the last twelve seconds of its path, and a detection summary in the corner.

The camera starts on the whole room; click any fly to follow it and drive the brain panel with its behaviour, which lights the antennal lobes and lateral horn during courtship and the mesothoracic neuropil during song.

Dashboard 7, Classroom social dynamics, shows the class on task, finished and courting, counts of courtship attempts and of each kind of rejection, fights, glances and grooming bouts, a time budget for females and males, the room over time with mean male drive, a courtship network matrix, lesson completion times in and out of season, and a live roster of all 24.

| | |
| --- | --- |
| ![Experiment 7: six round tables of fly students with tablets, coloured rings under each fly, a whiteboard at the back](docs/screenshots/exp7-classroom.png) | ![Experiment 7 with the vision overlay: boxes, hands, gaze rays, eye-contact badges and trails on every fly](docs/screenshots/exp7-vision.png) |
| **The classroom.** Twenty-four students at six tables, rings showing behaviour, the whiteboard tracking the lesson. | **Vision overlay.** Boxes and confidence, hands, gaze rays with eye-contact badges, and trails. |
| ![Experiment 7 close-up: a male beside a female at her tablet with one wing extended](docs/screenshots/exp7-courtship.png) | ![Dashboard 7: class session counters, time budget by sex, the room over time, courtship network](docs/screenshots/dashboards-7.png) |
| **Courtship at a tablet.** He has tapped her and sings with one wing while she keeps working. | **Dashboard 7.** Time budget by sex, courtship and rejection counts, the room over time, the courtship network. |

The landing scatter is deliberate: each answer is aimed at the tile centre plus a small normal error (about 6 px walking, 14 px flying, 8 px touch on the 390 px wide screen), which is what makes the heatmap informative rather than a set of points.

## Software architecture

The simulation lives in `index.html`; the neural reader (`reader/`) and the telemetry and psychometrics (`telemetry/`) are plain modules beside it. The diagram groups them by responsibility; arrows are data or control flow at run time.

```mermaid
flowchart TB
  subgraph Browser["Browser · index.html and the modules beside it"]
    direction TB

    subgraph UI["HUD · HTML + CSS (UF design tokens)"]
      Header["Header controls<br/>experiment · speed · camera · pause"]
      TrialCard["Trial card<br/>meaning · placed chips · progress · feedback"]
      StatePills["State pills<br/>phase · adhesion · physics"]
      BrainHUD["Brain panel HUD<br/>dopamine · region bars · memory · stats"]
      EyeLabel["Fly-eye label"]
    end

    subgraph Game["Curriculum and game state"]
      WORDS["WORDS[]<br/>word · meaning · parts · glosses"]
      Distractors["DISTRACTORS[]"]
      GameState["game<br/>wordIdx · placed · tiles · flash<br/>memory Map · dopamine · taps · correct"]
      buildTiles["buildTiles()<br/>remaining parts + distractors, shuffled"]
      registerTap["registerTap(i)<br/>correct → memory↑ dopamine↑ placed++<br/>wrong → memory↓ dopamine↓ flinch"]
      nextWord["nextWord()"]
    end

    subgraph Screen["Phone screen"]
      ScreenCanvas["2D canvas 390×844<br/>drawScreen(): grid layout, or scrolling list for Touch"]
      ScreenTex["THREE.CanvasTexture<br/>map + emissiveMap on the screen plane"]
      pxToWorld["pxToWorld(px, py)<br/>content px → phone local → world, through phone scale"]
    end

    subgraph Agent["Agent · state machine (stepAgent), one path per experiment"]
      Look["look<br/>head sweep · optic lobes"]
      Walk["1 walk<br/>trained steering from the eye · gait · CX, DN, T1–T3"]
      Takeoff["2 takeoff → hover<br/>climb over the prompt, read"]
      Dive["2 dive → land<br/>bezier to the tile, landing = answer"]
      Scroll["3 scroll<br/>foreleg swipes move scrollY"]
      Tap["tap<br/>foreleg reach · press · return"]
      React["react"]
      Celebrate["celebrate<br/>word complete"]
      chooseTile["chooseTile()<br/>memory rule: P(correct) = 0.35 + 0.6 · memory<br/>or its own eye: the neural reader picks"]
      pickTarget["pickTarget()<br/>tile centre + normal scatter"]
      Look --> Walk --> Tap
      Look --> Takeoff --> Dive --> React
      Look --> Scroll --> Tap
      Tap --> React --> Look
      Tap --> Celebrate --> Look
      Dive --> Celebrate
    end

    subgraph Reader["Neural reader · reader/reader.js"]
      ReaderEye["Eye<br/>tile pixels → 750 ommatidia → brighter and darker changes"]
      Kenyon["Kenyon cells, strongest 5% active<br/>2,000 wired at random, or 172 as in a real fly"]
      Outputs["One output neuron per meaning<br/>Δw = η(R − V) on the active synapses"]
      ReaderEye --> Kenyon --> Outputs
    end

    subgraph Telemetry["Telemetry · telemetry/"]
      Recorders["recordTrial() · recordOther() · recordContact()"]
      StatementLog["StatementLog<br/>xAPI statements, kept in the browser"]
      Calibration["calibration-worker.js<br/>Rasch calibration of 600 simulated readers"]
    end

    subgraph Records["Trajectories and heatmap"]
      Traj["trajGroups[exp]<br/>THREE.Line per trial, green or red"]
      Heat["heat[exp] canvas<br/>radial blobs at landing px, drawn into the screen"]
      Toggles["Show paths · Show landing heatmap"]
    end

    subgraph Fly["Procedural fly (animateFly)"]
      Body["body group<br/>thorax · abdomen · head · eyes · antennae"]
      Wings["wings<br/>buzz on reward"]
      Proboscis["proboscis<br/>extends on reward"]
      Legs["6 legs · femur + tibia<br/>world-space feet · tripod stepping"]
      IK["solveLeg()<br/>two-bone analytic IK"]
      FlyState["flyState<br/>pos · yaw · headYaw · buzz · flinch · gaitPhase"]
    end

    subgraph Brain["Brain activity model"]
      Regions["REGIONS[16]<br/>optic L/R · central · MB L/R · CX · AL L/R<br/>LH L/R · SEZ · DN · T1 · T2 · T3 · ABD"]
      Act["act[16] Float32Array<br/>pulse(i, v) · exponential decay"]
      PointCloud["Points ~55k<br/>ShaderMaterial: region → act[] → colour, size"]
      Fibres["FIBRES[14] CatmullRom tracts<br/>pulse particles gated by source activity"]
      Groups["GROUPS[7]<br/>anatomical labels for the HUD"]
    end

    subgraph Render["Rendering · three.js r160"]
      MainScene["Main scene<br/>table · phone · glass · fly · lights · shadows"]
      MainCam["Perspective camera + OrbitControls<br/>follow / phone modes"]
      EyeCam["Eye camera on the head<br/>fov 140"]
      EyeRT["WebGLRenderTarget 256²"]
      EyeShader["Ommatidia shader quad<br/>hex nearest-centre sampling"]
      BrainScene["Brain scene · second renderer<br/>OrbitControls autoRotate"]
      Loop["frame()<br/>dt = raw · speed, substepped at 25 ms"]
    end
  end

  LIB["lib/, served with the page<br/>three.js 0.160.0 · OrbitControls"] -.import map.-> Render

  Header -->|speed, camera, play| Loop
  Header -->|set camera mode| MainCam
  BrainHUD -->|reset| GameState

  WORDS --> buildTiles --> GameState
  Distractors --> buildTiles
  GameState --> ScreenCanvas --> ScreenTex --> MainScene
  GameState --> TrialCard
  GameState --> BrainHUD

  Loop --> Agent
  Loop --> Fly
  Loop -->|decay| Act
  Loop --> MainCam
  chooseTile --> pickTarget
  GameState --> chooseTile
  Outputs -->|choice, with its own eye on| chooseTile
  registerTap -->|reward| Outputs
  registerTap --> Recorders --> StatementLog
  pickTarget --> pxToWorld
  pxToWorld --> FlyState
  Walk -->|record positions| Traj
  Dive -->|record positions| Traj
  registerTap -->|landing px| Heat
  Heat --> ScreenCanvas
  Toggles --> Traj
  Toggles --> Heat
  Traj --> MainScene
  Agent -->|pulse| Act
  Agent -->|phase| StatePills
  Tap -->|foot reaches tile| Legs
  Tap --> registerTap --> GameState
  registerTap -->|pulse| Act
  registerTap -->|buzz, proboscis, flinch| FlyState
  Celebrate --> nextWord --> GameState

  FlyState --> Body
  FlyState --> Wings
  FlyState --> Proboscis
  Legs --> IK --> MainScene
  Body --> EyeCam

  Regions --> PointCloud
  Regions --> Fibres
  Act --> PointCloud
  Act --> Fibres
  Act --> Groups --> BrainHUD
  PointCloud --> BrainScene
  Fibres --> BrainScene

  MainScene --> MainCam --> Loop
  MainScene --> EyeCam --> EyeRT --> EyeShader -->|scissor viewport| Loop
  BrainScene --> Loop
```

### Agent state machine

```mermaid
stateDiagram-v2
  [*] --> look
  look: look - head sweeps, optic lobes active, Touch scrolls back to the top
  state "Experiment 1 - Walking" as E1 {
    walk: walk - a trained layer sets stride and turn from what the eye sees of the chosen word
  }
  state "Experiment 2 - Flying" as E2 {
    takeoff: takeoff - eased climb to the hover point over the prompt
    hover: hover - bob in place, face up the screen, read with a head sweep
    dive: dive - quadratic bezier to the landing point, body pitches with velocity
    land: land - feet planted, landing registered as the answer
    takeoff --> hover
    hover --> dive: pick a tile
    dive --> land
  }
  state "Experiment 3 - Touch" as E3 {
    scroll: scroll - foreleg swipes until the tile sits at the tap line
  }
  tap: tap - a foreleg reaches, presses the glass and returns, registerTap fires at the press
  react: react - short pause, flinch if wrong
  celebrate: celebrate - wing buzz, then the next word

  look --> walk: experiment 1, pick a tile
  look --> takeoff: experiment 2
  look --> scroll: experiment 3, pick a tile
  walk --> tap: the trained layer presses with a front foot
  tap --> walk: experiment 1, no word under the foot
  scroll --> tap: tile in reach
  tap --> react: word not complete
  tap --> celebrate: 3 of 3 placed
  land --> look: word not complete
  land --> celebrate: 3 of 3 placed
  react --> look
  celebrate --> look: new word, tiles rebuilt
```

### One answer, end to end (Experiment 1 shown; a landing in Experiment 2 and a tap in Experiment 3 join at registerTap)

```mermaid
sequenceDiagram
  participant L as frame loop
  participant A as stepAgent
  participant G as game state
  participant S as drawScreen / CanvasTexture
  participant F as fly (legs, IK)
  participant B as act[] / brain
  participant H as HUD

  L->>A: dt (substepped)
  A->>G: chooseTile() reads memory of the needed part
  A->>F: stand point from pxToWorld(tile), yaw toward tile
  loop each substep while walking
    A->>B: pulse(CX, DN, T1–T3)
    F->>F: step feet that drift > 0.5 from rest, solve IK
  end
  A->>F: foreleg foot lerps to the tile, presses the glass
  A->>G: registerTap(tileIdx)
  G->>G: add landing px to the heatmap, close the trajectory line
  alt correct part
    G->>G: memory[part] += 0.22·(1−m), dopamine += 0.28, placed++
    G->>B: pulse(MB L/R, AL L/R, SEZ)
    G->>F: buzz = 0.9, proboscis = 1
  else wrong part
    G->>G: memory[part] −= 0.03, dopamine −= 0.14
    G->>B: pulse(LH L/R, DN)
    G->>F: flinch = 1
  end
  G->>S: flash tile, redraw, texture.needsUpdate
  G->>H: renderTrial() chips, progress, feedback, stats, memory
  L->>B: decay act[] toward 0.08
  L->>H: renderBrainHud() every 70 ms
  L->>L: render main scene, eye inset, brain scene
```

## Where this sits in the EDLS

The TRD describes a biologically grounded stack: a MuJoCo `flybody` model (102 DoF, 59 torque channels) driven by a connectome-derived controller (FlyGM on MaleCNS v1.0), with xAPI telemetry flowing through a Science DMZ to a Learning Record Store for G-DINA, Half-Life Regression and Rasch evaluation. This repository implements the interaction layer and a behavioural stand-in for the rest, so the game, camera work, fly-eye optics and brain visualisation can be designed and tested before the heavy components exist. Six pieces are now more than stand-ins: a body that walks and presses under physics in Experiment 1, steering learned from reward through the fly's eye (Experiment 1), a leg controller wired from the MaleCNS connectome (trained to copy a gait written by hand), a reader that learns from pixels (its memory cells wired to the eye at random, or as in the MaleCNS connectome; its outputs are ours), xAPI statements, and item calibration on simulated answers.

```mermaid
flowchart LR
  subgraph Now["In this repo today"]
    UI["3D language interface<br/>screen · tiles · trial card"]
    FlyP["Procedural fly<br/>IK gait, flight, swipe, tap, buzz, flinch<br/>twenty experiments"]
    PhysB["Physics body for Walking<br/>MuJoCo flybody in a worker, 2,500 Hz"]
    Steer["Learned steering<br/>750 ommatidia → stride, turn, press<br/>trained by reward"]
    Cord["Nerve cord controller<br/>MaleCNS v1.0 leg circuit, 18,064 neurons<br/>trained to copy the gait"]
    Policy["Behavioural policy<br/>memory-weighted tile choice"]
    ReaderN["Neural reader<br/>eye → Kenyon cells → outputs<br/>learns from reward"]
    xAPI["xAPI statements<br/>every answer and foot contact, saved as a file"]
    Rasch["Rasch · S-X²<br/>estimated from 600 simulated readers"]
    Tutor["Teacher and memory<br/>trained Decision Transformer and mLSTM"]
    Review["Stored answers<br/>difficulties, misfit flags, P(fail) alerts"]
    BrainViz["Stylised CNS point cloud<br/>16 regions, act[]"]
    Eye["Fly-eye mosaic<br/>750 ommatidia, 4.5°"]
  end
  subgraph Planned["Planned per the TRD"]
    MuJoCo["MuJoCo flybody for every experiment<br/>flight, climbing"]
    FlyGM["Whole-brain connectome controller<br/>from the eye to the legs, PAM reward"]
    xLSTM["xLSTM memory on WebGPU with TFLA"]
    DMZ["Science DMZ · DTN"]
    LRS["Learning Record Store"]
    Eval["G-DINA, and the rest on stored data"]
  end
  Eye --> ReaderN
  ReaderN -->|answers of 600 flies| Rasch
  ReaderN -->|10,000 lessons| Tutor
  Tutor -->|level of every word| UI
  Policy -. replaced by .-> FlyGM
  ReaderN -. output wiring replaced by .-> FlyGM
  FlyP -. replaced by .-> MuJoCo
  PhysB -. extended to .-> MuJoCo
  Eye --> Steer
  Steer -->|stride, turn, press| Cord
  Cord -->|leg motor targets| PhysB
  PhysB -->|leg senses| Cord
  Cord -->|firing rates| BrainViz
  Cord -. extended to .-> FlyGM
  Eye -. rendered from .-> MuJoCo
  UI --> xAPI -. sent through .-> DMZ --> LRS --> Eval
  xAPI -->|saved file| Review
  FlyGM --> xLSTM
```

## Design system

Styling uses a University of Florida palette: core blue for actions, dark blue for chrome and text, alachua for work in flight, gator green for mastery, and bottlebrush red only for errors. Headings and controls are set in Neulis Sans and running text in Liebling, both with system fallbacks. The phone screen, the laptop screens and the HUD share the same tokens.

## Files

```
index.html            the app: five views, three.js scene, agent, brain, dashboards, about
app.css               its styles; the Reading lab's are in reader/lab.css
curriculum/           what the flies learn: word parts, phonics words, stories, Greek roots, trivia, Scrabble words
reader/               the neural reader (reader.js), the traced wiring from eye to memory, the Reading lab page, results and methods note
tutor/                the trained teacher and memory, their weights, results and methods note
telemetry/            xAPI statements, item response estimation, the calibrated Wright map
body/                 the physics body: flybody without its meshes, the gait, the connectome controller, the learned steering, their measurements
lib/                  three.js, Mermaid and MuJoCo, with their licences
tools/                tests, capture, the reader's experiment (not needed to run the site)
.github/workflows/    runs the tests on every push
vercel.json           static deployment settings
README.md
docs/decisions/       open decisions with the evidence behind them
docs/screenshots/     images used above
docs/research/        the five research PDFs, the dashboard specification, and rendered page images
```
