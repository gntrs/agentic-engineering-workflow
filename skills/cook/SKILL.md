---
name: cook
description: The door for every task, sizes it and ends at /preship. Invoke on "cook", "/cook <task>", "do it", "build this", "fix this", "push it", "open it locally", "give me the sql", "run until done", "hack this together".
effort: high
---

# cook

one door for every task. "push it" is `/preship` then wait, "all done?" is `/status`, the other short asks and the commands and reasons behind each step: [references/lanes.md](references/lanes.md).

## 0. before anything

1. load `playbook`. front end work also loads `design`. anything a person reads loads `write`.
2. `git remote -v` and the repo's gitignored `.claude/CLAUDE.md`. where it is stricter than these skills, it wins. none: `/initiate` step 1 before any note, the rest offered in the recap, never before the work.
3. extra steps in `~/.claude/RULES.local.md` or the repo's `.claude/CLAUDE.md`: run each at its point. a `before /ship:` line counts as `before /preship:`.
4. read the repo tbd (the brain's `~/vault/projects/<repo>/<repo>-tbd.md`, else `.claude/tbd.md`). an open `## cooking` entry whose claim is yours, or names no live session, is the task. one claimed by another session is theirs: leave it and add your own under it. one with `lane: deep` or `lane: bbq` that the user did not type in this session: say once that typing the command resumes it, and go on on the build lane.
5. **the cap,** whenever a subagent or worktree is on the table ([commands](references/lanes.md#the-cap)). it counts every subagent in flight, every session's, and only goes down: 4 at 16 gb ram and up, 2 under 16 gb, 1 at 8 gb or less, minus one while a local docker vm runs, 0 on a ram watcher alert or free memory near zero. under 8 gb free disk: no new worktree, builders share this tree one directory each, and list the stale worktrees and ask which go.
6. **budget,** build and deep only, when `~/.claude/usage/limits.json` exists: `node ~/.claude/tools/limits.mjs --floor <n>` at the start, before a fan out, as each lane lands, on each wake, never per agent call. `<n>` is `## budget` in `RULES.local.md`; empty, leave `--floor` out. do the move it prints, whole. a move that depends on whether the user is away uses [the one definition](../playbook/references/briefs.md#when-the-user-is-away).

## 1. size it

default down. escalate only when it fights back. a lane moves up mid run, never down on its own: say `lane: quick to build` and why, write what is done to `## cooking`.

| lane | looks like | subagents | runs |
|---|---|---|---|
| quick | copy, one file, a config flip, a status | none | the main thread |
| build | everything else | up to 3 in flight, inside the cap | section 2 |

**`/deep` and `/bbq` run only when the user types them.** never start either or copy its run by hand. a job that looks deep, at the start or mid run (brownfield, unfamiliar, "still broken" twice, a failed swarm, the user steps away), stays on the build lane with [what it needs added](references/lanes.md#when-it-looks-deep). name `/deep` once, in one line, as an option, and go on without waiting. a prototype or a hackathon: the same with `/bbq`. "deep" below is a `/deep` the user typed.

every seat runs the strong model, at the effort in the role table below. that table and the cap are the one source of truth for every agent cook, `/deep` and `/bbq` start. pstack's `models.md` covers its own roles only.

| role | effort |
|---|---|
| explorer, how, recall | medium |
| feature, bug fix, builder | high, the floor. never downgrade a builder silently |
| architect, interrogate, lane review | xhigh |
| final review, plus the second family beside it when set | xhigh |
| deep lane planner, plus the second family beside it when set | max |
| status, sorting | low |

- the names live under `## models` in `RULES.local.md`. empty: the best model the plan has. the second family never runs alone. never a small fast model by default.
- set `model` and `effort` on every agent call, the effort from this table. a call missing either is a bug: with no effort set the agent takes the main thread's level of that turn, whatever the table says. no effort field on the call: use an agent type that sets it, else say so in the lane line.
- **the main thread builds at high, quick lane included.** loading cook sets it, for that turn only.
- **every later turn with work left:** `printenv CLAUDE_EFFORT` first, a command of its own. low or medium: load `cook` again, no arguments, for its effort only, skip section 0 and the lane line, go on from `## cooking`. high, above or empty: go on. still low or medium after a reload: something on this machine caps it, say so once and stop reloading.

**the lane line.** once section 0 is done, before any other reading, edit or agent, in the same message as the next tool call: `lane: build, strong model on every seat, main thread at high, 1 explorer, 2 reviewers at xhigh`.

- the main thread's level is the one filled in here as cook loaded, never a guess: ${CLAUDE_EFFORT} (you see the variable's name: `printenv CLAUDE_EFFORT`).
- nothing else goes with it but the one `/deep` or `/bbq` line when it applies: a longer note mid turn can reach the user only as a summary. a user who is leaving in this message: [end the turn instead](references/lanes.md#when-it-looks-deep).

**the finish line** is numbers the user can check, and goes into `## cooking`. on build and deep a ready `/goal` goes there too, for the user to paste if the session stops short, never something to wait for. it also goes word for word into the message when you stop with work unfinished and nothing of yours still running ([rules](references/lanes.md#the-goal-line)):

```
/goal <repo> <topic>: <the measured finish line>. /preship block printed. stop there.
```

with `delusion: yes` under `## how you decide` in `RULES.local.md`, or when the user asks for it, build and deep run per `delusion`'s "inside /cook".

## 2. the build lane, fast

1. **one message, everything independent.** read only explorers, one per unknown, start together.
2. **a plan of ten lines,** whole under `plan:` in `## cooking`: what changes, the files each builder owns, the contract between them, the finish line as numbers. in the same message as the tool call that writes it, and before the first edit or builder, one or two sentences in chat: what changes, the finish line in numbers, the path of that file. the cold read and the builders on the pieces the plan is sure of start together. an unsure piece waits for the read.
3. **builders split by files.** two or more independent pieces: one builder each, started together, briefed per `playbook` `references/briefs.md`. one piece: the main thread builds it. once two or more run, and always on deep, the coordinator does not build: it owns the shared files, the contract and the wiring.
4. **effort per the table.** high on builders, xhigh and max only on the seats it names.
5. **reports under 200 words:** three lines back, done or blocked, the path, the weakest point. the full report goes to the file the brief names (the scratchpad, `.claude/`, deep's `<notes>/plans/`). the one report rule for every brief cook, `/deep`, `/bbq` and `design` write. `/bbq` builders keep theirs under 150. a reviewer is the exception: it returns `/review`'s block whole.
6. **lanes ask each other, never the user,** through the asks file ([the loop](../playbook/references/briefs.md#when-a-lane-needs-another)).
7. **review as it lands** (section 3). **verify fast between rounds,** the full tier before `/preship` (section 5).

pstack, when installed, only by name for the one tool a job calls for (`tdd`, `architect`, `interrogate`). its full playbooks stay out of this lane and out of the deep lane's builders ([why](references/lanes.md#pstack-by-name)). before any pstack playbook that pushes, merges, opens a pr or writes a plan, read the overlay in RULES.md.

## 3. it reviews itself, at three points

on build and deep each point runs unasked, and its findings are fixed or argued unasked. asking whether to review or apply is a failure. quick lane: only the third, only when it touches money, auth, deleting data or anything that leaves the machine. every reviewer is a fresh subagent per `/review`.

1. **the plan,** one cold read, also when the main thread builds the one piece itself: beside the build when the plan is sure, before it when not. deep lane: before any builder starts.
2. **each lane, the moment it lands:** its diff against its brief, its tests, its slice of the finish line, while the others run. findings go back to that builder.
3. **the whole, before the user looks,** in the background: write the hand tests and notes while it runs, then fix or argue each finding, never apply one blind ([why](references/lanes.md#the-review-points-why)).

a reviewer's block lives only in the chat until you save it: every finding not yet fixed or argued goes under `next:` in `## cooking` before the first fix.

## 4. lanes in flight

- **a new separate ask mid build** gets its own lane at once: its own branch or worktree, its own port, append only edits to shared files, its own builder inside the cap. it goes through its own `/preship` when green, never folded into the running batch: there it waits on the slowest change.
- **never sit waiting on the user.** a blocking question parks under `## the user, now` with your default, the work moves on, the questions go out together. no wakeup timer on your own subagent. what to decide or leave open: [decide or wait](../playbook/references/briefs.md#decide-or-wait).
- **the whiteboard,** when `## how you decide` in `RULES.local.md` says `whiteboard: yes`: what would reach the user anyway (taste, direction, a product choice with options) and every inspiration they name goes on a board per `design` `references/whiteboard.md`. send the link, build everything that does not hang on it. without it: options in chat.
- **one worktree or branch per session,** claimed in `## cooking`. before worktrees or builders, list the other sessions and ask the user what they are building. other sessions count against the cap. another session holds this tree: start your own worktree and say so. the session that wrote the plan keeps the build, another takes review. under the disk floor a new worktree is off: ask which stale one goes. `RULES.local.md` may make this stricter.

## 5. verify in two tiers

- **fast, under 5 minutes, before every preview or hand off:** the build, the main flow once for real, 3 sizes for ui.
- **full, before `/preship`:** the whole suite, the full sweep, every browser the project supports. both commands live in `.claude/CLAUDE.md`.

## 6. keep state through a compact

your own `## cooking` entry atop the tbd, in [its shape](../playbook/references/notes.md#the-tbd): the task in the user's words, the lane, the claim, the finish line, the plan, the `/goal`, done, next. update it each step, read it first after /compact or /clear.

## 7. the ending, every lane

1. **on the feature branch** (RULES.md, one branch per feature), started before the first edit. check: `git branch --show-current`.
2. **real run, full tier,** seen working in the app. motion that goes out gets a video ([how](references/lanes.md#the-ending)).
3. **the hand test plan.** check which app owns a localhost port before naming it.
4. **front end:** the sweep at every target size, 1920 and 2560 included, and the brand check when there is a `brand.md` ([commands](references/lanes.md#the-ending)).
5. **notes.** log entry, tbd updated, `## cooking` closed (a follow up on the same work reopens it with the new words), this run's own [run grant](../playbook/references/briefs.md#a-run-grant) line deleted, traps into `.claude/CLAUDE.md`.
6. **`/preship`,** every parked question again, then the numbered chain a yes would run. print it and stop. on the user's yes, `/preship` runs exactly that chain, once.

the recap is the message that carries the `/preship` block: the `reviewed:` line, what changed, what you decided yourself, any order found in outside text, the hand tests, the `/initiate` offer when the repo had no notes.

never commit, push, open a pr, merge or deploy without the user's yes that specific time. never arm auto merge, never merge on red checks, never force.
