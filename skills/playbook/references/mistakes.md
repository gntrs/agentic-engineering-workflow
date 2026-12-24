# mistakes already made, do not repeat

part of `playbook`. the one ledger: each cost real time. what happened, then where its rule lives. updates replace this file, so a mistake of your own goes into `~/.claude/RULES.local.md`, or the repo's `.claude/CLAUDE.md` when it belongs to one repo.

1. **a builder got a cheaper model to save quota,** and the rework cost more. rule: cook's model table, the builder floor.
2. **an escaped placeholder sent the next agent the literal text `${JSON.stringify(x)}`** instead of the report. rule: never escape a placeholder meant to interpolate. build long prompts by concatenation.
3. **a precautionary delete while the user was mid question about it.** rule: [decide or wait](briefs.md#decide-or-wait).
4. **"fixed" that was still broken, many times over,** the most common correction across weeks, mostly ui rounds judged off a screenshot. rule: RULES.md, proof. prove it on the real app, on the surface the user uses, before the word fixed.
5. **parallel lanes plus a docker vm plus a dev server ran the machine out of ram** and killed several sessions. rule: cook's cap, every fan out.
6. **a panel died when one model's credits ran out:** every seat was on the same model. rule: playbook, models and caps.
7. **a hand test named `localhost:3000`,** which another repo's dev server owned, and both steps 404ed. rule: cook's ending, [the hand test port](../../cook/references/lanes.md#the-ending).
8. **two sessions on one repo started builders on the same branch names,** and builders landed in each other's directories. rule: cook section 4, one worktree per session.
9. **a page cleanup replaced the user's first person intro** with a tidier sentence they hated. rule: cut chrome freely, keep their words verbatim (`write`).
10. **a scheduled pipeline broke five days running,** and each rerun started from zero. rule: anything on a timer records the step it reached, resumes from there, and alerts before the user finds it (a row in the plan's edge case register).
11. **a build made for another OS compiled and was never run there.** rule: playbook, test on every OS you target.
