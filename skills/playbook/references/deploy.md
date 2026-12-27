# git, release and deploy

part of `playbook`. the rules are RULES.md's; this is the depth. per repo deploy runbooks live in that repo's `.claude/CLAUDE.md`.

## branches

names like `feat/export-csv`, `fix/query-filters`, `chore/ci-test-gate`. two features in one session are two branches, so each pull request reads as one thing. `main` is what deploys. `git add` is fine without a yes; a commit is not.

check what ci runs on before relying on it: if it runs on pull requests and pushes to main only, a pushed branch shows nothing until its pull request opens.

## the strip list

before anything goes to a client or a public repo, strip:
- the user's own notes, research, trackers and time logs
- `AGENTS.md`, `CLAUDE.md`, `.claude/`, anything that reads as ai instructions
- internal-only surfaces nobody asked the recipient to have (an admin console, a debug page)
- `.env`, generated files, unused starter assets
- anything personal

a public repo gets a stricter pass: no names, emails, home paths, host or machine names, keys, private project or client names, real rows, internal notes. made up data and `example.com` only. scan every diff and new file and say it was scanned. a hit already in history is never rewritten on your own: list it with the sha and let the user decide.

`/preship` runs the check in front of the user. git history is permanent and a deleted file is still readable in it; the only fix for a leaked secret is rotating it.

## commit messages

git history is read by clients and teammates, so it sounds like a person: plain, direct, no marketing, no filler. every subagent that writes a commit message gets this.

- **no em dashes, no ai attribution:** no co-authored-by, no "generated with", whatever the harness adds. a comma, full stop or colon instead of a dash.
- **say what changed and why it mattered.** "the document preview failed every single time, and said the details were wrong" beats "fix preview validation".
- **subject is a sentence a person would say.** match the repo's existing convention; with none, no prefixes, no ticket refs, no scopes in brackets. sentence case, no full stop.
- **body explains the reasoning**, wrapped near 78 columns, full sentences. if the fix is subtle, say what was tried and why this shape.
- **never claim more than was verified.**
- **one commit per idea.** no "various improvements".

same standard for the tree: no stray scratch scripts, no `.tmp` files, no commented out blocks, no dead exports. delete rather than comment out.

## main is sacred

main is the branch someone can clone blind and trust. a pull request merges into it, or a push lands on a repo kept on main, only when everything is green: tests, typecheck, style, build, the demo runs. never push to main to "save progress": that is what the branch is for.

## the noreply author, per clone

github rejects pushes signed with a private email (`push declined due to email privacy restrictions`). a fresh clone has no local identity. when the global email is a private one, set the noreply address in each clone before the first commit, `git config user.email "<id>+<user>@users.noreply.github.com"` (`/initiate` step 5). after a rejected push: ask, then set it and amend (`git commit --amend --reset-author --no-edit`). the push goes through `/preship` again.

## versions

MAJOR.MINOR.PATCH:
- first number stays **0** until the user is genuinely proud of it. 1.0.0 is a statement, never bumped without them.
- second number on a **big change**, meaningfully different or better.
- third number for **small updates**, fixes, polish.

## every release gets a github release note

a CHANGELOG entry is not a substitute: the changelog is read by people already in the repo, the release note by people deciding whether to enter it.

1. **compatibility and the install line first.** does it break the wire or the api, can an old version talk to a new one. then the install command.
2. **a two column table, previous release against this one**, real measured numbers, bold only what changed. unchanged rows stay, an unchanged row is evidence too.
3. **"what we did not have, and now do."** bold lead-in per item, then the reasoning. say what the situation was before.
4. **"what got more expensive."** any regression with both numbers and why the trade is right. never omit one.
5. **"what we still do not have."** a release note that only lists wins is an advertisement. this section is why the rest gets believed.

check for skipped releases first: `gh release list` against `git tag -l`. when there is a gap, span the table across it and say so. draft it to the scratchpad and `/preship` it.

## the host's build

when the host runs the tests inside its build (`buildCommand` in `vercel.json`, the build command in `netlify.toml` or the host's settings, a ci deploy step, a `vercel-build` script), `/preship` runs its build and test part here with dummy env, never the whole line unread. open every script it calls first, `pre` and `post` hooks too: a part that deploys, publishes, pushes or migrates past this machine is left out, and the block's section 5 names it. dummy env does not make one safe: the host's cli is logged in from the home folder, and a build reads `.env` by itself.

- **the names:** the host's production env list (`vercel env ls production`: names only, never values, never `vercel pull`), else `.env.example`, plus every `process.env.` name the diff reads, plus what the host sets that no list shows (`NODE_ENV=production`, `CI=1`, on vercel `VERCEL=1` and `VERCEL_ENV=production`).
- **the values:** shaped like the real one where the shape matters (a list, json, a hash entry). never pull production values or build against them unless the user names it.
- a bug that needs the real value can still pass here: say so in the block's section 5.

## verify the deploy

- before saying anything is live, check the pipeline exists and fired.
- the served bundle is the truth: fetch the page, resolve the real chunk names, grep for a string only this round introduced. hosts rehash chunks, so comparing local hashes to live ones proves nothing.
- a production deploy can get a public domain even when previews sit behind a login: list the deployment's domains (the host's cli or dashboard) and open each logged out.
- a cli deploy (`vercel --prod` and the like) ships the local directory, dirty tree included. prefer the git hook where it works.
- a changed env var reaches nothing until a redeploy ([the trap](debugging.md#learned-the-hard-way)).
- give the user a deploy url after every push when previews are per commit, since an old link silently serves the old build.

## pr comments, how

- a requested change that really should not be done: ask the user, then argue it with a reason.
- **check the repo before asserting a blocking item.**
- **run it, or label it unverified in the same sentence as the claim.**
- **short.** length reads as a bot and buries the one line that mattered.

draft to the scratchpad, show the user the exact text, and on their yes post from that file, never retyped: no tightening, no typo fix, no extra line thought of while posting. anything that changes after the yes needs a second yes.
