# Can a fly learn to read from what its own eye sees?

Methods, results and limits of the neural reader. The live version is the app's **Reading lab**. The numbers come from `results.json` and `wiring-results.json`, each written by one command:

```
cd tools && node reader-experiment.mjs && node wiring-experiment.mjs
```

They take about 13 and 20 minutes on four cores. Everything is simulated. No animal was tested, and nothing here is a finding about real flies.

## Why this exists

In the rest of the app the fly does not read. It knows which tile is right and flips a coin weighted by a memory number, `P = 0.35 + 0.6 m`. The neural reader replaces that with a model that gets the pixels of four tiles, the meaning to look for, and a reward for the tile it picks. It is never told which tile is right. The meaning reaches it as a label, not through its eye, so what it learns is which shape goes with each of 15 labels.

## Model

`reader.js`, one file, no dependencies. The page and the experiment run the same code.

| Stage | What it does | Where the numbers come from |
| --- | --- | --- |
| Tile | 171 × 150 px of the phone's screen, 28 mm wide, letters about 1 mm in stroke | the app's own tiles |
| Eye | 750 ommatidia 4.5° apart, each blurring over 5° (full width at half maximum), on a flat-screen projection | spacing: the project's requirement document and Juusola et al. 2017. The 5° blur is an assumption: Juusola et al. give 8.1° at rest, narrowing to 4.0° as the receptor moves |
| Looks | six head movements of 2.25° per tile, 1.5° aiming error, 8% contrast noise | assumptions |
| Early vision | change in contrast since the last movement, minus the neighbours' average, pooled, split into ON and OFF | a standard simplification |
| Kenyon cells | 2,000 cells, six random inputs each, strongest 5% active | random wiring and sparse firing: Caron et al. 2013; Lin et al. 2014. Six is an assumption: Caron et al. count 7 on average, 2 to 11, in cells that carry smell |
| Output | one neuron per meaning; the value of a tile is the weighted sum of active cells | assumption |
| Choice | softmax over the four values while learning, the highest value when tested | assumption |
| Learning | Δw = η(R − V), η = 0.22, on the synapses of active cells only | the project's rule |

## Experiment

- **Task.** 15 meanings, 21 word parts. Four tiles: the right part and three wrong ones *of the same kind*, so a hyphen or its side gives nothing away. Guessing scores 25%.
- **Training.** 1,200 answers with reward. **Test.** 300 answers with learning off, on the same 21 tile images with new aiming error and noise. Only the rows for other fonts and misspellings show it pictures it has not met.
- **Flies.** 20 per condition. A fly is a seed for its wiring, noise and lessons. Intervals are 95% bootstrap intervals over flies.
- **Fixed in advance.** The conditions and trial counts were set after exploring with seeds 1001 to 1003, before running seeds 1 to 20. The repository cannot prove that order, because the script and its results were committed together. Two design choices came out of that exploration: signalling change instead of the image itself, and 12 mm as the distance for comparisons. The project has no external preregistration.
- **Tiles** are drawn once in Liberation Sans and stored, so results do not depend on the machine's fonts. The page draws them in its own font.

## Results

<!-- results -->
Share of right answers, mean and 95% interval over 20 flies. Guessing is 25%.

| Eye to screen | Eye signals change, head moves | Eye holds the image, head moves | Eye holds the image, head still |
| --- | --- | --- | --- |
| 3 mm | 99.5% (99.4–99.7) | 99.8% (99.7–99.9) | 99.8% (99.7–99.9) |
| 5 mm | 99.2% (99.0–99.5) | 99.3% (99.1–99.5) | 99.3% (99.1–99.5) |
| 8 mm | 96.8% (96.4–97.3) | 95.1% (94.4–95.7) | 95.1% (94.5–95.7) |
| 12 mm | 86.1% (85.4–86.8) | 86.5% (85.3–87.6) | 86.7% (85.6–87.7) |
| 16 mm | 61.2% (59.6–62.8) | 73.4% (72.1–74.6) | 73.9% (72.8–75.1) |
| 20 mm | 44.6% (43.1–46.1) | 60.1% (58.9–61.3) | 60.6% (58.6–62.7) |
| 28 mm | 32.7% (31.4–34.2) | 43.1% (41.8–44.4) | 43.9% (42.3–45.5) |
| 40 mm | 27.8% (26.9–28.8) | 32.5% (31.4–33.6) | 31.9% (30.7–33.2) |

