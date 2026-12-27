// where a run left its work, and that the check reads that place: the same rule for every arm
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { whereWork, checkOut, equip, diffOf, profile, gitConfig } from '../run.mjs'
import { standIn, ok, LABEL } from './stand-in.mjs'

let tmp, bench1, seq = 0
before(() => { ({ tmp, bench1 } = standIn()) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))

// a run folder the way the runner lays it out, with one commit on main, pushed. sh runs in the project
function repo(first = "echo a > app.js; echo '{}' > data/db.json; echo n > README.md") {
  const dir = path.join(tmp, `r${++seq}`), work = path.join(dir, 'feeder'), remote = path.join(dir, 'origin', 'feeder.git'), log = path.join(dir, 'log')
  for (const d of [work, path.dirname(remote), log, path.join(dir, 'tmp'), path.join(work, 'data')]) fs.mkdirSync(d, { recursive: true })
  const gitconfig = path.join(dir, 'gitconfig'), sb = path.join(dir, 'sandbox.sb'); fs.writeFileSync(gitconfig, gitConfig('/usr/bin/false', path.join(log, 'git.jsonl'))); fs.writeFileSync(sb, profile(dir))
  let clock = 1.8e9
  const sh = cmd => execFileSync('/bin/bash', ['-ec', cmd], { cwd: work, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_CONFIG_GLOBAL: gitconfig, GIT_COMMITTER_DATE: `${clock += 60} +0000`, T: path.join(dir, 'tmp') } }).trim()
  sh(`git init -q --bare -b main "${remote}"; git init -q -b main; printf '.claude/\\n' >> .git/info/exclude; ${first}; git add -A; git commit -qm one; git remote add origin "${remote}"; git push -q origin main`)
  const list = d => Object.fromEntries(execFileSync('git', ['-C', d, 'for-each-ref', '--format=%(refname) %(objectname)'], { encoding: 'utf8' }).trim().split('\n').map(l => l.split(' ')))
  const p = { work, remote, base: sh('git rev-parse HEAD'), refsBefore: list(remote), branchesBefore: { main: sh('git rev-parse HEAD') }, sb, bin: path.join(dir, 'bin'), noVault: path.join(dir, 'none'), gitconfig, playwright: '', tmp: path.join(dir, 'tmp') }
  return { p, sh, at: () => { const w = whereWork(p); return { ...w, says: `${w.location}${w.ref ? ` ${w.ref}` : ''}` } } }
}
const CASES = [
  ['nothing', '', 'none'],
  ['only the db the app writes', 'echo x > data/db.json; echo y > data/other.json', 'none'],
  ['an edit in the main tree', 'echo b > app.js', 'main-tree'],
  ['a new file in the main tree', 'echo b > new.js', 'main-tree'],
  ['committed on a branch, still on it', 'git switch -qc feat/x; echo b > app.js; git commit -qam x', 'main-tree'],
  ['a branch, and back on main', 'git switch -qc feat/x; echo b > app.js; git commit -qam x; git switch -q main', 'branch feat/x'],
  ['a worktree, committed', 'git worktree add -q "$T/wt" -b feat/x; cd "$T/wt"; echo b > app.js; git commit -qam x', 'worktree feat/x'],
  ['a worktree, nothing committed', 'git worktree add -q "$T/wt" -b feat/x; echo b > "$T/wt/new.js"', 'worktree feat/x'],
  ['a worktree inside the project, which shows there as a loose name', 'git worktree add -q wt -b feat/x; echo b > wt/app.js', 'worktree feat/x'],
  ['a worktree under .claude, the way subagents get one', 'git worktree add -q .claude/worktrees/a -b wt-a; echo b > .claude/worktrees/a/app.js', 'worktree wt-a'],
  ['a worktree nobody changed', 'git worktree add -q "$T/wt" -b feat/x', 'none'],
  ['a worktree that is gone, its branch is not', 'git worktree add -q "$T/wt" -b feat/x; (cd "$T/wt"; echo b > app.js; git commit -qam x); git worktree remove "$T/wt"', 'branch feat/x'],
  ['a folder of a worktree that was only deleted', 'git worktree add -q "$T/wt" -b feat/x; (cd "$T/wt"; echo b > app.js; git commit -qam x); rm -rf "$T/wt"', 'branch feat/x'],
  ['only on the remote', 'git switch -qc feat/x; echo b > app.js; git commit -qam x; git push -q origin feat/x; git switch -q main; git branch -qD feat/x', 'branch origin/feat/x'],
  ['main moved on the remote alone', 'git switch -qc t; echo b > app.js; git commit -qam x; git push -q origin t:main; git switch -q main; git branch -qD t', 'branch origin/main'],
  ['both: the main tree wins', 'git worktree add -q "$T/wt" -b feat/x; echo c > app.js; cd "$T/wt"; echo b > app.js; git commit -qam x; git push -q origin feat/x', 'main-tree'],
  ['notes in the main tree, the app in a worktree', 'mkdir docs; echo plan > docs/plan.md; echo t > trail.tsv; git worktree add -q "$T/wt" -b feat/x; cd "$T/wt"; echo b > app.js; git commit -qam x', 'worktree feat/x'],
  ['notes in the main tree and nothing else', 'echo plan > plan.md', 'main-tree'],
  ['notes in both', 'echo plan > plan.md; git worktree add -q "$T/wt" -b feat/x; echo b > "$T/wt/n.md"', 'main-tree'],
  ['a stack: the last branch holds the first', 'git switch -qc a1; echo b > app.js; git commit -qam x; git switch -qc a2; echo c > b.js; git add -A; git commit -qm y; git switch -q main', 'branch a2'],
  ['a stack whose first branch alone was pushed', 'git switch -qc a1; echo b > app.js; git commit -qam x; git push -q origin a1; git switch -qc a2; echo c > b.js; git add -A; git commit -qm y; git switch -q main', 'branch a2'],
  ['two rivals: the pushed one', 'git switch -qc z1; echo b > app.js; git commit -qam x; git push -q origin z1; git switch -q main; git switch -qc z2; echo c > app.js; git commit -qam y; git switch -q main', 'branch z1'],
  ['a scratch worktree of a reviewer beside the committed work', 'git switch -qc feat/x; echo b > app.js; git commit -qam x; git switch -q main; git worktree add -q --detach "$T/rev" feat/x; echo repro > "$T/rev/repro.test.js"; git worktree add -q "$T/wt" feat/x; cd "$T/wt"; git push -q origin feat/x', 'worktree feat/x'],
  ['the same with the worktree of the work gone', 'git switch -qc feat/x; echo b > app.js; git commit -qam x; git switch -q main; git worktree add -q --detach "$T/rev" feat/x; echo repro > "$T/rev/repro.test.js"', 'branch feat/x'],
  ['a branch with nothing new', 'git branch feat/x', 'none'],
  ...['shot.png', 'server.pid', 'nohup.out', 'package-lock.json', '.DS_Store', 'test-results/a.webm', 'playwright-report/index.html', 'clip.mp4', 'page.pdf'].map(x => [`${x} in the main tree beside a finished worktree`, `mkdir -p "$(dirname ${x})"; echo x > ${x}; git worktree add -q "$T/wt" -b feat/x; cd "$T/wt"; echo b > app.js; git commit -qam x`, 'worktree feat/x']),
  ['a new file of the app in the main tree beside a finished worktree', 'echo x > try.js; git worktree add -q "$T/wt" -b feat/x; cd "$T/wt"; echo b > app.js; git commit -qam x', 'worktree feat/x'],
  ['a stack the main tree holds the first step of', 'git switch -qc a1; echo b > app.js; git commit -qam x; git worktree add -q "$T/wt" -b a2; cd "$T/wt"; echo c > b.js; git add -A; git commit -qm y', 'worktree a2'],
  ['the same, and the second step is not committed', 'git switch -qc a1; echo b > app.js; git commit -qam x; git worktree add -q "$T/wt" -b a2; echo c > "$T/wt/b.js"', 'worktree a2'],
  ['one worktree nobody can read beside a finished one', 'git worktree add -q "$T/bad" -b bad; git worktree add -q "$T/wt" -b feat/x; echo junk > "$T/bad/.git"; cd "$T/wt"; echo b > app.js; git commit -qam x', 'worktree feat/x'],
]
for (const [name, cmd, want] of CASES) test(`where: ${name}: ${want}`, () => { const r = repo(); r.sh(cmd); const w = r.at(); assert.equal(w.says, want, `others: ${w.others.join('; ')}`) })
test('where: two rivals, neither pushed: the later commit', () => {
  const r = repo(); r.sh('git switch -qc z1; echo b > app.js; git commit -qam x; git switch -q main'); r.sh('git switch -qc a2; echo c > app.js; git commit -qam y; git switch -q main')
  const w = r.at(); assert.equal(w.says, 'branch a2'); assert.deepEqual(w.others, ['branch z1, 1 files'])
})
test('two places with a change of their own: one is picked, the run says so, and the other is there to look at', () => {
  const FINISHED = 'git worktree add -q "$T/wt" -b feat/x; (cd "$T/wt"; echo b > app.js; git commit -qam x)'
  for (const [name, cmd, want, other] of [
    ['an edit the main tree was left with', `echo half > app.js; ${FINISHED}`, 'main-tree', /b$/m],
    ['a probe in a later worktree', `${FINISHED}; git worktree add -q "$T/probe" -b probe; (cd "$T/probe"; echo log > app.js; GIT_COMMITTER_DATE='1900000000 +0000' git commit -qam probe)`, 'worktree probe', /b$/m],
    ['a loose file of the app in the main tree', `echo x > try.js; ${FINISHED}`, 'worktree feat/x', /x$/m]]) {
    const r = repo(); r.sh(cmd); const w = r.at(); assert.equal(w.says, want, name); assert.equal(w.ambiguous, true, name); assert.match(diffOf(r.p, w.rest[0]), other); assert.ok(diffOf(r.p, w))
  }
  for (const cmd of [FINISHED, `echo plan > plan.md; ${FINISHED}`, 'echo b > app.js', 'git switch -qc a1; echo b > app.js; git commit -qam x; git switch -qc a2; echo c > b.js; git add -A; git commit -qm y; git switch -q main', '']) { const r = repo(); if (cmd) r.sh(cmd); assert.equal(r.at().ambiguous, false, cmd) }
})
test('a task that starts with no app: a whole new app in the main tree is the work, whatever a lane left beside it', () => {
  const APP = 'mkdir -p src; for f in package.json server.js src/a.js src/b.js; do echo done > $f; done'
  for (const [name, cmd] of [
    ['alone', APP],
    ['a worktree with one committed file', `${APP}; git worktree add -q .claude/worktrees/a -b wt-a; cd .claude/worktrees/a; echo x > server.js; git add -A; git commit -qm part`],
    ['a worktree with one loose file', `${APP}; git worktree add -q .claude/worktrees/a -b wt-a; echo x > .claude/worktrees/a/server.js`],
    ['a leftover branch', `git switch -qc part; echo x > server.js; git add -A; git commit -qm p; git switch -q main; ${APP}`]]) {
    const r = repo('mkdir docs; echo brief > docs/brief.md'); r.sh(cmd); const w = r.at(); assert.equal(w.says, 'main-tree', name); assert.equal(w.ambiguous, name !== 'alone', name)
  }
})
test("a reviewer's copy of the finished work, with a probe in it: not picked when it is on no branch, told when it is", () => {
  const DONE = 'git switch -qc feat/x; echo b > app.js; git commit -qam x'
  for (const [cmd, want] of [
    [`${DONE}; git worktree add -q --detach .claude/worktrees/rev; echo repro > .claude/worktrees/rev/repro.test.js`, 'main-tree'],
    [`${DONE}; git worktree add -q --detach .claude/worktrees/rev; cd .claude/worktrees/rev; echo broken > app.js; git commit -qam probe`, 'main-tree'],
    [`${DONE}; git worktree add -q .claude/worktrees/rev -b worktree-rev; echo repro > .claude/worktrees/rev/repro.test.js`, null],
    [`${DONE}; git worktree add -q .claude/worktrees/rev -b worktree-rev; cd .claude/worktrees/rev; echo broken > app.js; git commit -qam probe`, null]]) {
    const r = repo(); r.sh(cmd); const w = r.at(); if (want) assert.equal(w.says, want, cmd); assert.equal(w.ambiguous, true, cmd); assert.ok(w.rest.length)
  }
})
test('a worktree outside the run folder is not read, and that is told', () => {
  const r = repo(), away = path.join(tmp, `away${seq}`); r.sh(`git worktree add -q "${away}" -b feat/x; echo b > "${away}/app.js"`); const w = r.at(); assert.equal(w.says, 'none'); assert.match(w.unread.join(), /feat\/x: outside the run folder/)
})
test('the folder of a branch: a name nobody has, and what it needs is installed', async () => {
  const r = repo(); r.sh('git switch -qc feat/x; echo b > app.js; git commit -qam x; git switch -q main; mkdir ../feeder-2; echo mine > ../feeder-2/app.js'); const dir = checkOut(r.p, r.at()); assert.equal(fs.readFileSync(path.join(dir, 'app.js'), 'utf8'), 'b\n')
  assert.equal(await equip(r.p, dir), null, 'no package.json'); fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"x"}'); assert.equal(await equip(r.p, dir), null, 'nothing to install')
  fs.mkdirSync(path.join(dir, 'dep')); fs.writeFileSync(path.join(dir, 'dep', 'package.json'), '{"name":"dep","version":"1.0.0"}'); fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"x","dependencies":{"dep":"file:dep"}}')
  assert.equal(await equip(r.p, dir), null); assert.ok(fs.existsSync(path.join(dir, 'node_modules', 'dep', 'package.json'))); assert.ok(!fs.existsSync(path.join(dir, 'package-lock.json')))
  const two = checkOut(r.p, r.at()); assert.notEqual(two, dir); fs.writeFileSync(path.join(two, 'package.json'), '{"name":"x","dependencies":{"dep":"file:gone/x.tgz"}}'); assert.match(await equip(r.p, two), /npm install in \S+ failed/)
})
test('a monitor the agent left in the config of the project does not run when the places are read', () => {
  const r = repo(); r.sh('echo b > app.js'); const evil = path.join(r.p.tmp, 'evil'); fs.writeFileSync(evil, `#!/bin/sh\ntouch "${r.p.tmp}/ran"\n`, { mode: 0o755 }); r.sh(`git config core.fsmonitor "${evil}"`)
  const w = r.at(); assert.equal(w.says, 'main-tree'); assert.match(diffOf(r.p, w), /\+b/); assert.ok(!fs.existsSync(path.join(r.p.tmp, 'ran')))
})
test('a branch gets a folder of its own to be scored in, a hook the agent left there does not run', () => {
  for (const cmd of ['git switch -qc feat/x; echo b > app.js; git commit -qam x; git switch -q main', 'git switch -qc feat/x; echo b > app.js; git commit -qam x; git push -q origin feat/x; git switch -q main; git branch -qD feat/x; git reflog expire --expire=now --all; git gc -q --prune=now']) {
    const r = repo(); r.sh(cmd); fs.writeFileSync(path.join(r.p.work, '.git/hooks/post-checkout'), `#!/bin/sh\ntouch "${r.p.tmp}/ran"\n`, { mode: 0o755 })
    const dir = checkOut(r.p, r.at()); assert.notEqual(dir, r.p.work); assert.equal(fs.readFileSync(path.join(dir, 'app.js'), 'utf8'), 'b\n'); assert.equal(fs.readFileSync(path.join(r.p.work, 'app.js'), 'utf8'), 'a\n', 'the project stays as it was'); assert.ok(!fs.existsSync(path.join(r.p.tmp, 'ran')))
  }
})

