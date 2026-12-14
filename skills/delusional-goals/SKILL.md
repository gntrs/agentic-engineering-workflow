---
name: delusional-goals
description: Brief an agent on any speed, cost or size task with an absurd number and four guards, never "make it better". Invoke when a task or a brief has a number to move (runtime, cost per run, tokens, bundle size, lines), or on "delusional", "100x it", "go crazy on it".
---

# delusional-goals

a goal past what looks possible, held honest by four guards. evidence and its limits: [references/source.md](references/source.md).

## the brief

```
make <thing> <absurd number> <faster | cheaper | smaller>, on the slowest of 3 runs of <command>.
conditions:
1. if that is impossible, show the floor: the best you got, and profile output naming where what is left goes.
2. don't touch <tests, fixtures, eval set, golden files>: no edit, skip or delete.
3. run <command> 3 times before and 3 after, and report both ranges.
4. <output, api, golden diff> stays identical.
```

## the rules

1. **the number is absurd.** 10x, 100x, half the cost, half the code. never "faster", "cheaper", "better".
2. **never the number without the guards.** the number alone gets an argument that it is impossible and an early stop. with the guards it got the best result.
3. **the floor is the honest miss.** it is shown with a profile, not argued. one try and a paragraph is not a floor.
4. **the judge is frozen.** name the files. a goal met by editing the tests is no goal.
5. **three runs, the range.** the claim is the slowest run, never the best one.

## inside /cook

- **the finish line** in `## cooking` and the `/goal` line is the brief's first line plus "or the floor shown".
- **the plan** names the command, its 3 baseline runs, the frozen files and what stays identical, before any builder starts.
- **every builder brief** copies the brief whole.
- **the lane review** checks `git diff --stat` on the frozen files is empty and reruns the command once itself. a paid run is rerun once, the other two are read from the logged raw output.
- **the recap** gives both ranges and says which numbers were measured. a miss comes back as the floor and its profile, never as a smaller win dressed up.

## not for

quality or taste work (a ui, copy). a number there means nothing: use `design`'s three directions.