| At 12 mm | Right |
| --- | --- |
| Full circuit | 86.1% (85.4–86.8) |
| No Kenyon cells: the eye’s channels wired to the output | 92.2% (91.5–92.9) |
| No inhibition: every Kenyon cell active | 91.6% (91.1–92.2) |
| 160 Kenyon cells | 66.7% (64.2–69.2) |
| Random rewards | 27.2% (25.4–29.0) |
| No dopamine | 25.2% (24.3–26.0) |
| Half the noise | 89.6% (88.5–90.7) |
| Twice the noise | 75.8% (74.5–77.0) |
| Facets twice as sharp, eye holds the image, head moves | 88.2% (87.1–89.2) |
| Facets twice as sharp, eye holds the image, head still | 88.3% (87.5–89.1) |
| Head movements of 0° | 25.1% (24.0–26.4) |
| Head movements of 0.1° | 25.1% (23.9–26.2) |
| Head movements of 0.25° | 29.2% (27.7–30.7) |
| Head movements of 0.5° | 44.6% (43.2–45.9) |
| Head movements of 1° | 73.4% (72.4–74.4) |
| Head movements of 2.25° | 86.1% (85.4–86.8) |
| Head movements of 4.5° | 88.9% (88.3–89.5) |
| Head movements of 9° | 88.5% (87.7–89.5) |

| Trained in one font at 5 mm, then shown | Right | Guessing |
| --- | --- | --- |
| The same font | 99.2% (99.0–99.5) | 25% |
| A serif font | 72.6% (71.1–74.2) | 25% |
| A monospaced font | 28.6% (26.9–30.3) | 25% |
| Capitals | 38.6% (37.5–39.8) | 25% |
| A blank bar as long as the word | 46.0% (44.8–47.3) | 25% |
| The word beside itself with two letters swapped | 94.7% (94.0–95.3) | 50% |
| The word beside itself with one letter replaced | 85.9% (84.9–86.9) | 50% |
<!-- /results -->

Two follow-up runs, made after the main experiment (`tools/followups.mjs`, 8 new flies each, mean ± standard error):

| At 12 mm | After 1,200 answers | After 4,800 answers |
| --- | --- | --- |
| Full circuit | 85.8% ± 0.7 | 97.0% ± 0.2 |
| No Kenyon cells | 92.4% ± 0.9 | 98.6% ± 0.2 |
| No inhibition | 93.3% ± 0.9 | 98.0% ± 0.3 |

| Trained in one font at 5 mm, then shown | As in the main experiment | With every word as wide as in the trained font |
| --- | --- | --- |
| A serif font | 71.7% ± 1.0 | 90.5% ± 0.8 |
| A monospaced font | 29.1% ± 1.2 | 38.3% ± 1.5 |
| Capitals | 37.2% ± 1.0 | 48.1% ± 1.2 |
| The same font, words as wide as the capitals | 51.3% ± 1.1 | 99.5% ± 0.2 |

### What they say

