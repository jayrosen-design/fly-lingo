# Can a fly learn to read from what its own eye sees?

Methods, results and limits of the neural reader. The live version is the app's **Reading lab**. Every number here comes from `results.json`, written by one command:

```
cd tools && node reader-experiment.mjs
```

It takes about 13 minutes on four cores. Everything is simulated. No animal was tested, and nothing here is a finding about real flies.

## Why this exists

In the rest of the app the fly does not read. It knows which tile is right and flips a coin weighted by a memory number, `P = 0.35 + 0.6 m`. The neural reader replaces that with a model that gets only the pixels of four tiles and a reward for the one it picks. It is never told which tile is right.

## Model

`reader.js`, one file, no dependencies. The page and the experiment run the same code.

| Stage | What it does | Where the numbers come from |
| --- | --- | --- |
| Tile | 171 × 150 px of the phone's screen, 28 mm wide, letters about 1 mm in stroke | the app's own tiles |
| Eye | 750 ommatidia 4.5° apart, each blurring over 5° (full width at half maximum), on a flat-screen projection | the project's requirement document; Juusola et al. 2017 |
| Looks | six head movements of 2.25° per tile, 1.5° aiming error, 8% contrast noise | assumptions |
| Early vision | change in contrast since the last movement, minus the neighbours' average, pooled, split into ON and OFF | a standard simplification |
| Kenyon cells | 2,000 cells, six random inputs each, strongest 5% active | Caron et al. 2013; Lin et al. 2014 |
| Output | one neuron per meaning; the value of a tile is the weighted sum of active cells | assumption |
| Choice | softmax over the four values while learning, the highest value when tested | assumption |
| Learning | Δw = η(R − V), η = 0.22, on the synapses of active cells only | the project's rule |

## Experiment

- **Task.** 15 meanings, 21 word parts. Four tiles: the right part and three wrong ones *of the same kind*, so a hyphen or its side gives nothing away. Guessing scores 25%.
- **Training.** 1,200 answers with reward. **Test.** 300 answers with learning off.
- **Flies.** 20 per condition. A fly is a seed for its wiring, noise and lessons. Intervals are 95% bootstrap intervals over flies.
- **Fixed in advance.** The conditions and trial counts were set after exploring with seeds 1001 to 1003, before running seeds 1 to 20. Two design choices came out of that exploration: signalling change instead of the image itself, and 12 mm as the distance for comparisons. The project has no external preregistration.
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

### What they say

1. **The circuit learns to pick the right word part from pixels and reward alone,** close to the screen. Accuracy falls with distance and is close to guessing at 40 mm.
2. **A still head cannot read, if early vision signals only change.** This follows from the assumption. The measured part is the amount: movements of 1° recover most of the accuracy and 2.25° nearly all of it.
3. **Movement does not sharpen sight here.** With an eye that holds its image, moving and still flies score the same, at every distance and with facets twice as sharp. The project's requirements expect detail finer than the facet spacing. This model has none of the photoreceptor dynamics that Juusola et al. describe, so it does not test their claim.
4. **The mushroom body layer costs accuracy on this task.** Learning straight from the eye's channels does better, and so does switching off the inhibition that keeps cells silent. With only 160 cells, close to the 8% that are mainly visual in a real fly, it is much worse. Fifteen shapes in one font may be too easy to need a sparse code. Larger vocabularies are untested. So is forgetting: each meaning has its own synapses here, so new words cannot overwrite old ones, and protecting old memories is one of the things sparse codes are thought to be good for.
5. **It recognises shapes, not letters.** Trained in one font, it drops to near guessing in a monospaced one and does poorly in capitals. A blank bar as long as the word scores better than the word in capitals. It does tell a word from a misspelling most of the time, but a template would too.
6. **Learning needs informative reward.** Without dopamine it stays at guessing. With random rewards it scores slightly above guessing. A follow-up run after the main experiment (`tools/exposure-check.mjs`) traced that to exposure: the right part is in every one of its own lineups, a wrong one only in some. Randomly rewarded flies score 30.1% ± 1.7 (standard error) with those lineups and 24.4% ± 1.4 when every part is met equally often.

Point 5 is what critics said of baboons trained to tell words from nonwords (Grainger et al. 2012): matching whole patterns can look like reading. In Ehri's phases of learning to read, using salient visual cues instead of letters is *pre-alphabetic*. That comparison is an analogy.

## Limits

- Each tile is shown alone, straight below the eye. Finding words on a page is not modelled. In Simulate, the walking fly's reader also gets this ideal view, not the view from where the 3D fly stands.
- Wiring is random with published statistics, not taken from a connectome.
- All Kenyon cells are treated as visual. In the fly, most carry smell.
- Each meaning has its own synapses, so letters learned in one word cannot help with another. People who read are not limited this way.
- Learning rate, noise and softness of choice were not tuned per condition. A different setting might change the order of the ablations.
- The literature figures were taken from abstracts and search summaries. Check them against the papers before citing.

## The cohort for psychometrics

`tools/make-cohort.mjs` gives 600 more flies (seeds 5001 to 5600) between 20 and 1,200 practice answers and a viewing distance between 3 and 24 mm, then one 30-question test, the same for all. `cohort.json` holds their answers. The Psychometric dashboard calibrates them with `telemetry/psychometrics.js`.

## Sources

- Caron, S. J. C., Ruta, V., Abbott, L. F., & Axel, R. (2013). Random convergence of olfactory inputs in the *Drosophila* mushroom body. *Nature*. https://doi.org/10.1038/nature12063
- Ehri, L. C. (1995). Phases of development in learning to read words by sight. *Journal of Research in Reading, 18*(2), 116–125.
- Ganguly, I., et al. (2024). *Nature Communications, 15*, 5698. https://doi.org/10.1038/s41467-024-49616-z
- Grainger, J., Dufau, S., Montant, M., Ziegler, J. C., & Fagot, J. (2012). Orthographic processing in baboons (*Papio papio*). *Science, 336*, 245–248. https://doi.org/10.1126/science.1218152
- Juusola, M., et al. (2017). Microsaccadic sampling of moving image information provides *Drosophila* hyperacute vision. *eLife, 6*, e26117. https://doi.org/10.7554/eLife.26117
- Lin, A. C., Bygrave, A. M., de Calignon, A., Lee, T., & Miesenböck, G. (2014). *Nature Neuroscience, 17*, 559–568.
- Orlando, M., & Thissen, D. (2000). Likelihood-based item-fit indices for dichotomous item response theory models. *Applied Psychological Measurement, 24*(1), 50–64.
