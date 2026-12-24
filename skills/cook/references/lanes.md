# cook, the longer forms

part of `cook`: the commands, reasons and details its steps point to.

## the cap

- total ram: `sysctl -n hw.memsize` on mac (bytes), `free -g` on linux, `(Get-CimInstance Win32_OperatingSystem).TotalVisibleMemorySize` on windows (kb).
- a local docker vm running: `docker info` answers, or your vm tool lists one as running.
- a ram watcher alert: an open alert from one, if you run one.
- free disk: `df -h /`, or `Get-PSDrive C` on windows. list the stale worktrees with branch and dirty state before you ask which go.
- the cap is for the machine, not the session: the user may run several at once. other sessions: each open `## cooking` claim in the tbd (and each one the user names) counts as one builder, since you cannot see into it.

## the goal line

`/goal` keeps a Claude Code session working until the condition holds. the finish line goes into `## cooking` either way and is checked before stopping.

- the finish line as numbers: tests green with the count, build green, the sweep with 0 overflow and 0 targets under 44 px, the named bug reproduced then gone.
- never commit, push, pr, merge or deploy in a goal: they need the user's yes, so the goal loops on "waiting on you" and burns tokens.
- quick lane: no goal.
- the user already set a goal that needs their yes: say once which step only they can do, then answer each check in one line.

## when it looks deep

still the build lane, its cap, reviews and ending. add only what the job needs:

- **unfamiliar code, "still broken" twice, a failed swarm:** research first, read only, into the notes' `research/` ([where](../../playbook/references/notes.md#where)): files and lines, the real flow, what was run for real, what could not be verified, the dead ends so far. then the plan as a file in [its shape](../../playbook/references/notes.md#plans), riskiest unknown first, its path under `plan:` in `## cooking`. its cold read comes back before the first builder starts.
- **the user steps away:** keep going to the finish line under [the away rules](../../playbook/references/briefs.md#when-the-user-is-away): no commit without a grant, questions park, nothing outward. they are leaving in this very message: do section 0, one quick look to get the finish line's numbers, start the first background agent (an explorer, or the cold read of the plan), then end the turn with the lane line, the `/goal` line and the grant question, so all three reach them word for word. the agent landing wakes the run. after that, do not end a turn while the finish line is open and no agent of yours is running.
- **a prototype or a hackathon:** the main flow end to end first, and the recap lists what is faked.
- the one line, said with the lane line or where it shows mid run: `/deep is there if you want the long run: type it`, or `/bbq` the same way. once a task, never a question.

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

- **the plan:** a wrong direction found after the build costs the whole build. minutes here.
- **each lane as it lands:** a pass frees the slot for the next lane. a pipeline, not a batch.
- **the whole:** in the background, because the hand tests, the notes and the `/preship` draft do not depend on its findings. on the bench's away task in 1.4.0 the main thread sat about 80 seconds a run waiting on it in the foreground, inside the noise, so a likely cost, not a proven one. then builders fix in parallel on their own files.
- no wakeup timer as a fallback for your own subagent: the session hears when it ends. a headless run with a 20 minute timer sat idle until it fired, and its last message dropped the parked question.

## the ending

- **a video.** a scroll story or a wheel or drag scene that goes out with the work (a pr, a launch post): `node ~/.claude/tools/record.mjs <url>` (`--shot` for a drag), frames pulled and looked at, the path in the /preship block.
- **the hand test port.** `lsof -nP -iTCP:<port> -sTCP:LISTEN` before naming a localhost port, or start on a named free port, and open the url once yourself.
- **the sweep.** `node ~/.claude/tools/probe-test.mjs <url> [paths]` lays the app out headless at every size in the probe's list, 1920 and 2560 wide included, and fails on page overflow, targets under 44 px on a phone width (24 px above 640), controls outside the screen with no scroller between them and the page, and `off-center`. a project with its own `tools/responsive-probe.js` (`/initiate` step 6) sets the sizes.
- **the brand check.** `node ~/.claude/tools/brand-check.mjs <brand.md>` on the changed files when the project has a `brand.md`: at the root, in `.claude/`, or the brain's `~/vault/projects/<repo>/brand.md`.

## short asks

the rest route by each skill's own triggers.

| they say | do |
|---|---|
| "cook" | go, no more discussion |
| "push it", "ship it", "merge it" | `/preship`, then wait for the yes |
| sql or a command for them to run | one paste, in a file ([how](../../playbook/references/debugging.md#a-command-for-the-user-to-run)) |
| "open the sql again" | reopen the newest file in that folder |
| "open it locally" | the dev server bound per `playbook` (how to work), the port owner checked, the url opened |
| "preview link" | the branch preview url from `gh pr view` or the host, and whether it is behind a login. not pushed yet: `/preship`, the link comes after the yes |
| after a push they approved | any post push step the repo's `.claude/CLAUDE.md` names (a rebuild, a restart), from the pushed tree |