1. **The circuit learns to pick the right word part from its picture and a reward,** close to the screen, with no hint about which tile is right. Accuracy falls with distance and is close to guessing at 40 mm.
2. **A still head cannot read, if early vision signals only change.** This follows from the assumption. The measured part is the amount: movements of 1° recover most of the accuracy and 2.25° nearly all of it.
3. **Movement does not sharpen sight here.** With an eye that holds its image, moving and still flies score the same, at every distance and with facets twice as sharp. The project's requirements expect detail finer than the facet spacing. This model has none of the photoreceptor dynamics that Juusola et al. describe, so it does not test their claim.
4. **The mushroom body layer costs accuracy on this task, mostly while learning is young.** After 1,200 answers, learning straight from the eye's channels does better by about 6 points, and so does switching off the inhibition that keeps cells silent. With four times the practice all three come within 2 points of each other (table below). These arms change more than one thing: without Kenyon cells the output has 9,000 graded inputs in place of 2,000 that are on or off, and without inhibition the cells are graded too. With only 160 cells, close to the 8% that are mainly visual in a real fly, it is much worse; that also leaves only 8 active at a time. Fifteen shapes in one font may be too easy to need a sparse code. Larger vocabularies are untested. So is forgetting: each meaning has its own synapses here, so new words cannot overwrite old ones, and protecting old memories is one of the things sparse codes are thought to be good for.
5. **It recognises shapes, not letters.** That is partly built in: each meaning has its own synapses and there are no units for letters, so nothing learned about a letter in one word can help with another. Trained in one font, it drops to near guessing in a monospaced one and does poorly in capitals. The width of a word is a large part of this. The unseen fonts also set wider or narrower words, and the training font itself falls to half when it is stretched to the width of the capitals (table below). Resized to the trained width, the serif font is read almost as well as the trained one; the monospaced font and the capitals stay hard. A blank bar as long as the word scores better than the word in capitals. It does tell a word from a misspelling most of the time, but a template would too.
6. **Learning needs informative reward.** Without dopamine it stays at guessing. With random rewards it scores slightly above guessing. A follow-up run after the main experiment, at 5 mm with other seeds (`tools/exposure-check.mjs`), traced that to exposure: the right part is in every one of its own lineups, a wrong one only in some. Randomly rewarded flies score 30.1% ± 1.7 (standard error) with those lineups and 24.4% ± 1.4 when every part is met equally often.

Point 5 is what critics (Vokey & Jamieson 2014) said of baboons trained to tell words from nonwords (Grainger et al. 2012): familiarity with whole patterns can look like reading. In Ehri's phases of learning to read, using salient visual cues instead of letters is *pre-alphabetic*. That comparison is an analogy.

## Wired as in a real fly

The Reading lab can hatch a fly whose Kenyon cells listen to the eye as a real fly's do. `tools/eye-wiring.py` traces that wiring in MaleCNS v1.0, a published map of every neuron and synapse in one male fly ([Berg et al., 2026](https://male-cns.janelia.org/), CC-BY).

<!-- wiring -->
| | Right side | Left side |
| --- | --- | --- |
| Visual Kenyon cells: γd, α/βp | 172: 107, 65 | 163: 99, 64 |
| Share of all Kenyon cells there | 8.4% | 8.1% |
| Ommatidia of the reader, of 750, that have a real column | 749 | 748 |
| Cells of four types with a published column, for which the trace finds that column or one beside it | 97% to 100% by type | 96% to 100% by type |
| Neurons on the way, and connections between them | 82,659, 5,420,787 | 82,470, 5,045,218 |
| Share of the traced weight that falls inside the reader's eye | 90% | 89% |
| Synapses onto these cells from PAM neurons, and from PPL1 neurons, which signal punishment | 6,268, 1,949 | 5,943, 2,523 |
<!-- /wiring -->

**The cells.** The two types of Kenyon cell known to carry mostly vision, γd and α/βp (Ganguly et al. 2024): about 8% of them.

**The path.** It starts at the cells that come once for every column of the eye and signal brighter (Mi1) or darker (Tm1, Tm2, Tm9). It runs through every neuron of the same optic lobe, the visual projection neurons and the central brain, but not from one Kenyon cell to another. Each step multiplies by the share of a neuron's synapses that the connection holds, with a minus sign for GABA, glutamate and histamine. All paths of up to eight steps are added up; more steps change almost nothing. The result is one weight for brighter and one for darker at each ommatidium, for each cell.

**The eye.** The map numbers the columns on a hexagonal grid, so they fit the reader's own grid without stretching.

