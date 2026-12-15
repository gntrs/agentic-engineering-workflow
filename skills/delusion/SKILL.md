---
name: delusion
description: A way to brief an agent so it does not stop at the first thing that works. Set the bar past what looks possible, make it find the ceiling before it picks an approach, accept "impossible" only with proof, and hold it honest with guards. Invoke on /delusion, "delusional", "100x it", "dont underachieve". Inside cook only when RULES.local.md says `delusion: yes`: it costs more per run.
---

# delusion

agents underachieve. they take the first approach that works, call it done, and argue that more is impossible. this is the brief that stops that: a bar past the safe answer, the ceiling found first, no early stop without proof, and guards so the ambition cannot cheat. evidence and its limits: [references/source.md](references/source.md).

## the brief

```
goal: <the bar> (a number: on the worst of 3 runs of <command>). not the first version that works, the best one.
before you pick an approach:
- what would the ideal look like? what is the real limit, and what sets it?
- name at least two approaches and why you picked one.
if you think the bar is impossible, show the floor: the best you got and the proof of what blocks the rest.
guards:
1. don't touch <tests, fixtures, eval set, golden files>: no edit, skip or delete.
2. measure it: a number gets 3 runs before and 3 after, claim the worst. no number: every check, before and after where there is a before.
3. <behavior, output, api> stays the same for every input, not only the test data.
```

## the rules

1. **the bar is past the safe answer.** a number to move gets an absurd one: 10x, 100x, half the cost, half the code. a task with no number gets its ideal in words: every edge case handled, nothing left to clean up. never "faster", "better", "improve it".
2. **the ceiling first.** the agent says what the ideal looks like and where the real limit is before it writes code. the first idea is one of at least two.
3. **impossible needs proof.** the floor is the best result plus what blocks the rest: a profile, a failing case, a hard limit. one try and a paragraph is not a floor.
4. **never the bar without the guards.** the bar alone gets an argument and an early stop, or a goal met by cheating.
5. **the judge is frozen.** name the files. a goal met by editing the tests is no goal.
6. **measure, report the worst.** a number gets 3 runs before and 3 after, and the claim is the worst run (the slowest, the most expensive, the biggest). no number: every check, before and after where there is a before.

## on or off

it costs more: on the bench a run cost about 10 times a plain ask. so cook uses it only when you said so beforehand, in `~/.claude/RULES.local.md` under `## how you decide`:

- `delusion: yes`: every build and deep lane briefs its builders this way.
- `delusion: no` or empty (the default): only when you type `/delusion` or say "delusional", "100x it", "dont underachieve", for that one task.

## inside /cook, when it is on

- **the finish line** in `## cooking` and the `/goal` line is the bar plus "or the floor shown".
- **the plan** names the ceiling, the approaches weighed, the check, the frozen files and what stays the same, before any builder starts.
- **every builder brief** copies the brief whole.
- **the lane review** checks `git diff --stat` on the frozen files is empty and reruns the check once itself. a paid run is never rerun without the user's yes: read the logged raw output instead.
- **the recap** says which numbers were measured. a miss comes back as the floor and its proof, never as a smaller win dressed up.

## not for

taste (a look, a voice): judged by eye, not a check. use `design`'s three directions.
