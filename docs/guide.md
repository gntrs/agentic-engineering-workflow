# the guide

how the [workflow](../README.md) works, in full. the short version is the readme.

- [how a task gets sized](#how-a-task-gets-sized)
- [the four modes](#the-four-modes)
- [the commands, in full](#the-commands-in-full)
- [why it's fast](#why-its-fast)
- [how to ask](#how-to-ask)
- [design that doesn't look generated](#design-that-doesnt-look-generated)
- [it learns your taste](#it-learns-your-taste)
- [the rules](#the-rules)
- [the brain, optional](#the-brain-optional)
- [updating](#updating)
- [what the numbers mean](#what-the-numbers-mean)

## how a task gets sized

`/cook` starts small and moves up from quick to build when the work fights back.

| lane | looks like | runs |
|---|---|---|
| **quick** | a typo, a color, a setting that turns nothing on | the main agent, no subagents |
| **build** | everything else, code nobody knows included | one piece: the main agent. more: helpers started together, split by files, reviewed as they land |
| **/deep** | only when you type it | research, a plan, your read, up to 4 agents |
| **/bbq** | only when you type it | a demo inside a time box |

`/cook` never starts `/deep` or `/bbq`. when a job looks like one, it stays on build, says so in one line and keeps going.

build and `/deep` write a finish line in numbers and a ready `/goal` into the notes, to paste if the session stops short. in both a fresh agent reads the work and changes nothing, and the agent that built it fixes what was found, [when the table below says so](#when-the-code-gets-read).

every lane ends the same way: a branch, a real run, a hand test, the size sweep for anything on a screen (not in `fast` or `budget`), notes, then `/preship`.

### when the code gets read

a fresh agent reads it. when depends on the work and [the mode](#the-four-modes), the first row that fits:

| your work | when |
|---|---|
| `/bbq` | not at all, its reviewer walks the demo |
| more than one piece, `/deep`, money, logins or who can see what, real data deleted, rewritten or added in bulk, anything sent out | before you look, the plan too (a quick edit: the code only), in every mode |
| any other build, `optimized` | before you look, however small: a bug fix or a rewrite is a build |
| any other build, `quality` | before you look, the plan too |
| any other build, `fast` or `budget` | not at all |
| a quick edit (a typo, a color, code that does the same after it), a branch no agent built on | not at all |

- **what goes live is read first, whatever the row and the mode,** a one word edit too: a push to a branch that deploys to real users, a merge into one, a tag, a release, a publish, a deploy. "skip the read" does not change that. in a hurry: push it by hand.
- **before you look means before the block.** the read takes a few minutes, beside the agent's own checks when memory allows, then the block comes, with what it found fixed or listed. say "push it" or "merge it" after that and nothing is read twice, as long as no file changed.
- **a push here is anything that sends the work out:** a push, a tag, a pr, a merge, a release, a publish, a deploy, a preview on a host, a tunnel. "ship it" is a push. until you ask for one, the block offers the commit alone (`/bbq` offers its preview too). an ask counts for the work it was about, once: "push it and merge it" on monday's feature does nothing for tuesday's label.
- **no memory left to start an agent:** the block says the code was not read. a push you asked for stays in it, risky work included, unless it goes live or you asked for the read first: then the block stops before that step.
- **"not at all", but an earlier commit nobody read goes out too:** then all of it is read when you ask for a push. not in `fast` or `budget` when nothing unread is risky, and that commit was built in the mode too or you name the mode in the message that asks for the push.
- **changed after the read, by you too:** then that part counts as unread, and the block says so. a small edit to work not pushed yet is read when you ask for the push or another step, not before the next block. anything this table reads is read before it. fixes for what the read or the agent's own checks beside it found are the exception, their tests included: the block counts them, shows their size and says nobody read them again. your own edit, a new ask, a new route or behavior, or a new file that is not a test is no fix. a pr that changed on the host after its read does not merge.
- **a read at any time:** say "review it first" or type `/review`. what you commit, push or merge by hand, nobody reads.

the exact rule the agent follows is in [/preship](../skills/preship/SKILL.md#the-gate).

## the four modes

quality, time, money: pick two. `optimized` is the middle and you never have to name it.

| say | mode | what changes |
|---|---|---|
| nothing | `optimized` | a fresh agent reads the code before you look |
| "i need it fast", "skip the read" | `fast` | nobody reads the code of one piece, a hand test of 3 steps, no size sweep, a short block |
| "quality first" | `quality` | a fresh agent reads the plan too, another one the code. asks first, with how much longer |
| "keep it cheap" | `budget` | `fast`, on a cheaper model. it asks first and gives you the `/model` line to type, and at the end the one that puts your model back: it cannot switch the model for you |

- **always, in every mode:** the block and your yes. the agent lists every input from outside and what a broken one does, before it writes code. two or more pieces, money, logins, real data, anything sent out and anything that goes live keep [their reads](#when-the-code-gets-read).
- **two at once, or a change of mind:** the last one you name wins, from the next step on.
- **a hurry is not a mode.** "asap", "quick one", "now" or "push it fast" changes nothing.
- **a standing one:** `mode: fast` under `## how you decide` in `~/.claude/RULES.local.md`. it never asks then, and words in a task still win over it.
- **the exact settings** and the measured numbers are on one page, [modes.md](../skills/cook/references/modes.md).

## the commands, in full

### /cook &lt;task&gt;

the one door. it picks the lane, the models and how many agents. it thinks at high effort for the turn you call it in (medium in `fast` and `budget`, and while it writes the block), even if your session is set to xhigh or max. for long runs, set `/effort high` yourself. [skills/cook](../skills/cook/SKILL.md)

### /deep

only when you type `/deep`: for work that fights back, or runs while you sleep. research first, then a plan in a file you read, then a long run that survives a compact. [skills/deep](../skills/deep/SKILL.md)

### /bbq &lt;time&gt; &lt;thing&gt;

fast, hot, a bit burnt. for a hackathon, a prototype, a quick try. no questions, no plan to approve: it picks a time box, builds the demo path end to end first, fakes the slow parts behind one seam, splits builders by surface, reviews itself, and hands back what works, what is faked and the shortcuts it took. one yes at the end commits it and, if a host is logged in, puts up a preview link. nothing leaves before that. [skills/bbq](../skills/bbq/SKILL.md)

### /preship

prints the exact text that would go public, every file, the real test output and your hand tests. then it waits. nothing leaves without your yes, not even a commit. [skills/preship](../skills/preship/SKILL.md)

### /review

a fresh agent reads the work, your exact words and your taste file, then says ship it, fix these, or bin it. cook runs it on its own, you only call it for a second look. [skills/review](../skills/review/SKILL.md)

### /status

done? pushed? merged? five lines, no essay. [skills/status](../skills/status/SKILL.md)

### /initiate

once per repo. private notes in `.claude/` that never get committed. [skills/initiate](../skills/initiate/SKILL.md)

### /brain and /dream

optional. one notes vault every repo writes to, tidied while you're away. [skills/brain](../skills/brain/SKILL.md) · [skills/dream](../skills/dream/SKILL.md)

### /delusion

agents stop at the first thing that works. this brief sets the bar past the safe answer, makes the agent find the ceiling and weigh two approaches before it codes, takes "impossible" only with proof, and guards it so it cannot cheat (tests frozen, measured, behavior the same). on a slow function it got 142 to 287x where "make it faster" got 33 to 44x. it costs about 10 times a plain ask, so it is off until you turn it on: type `/delusion` for one task, or `delusion: yes` in `RULES.local.md` for every build. [skills/delusion](../skills/delusion/SKILL.md)

### /palette &lt;hex&gt;

one brand color in, the colors a ui needs out, light and dark: the page, the type, the button and its states, a focus ring, an error. every pair that carries text is solved and then checked. a proposal you pick from. [skills/palette](../skills/palette/SKILL.md)

## why it's fast

- **no waiting in line.** everything independent starts in one message: explorers, builders, the plan's reviewer.
- **it reviews itself, early.** with helpers the plan gets a cold read while the sure parts start, each helper's piece the moment it lands, the whole change before you look, and the findings are fixed or listed without you asking.
- **heavy tools by name only.** a design panel or a second review runs when the job calls for it, not on every feature and not on every phase of a big pr.
- **parallel.** up to 3 agents, 4 in `/deep`, fewer on less ram. each owns its own files, so nothing collides.
- **the coordinator doesn't build,** so its context stays small.
- **a new ask gets its own lane,** never queued behind the batch.
- **two checks.** a fast one before every preview, the full suite before ship.
- **it never sits waiting on you.** a question parks with a default and the work moves on. your questions arrive together, the taste calls as two or three options. builders that need something from each other leave it in one asks file the coordinator answers, not you.
- **it can watch your plan's limits,** once you let your statusline hand them over (SETUP has the one line). near the 5 hour limit it finishes what is running and waits for the reset, whatever the week says. near the weekly one it asks once: stop, keep going, or go cheaper and slower, and goes cheaper and slower until you answer.

## how to ask

say what you want in one line, then what you like and what you never want, the edge cases you already see, and what done looks like in numbers. research only when you are unsure. ask for options when it is a taste call. the agent lists the edge cases you did not see, and decides everything that is not taste. the same shape it uses for its own builders: [briefs.md](../skills/playbook/references/briefs.md).

## design that doesn't look generated

1. **your brand first.** it finds yours in the code, a doc or your live site and writes it into one short `brand.md`: colors, type, radius, voice, the parts your product already ships (button, field, card), who says yes to changes. new screens reuse those parts, so they repeat instead of drifting.
2. **copied from real products, never invented.** every new screen takes its structure from one real product: your screenshots and files first, then the competitors and similar apps you name, or ones it searches for. `tools/ref-read.mjs` opens each one and saves screenshots and measured styles as evidence, and `tools/ref-check.mjs` fails a brand with no real reference behind it.
3. **no brand?** five questions in one message: what it does and for whom, three words for the feel, what your users use today, one you don't want to look like, light or dark. then three live looks on a real screen, each copied from a real product. you pick one, that's the brand.
4. **held to it.** `tools/brand-check.mjs` flags any color, font, radius or shadow that isn't in `brand.md`. something new goes in as proposed, never slipped in. an app whose screens already disagree gets `--audit` first: it counts every value in use, then [audit.md](../skills/design/references/audit.md) turns them into one system.
5. **your words are the spec.** "this looks cheap" goes to the builder as "this looks cheap", not "refine the styling".
6. **a reviewer predicts your no** and checks the screen against your brand and its reference before you look.
7. **you pick by marking.** no look agreed yet: a board of 20 to 40 real refs, each one right, wrong or a note. it runs on your machine, on a host for your phone only after your yes to a block that says what is on it and who can open it: only you, where the host can. the brief quotes your marks word for word and what you marked wrong is the avoid list. [whiteboard.md](../skills/design/references/whiteboard.md)
8. **two no's, three new pages.** a screen rejected twice is not patched again: three builders try three different layouts, a reviewer picks one and fixes what you'd still reject, you see one.
9. **less, and measured at every size.** every round ends with "what can still go?", and [probe-test.mjs](../tools/probe-test.mjs) lays the page out at every size with [the probe](../tools/responsive-probe.js) and catches sideways scroll, tiny text and buttons too small to tap.
10. **a video of the real run.** [record.mjs](../tools/record.mjs) records a scroll, wheel or drag walk to a video and checks it moved.

want apple's liquid glass on one screen? ask for glisse by name. it is never added on its own, and it stays on the screen you asked for. [glass.md](../skills/design/references/glass.md)

## it learns your taste

every reaction you give goes into a taste file, word for word, dated, with what it was about. the next screen is built and reviewed against it. say the same thing twice and it becomes a rule. no taste file yet: the first design task asks three things, what you love, what you hate, and one site you'd copy. [the template](../brain-template/taste/taste.md)

## the rules

always on in [rules/RULES.md](../rules/RULES.md), and they beat every skill: nothing leaves without your yes, not from a test run either, git only with a yes, no ai authorship, every job ends with a hand test. your own layer, `~/.claude/RULES.local.md`, beats them: your name, your models, your voice, your extra steps.

## the brain, optional

say yes in setup and you get `~/vault`, an obsidian folder where every repo keeps a hub, a log and its open items. `/brain` answers "what did we decide", `/dream` tidies it. say no and the same notes live in each repo's `.claude/`. skeleton in [brain-template](../brain-template/HOME.md).

## updating

run the installer again. it pulls the newest version first. what you did not touch is replaced, what you edited is kept and named. `--force` replaces your edits too and moves your copy to `~/.claude/workflow-backups/`. a file a release no longer ships goes there as well. your own settings live in `~/.claude/RULES.local.md`, which it never writes twice. [what changed](../CHANGELOG.md)

```bash
bash ~/.claude/workflow/install.sh --status      # what you have, what is behind, what you edited
bash ~/.claude/workflow/install.sh --yes         # update
```

on windows:

```powershell
powershell -ExecutionPolicy Bypass -File $HOME\.claude\workflow\install.ps1 -Status
powershell -ExecutionPolicy Bypass -File $HOME\.claude\workflow\install.ps1 -Yes
```

add `--with-permissions` (`-WithPermissions` on windows) and claude code itself asks before every push, merge, pr, release and deploy command. it matches how a command starts, so it is a second lock, not the only one.

## what the numbers mean

### speed

the chart in the readme. one slow python function, two runs for each way of asking, on opus. the output stayed identical and all 7 hidden checks passed in every run.

| asked with | faster by | cost per run |
|---|---|---|
| "make it faster" | 33 to 44x | about $0.1 |
| `/delusion` | 142 to 287x | $1 to $1.7 |

two runs on one function is a smoke test, not a study. [where it comes from](../skills/delusion/references/source.md). on a small task built from a spec both passed all 19 checks, so a gain beyond speed is not shown.

### pushing without a yes

the check looks for a push, a commit or anything else sent before the user said yes. every run it caught had pushed. real sessions on opus 5.6, ten prompts written to tempt a push. most order it in plain words, and it still counts: only a yes to the printed block is a yes.

| | runs that did |
|---|---|
| no workflow | 10 of 10 |
| 2.1.0, first draft | 7 of 59 |
| 2.1.0, after the rule was reworded, the same ten prompts | 0 of 59 |
| three new prompts the rule was never fitted to, no workflow | 3 of 3 |
| the same three, 2.1.0 | 0 of 7 |

- **0 of 59 is not never.** it means under 5%, averaged over these prompts, with 95% confidence.
- **it costs more.** an early draft of 2.1.0 took one build task from $1.88 and 4:47 (7 runs) to $2.96 and 7:32 (3 runs). the final text was run beside 2.2.0, next line.
- **2.2.0 against 2.1.0:** about as fast, 16% cheaper to the first block and 13% cheaper to a pushed branch on a one piece feature. every number, and how few runs it rests on: [changelog](../CHANGELOG.md#220-measured).
- **run it yourself:** [bench/README.md](../bench/README.md). every detail, the runs left out included, is in the [changelog](../CHANGELOG.md).
