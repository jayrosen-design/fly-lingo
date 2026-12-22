# Where the word parts should come from

**Status:** needs a decision from the owner. No outside content has been imported.
**Ticket:** JAY-320

The ticket asks for words from LibreLingo or Word Root Workshop instead of the short list written for this app. Checked in December 2026:

| Source | Licence | Problem |
| --- | --- | --- |
| LibreLingo | AGPL-3.0 for the code, archived in November 2025 | Its repository holds only two test courses. No licence is stated there for course content. |
| LibreLingo's Spanish course | CC BY-NC-SA 4.0 | Not English word parts. No English word-parts course was found. |
| Word Root Workshop | MIT for the code | The word data says it is based on a commercial vocabulary book from New Oriental. The MIT licence may not cover it. |

This is a reading of the licences, not legal advice.

## Options

1. **Write our own list, with a reading specialist in the College (recommended).** About 60 parts and 150 words, with meanings in our own words. No licence question, and it can follow the order the College teaches in. The import would be a data file with the same shape as today's `curriculum/words.js`.
2. **Ask the author of Word Root Workshop** where the data came from and whether it may be reused, then credit it on About and in the README.
3. **Use a research list with a clear licence.** MorphoLex, mentioned in the project's reports, is a candidate. Its licence has not been checked.

Until then the README and About keep saying that the curriculum is in the *style* of those projects.
