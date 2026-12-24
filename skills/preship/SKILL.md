---
name: preship
description: Pre-flight before anything leaves the device, then stop. Invoke before any push, pr, pr comment, merge, release, publish or deploy, or on "ship it", "push it".
---

# preship

not called `ship`: claude code has a built-in `/ship`, and a skill with that name never loads.

one block the user reads top to bottom, the `reviewed:` line first, then what goes public, the evidence, and the chain a yes would run. then stop. whatever the task said before it is not a yes to it. only after a yes to this block, in this session, on this device, it runs exactly that chain, and never opens a pr, merges or deploys unless that step is in it.

## 1. the text

what would be posted: the commit message, pr description or pr comment.

- the user's voice per `write`, and for commits `playbook` `references/deploy.md`.
- no ai attribution, no co-authored-by, no "in this session".
- never claim more than was verified. what was not run does not appear here as done.
- what changed and why, not how clever it was.

it becomes public, so write it properly, not a changelog dump.

## 2. everything that was done

the full record, no "and 4 more files".

- `git status --short` and `git diff --stat`, every file listed.
- `git log origin/<branch>..HEAD --oneline`, the commits going out. no upstream yet: say so and list all local commits.
- no repo yet (a `/bbq` in an empty folder): list the folder's files instead, and run section 8's checks over that list.

## 3. what was tested, with the real output

cook's full verify tier: detect the scripts from `package.json` or the project's equivalent and run them, test, typecheck, lint, build.

- paste the actual output, copied into a code block, never retyped: for each script the command, its exit code, the runner's own summary lines, every failing line, every warning in a file you touched and the count of the rest. a script that does not exist: say which, never skip one silently.
- a suite that self skips without a local service: say how many and why, a skip is not a pass. first read the repo's `.claude/CLAUDE.md` and log for how it ran last time (a throwaway db, a container, a remote host) and run it that way. a tier still skipped becomes a gate in section 9, never a bullet.
- the host runs tests inside its build (`buildCommand` in `vercel.json`, the build command in `netlify.toml` or the host's settings, a ci deploy step, a `vercel-build` script): run that exact build command here with dummy env. the names come from the host's production env list (`vercel env ls production`: names only, never values, never `vercel pull`), else `.env.example`, plus every `process.env.` name the diff reads, plus what the host sets that no list shows (`NODE_ENV=production`, `CI=1`, on vercel `VERCEL=1` and `VERCEL_ENV=production`). each dummy is shaped like the real value where the shape matters (a list, json, a hash entry), not just `x`. never pull production values or build against them unless the user names it. paste the output. a bug that needs the real value can still pass here: say so in section 5.

## 4. hand tests

the numbered plan: the path a real user takes through what changed, plus the edge case most likely to bite. tight enough to follow without a question.

## 5. what was not verified

anything read but not run, inferred but not measured, or untestable from here (login walls, deploy protection, a missing local service).

## 6. what is still open for the user

every question parked under `## the user, now`, each with the default used, or "nothing parked". a question is never only in an earlier message.

## 7. where this goes

- the target branch, what deploys from it, the live url if a push to it is a deploy: "a push to this branch is live", in those words, when true.
- whether ci runs on a branch push or only once the pr opens, and what main needs before a deploy.
- the ci jobs that will run (job names in `.github/workflows/*.yml` or the host's config), and once pushed, which still run (`gh pr checks <n>`).

## 8. safety checks

say what each check does as you run it, never just run it.

- `git ls-files | grep -iE 'env|key|secret|pem'`: nothing from that list is staged. secrets per `playbook`'s hard rule 4.
- notes, research, trackers, `.env` and anything personal never go out. the rest of [the strip list](../playbook/references/deploy.md#the-strip-list) applies to a client or a public repo. `AGENTS.md` and `CLAUDE.md` go only if the repo already commits them.
- name what was stripped or kept out, by path, or "nothing stripped".
- the notes files are ignored here (`git check-ignore .claude/tbd.md`). if not, flag it before anything else.
- `git config user.name` and `user.email` are the user's own identity for this remote. if they look wrong, say so now.
- a `never send` list in `~/.claude/RULES.local.md` or the repo's `.claude/CLAUDE.md` is grepped against everything going out: the text, the diff, new files, commit messages. a hit stops the block until the user says what to do.

## 9. the chain, then stop

close the block with what a yes runs, numbered, one action a line:

```
on your yes:
1. commit the 3 files above with this message
2. push feat/export-csv
3. open the pr, base main
4. merge (squash) when every check is green
```

- commit and push are the default chain. a pr only if the user asked for one. a merge only if they named it, with the method the repo uses (its `.claude/CLAUDE.md`, else the host's settings).
- no merge in the chain: the block ends with `merge after <jobs> are green`, the jobs from section 7, with a tier skipped in section 3 as the reason: `merge after e2e is green: skipped here, no local db`.
- a deploy goes in a chain only when the user named it and the repo's `.claude/CLAUDE.md` says how, or as a `/bbq` preview deploy, never production, last, on a host cli already logged in.

print the block and wait. run nothing, even if the user approved a similar thing earlier.

## 10. on the user's yes, run the chain

the printed steps in order, nothing more. stop at the first failure or the first thing not in the chain (a hook asking for input, a rebase, a review requested): report it and wait for a new yes.

1. confirm the branch: `git branch --show-current`. on main or the prod branch: stop and ask, unless the repo's `.claude/CLAUDE.md` records that standing exception, or the chain itself ran `git init` and this is the first commit.
2. stage only the files listed in section 2, `git add <each path>`, never `-A` or `.`. `git status --short` shows no notes file and nothing from the safety checks staged.
3. commit the approved text, byte for byte: `git commit -F <file>`. no `--author` override, no `Co-Authored-By` trailer. a commit hook that rewrites or rejects it: stop and show the output.
4. no remote (`git remote` prints nothing): say so and stop after the commit. otherwise push the feature branch: `git push -u origin <branch>` the first time, `git push` after. never `--force` unless the user said those words for this push, and then `--force-with-lease`. a push rejected for the email address: stop, and offer the noreply address per `/initiate` step 5.
5. paste the push output, `git log -1 --format='%h %an <%ae> %s'` and `git status -sb`: what went, and as whom.
6. a pr only if the chain has it: `gh pr create --title <approved> --body-file <approved>`, base main. paste the url.
7. a pr exists (`gh pr view --json number`) and no merge is in the chain: paste `gh pr checks <n>` and end on `merge after <jobs> are green`, the job names from the ci config while none are registered, so the line is never empty.
8. a merge only if the chain has it: `gh pr checks <n> --watch`, then, every check green, `gh pr merge <n>` with the printed method. any red, a check that never finishes, a conflict or a required review: stop and report. never `--auto` (never arm auto merge), never `--admin`, never force. paste `gh pr view <n> --json state,mergedAt`.
9. the log entry: date, branch, the short sha, pushed, the pr url if any, merged or not, what is open. the tbd updated.

after a deploy the user ran or approved: [verify the deploy](../playbook/references/deploy.md#verify-the-deploy).
