---
name: review
description: Fresh eyes, a cold subagent predicts the user's "no" on a plan, diff or demo. Invoke on /review, "is this the best outcome", "second pair of eyes", "review the plan".
---

# review

the reviewer did not watch the work happen, which is the point: it gets the artifact and the bar, never the story. its one job: predict what the user will say no to, before they see it.

## what goes to the reviewer

one subagent, read only, on cook's table: the lane review row for a plan or one lane, the final review row for the whole or a demo. its prompt holds only:

1. **the target.** a plan: its path (on the build lane, the `plan:` block in `## cooking` and nothing else of that entry). one lane: its diff and its brief. the whole: the branch name and `git diff main...HEAD` plus uncommitted changes, or the pr number. a demo (from `/bbq`): the running url and the demo path, walked, not read.
2. **the user's words, verbatim**, from the `## cooking` entry or the plan's first section, plus any reaction to an earlier round. never a summary.
3. **where to read the bar:**
   - `~/.claude/RULES.md`
   - `design` for anything visual, `write` for anything a person reads
   - `playbook` for how the user works
   - the repo's `.claude/CLAUDE.md`
   - the taste file and, with the brain, the repo hub ([where](../playbook/references/notes.md#where))
4. **the question:** predict the user's no. is this the best outcome for what they asked, or just a working one.

nothing else: no transcript, no "here is what we tried", no defence of choices. if the reviewer needs the why, the code or the plan should already say it.

## what the reviewer is told to do

- run it, do not just read it: tests, the build, the app if it can start. say which. a plan is read against the code, never prototyped: no browser, no sweep, no copy of the app.
- check the ask against the result line by line. missing, extra, or misread.
- hunt the edge case most likely to bite: empty, twice, offline, phone width, the slow path.
- check taste: does it look and read like what the user ships, or like a generic ai page. what can still go.
- check every rule in RULES.md against the result, hand tests and the sweep included.
- a plan: also whether the exit predicate would catch the failure, and whether the riskiest phase runs first.
- return, with every finding in it, no word cap. anything your own run showed wrong (a 5xx, a stack trace, a wrong answer) is a finding, however small. on main too: say so, never leave it out:

```
verdict: ship | fix these | redo
the user's likely no: one line, in their register
why: one or two lines
fix:
1. file:line, what is wrong, what right looks like
2. ...
not checked: what it could not run and why
```

`redo` means the approach is wrong, not the code. it says what approach instead.

## then

the reviewer changes nothing: no edits, no commits.

- **inside a cook or bbq run:** the caller does not stop on the verdict. each finding goes to the builder that owns those files, fixed or argued unasked, and the verdict goes into the `reviewed:` line.
- **called by the user alone:** show the verdict as returned, one line on top only if you disagree, and why. start no fix: the user picks the items, then it goes through `/cook`.
