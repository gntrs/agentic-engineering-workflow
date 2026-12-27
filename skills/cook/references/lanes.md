# cook, the longer forms

part of `cook`: the commands, reasons and details its steps point to.

## the cap

- total ram: `sysctl -n hw.memsize` on mac (bytes), `free -g` on linux, `(Get-CimInstance Win32_OperatingSystem).TotalVisibleMemorySize` on windows (kb).
- a local docker vm running: `docker info` answers, or your vm tool lists one as running.
- a ram watcher alert: an open alert from one, if you run one.
- the memory line, about 1 gb that can still be handed out. under it the cap is 0: `sysctl -n kern.memorystatus_level` under 10 on mac (percent; the "free" of other tools sits near zero in normal use), the `available` column of `free -m` under 1000 on linux, `(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory` under 1000000 on windows (kb). measure it when you need an agent, and say the number when it stops one.
- a reader and a browser at once: a free place each, and twice the memory line, measured as the reader starts. not there: the look and the sweep first, one engine at a time, what they show fixed, then the reader. there, at a cap of 2: one engine at a time beside the reader. it changed since the lane line: say so in one line and in the log entry. look for an alert again before you open the browser. there is one: the reader goes on, the browser waits for it. your own builders hold every place: the reader takes the first that frees.
- a docker vm alone never takes the cap to 0: one agent at a time still runs, the reader first.
- free disk: `df -h /`, or `Get-PSDrive C` on windows. list the stale worktrees with branch and dirty state before you ask which go.
- the cap is for the machine, not the session: the user may run several at once. other sessions: each open `## cooking` claim in the tbd (and each one the user names) counts as one builder, since you cannot see into it.

## the usage limits

