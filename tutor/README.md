# Can a model learn to teach the fly?

Two small trained models. The **teacher** picks the print size of every word. The **memory** follows the fly's answers and says how likely the next one is to be right. Both run in the page in Walking, Flying and Touch, and show their workings in Dashboard 4. Everything is simulated. The students are flies made of code, so nothing here says how people learn.

## The lesson

A new [neural reader](../reader/README.md) practises 96 words, three parts each. The teacher chooses one of six print sizes for each word, from 44 px down to 12. It sees the word and which earlier parts were read right. It is not told how well the fly sees, and the class is mixed: flies read from 4, 6, 8 or 11 mm, so the same print looks different to each.

At the end, **reading ability** is the chance of picking the right tile out of four, over all 15 parts and all six sizes. Guessing gives 25%. A fly that practises one size reads little at the others.

## What the lessons show: dopamine is not learning

<!-- lessons -->
Points of reading ability gained per word, by the size it was shown at (4,000 lessons under hand-written rules with random slips). The largest gain in each row is bold.

| Reads from | 44 px | 34 px | 26 px | 20 px | 16 px | 12 px | Most dopamine at |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4 mm | 0.27 | 0.27 | 0.26 | 0.40 | **0.46** | 0.32 | 44 px |
| 6 mm | 0.25 | **0.33** | 0.27 | 0.13 | 0.06 | 0.03 | 44 px |
| 8 mm | **0.25** | 0.21 | 0.06 | 0.02 | 0.00 | −0.01 | 44 px |
| 11 mm | **0.16** | 0.06 | 0.02 | 0.02 | −0.01 | −0.02 | 44 px |
<!-- /lessons -->

A fly releases the most dopamine, Σ(R − V), on the largest print, whatever its eyesight. It learns the most from the smallest print it can still read. So a teacher that chases dopamine keeps everyone on large print.

## The teacher

A Decoupled Decision Transformer (Wang et al. 2026), 48 numbers wide, two layers, four attention heads, about 47,000 weights. One token a word: the word, the word before it, the size shown and which of its three parts were read right. "Decoupled" means the layers never see the return-to-go. Only its latest value is used, to scale and shift the last layer norm. Three things differ from the paper:

- **The return is an estimate of worth, not the raw sum.** What followed a word in one lesson is mostly luck. So a value function is first fitted to all the lessons by Q-learning: how much each size was worth to that fly at that moment, with later words counting less (0.7 a word when it aims for learning, 0.9 for dopamine). The return-to-go is the worth of the size that was shown, less the average over all six. The idea is from the Q-learning Decision Transformer (Yamagata et al. 2022), which swaps in a learned value where it is higher; here it always replaces the return.
- **The value function may see the fly's eyesight; the teacher never does.** It has to work out from the answers which sizes help. The value function is not used once the teacher is trained.
- **Habits are taken away.** A decision transformer copies the teachers it was trained on. The page takes the scores for a high return and subtracts those for a middling one, which leaves how much a good return favours each size.

It learned from two rounds of lessons: 4,000 taught by hand-written rules with random slips, then 6,000 taught by an earlier model with random slips. The discount, `FOCUS` and the choice between versions were set on other flies than those below.

## Does it teach well?

<!-- results -->
40 new flies at each eyesight, the same flies for every teacher (seeds 40001 to 40040, used for nothing else). Mean and 95% interval.

| Teacher | Reading ability, % | Ahead of “move on sooner, 6 of 9”, points | 4 mm | 6 mm | 8 mm | 11 mm | Dopamine |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Trained teacher, aims for learning** | 44.5 (44.0 to 45.1) | 0.6 (−0.1 to 1.3) | 58.3 | 46.9 | 39.7 | 33.3 | 58.6 |
| Move on sooner, 6 of 9 | 44.0 (43.4 to 44.5) | – | 57.6 | 46.9 | 39.0 | 32.4 | 54.7 |
| Move on when mastered | 43.6 (43.0 to 44.2) | −0.4 (−0.9 to 0.2) | 52.4 | 48.3 | 40.4 | 33.4 | 61.2 |
| Fewest right so far | 43.3 (42.8 to 43.8) | −0.7 (−1.3 to 0.0) | 62.7 | 45.3 | 35.6 | 29.7 | 46.3 |
| A new size every 6 words | 42.9 (42.3 to 43.3) | −1.1 (−1.8 to −0.5) | 60.9 | 45.2 | 36.1 | 29.1 | 50.3 |
| Large to small, once | 42.7 (42.1 to 43.2) | −1.3 (−1.8 to −0.8) | 60.8 | 44.9 | 35.7 | 29.3 | 48.7 |
| A new size every word | 42.5 (42.0 to 43.0) | −1.5 (−2.1 to −0.9) | 61.1 | 44.1 | 35.5 | 29.2 | 49.3 |
| Staircase, 3 right in a row | 41.2 (40.6 to 41.8) | −2.8 (−3.4 to −2.2) | 56.9 | 43.0 | 34.9 | 30.0 | 49.5 |
| Random sizes | 40.9 (40.4 to 41.4) | −3.1 (−3.7 to −2.4) | 57.6 | 42.7 | 34.2 | 29.1 | 48.5 |
| **Trained teacher, aims for dopamine** | 36.8 (36.4 to 37.1) | −7.2 (−7.8 to −6.6) | 37.1 | 36.9 | 38.5 | 34.6 | 83.3 |
| Largest print only | 36.6 (36.2 to 37.0) | −7.4 (−7.9 to −6.8) | 37.1 | 36.5 | 38.8 | 34.0 | 85.0 |
<!-- /results -->