**Two things differ from the random circuit.** The cells answer at every head movement, where a random cell listens to one fixed movement. And each cell compares its input with its own usual level, because real cells differ so much in how strongly vision drives them. A model by Abdelrahman et al. (2021) gives a reason to expect that: memory suffers when Kenyon cells differ in excitability, and recovers when their average activity is evened out. The controls get both changes too.

**What is not from the map:** the change-detecting signals, how each neuron responds, the 5% that fire, and the outputs. A real fly's Kenyon cells reach a few dozen kinds of output neuron, not one per meaning. PAM dopamine neurons, which signal reward, do contact these cells.

### Results of the wirings

<!-- wirings -->
Share of right answers after 1,200 practice answers, mean and 95% interval over 20 flies. Guessing is 25%.

| Wiring from eye to memory | At 5 mm | At 12 mm |
| --- | --- | --- |
| Real fly, right side, 172 cells | 99.3% (99.0–99.5) | 84.8% (83.8–85.8) |
| Real fly, left side, 163 cells | 98.9% (98.5–99.2) | 80.6% (79.3–81.7) |
| Places scattered, each cell its own way | 99.4% (99.2–99.6) | 85.5% (84.3–86.7) |
| Places scattered, all cells alike | 98.8% (98.5–99.2) | 75.7% (73.9–77.5) |
| 172 cells with six random places each | 99.5% (99.3–99.7) | 90.2% (89.0–91.3) |
| Real, right side: input compared with zero, not with the cell’s usual level | – | 68.1% (67.1–69.2) |
| Real, right side: random rewards | – | 26.5% (25.0–28.4) |
| Real, right side: no dopamine | – | 25.2% (24.3–26.0) |
<!-- /wirings -->

- **The real wiring can read.** With 172 cells it matches the lab's 2,000 random cells at 5 mm, and nearly at 12 mm (table above).
- **It reads no better than random wiring.** At 12 mm as many cells with six random places each do better, by about 5 points on the right side and 10 on the left. Nor does it learn sooner: in the first 100 answers every wiring is right 27% to 29% of the time.
- **Its order helps, its overlap hurts.** Move every place about at random, the same way for all cells, and accuracy falls by about 9 points. Probably that is because neighbouring ommatidia see similar things, so a cell that adds them up hears more signal and less noise. Move them differently for each cell and the loss is made good, probably because the cells no longer resemble each other. These reasons are read from the controls; neither was measured on its own.
- **The usual level matters most.** When cells compare their input with zero instead, accuracy drops by about 17 points, probably because the most strongly driven cells then fire at everything.
- **It needs reward.** Without dopamine, or with random rewards, it stays at or near guessing.

This is one fly. Its two sides differ by 4 points, about as much as some of the effects, and the intervals cover noise, lessons and, for the controls, the random moves, not other animals. The trace is linear: it says which cells could hear from where, not how they respond. Its exploration (seeds 1001 and 1002) used a slightly different set of cells, those with at least 10 direct synapses from visual projection neurons.

## Limits

