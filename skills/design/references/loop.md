# the loop that lands

part of `design`: the depth behind [SKILL.md](../SKILL.md) section 3, and the briefs. rounds fail as "build a guess, show it, get corrected", five times over. the loop removes the guessing: their saves read first (one look often settles dark or light, dense or airy), refs measured, a few live options, their pick held by every builder.

**the gate before the pick:** refs read, `ref-check.mjs` clean, options live and swept, then they go to the user. nothing ships past it until they choose; what does not hang on the look keeps building. "just go" builds on looks copied from products you read, picker left live.

## the options, step 3

when the look is the question (no brand yet, a redesign): 2 or 3 live options on one axis, palette and type first, layout only when layout is the question. the real screen, working, a segmented control swapping them, the current look as one option, the ref shots above. the user picks by looking, not reading.

## without subagents

steps 5 and 8 one surface at a time, step 7 as a separate cold pass with only the artifact, the user's words, the taste file, `brand.md` and the ref evidence in front of you. it is no read: the line stays `diff no`.

## reading a reaction

- "better, but more": keep the direction and push it. do not branch.
- "not better" twice on one screen: the composition is wrong, not the details. three directions, below.
- "still": the last fix did not land. check the served build before fixing again.
- a label that is "off": remove it, do not restyle it.
- "looks good, now do the phone": the desktop is approved, the phone is the next gate.

each one goes into the taste file and the next brief verbatim.

## two "no"s: three directions

every patch keeps the composition, so the rejected layout survives every round. after the second "no" on the same screen the fixing stops and three new pages get built: step 3 with layout as the axis, except a reviewer picks and the user sees one.

what does not count: one "no" with a clear fix (fix it), a "no" about one label, number or line of copy, a "no" on a stale build (check the served build first), a small change on an approved screen (one builder, then the reviewer).

