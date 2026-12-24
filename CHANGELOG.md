# changelog

newest first. the installer prints the version it had and the one it wrote.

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