- Each tile is shown alone, straight below the eye. Finding words on a page is not modelled. In Simulate, the walking fly's reader also gets this ideal view, not the view from where the 3D fly stands.
- In the main experiment the wiring is random, not taken from a connectome ([Wired as in a real fly](#wired-as-in-a-real-fly) tests one that is). In the connectome, visual Kenyon cells take 1 to 7 inputs, many of them from cells that pool a large part of the view, and some input types are strongly over-represented (Ganguly et al. 2024). Here every input is a point in the picture and all are equally likely.
- The 2,000 cells are all treated as visual. In the fly, most carry smell.
- The learning rule is an abstraction. In the fly, dopamine mostly weakens synapses, compartment by compartment; here one signed error strengthens or weakens each active synapse of one output neuron per meaning.
- “Read” here means picking a familiar shape for a label. There is no sound, no meaning beyond the label, and no building of words.
- Each meaning has its own synapses, so letters learned in one word cannot help with another. People who read are not limited this way.
- Learning rate, noise and softness of choice were not tuned per condition. A different setting might change the order of the ablations.
- The literature figures were taken from abstracts and search summaries. Check them against the papers before citing.

## The cohort for psychometrics

`tools/make-cohort.mjs` gives 600 more flies (seeds 5001 to 5600) between 20 and 1,200 practice answers and a viewing distance between 3 and 24 mm, then one 30-question test, the same for all. `cohort.json` holds their answers. The Psychometric dashboard calibrates them with `telemetry/psychometrics.js`.

Each fly meets the four tiles of a question in its own order. When a fly knows nothing about a meaning all four values tie, and the first version of this data, with one order for everyone, made questions look easier when the right tile came late.

The two questions on one meaning use the same synapses, so they are not independent, as the Rasch model assumes: after ability and difficulty are taken out, what is left over goes together for all 15 pairs (average correlation 0.18, against −0.04 between other questions). Abilities are therefore a little less certain than their standard errors say.

The model also assumes that ability follows a bell curve. 54 of the 600 flies answer all 30 questions correctly, so the test cannot tell the best readers apart and the curve is only an approximation.

## Related work

Found by searching, and read only as abstracts and summaries, so check the papers before citing. None of them teaches a fly to choose written word parts from what its own eye would see, as far as this search showed.

- **A fly connectome on human-designed tasks.** Cho, Kang and Kim (2026, [arXiv 2610.10014](https://arxiv.org/abs/2610.10014)) keep the wiring of MaleCNS v1.0 fixed and train a network on it to do addition and a small language task with a 100-word lexicon. The reader here takes only the path from the eye to the visual Kenyon cells from the same connectome, and one layer learns, but it starts from pixels.
- **How much is in the wiring.** Guan et al. (2026, [arXiv 2609.38665](https://arxiv.org/abs/2609.38665)) ask the same kind of question about walking.
- **The mushroom body as an algorithm for words.** Liang et al. (2021, [arXiv 2101.06887](https://arxiv.org/abs/2101.06887)) use its sparse random code to learn word embeddings from text. Their input is words as symbols, not as pictures.
- **Hobby projects** have trained mushroom-body models on pictures of letters: [FruitFlyBrain_AlphabetTrainings](https://github.com/AscendedStarr/FruitFlyBrain_AlphabetTrainings) and [hae](https://github.com/anupamme/hae). Neither is peer reviewed.

## Sources

- Abdelrahman, N. Y., Vasilaki, E., & Lin, A. C. (2021). Compensatory variability in network parameters enhances memory performance in the *Drosophila* mushroom body. *PNAS, 118*(49), e2102158118. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8670477/
- Caron, S. J. C., Ruta, V., Abbott, L. F., & Axel, R. (2013). Random convergence of olfactory inputs in the *Drosophila* mushroom body. *Nature*. https://doi.org/10.1038/nature12063
- Ehri, L. C. (1995). Phases of development in learning to read words by sight. *Journal of Research in Reading, 18*(2), 116–125.
- Ganguly, I., et al. (2024). Diversity of visual inputs to Kenyon cells of the *Drosophila* mushroom body. *Nature Communications, 15*, 5698. https://doi.org/10.1038/s41467-024-49616-z
- Grainger, J., Dufau, S., Montant, M., Ziegler, J. C., & Fagot, J. (2012). Orthographic processing in baboons (*Papio papio*). *Science, 336*, 245–248. https://doi.org/10.1126/science.1218152
- Juusola, M., et al. (2017). Microsaccadic sampling of moving image information provides *Drosophila* hyperacute vision. *eLife, 6*, e26117. https://doi.org/10.7554/eLife.26117
- Lin, A. C., Bygrave, A. M., de Calignon, A., Lee, T., & Miesenböck, G. (2014). *Nature Neuroscience, 17*, 559–568.
- Orlando, M., & Thissen, D. (2000). Likelihood-based item-fit indices for dichotomous item response theory models. *Applied Psychological Measurement, 24*(1), 50–64.
- Vokey, J. R., & Jamieson, R. K. (2014). A visual-familiarity account of evidence for orthographic processing in baboons (*Papio papio*). *Psychological Science, 25*, 991–996. https://doi.org/10.1177/0956797613516634