1. **stop.** no third patch. say so in one line.
2. **what it is for, in the user's words:** the one message where they say what they do with it, pasted whole. their core loop becomes the page. never said: ask that one question.
3. **one brief in a file** for every builder and the reviewer, the [directions brief](#directions-brief) below. real data is wired in before the first direction: sample numbers hide what real ones show (a missing value, a price in cents, twelve items where the mock had six).
4. **three directions, each copied from its own read ref.** a direction is what the page is: a decision desk like one product, a gallery like another, a table like a third, never a palette or a font. nothing read behind it is a fourth guess. one builder each, who sees nobody else's work.
5. **each builder looks at its own work** (1920x1080 or the user's screen, 1440x900, 390x844) and stops when the screenshots are good, not when the code runs. three builders fill a laptop: [the sweep on a second machine](whiteboard.md#10-the-sweep-and-where-it-runs).
6. **a fresh reviewer picks,** per its brief below.
7. **one fix round on the pick,** by its builder or a fresh one with the brief and the list, then steps 9 and 10 of the loop.
8. **the user sees one page.** the other two stay beside it as files. the message says what the fresh review picked.

the agent count follows cook's cap. at 2: two builders, then the third. at 1 or none: the three one after another, each from the brief alone without opening the others, the pick as a cold pass with only the brief and the three files.

after a yes the composition is frozen: later rounds are one builder with a short round brief (what they said, what stays exactly, what changes, numbered) and the reviewer again. two "no"s on the pick means new directions, never a patch.

about five agents and an hour before the user sees anything: one long round instead of short ones that keep the rejected layout.

### directions brief

the [builder brief](#builder-brief), with these lines on top. they replace its `surface`, `you own`, `data` and `before you report` lines and add to its `report`; the ref is the direction's.

```
you are building one direction of <page> for <who>. rejected <n> times.
the last word was "<reaction>".
what it is for, their words:
  "<the message where they say what they do with it>"
what they marked on the board, verbatim (when a board ran, whiteboard.md step 5)
rejected: <screenshot paths>. open them. why it failed, my read, not their
  words: <one paragraph>. do not make another one of these.
data: <where it loads from, the fields, what is real, what is thin>
your direction: <letter and name>, copied from <product>. scale and rhythm
  are yours inside its structure.
you own: <one file> and <scratch folder>. port <n>.
every round: the fast tier, then screenshots at a wide desktop, a laptop and
  a phone, judged as the user would, each state clicked through. at least
  three look and fix rounds, then the full tier once at the end.
report, also: the three decisions that matter, what is weakest and the
  copy that is yours.
```

### picking reviewer brief

```
three directions of one page, built from one brief: <brief path>.
you have seen none of the earlier versions. files: <a>, <b>, <c>.
brand: <path to brand.md>. refs: its ## sources rows and evidence folders.

1. serve them, take your own screenshots at a phone and a desktop size.
2. use each one: pick items, change modes, type into fields.
3. for each: what the user will say "no" to, in their voice, most sure first.
4. pick one. say what to take from the other two, if anything.
5. on the pick, check it against brand.md, against its ref evidence, that
   the sweep covered every state, and for true data (no row or number the
   backend lacks).
6. list the fixes the pick needs before the user sees it, numbered.
write the findings to <report path>. send back the pick and the list.
```

## builder brief

one shared brief, one copy per surface with its files filled in, in a file the builder reads.

```
surface: <name>
you own: <exact files>. write nothing else.
build alone with: <command that builds only this surface, if there is one>
brand: <path to brand.md>, its tokens only. brand, token and kit files are
  read only. a value it lacks: derive it from the nearest token and list it
  with why; the lead writes it under ## proposed. a kit bug: list it; the
  lead fixes it once for every screen.
kit: build from brand.md ## components, never drawn from nothing. an
  element it lacks: copy the ref's version and list it. draw empty,
  loading, error, full.
ref: <the ## sources row> and <its evidence folder>, screenshots and
  styles.json first. its structure, never its colors, logo or copy.
  no ref, or unread: stop and say so.
the user's words, verbatim:
  - "<reaction>"
in force: ~/.claude/skills/design/SKILL.md sections 5 and 6 minus what brand.md
  overrides, plus <taste file path>
data: only what <api, table, fixture> returns. no invented rows or kinds.
before you report: build, this surface's flow, the probe at 3 sizes,
  a screenshot at a phone and a desktop size.
brand check: node ~/.claude/tools/brand-check.mjs <brand.md> [changed files]
ref check: node ~/.claude/tools/ref-check.mjs <brand.md>
report: to <report path>: files changed, probe output, both checks (pass
  or the hits), proposed values, what you could not check. send back three
  lines: done or blocked, the path, the weakest point.
```

## reviewer brief

a fresh agent, given only these, never your story of the build. inside `/cook` they go on top of [what `/review` gives its reader](../../review/SKILL.md#what-goes-to-the-reviewer): one agent, the code and the screen.

```
you are reviewing a design before the user sees it. predict what they will
say "no" to, and where it departs from the brand.

the artifact: <preview url or files>
the diff: <git diff <from> <fingerprint>>, all of it, per /review (no cook run:
  leave this line out)
the user's words, verbatim, newest first:
  - "<reaction>"
the taste file: <path>
brand: <path to brand.md>
refs: brand.md ## sources, each with its evidence folder

1. read the diff whole, as /review says. then open the screen at a phone size
   and a desktop size. use it.
2. every place the user will say "no", in their voice, with the screen and
   element, most sure first.
3. against brand.md: color roles (accent only on the mark, the primary
   button, the selected state), type, radius, voice, logo, each
   brand-check-ignore line and its reason, the kit (a hand-rolled copy of a
   ## components row is drift), gradients (one built from brand colors still
   passes brand-check.mjs, so check it here).
   each departure: intended (proposed, approved) or drift.
4. each surface's ref evidence beside the screen. no ref, no evidence,
   unread, a structure departing without a reason, or an element in neither
   the kit nor the ref is a finding.
5. every state: screens, open menus and sheets, empty, loading, error, long
   content. name any never drawn or broken. inside /cook the full sweep runs
   beside this read or after it: missing is not a finding.
6. true data: any row, kind, metric or number the backend does not have.
7. less: anything that could go.

return /review's block: read (what you opened, counted by you), verdict (ship,
fix these or redo), the user's likely no in one line, why, the numbered
fixes, code and screen in one list, not checked.
```

## fixing in parallel

split the findings by file owner: each builder gets only its findings and files. drift goes to the user once (code or brand.md, which is right), then to the file's owner. after all land: the fast tier, screenshots, the preview on this machine again. a hosted one or a tunnel waits for the printed chain. a redo goes back to the options with the user, not to the builders.
