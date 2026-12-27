# verify: the tiers, the tools, thresholds, contrast, browser traps

part of `design`. each tool documents its flags and exit codes in the comment block at its top (`~/.claude/tools/<tool>`). this file is when to run them and what to do with what they say.

## two tiers

what each holds: [SKILL.md](../SKILL.md) section 7. each is one command in the repo.

- **fast:** `PROBE_SIZES=320x690,390x844,1440x900 node ~/.claude/tools/probe-test.mjs <url> [paths...]`, the brand check on the changed files, `ref-check.mjs`, and no console errors. it keeps previews small and frequent: the full sweep on every one pixel change is what makes iteration slow.
- **full:** the probe at every size, in chromium and webkit (webkit buttons do not inherit the page font, so 11 px button text shows only there, and a native `<select>` is about 23 px tall without its own height). the brand check on every file the work touched. both engines in one command, side by side, each with its own exit code (bash. no bash, or room for one engine at a time: run the probe twice, the second with `PROBE_BROWSER` set to `webkit`):

```
w=$(mktemp); PROBE_BROWSER=webkit node ~/.claude/tools/probe-test.mjs <url> [paths...] >"$w" 2>&1 & p=$!
node ~/.claude/tools/probe-test.mjs <url> [paths...]; c=$?; wait $p; k=$?; cat "$w"; rm -f "$w"; echo "exit: chromium $c, webkit $k"
```

## the probe

a copy in the project at `tools/responsive-probe.js` sets its `SIZES`: the devices it runs on, phones first, each phone twice (full height, toolbar showing). `probe-test.mjs` from the project root takes only that copy's `SIZES`; the probe itself stays the installed one, so updates reach every project.
- **an intended scroller** (a chip row, a carousel, a board on a phone) carries `data-probe-scroll`. never reflow it into a stack to quiet the probe, never hide overflow with `overflow-x: hidden`: the probe reports what it cuts off.
- **hit areas** are measured on the control's own box: a smaller look sits inside a 44 px box with padding, never a `::before` the probe cannot see.
- **`data-probe-skip`** on anything to ignore, with a comment saying why.
- **opacity 0** (an unrun reveal) is counted, not measured: reveals off for the sweep, or a `probeAll({ steps })` walk that opens them.
- **screens behind clicks:** `probeAll({ steps })`, pasted in a console or from your own playwright runner (header of `~/.claude/tools/responsive-probe.js`), each step waiting for what it opened, never a fixed sleep. `probe-test.mjs` walks urls only, so a state it must see gets a url. **behind a login:** `PROBE_STORAGE=.claude/run/state.json` (a playwright login state, cookies included, so it stays in the ignored `.claude/run/`), or the probe pasted in a logged in tab's console.
- console errors are not collected: read them in devtools or your runner.

## the brand check

`node ~/.claude/tools/brand-check.mjs <brand.md> [changed files]` from the project root.

- **"0 hits"** means color, face, radius and shadow are on brand, nothing more: sizes, weights, spacing and percent radii are unchecked, and a gradient of brand stops passes.
- **it misses** named colors in plain props (`<Icon color="red">`), react native `StyleSheet.create`, arbitrary classes like `bg-[tomato]`: the reviewer's.
- **changed files only.** vendor and third party css are not the brand's. a changed file is checked whole, old hits included. a folder run on an older app is an audit, not a gate.
- **a hit is a question, not a fix:** [brand.md](brand.md#gaps-drift-and-allow).

## the recording

a screenshot cannot show a scroll story or a scene moving on wheel or drag: `node ~/.claude/tools/record.mjs <url>` records one, for the real run and anything going out (a pr, a launch post). it walks by wheel and drag only (`--shot`); clicks and hovers need a person. the `-web.mp4` stays under github's 10 MB. exit 1 is a frozen video that proves nothing. **look at it:** pull a few frames (`ffmpeg -ss 5 -i x.mp4 -frames:v 1 f.png`) and read them, since the numbers say it moved, not that it looks right.

## coverage, or the sweep lies

a sweep only covers what it walked, and reports clean on what it skipped.

- list every state first: each screen, open menus, sheets and dialogs, empty, loading, error, long content, logged out. one the sweep must see (an open panel) gets a url, swept as a path.
- the report's rows equal sizes times states. check it.
- the fresh reviewer checks the list against the app, not the report.

## phone thresholds that have held

- header at most 56 px. sections: [SKILL.md](../SKILL.md) section 7.
- hero at most 1.1 screens, the product's top edge above the fold on a common phone.
- anything that moves overlaps text by 0 px.
- a state change (a key press, a toggle) moves nothing below it.

## phone specifics that bite

- `svh` units, `viewport-fit=cover` and safe area insets, an html background for the rubber band, hover only on hover devices, any per os attribute set before paint.
- anchors under a fixed header: scroll padding plus a scroll margin puts them far too low. one, not both.
- deep links jump again after `document.fonts.ready`: fonts can shrink the page after load.
- headless cannot verify, so it goes in the hand test: `svh` with real toolbars, the status bar inset, blur cost on a mid range android, rubber band color, fast flings.

## contrast, measured under the glyph

- measure the pixels behind each glyph, not the token pair. darker muted ink and a soft glow behind small white type over an image took one page from dozens of faults to zero.
- white on a light warm image can sit near 1.5:1. measure, then switch to ink.
- in a hidden tab a theme change does not recalculate inherited colors, so a contrast audit invents faults. set the theme before load.

## no browser, or not web

- a ref that will not load or sits behind a login: [inspo.md](inspo.md#read-it-keep-the-evidence).
- native apps: the simulator or emulator at the smallest and largest device, each at the default and the largest dynamic type. the probe is web only, the brand check reads web and react native: swift, kotlin and dart go to the reviewer.
- no browser at all: [the no browser fallback](../../playbook/references/debugging.md#verifying-front-end-work-with-no-browser), the hand test carries the sweep, and every number not measured is labelled derived or unseen.

## browser traps

the general ones: [debugging.md](../../playbook/references/debugging.md#browser-traps). what design adds:

- playwright headless chromium is an honest phone renderer (`devices['iPhone 14']`). run webkit too: it finds real faults (a dropped smooth scroll on ios).
- old headless chromium fires no animation frames: use the new headless mode. transitions do not advance under virtual time: prove them with `document.getAnimations()`.
- scroll driven ui is verified with real wheel input, and motion faults by recording every frame's rect under it ([motion.md](motion.md#traps)).
- an intermittent fault gets blamed on the last change: run the baseline twice before reverting anything.
- a screenshot you are sent can be newer than the code you read, not only older: check before dismissing it.
