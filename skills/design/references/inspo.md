# inspo: finding, reading and recording real products

part of `design`, behind [SKILL.md](../SKILL.md) section 2: the brand gives the values, the ref gives the layout.

## where refs come from, in order

1. **what the user gave you:** a link, a screenshot, a file, a board, their live site, their other apps, a screen they liked. those beat any outside ref.
2. **what they saved:** a moodboard, liked posts, bookmarks, links from an earlier conversation.
3. **competitors and similar software, found by you.** ask once: "what do your users use today, or who are your closest competitors?". no answer, or "just go":
   - search the category ("<what it does> app", the app store's top results, the user's links and theirs), open two or three, pick the best per surface (the list from one, the editor from another).
   - the query and the pick go under `## sources`, marked yours, so the user can swap it.

## read it, keep the evidence

`node ~/.claude/tools/ref-read.mjs <url> --surface <name>` saves screenshots at 390 and 1440 and the computed styles to `.claude/refs/<host>-<date>/`, and prints the `## sources` row.

- **behind a login:** `--storage .claude/run/state.json` from a logged in session (it holds cookies, so only in the ignored `.claude/run/`), or its shipped css, or values marked inferred.
- **a screenshot or file the user gave:** `ref-read.mjs <file> --surface <name>`, marked `user pic`, values inferred by eye. pics count as real: they are the user's own pick.
- **motion:** record frames (a screen recording or per frame screenshots) into the same folder, and read timing and overshoot off them.
- **could not open it:** the row stays `unread`, that surface is not built, and the user is asked for screenshots or a logged in session. never values from memory.
- **open source refs:** read the license. AGPL means look only, never copy code. MIT can be copied with the notice.

## the row

one schema, in `brand.md` under `## sources`:

| surface | ref | how | evidence | date | values |
|---|---|---|---|---|---|
| people list | https://example.com/app | read | .claude/refs/example.com-2026-11-04 | 2026-11-04 | rows 40px, hairline alpha 0.08, Inter 14px |

**how** is `read`, `user pic`, `user file` or `unread`. **evidence** is the folder or file it saved: `ref-check.mjs` fails a row whose evidence is missing. the user's reaction to a ref goes into the taste file.

## what past rounds teach

- a first round that misses on fonts and background together means the refs were not read. back to the brand and section 2.
- one ref per surface beats a mood board of ten. ten refs average into nothing.
- a phone layout squeezed from desktop is rejected on sight.
- a first build full of info gets called useless. cut it to what is used.
