# The eye that steers the legs

In Walking, one trained layer decides how the fly walks to a word and when it presses, on the physics body and on the posed one. It replaced the script that used to turn the fly toward the word, stop it within reach and start the press.

On the physics body, one fly went to random words one after another without a break, starting each time on one of the four words:

| Steering | Reaches and presses the right word | Average time | Slowest | Foot lands inside the edge by |
| --- | --- | --- | --- | --- |
| Trained layer | 100 of 100 | 2.1 s | 5.2 s | 5.1 mm |
| Trained layer, with the connectome gait | 100 of 100 | 2.4 s | 5.6 s | 4.9 mm |
| The old script | 100 of 100 | 3.1 s | 5.4 s | 10.1 mm |
| Trained layer, eye covered | 0 of 20: it never presses | | | |
| Trained layer, starting anywhere on the phone | 50 of 60 | 4.1 s | 13.8 s | 5.5 mm |

The trained layer is as reliable as the script between words, and faster because it walks and turns at once and presses from the near edge. **It is weaker from far away.** The words cover the lower half of the phone; from the top of it a word is under 1° tall in the eye, and the fly wanders. The page never starts it there: a session begins between the two lowest words, and every later walk starts where the last press was. The posed fly answered 80 questions in a row in the page, the slowest in 7 seconds from question to press.

In practice runs, three training seeds end alike: 99.1%, 98.6% and 99.1% from a word (1,000 tries each). The first is the one used.

## What goes in and what comes out

**In:** the 750 ommatidia of the app's fly eye, 4.5° apart, tilted down 34° as the eye camera is. Each one reports how much of its view the chosen word fills, blurred over 5° (sampled with seven rays). The response saturates, as a photoreceptor's does: it is half its full strength when the word fills a tenth of the view.

**Out:** the stride, the turn, and a press with the left or the right front foot. Each is a weighted sum of all the ommatidia and a resting level, so there are 3,004 weights in all. Dashboard 1 draws them on the eye.

On the physics body, the outputs go to whichever gait is on. With the connectome gait they reach the nerve cord through its descending neurons, so the whole path from the eye to the legs is then learned or wired, not scripted. The posed fly simply moves at the stride and turn it is given, up to 7 units and 4 radians a second.

## How it learned

`tools/train-steering.mjs` starts from weights of zero and pays for touching the chosen word: a half at its very edge, rising to 1 where the foot lands 3 mm or more inside it. Touching another word or walking off the phone pays nothing and ends the try. Nothing shows it how to walk there, and there is no reward for getting closer.

The rule is actor-critic. A second set of weights learns what reward to expect from what the eye sees. When things go better than expected, whatever each output just tried is strengthened; when they go worse, it is weakened. Dopamine is thought to play that part in animals. Here it is an analogy, not a model of those neurons.

One update may move an output only a little. Without that limit, two of three seeds learned the task and then lost it again within a hundred updates, because a word close by fills hundreds of ommatidia and shifts all their weights together.

It practised on a stand-in for the physics body, which runs much faster. Training took 4.1 million steps, or 57 hours of fly time, in about five minutes. The stand-in was measured on the real one: speed and turning follow the commands with a lag of about 0.2 s, and a press lands 0.24 s later, 0.8 mm ahead of the foot. Every practice fly walks and turns at its own rate, and a quarter of them answer like the posed fly, slower and with no lag, so the layer cannot rely on one exact body.

## What it does not do

- **It does not choose the word.** The memory rule or the neural reader does. The eye is told which patch of the screen that word fills, as if attention had picked it out.
- **It does not see letters, light or shadows,** only that patch.
- **It takes the word it touches.** If the foot lands on a different word, that is the fly's answer.
- **One rule was added by hand.** After a press that touches no word, it walks on for 0.3 s before it may press again. Without that, an earlier version of the connectome gait hung about once in 60 answers: the foot hovered just above the glass, and the same press was ordered again and again.
- The pauses for looking at a new question and for the phone's feedback are still timed.

## Check it

`node tools/steering-check.mjs` sends one physics fly to random words and prints how often it gets there; `--cord ../body/cord` uses the connectome gait, `--blind` covers its eye, and `--script` runs the old script. `tools/unit/steering.test.mjs` checks the weights, the eye and a few whole walks.