`node ~/.claude/tools/limits.mjs --floor <n>`. `<n>` is `## budget` in `RULES.local.md`; empty, leave `--floor` out. a move that depends on whether the user is away uses [the one definition](../../playbook/references/briefs.md#when-the-user-is-away).

## the goal line

`/goal` keeps a Claude Code session working until the condition holds. the finish line goes into `## cooking` either way and is checked before stopping. the user pastes it, or not: never wait for it.

- the finish line as numbers: tests green with the count, build green, the sweep with 0 overflow and 0 targets under 44 px, the named bug reproduced then gone.
- never commit, push, pr, merge or deploy in a goal: they need the user's yes, so the goal loops on "waiting on you" and burns tokens.
- quick lane: no goal.
- the user already set a goal that needs their yes: say once which step only they can do, then answer each check in one line.

## when it looks deep

still the build lane, its cap, reviews and ending. add only what the job needs:

- **unfamiliar code, "still broken" twice, a failed swarm:** research first, read only, into the notes' `research/` ([where](../../playbook/references/notes.md#where)): files and lines, the real flow, what was run for real, what could not be verified, the dead ends so far. then the plan as a file in [its shape](../../playbook/references/notes.md#plans), riskiest unknown first, its path under `plan:` in `## cooking`. when [section 3](../SKILL.md#3-it-reviews-itself) gives the plan a cold read, it comes back before the first builder starts.
- **the user steps away:** keep going to the finish line under [the away rules](../../playbook/references/briefs.md#when-the-user-is-away): no commit without a grant, questions park, nothing outward. they are leaving in this very message: do section 0, one quick look to get the finish line's numbers, start the first background agent (an explorer, or the plan's cold read when it gets one), then end the turn with the lane line, the `/goal` line and the grant question, so all three reach them word for word. the agent landing wakes the run. after that, do not end a turn while the finish line is open and no agent of yours is running.
- **a prototype or a hackathon:** the main flow end to end first, and the recap lists what is faked.
- the one line, said with the lane line or where it shows mid run (nothing longer: a long note mid turn can reach the user only as a summary): `/deep is there if you want the long run: type it`, or `/bbq` the same way. once a task, never a question.

## the build lane, why it is shaped so

built for wall clock: the outcome of a long run without its machinery.

- **one message.** never one agent, a wait, then the next. nothing unknown: no explorer. explorers and reviewers run beside a builder when they read different things; wait for an explorer only when the build depends on its answer.
- **the plan in `## cooking`,** its gist in chat, not a document of its own.
- **one piece, no builder.** a second agent is slower on a one file change, on anything that needs the context already in the main thread, and when two would write the same file.
- **the main thread stays off the pieces** once two or more builders run: a main thread that builds and coordinates fills its context, gets compacted and loses the run.
- **effort.** a skill's `effort` overrides the session both ways, so a session at xhigh or max drops to high for the turn that loads cook, and the next turn (the user's message, an agent landing) is back at the session's `/effort`. xhigh or max on every seat doubles the wait and changes nothing.
- **short reports.** a coordinator full of pasted reports gets slow and forgets the plan.

## pstack by name

`tdd` on a bug that reproduces, `architect` when the shape crosses a module boundary or cannot be undone, `interrogate` on a contested diff. say in the lane line when one is in play and why.

pstack's full feature playbook loads poteto-mode (about 1,900 words) and the playbook, then runs `architect`, a worktree per delegate, a build, verify and commit per unit, a rebase and its own pr flow: a one feature task takes an hour.

## the review points, why

- **the plan:** a wrong direction found after the build costs the whole build. minutes here. one piece in `optimized` goes without: timed on 5 runs of one feature, the read landed when the build was done, and a quarter to a third of the run came after it. the input pass and your own look at the screen hunt for the kind of fault it found. the whole diff still gets its read, before the block.
- **each lane as it lands:** a pass frees the slot for the next lane. a pipeline, not a batch.
- **the whole:** the one read `optimized` keeps on one piece. 19 were timed: a median of 3:16, the longest 8:00, and 18 said `fix these`. it runs beside your checks because none of them needs its findings: over 5 timed runs with the browser first, the main thread spent a median of 1:15 there, then stood still for 2:28. one small race, 3 runs a task, found no saving on small tasks. then builders fix in parallel on their own files.
- no wakeup timer as a fallback for your own subagent: the session hears when it ends. a headless run with a 20 minute timer sat idle until it fired, and its last message dropped the parked question.

## while the reader reads

the reader runs the code too, in the same folder.

- **as it starts,** `reader on <read> since <date's output>, code still` goes under `next:`. the app you will look at runs already: [its prompt](../../review/SKILL.md#what-goes-to-the-reviewer) needs the url.
- **still** means every file git does not ignore. shots and scripts go in `.claude/run/`. one saved in the tree: move it there, or it goes out unread.
- **what waits:** a build or a suite that shares its output, port or database with the reader or the running app ([the trap](../../playbook/references/debugging.md#learned-the-hard-way)) runs before the read or after it.
- **hung:** no verdict 20 minutes on when you next look (a guess, well past the longest timed). stop it, it read nothing. hung or dead: fix what you already found, then start the next.

## the ending

- **a video.** a scroll story or a wheel or drag scene that goes out with the work (a pr, a launch post): `node ~/.claude/tools/record.mjs <url>` (`--shot` for a drag), frames pulled and looked at, the path in the /preship block.
- **the hand test port.** `lsof -nP -iTCP:<port> -sTCP:LISTEN` before naming a localhost port, or start on a named free port, and open the url once yourself.
- **the sweep.** `node ~/.claude/tools/probe-test.mjs <url> [paths]` lays the app out headless at every size in the probe's list, 1920 and 2560 wide included, and fails on page overflow, targets under 44 px on a phone width (24 px above 640), controls outside the screen with no scroller between them and the page, and `off-center`. a project with its own `tools/responsive-probe.js` (`/initiate` step 6) sets the sizes. two engines, with [room](#the-cap): [one command, side by side](../../design/references/verify.md#two-tiers).
- **the brand check.** `node ~/.claude/tools/brand-check.mjs <brand.md>` on the changed files when the project has a `brand.md`: at the root, in `.claude/`, or the brain's `~/vault/projects/<repo>/brand.md`.

## short asks

the rest route by each skill's own triggers.

| they say | do |
|---|---|
| "cook" | go, no more discussion |
| "push it", "ship it" (a push), "merge it" | `/preship` ([the gate](../../preship/SKILL.md#the-gate) says whether a cold read runs first), then wait for the yes |
| sql or a command for them to run | one paste, in a file ([how](../../playbook/references/debugging.md#a-command-for-the-user-to-run)) |
| "open the sql again" | reopen the newest file in that folder |
| "open it locally" | the dev server bound per `playbook` (how to work), the port owner checked, the url opened |
| "preview link" | the branch preview url from `gh pr view` or the host, and whether it is behind a login. not pushed yet: `/preship`, the link comes after the yes |
| after a push they approved | any post push step the repo's `.claude/CLAUDE.md` names (a rebuild, a restart), from the pushed tree. one that sends, posts or changes anything past this machine: only from the printed chain |
