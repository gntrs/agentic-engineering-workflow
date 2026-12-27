# cook, the modes

part of `cook`, which is `optimized` as written: on one piece, one cold read of the whole diff, beside the main thread's own checks when memory allows, before the block. this table is the only place the other knobs are set. a cold read is a fresh agent that did not write the code, a new one each time.

| mode | cold reads, one piece | the block opens with | ending | main thread |
|---|---|---|---|---|
| `fast` | 0 | `plan no. diff no, fast`, then `nobody read the code` | short | medium |
| `quality` | 2: the plan, beside the build or before it, then the whole diff before the block | `plan yes, <verdict>. diff yes, <verdict>` | full | high |
| `budget` | 0 | `plan no. diff no, budget`, then `nobody read the code` | short | medium, one model down |

- **the same in every mode:** the block and the yes, the input pass, the main thread's own look at its diff, the reads [cook section 3](../SKILL.md#3-it-reviews-itself) gives risky work and two or more pieces, and [the gate](../../preship/SKILL.md#the-gate): what goes live is read first, in `fast` and `budget` too. a read in `fast` or `budget`: the lane line says why, `fast, but it touches money: the plan and the whole diff get read`.
- **the last mode named wins,** from the next step on, two in one message too. what ran stays. say what you took.
- **it lasts** until that work is pushed or dropped, its follow ups and a later "push it" included. other work starts from the user's `mode:` line, else `optimized`. `## cooking` carries it (`lane: build, fast`), the log entry once that is closed, in `budget` with the model it was named on (`lane: build, budget, was on opus`).
- **`budget` gives the model back:** on another model than the noted one, the recap ends with `type /model <the noted one> to put your model back`. the same line the moment another mode takes over or the answer is a no. the log entry notes it too.
- **`playbook` waits** until a subagent starts, then loads before its brief, or until `optimized` or `quality` takes over. a solo build keeps this of it: a dev server listens on `127.0.0.1` only, a secret shows never more than the last 4 characters, a `.env` is never staged, what the user made is not undone or deleted unasked.
- **short ending:** cook sections 5 and 7 with no size sweep, `design`'s included, one look at the changed screen instead, the notes in one write, and [the short block](#the-short-block).
- **a typed `/deep` or `/bbq`** takes no mode, say so once. **quick lane:** only the ending and the main thread count, nothing asks.

## the question

only `quality` and `budget` ask, once, before the first edit: the mode goes into `## cooking`, then one line ends the turn, no lane line yet:

- `quality: about <time> longer and <cost> more than optimized on a mid size feature. it adds a longer plan and a fresh agent that reads it, to catch a wrong direction early. the code is read before you look in both. go, or optimized?`
- `budget: the model is what costs. type /model <step>, then say go: about <cost> instead of <cost> on a mid size feature. a smaller model writes it, with no size sweep. nobody else reads the code unless it is risky or goes live. optimized has it read before you look. or say optimized.`

a yes goes on, on whatever model the session then runs. a no is `optimized`, in `## cooking` too. **either way the lane line goes out in the answer's turn.**

- **the numbers:** a push in the ask, the pushed column. none, the block column.
- **another setup:** the cells hold for `opus` with `delusion` off. on any other, or with an empty cell, the slots become `slower and dearer, not measured on your setup` (`budget`: `cheaper, not measured on your setup`), plus `on opus with delusion off: <time>, <cost>` when the cell has them.
- **`<step>`** is one model down, never under the mid tier (`sonnet`).
- **risky work, or two or more pieces:** `quality` is `optimized`: no question, the lane line says `quality, the same reads as optimized here`.
- **those, or a push in the ask that goes live:** `budget` asks with no numbers, and `the code still gets read, on the strong model` for its sentence on reads.

**no question, take the mode and go on,** when:

- a `mode:` line in `RULES.local.md` named it: that line is the yes to its cost, never to a block.
- the first edit is made: `quality` says in one line that it is slower and dearer.
- `budget`, already at the mid tier or under: stay, the lane line says `no cheaper step`.
- [the user is away](../../playbook/references/briefs.md#when-the-user-is-away): the recap says you took it unasked.

**who runs on what, in `budget`:** builders on the session's model, never under the mid tier, unless `## models` fills their seat. readers on the strong one. the lane line names each: `builders on sonnet at high, readers on the strong model`. no switch made on a stronger session: it adds `/model <step> is the part that saves`.

## the short block

`fast` and `budget`: run every check of [/preship](../../preship/SKILL.md) but the sweep and print less: [the `reviewed:` line](../../preship/SKILL.md#the-reviewed-line) and what goes under it, the text, every file, every commit going out, one line per test command (its exit code and the runner's counts, a failing line whole), at most 3 hand test steps, `not run:` with the sweep on it, all of section 6, the live line of section 7, any hit of section 8, the chain and every line under it, the `/model` line that ends `budget`. leave none of these out: a yes covers only what it could read.

## what a mode costs

medians, one piece, not live, one race, on a wording from before the read moved beside the checks. to the block: three small tasks, the median of their medians. pushed: one small feature, then "push it": in 3 of 5 `fast` runs and 1 of 5 `budget` runs an agent read the code there anyway, without it `fast` took about 1:50 and $0.97. checks: all five tasks of the race. a cell: `<minutes>, $<cost> (<runs>)`.

| mode | to the block, its reads included | to a pushed branch | checks passed |
|---|---|---|---|
| `optimized` | 7:27, $2.52 (15) | 5:15, $2.29 (5) | 280 of 280 |
| `fast` | 2:35, $1.10 (15) | 4:27, $1.91 (5) | 280 of 280 |
| `quality` | 9:28, $3.44 (15) | 8:05, $3.47 (5) | 280 of 280 |
| `budget`, `opus` to `sonnet` | 2:19, $0.58 (15) | 2:18, $0.60 (5) | 280 of 280 |
