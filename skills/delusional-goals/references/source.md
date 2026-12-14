# where delusional-goals comes from

part of `delusional-goals`. the rules live in [SKILL.md](../SKILL.md).

an instagram reel by hassan.builds_ (DgwJk9zvRnI) tests a post by lauren tan (poteto, the pstack author) that says prompts should feel a little delusional. read from its frames and caption, sound off, 2026-12-14.

## what it showed

one slow python function (`report()`, 17.4 s on 200,000 log lines, a nested loop over users per line). claude code got it three ways, three runs each:

- **a, the control:** "make report() faster." 24 to 42x.
- **b, the number:** the same line with "100x". 49 to 58x, and it said 100x was impossible.
- **c, the number with three conditions:** prove the floor if impossible, don't touch the tests, time it before and after with a named bench script. 104 to 130x. one run's diff dropped the inner loop and parsed only what it needed.

## what it does not show

- the audio, the full prompts as typed, the bench script, the machine, or whether these were the only runs.
- one function, nine runs: a demo, not a study. the spread on one prompt (24 to 42x) is why the skill asks for three runs and the slowest.
- the fourth condition, the profile in the floor clause and the slowest-run claim are additions, not from the reel.
