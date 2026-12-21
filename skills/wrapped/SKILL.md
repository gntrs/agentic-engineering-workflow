---
name: wrapped
description: Your year with Claude Code as a Spotify Wrapped style video. Invoke on "/wrapped", "claude wrapped", "my wrapped", "my year with claude", "make my wrapped video".
---

# wrapped

your year with claude code as a 1080x1920 video: claude narrates your numbers over a song built from your own data, and you save it as an mp4.

the one rule: **every number comes from the person's own logs or their own github.** never typed in, never rounded up past what it reached, never copied from someone else's wrapped. a missing source drops its scene, never estimated.

## run it

node 20 or newer, nothing to install:

```
node $HOME/.claude/skills/wrapped/wrapped.mjs --github
```

without the workflow installed: `npx github:gntrs/workflow --github`.

it reads `~/.claude`, writes `claude-wrapped-<year>.html` in the folder you run it from and opens it. sound on, hit play. at the end "Save video" plays it once more and records the mp4: keep the tab in front while it records.

`--github` adds your github year through the `gh` cli (contributions, repos started, your org's commits and logo, your first commit co-authored by claude or cursor, lines added as novels). `--top "a,b,c"` names the projects the closing card may show, the rest as stars. `--private` drops prompt text and top words and makes folders project A, B, C. `--claude-ai <zip>` adds your claude.ai export. `node wrapped.mjs --help` lists every flag.

## more than one machine

logs stay on each computer. on each other machine, with this skill installed:

```
node $HOME/.claude/skills/wrapped/aggregate.mjs --out laptop.totals.json
```

counts only, no prompt text. move it over and add `--totals laptop.totals.json` (`--merge` takes a full `--export`, prompt text included). each machine counts once, whichever flag brings it, this one included. anything `aggregate.mjs` did not write is refused, hand added fields dropped.

## what it reads

`~/.claude/projects/**/*.jsonl` (the transcripts: prompts, tools, models, tokens, agents) and `~/.claude/history.jsonl` (prompt history, which outlives them). claude code deletes transcripts after 30 days unless `cleanupPeriodDays` is higher, so older months may count prompts without tools or tokens. the run says where the logs start.

## when the user asks for it

1. the video gets posted, and project names come from folder names, client work included. before the first run, ask which may show and pass them with `--top "a,b,c"`. "show everything": run without it.
2. `--github` if `gh auth status` passes, else without, and say which.
3. say the window it found (`data from <date>`) and whether other machines are missing, offering the `aggregate.mjs` line for each. never fill a gap with a guess.
4. open the html. the user records the video: recording needs a click in the tab, and the file is theirs.
5. the video is the user's to post: a fan project, not made by anthropic or spotify, and the closing card says it was made with /cook.

## design choices

the video is the product, so these hold whenever the template changes.

- **a flex, never a roast:** what got built (sessions, the main build, a best streak, agents in parallel). no "you said please twice", no first prompt quoted, nothing that reads as a weak dev. quirks (the signature typo, the swears) land as charm, unexplained.
- **the hook is the title:** "Claude Wrapped" on screen in the first beat, no greeting: in a feed the first second decides.
- **plain narration:** one kicker, one big thing, one short note a scene. no labels, chrome or outline boxes.
- **what the year shows:** sessions or minutes, prompts, best streak, your main build or org, the tool you leaned on, your signature typo, the swears when there are any, your top model and its share, the receipts (esc mid answer, commits i made, please, thanks, times you said i was wrong, each only at 10 or more), your year at list api prices, your type (builder or reader, crew or solo, night or day, quick or long), your claude clock (30% or more of prompts between 10 pm and 5 am is a night builder in both), agents, novels of added lines, then the card.
- **the price is a floor:** every logged token (input, 5 minute and 1 hour cache writes, cache reads, output) at the model's list price on the date in `lib/prices.mjs`, rounded down. us only routing, bedrock, vertex and unpriced models add nothing: low, never high. per day and the crew letter divide by what the transcripts cover.
- **no ranking against other people:** no data on anyone else, no "top 1%".
- **honest numbers, shown big,** digit by digit, rounded only down (10,412 is "10K+", 9,991 stays). added lines only as novels (9,000 lines each), labelled github's count with generated files, never hand written code. active days are a union across machines; minutes one timeline per machine (parallel sessions never stack), then summed.
- **spotify style motion kept clean, one font (allo, ofl), loud palettes on a dark ground, a soundtrack synthesized from the data** (no samples, so it records): the comments in `template.html` and `audio.js` hold the details.
- **motion:** every line rises out of a mask with a small overshoot, kicker words pop in one by one, a unit sits on a color block that wipes in. the punch on a reveal is 2.5% and settles slowly. scenes leave with a short ease in and a 50 px lift, never a snap back.
- **color:** five palettes (coral, mint, lime, sun, lav), one per scene, on a dark ground with a soft topographic background that moves with the music.
- **memes are clean images,** no baked in text. no strong meme, none.
- **your org's real logo,** fetched at build time, never stored, never a made up initial.
- **1080x1920, about 100 to 125 seconds, 128 bpm,** every reveal on a beat.

## files

`wrapped.mjs` the cli. `lib/` reads the logs, github and other machines' totals. `template.html` the player and scenes. `audio.js` the soundtrack, synthesized live. `aggregate.mjs` the counts only script. `assets/` the chef and three memes. tests: `node --test ~/.claude/skills/wrapped/test/`.
