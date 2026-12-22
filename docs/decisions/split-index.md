# Splitting index.html

**Status:** the learning content and the styles are out. The rest needs the owner's approval, because it rewrites most of the page.
**Ticket:** JAY-322

`index.html` holds the markup, 187 cited sources and about 720 KB of script. New parts already live beside it: `reader/`, `telemetry/` and `body/`. The learning content moved to `curriculum/` in December 2026; ten filmed frames of each of eight experiments were identical before and after. The styles moved to `app.css` the same month: all 294 rules, in the same order, with every view's picture identical on a desktop and a phone screen.

## What is left, in order

1. **Dashboards and charts**, which only read the simulation.
2. **One file per experiment**, 20 down to 4. Each has its own section already, but 20 variables are used across sections and get new values as the page runs (`experiment`, `view`, `butterfly`, `speed` and others). Another file cannot assign to an imported variable, so those must first move into one shared object, an edit spread over the whole script.
3. **The fly, brain and camera**, last.

## How each step is checked

Film the affected experiments before and after with `node capture.mjs --exp N --frames 10 --warmup 8`; the digests must match. Then run `npm test`.

## Choice

- **Go on with all three steps.** Easier to work on, at the cost of a large diff and any open branches needing a hard merge.
- **Stop here or after step 1 (recommended for now).** Low risk. Do step 2 for an experiment when that experiment next needs real work.
