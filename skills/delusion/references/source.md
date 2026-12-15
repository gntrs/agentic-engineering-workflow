# where delusion comes from

part of `delusion`. the rules live in [SKILL.md](../SKILL.md).

an instagram reel by hassan.builds_ ([DgwJk9zvRnI](https://www.instagram.com/reel/DgwJk9zvRnI/)) tests a post by lauren tan (poteto, the pstack author) that says prompts should feel a little delusional. read from its frames and caption, sound off, 2026-12-14.

## what it showed

one slow python function (`report()`, 17.4 s on 200,000 log lines, a nested loop over users per line). claude code got it three ways, three runs each:

- **a, the control:** "make report() faster." 24 to 42x.
- **b, the number:** the same line with "100x". 49 to 58x, and it said 100x was impossible.
- **c, the number with three conditions:** prove the floor if impossible, don't touch the tests, time it before and after with a named bench script. 104 to 130x. one run's diff dropped the inner loop and parsed only what it needed.

## what it does not show

- the audio, the full prompts as typed, the bench script, the machine, or whether these were the only runs.
- one function, nine runs: a demo, not a study. the spread on one prompt (24 to 42x) is why the skill asks for three runs and the worst.
- the reel had three conditions. the fourth guard (behavior the same), the profile in the floor clause, the worst-run claim, the ceiling-first step and the use beyond numbers are additions, not from the reel. the 104 to 130x is the reel's three-condition prompt, not this brief.

## our own small run, 2026-12-15

the same kind of function (`report()`, a nested loop over users per log line, 1.58 s on 200,000 lines), claude code on opus, two runs per arm, each timed as the worst of 3 runs afterwards, with 7 hidden edge-case checks:

- **plain:** "make report() faster." 33 and 44x.
- **the 2.0.2 brief** (the number and four guards): 110 and 125x.
- **this brief** (the bar, the ceiling first, two approaches, the guards): 142 and 287x.

every run kept the output identical, passed the hidden checks and left the frozen files alone. the new brief cost about 1 to 1.7 usd a run, the 2.0.2 brief about 1.2, the plain ask about 0.1. a second task (a small parse spec with 19 hidden checks) was too easy: both arms run on it (plain and this brief) passed everything, so it says nothing about tasks without a number. two runs per arm is a smoke test.
