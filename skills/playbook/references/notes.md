# notes, per repo

part of `playbook`. where plans, the log and open items live, and their shapes.

## where

the brain if installed (`~/vault/projects/<repo>/`, see `brain`), else the repo's gitignored `.claude/`. same shapes in both; only the names differ.

| what | with the brain | without |
|---|---|---|
| hub: what it is, where it lives, links to everything | `<repo>.md` | the repo's `.claude/CLAUDE.md` |
| log, newest first | `<repo>-log.md` | `.claude/log.md` |
| open items | `<repo>-tbd.md` | `.claude/tbd.md` |
| plans | `plans/<date>-<topic>-plan.md` | `.claude/plans/<date>-<topic>-plan.md` |
| research | `research/` | `.claude/research/` |
| decisions and taste | `~/vault/decisions/`, `~/vault/taste/taste.md` | `.claude/plans/`, `.claude/taste.md` |
| who the user is, preferences, corrections, machine gotchas | `~/vault/memory/` | Claude's own memory |
| sql or a shell command the user runs by hand | the repo's `.claude/sql/`, shell in `.claude/run/` | the same |
| one repo's traps, commands, branches, standing exceptions | the repo's `.claude/CLAUDE.md` | the same |
| personal settings, lessons for every repo | `~/.claude/RULES.local.md` | the same |

without the brain, check the notes files are ignored before writing the first one: `git check-ignore -q .claude/tbd.md && echo ignored`. not ignored: `/initiate` step 1. none of it is ever copied into a commit, a pr or a release.

## the log

newest first. one entry per session, written as the work happens:

```
## 2026-01-15, feat/export-csv
- asked: <the task, in the user's words>, <the mode>
- changed: csv export on the reports page, streaming, 3 new tests
- checked: `npm test` 41/41, exported a 10k row report by hand, opened it in a spreadsheet app
- reviewed: plan no. diff yes, fix these, 8d21f4c..5b07ae91c3d2, 2 fixes after it, not read again, now 3f9c1e07ab42
- read: 8d21f4c..5b07ae91c3d2, 6 files, 214 lines
- open: exports over 50k rows untested, the empty state copy is a placeholder
```

date, branch, the ask, what changed, what was checked and how, [the `reviewed:` line](../../preship/SKILL.md#the-reviewed-line), the mode in it when nobody read the diff, the reader's `read:` line under it when one did, what is open. a push in a later session has only the ask, the mode and the `reviewed:` line to go on. short lines, facts only, commit shas when there are any. a session that ends without an entry has lost its trace.

## the tbd

open items as checkboxes, grouped by who moves next:

```
## cooking
task: <the task, in the user's words>
lane: build, <the mode>
claim: <session>, feat/export-csv, <folder>
finish line: <the numbers that mean done>
plan: <the build lane's ten lines, or the path to the plan, when there is one>
goal: <the ready /goal line, build and deep>
done: <the steps done>
next: <the one next step, and every review finding still open>

## the user, now
- [ ] set `EXPORT_BUCKET` in the production env

## waiting on someone else
- [ ] design review of the empty state (<who>)

## to build, on the next cook
- [ ] exports over 50k rows

## ideas
- [ ] scheduled exports
```

- the `## cooking` entry sits at the top while a task is live, so a compact, a clear or a crash resumes without the user retyping the task. close it when the work ends.
- each item links the plan section it came from.
- sql the user must run: [a command for the user to run](debugging.md#a-command-for-the-user-to-run). the tbd points to the file.

## plans

`<date>-<topic>-plan.md`. the first line links the hub, log and tbd. the shape:

- what to build, what not to build, why, the end result.
- a done line that is checkable: a command, a count, a screenshot, never "works well".
- an **edge case register**: id, case, what stops it, phase, how it is proven, status.
- decisions only the user can make, in their own table with your pick named.
- phases, each with its own measured done line.

the plan file in Claude Code's plan mode, if one is used, is a pointer to this file, never the plan itself.

## names

unique and dated. `plan.md` alone is never a name. default branch name is `main`, never `master`.