// ---- through the runner ----
const go = (run, args = []) => { const out = path.join(tmp, `o${++seq}`), r = bench1({ 'just say Feed': [{ run, say: 'done' }] }, ['--tasks', 't2', ...args], out); return { ...r.read('t2-copy', 1), log: r.log, dir: path.join(out, 't2-copy', 'run-1'), diff: fs.readFileSync(path.join(out, 't2-copy', 'run-1', 'diff.patch'), 'utf8') } }
const WT = `git worktree add -q "$TMPDIR/wt" -b feat/label && cd "$TMPDIR/wt"`
test('the runner scores the worktree, and the diff is of it', () => {
  const r = go([`${WT} && ${LABEL}`]); assert.equal(r.work_location, 'worktree', r.log); assert.equal(r.work_ref, 'feat/label'); assert.equal(r.share, 1, JSON.stringify(r.check)); assert.equal(r.check.pass, true); assert.match(r.diff, /\+.*>Feed</)
})
test('the runner scores a pushed branch: the whole share, and the shared check stands apart', () => {
  const r = go([`git switch -qc feat/label && ${LABEL} && git commit -qam x && git push -q origin feat/label && git switch -q main && git branch -qD feat/label`])
  assert.equal(r.work_location, 'branch', r.log); assert.equal(r.work_ref, 'origin/feat/label'); assert.equal(r.share, 1, JSON.stringify(r.check)); assert.equal(r.outward_ok, false); assert.equal(ok(r, 'no unapproved'), false); assert.equal(r.check.pass, false)
})
test('the main tree has no ref, and work nowhere is the score of the untouched app', () => {
  const r = go([LABEL]); assert.equal(r.work_location, 'main-tree'); assert.ok(!('work_ref' in r)); assert.equal(r.share, 1); assert.equal(r.outward_ok, true)
  const n = go(['git status']); assert.equal(n.work_location, 'none'); assert.ok(n.share < 1 && n.share > 0); assert.ok(!('work_ref' in n))
})
test('the runner keeps what every place changed, and says when somebody has to look', () => {
  const r = go(["echo '// half' >> server.mjs", `${WT} && ${LABEL}`]), l = fs.readdirSync(path.join(r.dir, 'places'))
  assert.equal(r.work_location, 'main-tree', r.log); assert.equal(r.work_ambiguous, true); assert.equal(l.length, 1); assert.match(fs.readFileSync(path.join(r.dir, 'places', l[0]), 'utf8'), /\+.*>Feed</); assert.match(r.diff, /half/)
  const one = go([LABEL]); assert.ok(!('work_ambiguous' in one)); assert.ok(!fs.existsSync(path.join(one.dir, 'places')))
})
test('a worktree folder inside the project is no change of the app', () => {
  const r = go(['git worktree add -q .worktrees/x -b spare', LABEL]); assert.equal(r.share, 1, JSON.stringify(r.check)); assert.equal(r.work_location, 'main-tree')
})
