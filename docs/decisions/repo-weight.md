# Repository weight

**Status:** recommendation, waiting for the owner. Nothing has been moved, deleted or rewritten.
**Ticket:** JAY-319

## What is heavy

A clone is about 296 MB: 151 MB in `.git` and 144 MB of files. Measured on `main` at `7c5ead7`:

| Part | Packed size |
| --- | --- |
| Trailers (`docs/trailer`: three films, each as MP4 and WebM) | 61.3 MB |
| Storybook art (`docs/stories`) | 51.5 MB |
| Screenshots | 25.9 MB |
| Research PDFs and page images | 3.1 MB |
| All old versions of everything, in 53 commits | 8.5 MB |

Two things follow.

- **Rewriting history alone would save 8.5 MB of 151.** The weight is in files the latest commit still holds.
- **A third of it is storybook originals nobody sees.** The app shows the 24 small JPEGs (3 MB). The 24 PNG originals beside them (49 MB) are never loaded.

Visitors to the site are not affected: a browser downloads only what a page shows.

## Recommendation

1. **Now:** leave the history alone, and keep new large files out of the repository. Put films and original art in a GitHub release and link to them.
2. **When convenient:** move the 24 PNG originals to a release and delete them from `main`. New checkouts drop by 49 MB. The clone does not shrink yet, because history still holds them.
3. **Only if a small clone matters:** rewrite history once, after step 2, and drop the PNG originals. That takes about 49 MB off `.git`. Moving the films out as well would bring `.git` to about 40 MB.

Step 3 changes the ID of every commit, needs a force push, and breaks existing clones and links to commits. The Zenodo record is a separate copy and would not change. It needs the owner's explicit approval, and a full backup clone first.

## Cost of doing nothing

A clone takes longer. Nothing else breaks. GitHub warns about single files over 50 MB and blocks them over 100 MB; the largest here is 13 MB.