- **The trained teacher teaches as well as the best simple rule.** "Move on" shows one size until 6 or 7 of the last 9 answers are right, then the next smaller one. The setting of 6 did best of twelve variants on the validation flies. The trained teacher ends 0.6 points ahead of it, with an interval that includes zero, and 0.9 points (0.2 to 1.7) ahead of the setting of 7. It was never told the fly's eyesight. Some of its training lessons were taught by the setting of 7, with random slips.
- **Chasing dopamine teaches less.** The teacher trained on dopamine found the way to get the most of it: the largest print, for every word. Its flies release about 40% more dopamine than those of the teacher trained on learning, and read 7.8 points worse.
- **It adapts to the fly, in part.** From the answers alone it gives the largest print for 25 of the 96 words at 4 mm and 54 at 11 mm. But at 11 mm it still spends 18 words on the four smaller sizes, from which that fly learns almost nothing.
- **There is little to win.** All teachers but the two that stay on the largest print end within 4 points of each other.
- **This was the second test.** An earlier version, trained on the raw returns, was tested once on 160 other flies and lost to "move on when mastered" by 1.2 points (0.5 to 1.9). It was then improved on validation flies and tested once more, on the new flies above.

## The memory

One mLSTM layer, the matrix-memory cell of xLSTM (Beck et al. 2024), four heads of 8 × 8, with the stabiliser and normaliser of the project's specification. Before each answer it says how likely the fly is to be right. Compared on lessons it was not trained on:

<!-- memory -->
| Predictor | Loss, lower is better | AUC, chance is 0.5 |
| --- | --- | --- |
| Always the average | 0.620 | 0.500 |
| The app's memory rule, one number for each part | 0.613 | 0.561 |
| Counts of right and wrong for each part and size (performance factors) | 0.594 | 0.610 |
| The mLSTM | 0.594 | 0.601 |

1000 held-out lessons, 288,000 answers.
<!-- /memory -->

So the trained memory beats the app's one-number rule and only matches plain counting. Gervet et al. (2020) report the same kind of result for people: with moderate amounts of data, simple count models do as well as deep ones or better. No predictor gets far above chance, probably because the fly is still guessing among four tiles for much of a lesson.

## In the page

- With the **Learner** button on "its own eye", the level is the print size on the phone, as in training. The memory rule cannot see print. For that fly the print stays large and a higher level brings wrong tiles that are closer to the right one, as before. Neither model was trained on the memory rule.
- When the fly's path strays more than 10 units from the straight line to the right tile, the level drops to 1 for the rest of the word. The teacher keeps what it knows of the fly.
- In the page a fly tries again after a wrong answer. In training it had one try. Both models see only first tries.
- **What the teacher aims for** switches to a second model trained on dopamine instead of learning, as the requirement document describes.

The requirement document asks for the memory to run on WebGPU with Tiled Flash Linear Attention kernels. It runs in plain JavaScript instead, in about 0.2 ms an answer on a server processor. Those kernels speed up long sequences by working through them in parallel chunks (Beck et al. 2025). Here one answer comes every few seconds, so there is nothing to chunk.

## Limits

- The gain is measured in one kind of simulated student. Another reader, or other print sizes, would need new lessons.
- Lessons always go through the six words in the same order.
- The two teachers differ in their discount as well as in their aim.
- The papers below were read as abstracts and search summaries, not in full. Check them before citing.

## Files

| File | What it is |
| --- | --- |
| `tutor.js` | The teacher, for Node and the browser |
| `memory.js` | The memory, for Node and the browser |
| `learning.json`, `dopamine.json`, `memory.json` | Trained weights |
| `*-check.json` | What the models said in training, for the test that the page agrees |
| `results.json` | The comparison above |

To repeat it, from `tools/` (Node, and Python with `jax` and `numpy`; about an hour and a half on four cores):

```
node tutor-data.mjs --lessons 4000 --out lessons.json
python train-tutor.py lessons.json first.json --aim learning --relative --discount 0.9
node tutor-data.mjs --lessons 6000 --seed 200001 --teacher first.json --out lessons2.json
python train-tutor.py lessons.json,lessons2.json ../tutor/learning.json --aim learning --value --discount 0.7 --steps 4000
python train-tutor.py lessons.json,lessons2.json ../tutor/dopamine.json --aim dopamine --value --discount 0.9 --steps 4000
python train-memory.py lessons.json,lessons2.json ../tutor/memory.json
node tutor-experiment.mjs --models ../tutor/learning.json,../tutor/dopamine.json --seed 40001 --out ../tutor/results.json
node tutor-table.mjs --lessons lessons.json
```

## Sources

- Beck, M., et al. (2024). xLSTM: Extended Long Short-Term Memory. https://arxiv.org/abs/2405.04517
- Pavlik, P. I., Cen, H., & Koedinger, K. R. (2009). Performance factors analysis: a new alternative to knowledge tracing. *Artificial Intelligence in Education*, 531–538.
- Beck, M., Pöppel, K., Lippe, P., & Hochreiter, S. (2025). Tiled Flash Linear Attention: More Efficient Linear RNN and xLSTM Kernels. https://arxiv.org/abs/2503.14376
- Gervet, T., Koedinger, K., Schneider, J., & Mitchell, T. (2020). When is deep learning the best approach to knowledge tracing? *Journal of Educational Data Mining*, 12(3), 31–54.
- Yamagata, T., Khalil, A., & Santos-Rodriguez, R. (2022). Q-learning Decision Transformer: Leveraging Dynamic Programming for Conditional Sequence Modelling in Offline RL. https://arxiv.org/abs/2209.03993
- Wang, Y., Liu, H., Li, L., Chen, B., Li, A., Zheng, Q., Yang, X., & Li, W. (2026). Decoupling Return-to-Go for Efficient Decision Transformer. https://arxiv.org/abs/2601.15953
