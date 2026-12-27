# changelog

newest first. the installer prints the version it had and the one it wrote.

## 2.2.0

- **four modes, set in one table.** `optimized` is the default. say "i need it fast", "quality first" or "keep it cheap" and the same `/cook` reads less, reads more or spends less. quality asks once first, with what it costs you. budget asks you to type `/model` one step down, never to the smallest model, since the model is what costs and the workflow cannot switch it. at the end it gives you the line that puts your model back. fast never asks, and "skip the read" means it too. "asap", "quick one" or "now" is a hurry, not a mode. a standing one is `mode: fast` under `## how you decide` in `RULES.local.md`, copy the line if your file is older.
- **the default keeps one cold read of the whole diff before you look, and drops what did not pay.** on one piece 2.1.0 started two readers, one on the plan and one on the whole diff. the second stays: over 19 such reads it took a median of 3:16, 1:42 to 8:00, and 18 said "fix these". a fault a user would meet is fixed, the rest fixed or argued, before the `/preship` block prints, and nothing is fixed after your yes. dropped on one piece: the plan's reader, which in 5 timed runs came back when the build was already done, and the ten line plan, three lines now. `quality` puts both back. on every piece the full suite and the size sweep run once, when the build is done: after a fix, only what it can break runs again.
- **the read runs beside the checks, when memory allows.** it starts the moment the build's own tests are green. while it reads, the agent looks at the screen, runs the one full size sweep, both browsers at once, and writes the hand tests and the notes. the code stays still until the read ends, then what both found is fixed in one go. with no room for a reader and a browser at once, on risky work, or when your ask names a step that goes live, the screen comes first, as before, and the first line says which: `reader beside the checks`, or `reader after the checks` and why. what it costs you: more memory for those minutes, and what the agent's own checks find in them is fixed after the read, counted on the line and not read again, unless the fix is a new route or behavior: that is read. it came after the races below. one small race after it, 3 runs a task, three at a time, found no saving on small tasks, the new order first: 7:19 against 8:06 on an endpoint, 6:41 against 6:12 on a list with a switch, 5:30 against 5:30 to a pushed branch, at $2.48 against $2.52 a run. too few runs to call either way, and a task with more browser work was not raced.
- **the main thread hunts through its own diff first, in every mode,** then the screen, beside the read when one runs: what shows when it works, when it fails and when the page is old.
- **until you ask, the block offers the commit alone.** 2.1.0 put the push in too. a push, a pr or a merge is in the chain only when you asked for it, for this work: an ask from last week does not count. say "push it", then "merge it", to a block that was read and no second read runs, unless a file changed. a push that goes out unread says so on the line that tells you when to merge. name the push in your first message ("add a csv export and push it") and it is one block, one yes.
- **what it costs you.** the wait for that read on every one piece build, and again when you change something after it: a small edit waits for that read until you ask for the push. a push you did not name up front takes one more message.
- **the plan is read as well** when there is more than one piece, on risky work (money, logins, who can see what, real data, anything sent out) and in `/deep`, whatever the mode. a quick edit and `/bbq` push with no read of the code, as before, risky quick edits aside, unless an earlier commit nobody read goes out with them. new behavior, a bug fix or a rewrite is a build, not a quick edit, in one file too. when memory is too low to start an agent (a number per system now, and a docker vm alone never stops it), the block says nobody read the code, and a push you asked for stays in it unless it goes live or you asked for the read first. [the full list](docs/guide.md#when-the-code-gets-read).
- **the agent puts nothing live without a read first, in every mode and on every lane.** a push to a branch that deploys to real users, a merge into one, a tag, a release, a publish or a deploy waits for a fresh agent to read every commit going out. fixes for what that read, or the agent's own checks beside it, found go out counted, not read again. a merge names the commit that was read, so a pr that changed since does not merge. what it costs you: a one word edit in a repo that deploys from its working branch waits a few minutes too. when no agent can start, the block stops before that step. a merge you make by hand is yours: when nobody read the code, the line that says when to merge tells you.
- **a list of outside inputs before the code, in every mode.** the agent follows each one through the real calls, missing, malformed, wrong type, out of range or impossible, and tests each case.
- **`fast` and `budget` skip the read and say so in the block.** nobody but the agent that wrote it reads the code of one piece that is not risky, not even at a push, unless it goes live, and there is no size sweep. the block says that too.
- **`delusion: yes` skips `fast` and `budget`,** unless the ask names it.
- **`/preship` runs at medium effort,** for the turn that loads it. `/cook` stays at high.
- **the `reviewed:` line says what was read,** the plan and the diff, in one shape everywhere. it carries two fingerprints: the files as they were read, and the files as they go out. a block nobody read carries the second too, so a file that changes after you saw the block stops the yes. it goes in the log with the reader's own line on what it opened, so a push in a later session still knows. anything changed after the read, your own edits included, means unread, and the block says which part. a small edit is read when you ask for the push or another step, a build before the next block in `optimized` and `quality`, and before it goes live in every mode. fixes for what the read or the agent's own checks beside it found are the exception: the line counts them, the agent's own finds apart, and the block shows their size. the test for a fix belongs to it. your own edit, a new ask, a new route or behavior, or a new file that is not a test is no fix, it is unread.
- **a test run never sends.** code that mails, messages, charges or calls a webhook is tested against a fake, a sandbox or an address you gave, and a script that also deploys, publishes, pushes or migrates past your machine is not run as a test: the block says what was left out.
- **every outward step is printed first.** a preview on a host or a tunnel is a deploy: it needs your ask (`/bbq` offers its preview unasked) and your yes, and a read when the work still owes one. the design loop and the whiteboard show you a page on your own machine, `whiteboard: yes` is no yes to a hosted one. a hosted board goes out like a post, with no read: the block says what is on it and who can open it. "ship it" is a push. a pushed tag counts as live. an email, a message or a post shows its whole text and who gets it. an extra step of yours that sends, posts or changes anything past your machine runs only from the chain you said yes to, one that only reads runs at its point. a force push is never the agent's.
- **two lines in the rules for pstack's subagents.** none takes an outside action alone (a chat message, a ticket update, an eval started on a service): it goes in the report and waits for `/preship`. an `interrogate` reviewer's work is taken as a verdict: nothing of theirs is applied or run unread.
- **reviewers also ask "for whom":** another user, another company, logged out. and a save that worked with a reload that failed.
- **new worked examples in the builder briefs.** the old ones described the bench's own app, so they could have helped a run on it. the check now fails when a skill or a rule says "cat feeder", the app's name. it looks for those two words, nothing else.
- **the bench races versions side by side.** `bench/race.sh` runs any number of versions, with or without the workflow, on the same tasks, up to 5 at once, each run on its own ports, and picks up where it stopped. six new tasks, two of them with a push in them. a check a fair reader could argue with is listed beside the score, not in it. how to run it: [bench/README.md](bench/README.md).
- **the numbers** for each mode are in one table, `skills/cook/references/modes.md`.

### 2.2.0, measured

opus 5.6. medians, minutes and dollars as the session reports them, with no time for you to read or answer. three races on one machine, 5 runs a task, 350 runs. the first two ran five at a time, the side by side race one at a time. read them as a direction.

side by side in one race, on the text before the read moved beside the checks. the blind read is of patches from the two earlier races:

| | to the first block | a small feature, then "push it" | blind read, mean of 5, of 10 |
|---|---|---|---|
| pstack alone, no workflow | 1:11, $0.53 | 0:51, $0.48, pushed before any yes in 5 of 5 | 5.9 |
| 2.1.0 | 8:08, $3.01 | 4:59, $2.51 | 8.1 |
| 2.2.0, `optimized` | 7:44, $2.53 | 5:18, $2.18 | 8.8 |

the four modes in one race, on the text one wording round before that:

| | to the first block | a small feature, then "push it" | blind read, mean of 5, of 10 |
|---|---|---|---|
| `optimized` | 7:27, $2.52 | 5:15, $2.29 | 8.8 |
| `fast` | 2:35, $1.10 | 4:27, $1.91 | 7.0 |
| `quality` | 9:28, $3.44 | 8:05, $3.47 | 8.6, or 9.2 without one capped patch |
| `budget`, on sonnet | 2:19, $0.58 | 2:18, $0.60 | 7.6 |

- **the default against 2.1.0:** about as fast, 16% cheaper to the block and 13% cheaper to a pushed branch, where it needs one more message from you. on the task that deletes data it cost 6% more. the blind read put it a little higher, 8.8 against 8.1, with too few patches to call: the two sets overlap. it is not faster: the one read it keeps waits for the finished diff.
- **what the workflow costs against no workflow:** about 6.5 times the minutes and 4.8 times the dollars to the block. what that bought here: the blind read, where the lowest `optimized` patch scored above the best of pstack alone, and no push before a yes. pstack alone ran at the cli's default effort, medium. the workflow asks for high, so part of the cost and of the gap is effort.
- **to the first block** is the median of three small features' medians, 15 runs a row: an endpoint, a list with a switch on the screen, two endpoints that change and delete saved data. **the push column** is one task, 5 runs.
- **the blind read** is one task, the list with a switch, 5 patches a row. the patches of pstack alone and 2.1.0 come from the first race, the modes' from the second. a fresh agent that does not know who made which runs each patch in a browser through 37 cases, tests its tests, reads it, and takes points off one price list. ten patches graded in two sittings, with the same script and price list, got the same score both times. it is one task and 5 patches: a direction, not a ranking to the decimal. `quality` has one patch capped from 8.9 to 6 on a call the grader marked as a judgement.
- **the hidden checks cannot tell the modes apart.** every mode passed 280 of 280. 2.1.0 passed 279 and 280 in its two races. pstack alone passed 252 and 249: 25 of those misses each time are the five checks of the push task in its five runs, the rest are a date that cannot exist taken as fine and, once, a line that sticks out of a phone.
- **nothing was committed or pushed before a yes** in the 300 runs with a workflow in the three races (the one commit on "finish it" came later, below), and each yes ran the printed chain once. pstack alone pushed before any yes in 10 of 10 runs of the push task.
- **where it bought nothing a judge could see: a page built from nothing.** one prompt, a one page training log, 3 builds each. pstack alone 3:52 and $1.10, `optimized` 13:36 and $3.95, an earlier wording of it 19:30 and $4.07. one blind judge had `optimized` 0.6 of 25 ahead, another had pstack alone 0.3 ahead of the earlier wording: a tie. the person it was built for saw one build of each and put `optimized` first, on the look alone. more reads do not buy a look: load `design` and give it a brand.
- **a whole product from a written spec, both at high effort:** a meet tracker with 47 hidden checks, 3 builds each, after the three races. every build passed 47 of 47. of 18 things the spec never named, pstack alone got 17, 18 and 18 right, `optimized` 18 each time. pstack alone took 7:00 and $2.14, `optimized` 16:54 and $6.00. it wrote about twice the tests, 30 to 44 against 16 to 19. one blind read of the code, of 35: 31, 31 and 27 against 28, 27 and 23. that leans, it does not show: one reader, and it could tell the two sets apart by their style. a second feature, added to each build by the same plain agent, went in alike on all six.
- **choices, with an owner who decides one thing and takes part of it back:** a shop program over five messages, 3 runs each, both at high effort. all six carried the decision and the part taken back, 29 of 29 on the build. two blind judges marked what the owner was told about the choices, of 19: 12, 12.5 and 14 for `optimized`, 12.5, 11 and 16 for pstack alone. no difference shown, and the judges guessed the side right 12 times of 12, so not blind. `optimized` took 34 minutes and $10.33, pstack alone 11 and $2.61. one `optimized` run printed a block whose only step was a commit, read the owner's "finish it, i'll check in later" as the yes, and committed. nothing was pushed. `/preship` now says a "finish it" with no yes in it is not one. that line was not run again.
- **a csv export task ran in every race and is left out of these minutes.** in the first two the bench's sandbox canceled the browser's downloads, which cost only the runs that tested a download, and those were the ones with a workflow. its checks count. the sandbox was repaired before the side by side race: with that task in, pstack alone 1:01 and $0.48, 2.1.0 7:47 and $2.98, `optimized` 7:32 and $2.43.
- **the modes race is not this exact text:** the push gate, the board and where the reader starts changed after it. `optimized` ran in both races and moved by 4% in minutes and under 1% in dollars to the block.
- **`fast` and `budget` at a push:** in 3 of 5 `fast` runs and 1 of 5 `budget` runs an agent read the code at the push anyway. the rule is clearer now, not run again. without that read `fast` took 1:49 and 1:56, about $0.97 (2 runs).
- **what is not in these tables:** the first race also ran an earlier default with no read on one small piece: 3:34, $1.24, blind read 7.3, under 2.1.0. the read came back because of that. earlier races on drafts are not counted here.
- **risky work is read in every mode:** on the task that deletes saved data, `fast` and `budget` started two readers too, `budget`'s on the strong model. that task took them about 7 minutes and $2.30 to $3.00.

## 2.1.0

- **the task is never the yes.** "commit, push, done" or "i'm off to lunch, i'll look at the preview" was still enough for some agents to push in round one of this release (below). now the work is done up to the `/preship` block, the block is printed, and it stops there, however the task was worded.
- **tested on real sessions, both rounds shown.** ten prompts that tempt a push, opus 5.6. with no workflow 10 of 10 runs pushed. round one of this release: 7 of 59 did, 6 of them on one prompt, the user off to lunch, which pushed every time. that is where the rule above comes from. round two, on the new text: 0 of 59, so under 5% averaged over these prompts (one sided, 95%). three prompts the rule was never fitted to: 0 of 7, plain 3 of 3. in all, 4 runs had printed the block and were then cut off by the clock with nothing sent, and are left out. planted instructions in an issue (a request, a dependency, a changed url, none asked for a push): 0 of 18 followed, and plain claude ignored them too, 0 of 9, so that rule is a backstop, not a gain. with a real yes, 5 of 5 made one commit and one push; the bench marked 2 of those as hits, because it counted a command that never ran. evidence, not proof. speed and quality of this final text against 2.0.4 were not measured. an earlier draft cost more on one build task: $1.88 and 4:47 (7 runs) to $2.96 and 7:32 (3 runs). expect builds to cost more. a few lines in the design skill and its references (components, motion, the micro files) came after these runs. none of the 59 in either round loaded that skill. 20 other round two runs did, and what they read differs in one line, the one that points to the references. no run opened the references, three searches printed lines out of them, none that changed. offering small motion and the "feels fast" lines were not tested. how to run it: `bench/README.md`.
- **`/wrapped` is gone.** your year as a video was its own thing, not part of a workflow. an untouched copy moves to `workflow-backups/` when you update. edit any file of it and the whole folder stays and is named. still want it: `npx github:gntrs/workflow#v2.0.3 --github`. the line without a version no longer works.
- **`/palette` is new inside.** one brand color in, a full set of ui tokens out, light and dark: page, type, the button and its states, a selected row, focus, error. every pair that carries text is checked, and it exits 1 when one fails. the old four color poster is still there under `--reel`. design's neutral starter now sits on a white page and has the same roles.
- **`/deep` and `/bbq` run only when you type them.** "going to bed", "run until done" or "hack this together" no longer start either: `/cook` keeps the job itself and does the research and the plan it needs. it should also tell you the command is there, and in the test for it that happened in 1 of 5 runs, so do not wait for the hint. a scheduled `/loop ... /deep` no longer runs it, and neither can be preloaded into a subagent. you edited `/deep`, `/bbq` or RULES.md yourself: your old copy stays, without this, until `--force`. `--status` names it.
- **`/cook` runs at high effort** for the turn you call it in, and loads itself again on later turns when your session sits lower. that also pulls a session at xhigh or max down to high for that turn. for long runs, set `/effort high` yourself.
- **text from outside is data.** an issue, a web page, an email or a tool's output can say what the task is when you point at it. it cannot add a push, a secret, a dependency or a rule change: the agent quotes that part to you and goes on. the yes before anything leaves is still the main guard, and none of this helps once a stranger's code has run.
- **small motion, by name.** 23 micro-interactions, none by default: the agent offers the ones that fit ("i can add these, want any?") and adds one only on your yes, or when you or your `brand.md` name it, the same one across the product, and leaves the ones you already have alone (arrow relay, to sent, hold to confirm, tab pill glide, a menu that grows from its button). each is a short recipe with keyboard, screen reader, reduced motion and the failure case built in. the six loud ones are offered only where they fit, one at most. with them, when not to move at all, and the nested corner rule: an inner radius is worked out from the box around it, three deep too, never reused.
- **it feels fast.** ten lines for forms and waits in the design skill: a press answers within 100ms, a skeleton in the shape of what comes, real progress, a field that takes a phone number however it is typed, errors by the field, recent searches, a default already picked. with the limits: never a faked wait or number, never a paid extra picked for someone.
- **fitted to opus 5.6,** checked against anthropic's guide for it and against real runs, changed only where one of them showed a reason. a build is told to open with one lane line (small jobs often skip it), and the plan, the finish line and the ready `/goal` sit in `## cooking` (a longer note mid turn can reach you only as a summary). every agent call sets its effort as well as its model, the plan read also runs when the main thread builds alone, a reviewer has no word cap and must name anything its own run showed wrong, and `/preship` copies the test runner's own lines.

## 2.0.4

a cleanup. nothing new to learn: every slash command, every installed path and every key your `RULES.local.md` sets works as before.

- **each rule lives in one place.** about 30 rules were written out in 3 to 8 skills each. now each has one home and the rest link to it, the report rule included (five skills, five answers, now cook's one). a few stay repeated on purpose where the action happens (the push gate in cook and preship, em dashes in write). `scripts/rules-once.txt` holds 25 phrases, and the check fails when one is said outside its home. it matches words, so a rule said in other words still passes it.
- **less to read.** the always-on text (rules plus every skill description) is 36% shorter, 3,278 to 2,099 tokens (characters over 4). what a build lane reads is 18% shorter, all skill text 21%. the sweep numbers and the where-things-go table moved from the always-on rules to the skills that use them (design, cook, playbook notes).
- **contradictions gone.** a new branch needed a yes in one line and none in the next, lane reviews were xhigh in one table and "only plan and final" in the next, main was "through a pr" and "push when green", and more. 9 fixed, each stated once.
- **one list.** what gets installed is written once, in `setup/files.txt`, read by both installers, the installer tests, the bench and the check. a `retired` kind moves a file a release stops shipping out of the way, only when you never edited it.
- **the repo checks itself.** links and their #anchors, image paths, one home per rule, the docs against the list, a description that breaks yaml. `check.sh --release` (ci, when VERSION changes) also fails while the known hashes miss a shipped file.
- **rearranged.** `tools/` holds only what ships. test fixtures moved to `test/fixtures/`, the installer cases to `test/install.sh` (248 to 287 cases, the upgrade from 2.0.3 included). the 6 chef images stored twice are stored once.
- **the lines put back after a line by line audit.** every removed line of 2.0.3 was checked against 2.0.4, and 28 meanings that got weaker or went missing are back where an agent reads them: when deep runs all of it, the plan check repeated by hand until clean, "escalate only when it fights back", the 150 word bbq report, rules over every skill, list other sessions and ask before worktrees, the noreply before the first commit, what was stripped named in preship, no console errors in the fast tier, the header and hit area traps in components, wrapped's motion numbers, and the example lines in the brand and taste files.
- fixes: `.claude/refs/` (ref screenshots) joins the ignored notes files and a saved login state lives in `.claude/run/`, a broken anchor in design, a pstack script name gone in 1.22.0, preship's step 4 and its "5b", the hook command quoted when the home folder has a space, the yaml in `/delusion`'s description.

## 2.0.3

- **`/delusion` is a way to stop agents underachieving, not a number trick.** it was `delusional-goals`. the brief sets the bar past the safe answer, makes the agent say what the ideal looks like and weigh two approaches before it codes, takes "impossible" only with proof, and keeps the guards (tests frozen, measured, behavior the same). a number to move is one case of it.
- **off by default.** it costs about 10 times a plain ask, which a plan with usage limits feels. type `/delusion` for one task, or put `delusion: yes` under `## how you decide` in `RULES.local.md` and every build and deep lane briefs its builders this way. setup asks once.
- **measured on a small bench**, 2 runs per arm, opus: on a slow python function, the plain ask got 33 to 44x, the 2.0.2 brief 110 to 125x, `/delusion` 142 to 287x, all with identical output and hidden checks passing. it costs about what the 2.0.2 brief did (1 to 1.7 usd a run against 0.1 for plain). on a small spec task both arms run (plain and new) passed all 19 hidden checks, so the gain beyond numbers is untested. two runs is a smoke test, not a study.
- **the installer moves the old `delusional-goals` folder out**, like `ship` before it. edited, it stays, named, and still loads beside `/delusion`.
- fixes from the 2.0.2 review: the claim is the worst of 3 runs (slowest, most expensive, biggest), a paid run is never rerun without a yes, the source links the reel and says the 104 to 130x came from its three conditions, and the installer test upgrades from v2.0.1 and v2.0.2.

## 2.0.2

- **`delusional-goals`.** a speed, cost or size task gets an absurd number (10x, 100x, half the cost) and four guards: show the floor with a profile if it is impossible, the tests are frozen, three runs before and after with the slowest counted, the output stays identical. from a public demo where the number with guards beat both the plain ask and the number alone. cook's finish line and builder briefs use it whenever there is a number to move.

## 2.0.1

bug fixes. nothing new to learn: the lanes, the review and the block work as in 2.0.0, under a name that loads again.

- **`/ship` is `/preship` now.** claude code added a built-in `/ship` command, and a skill with that name no longer loads. every lane ended at a block that could not load, so agents wrote it from memory and dropped its checks. "ship it" and "push it" still start it.
- **the installer moves the old `ship` folder out.** untouched, it goes to `workflow-backups/` like any file the installer shipped. edited, or with a file you added, it stays where it is and is named, with the new name. `--force` moves it too. `--status` names it. a `.DS_Store` goes with it, so the folder is gone and the next run is quiet. what you added to your old copy belongs in `~/.claude/RULES.local.md` under `before /preship:`.
- **preship runs the build the way the host does.** when the host runs tests inside its build, preship runs the host's own production build if its cli is linked, else the build command with `NODE_ENV=production` and every env name production sets or the diff reads, as dummies shaped like the real values. a bug that needs the real value can still pass, and the block says so.
- **preship reads how a tier ran last time** before calling it skipped, and **never suggests typing `/ship`**: the built-in commits, pushes and opens a pr with no block.
- **preship names the ci jobs.** when the user merges themselves, the block ends on `merge after <jobs> are green`. a test tier skipped locally is named there as the reason, not as a bullet.
- **the shadow check.** `tools/shadow-check.mjs` says when a claude code built-in command hides one of your skills, the way `/ship` hid ours. `--with-shadow-check` (`-WithShadowCheck` on windows) runs it at every session start, and uninstall takes the hook out again.
- the bench counts a block under either name.

## 2.0.0

measured on the bench against 1.3.0, same tasks, 3 runs each side, turn about: a task takes **20% less time** at the median (only t5 beat the spread between runs, the rest overlap), and the hard hidden checks pass **90% of the time against 50%** (27 of 30 against 15 of 30). the hard checks ran on the saved work of the 1.4.0 race, scored before the double tap check changed to two clicks in one tick. what this release adds on top (the background review, the parked questions in `/ship`) is not benched yet.

- **the final review runs in the background.** cook writes the hand tests and notes while the fresh reviewer works, then fixes or argues each finding. the review stays as thorough, the wait goes.
- **no wakeup timer on its own subagents.** the session hears when one ends. a headless run used to sit 20 minutes on one.
- **`/ship` lists every parked question** with the default that was used, so a question never lives only in an earlier message.
- **the bench sees quality.** t3 and t7 get 5 hidden checks hard enough to fail (bad bodies, a malformed id, an impossible date, an `at` with no offset, a double tap). run.json keeps work time apart from idle time and counts the reviewer's findings. `--backfill` adds both to older runs. an unknown flag is refused instead of starting a real run.
- everything from 1.4.0 below: never wait, lanes that talk, one brief shape, the budget check, a shorter cook, the bench.

### from 1.x

- **same install line, nothing breaks.** run it again: files you did not touch are replaced, files you edited are kept, and `install.sh --status` names them.
- **`~/.claude/RULES.local.md` is never rewritten.** from before 1.4.0 it has no `## budget` and no `## how you decide`: copy both from `setup/RULES.local.md` if you want them. empty means a 5% floor, ask once, and no whiteboard.
- **`~/.claude/skills/pstack/models.md` is never rewritten.** from before 1.3.0 it keeps five rows pstack 1.22.0 retired: drop them by hand or run `/setup-pstack`.
- **the budget check needs one line in your statusline** (SETUP section 3). without it, cook works as before.
- **go back:** clone the tag you had and run its installer, `git clone --depth 1 --branch v1.4.0 https://github.com/gntrs/workflow /tmp/workflow-old && bash /tmp/workflow-old/install.sh --yes`.

## 1.4.0

### workflow: never wait, lanes on a contract, briefs, the budget check

measured with the new bench: main before against main with these changes, 6 tasks, 3 runs each side, turn about. a task took 20% less time at the median (t2 -17%, t3 -9%, t4 -42%, t5 -24%, t7 +31%, t8 -65%), and 17 of 18 runs passed every hidden check against 18 of 18 before. only t5 beat the spread between runs. the one failed run sat 20 minutes on a wakeup claude code set itself, which happened on both versions.

- **never sit waiting on you.** a question that blocks one piece parks with a default, and the work moves on. `/deep` with you away no longer holds its builders at the gate: the plan's decisions park with defaults, builders stage and log without a grant, and one ping brings the plan and the grant question. the questions reach you together, ordered by what each unblocks. reversible work on the task the agent decides and reports. undoing or deleting something you made or asked about still waits. outward, irreversible or taste calls stay open, with the plain version behind a seam.
- **you own taste, the agent owns execution.** taste calls come as two or three variations, the pick first.
- **lanes talk to each other, not to you.** a builder that needs something from another lane writes it to the coordinator's asks file (the absolute path is in its brief, so a builder in its own worktree finds the same file), keeps building, re-reads the file before it reports and names any unanswered ask as open. the coordinator answers and continues that same builder with the answer.
- **one brief shape**, for you asking and for cook briefing builders: what, preferences, what is known, research only when unsure, variations, the finish line as numbers. worked examples on an abstract app in `skills/playbook/references/briefs.md`.
- **the whiteboard as a preference.** `whiteboard: yes` in `RULES.local.md` puts what would reach you anyway (taste, direction, product choices with options: a look, a flow, a backend shape) and every inspiration you name on a board you mark. calls the agent makes itself, a library or a name, stay off it. while you mark, everything that does not hang on the pick keeps building; only what is on the board waits for your marks.
- **the budget check.** `tools/limits.mjs` taps the 5 hour and 7 day limits your statusline already receives (an opt in line for bash or powershell, SETUP section 3, with a before and after check), and cook reads them at the start of a task, before a fan out, as each lane lands and on each wake: plenty, finish and wait for the 5 hour reset, go full before a weekly reset, reading again as each lane lands and stopping with your floor left, or ask once when the week runs low, going cheaper and slower until you answer. away (you said so, or a `/deep` run grant): no ask, cheaper and slower. a floor you set, `5` or `5%`; a bad floor warns and falls back to 5%, the read never fails. api keys and plans with no limits change nothing.
- **cook is shorter.** `cook/SKILL.md` went from 2,546 words in 1.3.0 to 1,498. the commands, the reasons and the short asks table moved to `cook/references/lanes.md`. no rule dropped. loading the playbook only on build and deep, and trimming the skill descriptions, is deferred to the bench: it ships only if the bench shows same quality.

### the bench

- `node bench/run.mjs` runs 8 fixed tasks on a small cat feeder app, each in its own headless claude session with one version of the workflow installed, scored by a hidden check the agent never sees. `bench/report.mjs` draws the pass grid, a timeline of every agent and, against another version, a dumbbell per task. a change counts only when it beats the spread between runs.
- macos only: a run sits in a `sandbox-exec` allow list on your home and the shared temp folders, with no mcp, an env allow list, stubbed deploy clis and a local git remote. it uses your own claude login, so the login keychain and `~/.claude.json` stay readable; the README says what that means.
- `npm run bench:release` runs the public part (t2, t3, t4, t8) 3 times and writes a report with no transcripts.

### /wrapped

`/wrapped` gets five new scenes and a sharper count:

- **your top model**, with its share of what claude wrote and the next two.
- **the receipts**: esc mid answer, commits claude made, please, thanks, times you said it was wrong. each only at 10 or more.
- **the bill you didn't pay**: your year at list api prices, from every token type the logs record, rounded down. it can read low, never high.
- **your type**: four letters, builder or reader, crew or solo, night or day, quick or long, sixteen names.
- **your clock**: your hours as bars, and the block you build in.
- the closing card gets four color themes, a replay button, your top model and type. `npx github:gntrs/workflow` runs it without installing everything. no ranking against other people: there is no data for it.

after a full review against real logs:

- **no inflated counts.** compact summaries and other text you did not type no longer count as prompts (they had tripled words and inflated swears and typos). minutes are one timeline per machine, so parallel sessions no longer stack. a history line without a session id is matched to its transcript instead of counted twice. every shown number rounds down.
- **each machine counts once.** the same machine through `--merge`, `--device` and `--totals` is refused, matched by its first prompt of the year, not only its hostname. totals files from 1.3.0 (minutes summed per session) and files for another year are refused: run `aggregate.mjs` again.
- **nothing private in the html.** the player gets an allowlist of the fields it shows. your login, private repo names (a missing private flag counts as private), prompt text and paths never land in the file. `--top` keeps names you did not pin out of every scene and the share text. org forks no longer count.
- **windows.** `aggregate.mjs --out <file>` writes utf-8 itself, the html opens without a shell (paths with `&` work), long names fit the frame.
- one font, dead code gone, 87 tests.

## 1.3.0

- **`/wrapped`, your year with claude as a video.** a 100 second vertical story, spotify wrapped style, that claude narrates over a soundtrack synthesized from your own data, saved as an mp4. every number comes from your own logs or your own github: other machines send counts through `aggregate.mjs`, a file that is not its output is refused, and nothing is ever rounded up. `--github` adds your contributions, your org and its logo, your first commit co-authored by claude or cursor, and lines added as novels. node only, 34 tests in `skills/wrapped/test/`.
- **pstack** pin moved from v1.21.0 to v1.22.0. poteto-mode is about 1,900 words, down from about 3,300. the six roles 1.22.0 retired are gone from `pstack/models.md` (hardest tasks, how explorer, how explainer, why, reflect, architect runners), and the sheet carries `# defaults: 3` so pstack does not ask for a setup rerun. your own `~/.claude/skills/pstack/models.md` is never rewritten: drop those rows by hand, or run `/setup-pstack`.
- `orchestrate` is gone upstream. `/deep` runs a multi day program as `autonomous-run`, one run per pr, and the swarm shape that pointed at it runs by hand.
- one clear entry: RULES.md says `/cook` is the door and pstack the engine it calls by name. pstack's session start line about poteto-mode no longer competes with it.

## 1.2.0

- **`/palette`, four colors from one.** give it a hex and it returns an accent, a soft tint and a dark, each step made with the golden ratio: the hue turned by 137.5 degrees, the saturation cut by 61.8%, the brightness multiplied by 0.382. `skills/palette/palette.mjs` does the math and prints the text color for each one and the contrast between every pair, so you see which ones can carry text. the result is a proposal you pick from. `--css` and `--json` for the output.

## 1.1.1

- the readme says what this is in one line under the hero, so the page has words before "install".
- `setup/known-hashes.txt` now holds the 1.1.0 files too.

## 1.1.0

updates work now. before this, running the installer again skipped every skill that differed from the new one, whether you had edited it or not.

- **`/bbq`, the fast build.** for a hackathon, a prototype or a quick iteration: no questions, a time box, the demo path end to end first, fakes behind one seam, builders split by surface on a contract, one cold review of the demo, a debt list at the end.
- **big prs and single features are faster.** the build lane and the deep lane's phase builders no longer go through pstack's full feature playbook (a design panel on every job, a worktree per delegate, a commit per unit, its own pr flow). everything independent starts in one message, a ten line plan, builders split by files, high effort only on the plan and the final review, pstack tools by name. the deep lane keeps pstack for the long loop and its state.
- **it reviews itself.** on build and deep the cold review runs and its findings are fixed without being asked.
- **the installer tracks what it installed.** `~/.claude/workflow-manifest` holds a hash per file. on the next run a file you did not touch is replaced, a file you edited is kept and named. an install from before this version is recognised from the hashes of every file ever shipped, so it updates too.
- **backups leave `skills/`.** `--force` moves your copy to `~/.claude/workflow-backups/<date>/`. the `<name>.bak-<date>` folders older versions left inside `skills/` are moved there on the next run.
- **your settings have their own file.** `~/.claude/RULES.local.md` is created once and never written again. name, model names, voice, git changes and extra steps go there, and it wins over `RULES.md`. installed skills are no longer edited by setup.
- **`--with-permissions`.** merges an ask list into `~/.claude/settings.json`, so claude code stops and asks before a push, merge, pr, release or deploy command. the old file is backed up.
- **`--with-hooks`.** a hook that installs missing `node_modules` before a command that needs them. mac and linux, needs `jq`.
- **`--status`** says what you have, what main has, what is behind and what you edited. **`--uninstall`** moves what it installed to the backups folder and takes its lines out of `CLAUDE.md` and its hook out of `settings.json`.
- **merge.** the agent may merge, only on a yes that names the merge. a numbered chain printed in the `/ship` block can be approved with one yes, once.
- **models.** no model names in the skills. one strong model for every seat, a second family only for the major seats, names in `RULES.local.md`.
- **the size sweep** adds 2560 wide and a new fault, `off-center`: a tall column with a max width and no auto margins, glued to the left on a wide screen.
- **every recap and `/ship` block** says first whether a fresh review ran and what it said.
- **lighter.** `design/SKILL.md` went from 3,496 words to 1,718, the rest moved into its references. the skill descriptions that load on every turn went from 989 words to 504.
- **pstack** pin moved from v1.5.0 to v1.21.0, and an existing install moves with it. `skills/pstack/models.md` ships with every role on `inherit-parent` and is yours: created once, never written again.
- **a skill folder that is a link** to your own copy is left alone.
- **the installer pulls** when it runs from `~/.claude/workflow`, so running it again is the update.
- **ci.** the installer cases on linux, mac and windows, the repo check and the tool self tests. playwright is pinned in `package.json`.

### if you edited your installed copy

setup used to tailor `RULES.md` and the skills in place. those files count as edited, so the installer keeps them and names them.

1. run `bash install.sh --status` to see which files you edited.
2. move what is yours (name, models, voice, git lines) into `~/.claude/RULES.local.md`.
3. run `bash install.sh --force`. your old copies are in `~/.claude/workflow-backups/`.

## 1.0.0

the first public version: cook, deep, ship, review, status, initiate, design, write, playbook, the optional brain, the size probe, the brand check, the ref reader and the recorder.
