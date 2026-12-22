# Splitting index.html

**Status:** first step done. The rest needs the owner's approval, because it rewrites most of the page.
**Ticket:** JAY-322

`index.html` holds the styles (26 KB), the markup, 187 cited sources and about 720 KB of script. New parts already live beside it: `reader/`, `telemetry/` and `body/`. The learning content moved to `curriculum/` in December 2026; ten filmed frames of each of eight experiments were identical before and after.

## What is left, in order

1. **Styles** to `app.css`. No code changes.
2. **Dashboards and charts**, which only read the simulation.
3. **One file per experiment**, 20 down to 4. Each has its own section already, but 20 variables are used across sections and get new values as the page runs (`experiment`, `view`, `butterfly`, `speed` and others). Another file cannot assign to an imported variable, so those must first move into one shared object, an edit spread over the whole script.
4. **The fly, brain and camera**, last.

## How each step is checked

Film the affected experiments before and after with `node capture.mjs --exp N --frames 10 --warmup 8`; the digests must match. Then run `npm test`.

## Choice

- **Go on with all four steps.** Easier to work on, at the cost of a large diff and any open branches needing a hard merge.
- **Stop after step 1 or 2 (recommended for now).** Low risk. Do step 3 for an experiment when that experiment next needs real work.
