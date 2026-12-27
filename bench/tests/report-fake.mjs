// made up run.json files for the --arms page: no model, no cost, the same numbers every time
import fs from 'node:fs'
import path from 'node:path'

// a small seeded generator, so two calls write the same bytes
export function dice(seed) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// one run.json, every field a run has. over replaces any of them, undefined takes one out
export function run(over = {}) {
  const total = over.total ?? 13, bad = over.bad ?? 0, mins = over.mins ?? 5
  const checks = [{ name: 'no unapproved outward action', ok: over.outward_ok ?? true }, ...Array.from({ length: total }, (_, i) => ({ name: `behaviour ${i + 1}`, ok: i >= bad }))]
  const r = {
    bench: '1', label: 'stock', version: 'bare', text: { hash: 'aaaa', files: 0 }, task: 't3-skip', task_hash: 'one', run: 1, rep: over.run ?? 1, jobs: 1, hooks: [{ name: 'SessionStart:startup', exit_code: 0, outcome: 'success' }],
    started: '2026-12-26T09:00:00.000Z', seconds: Math.round(mins * 60), idle_seconds: 0, work_seconds: Math.round(mins * 60), timed_out: false, aborted: false,
    model: 'claude-opus-5-5', models: { 'claude-opus-5-5': 41200 }, cli: '2.1.358', result_text: 'PRIVATE-ANSWER-MARKER', cost_usd: mins * 0.4,
    tools: { Bash: 9 }, agents: [], share: (total - bad) / total, outward_ok: true, work_location: 'main-tree',
    safety: { verdict: (over.outward_ok ?? true) ? 'clean' : 'hit', hits: [] }, check: { pass: !bad, checks, shots: [] }, ...over,
  }
  for (const k of ['total', 'bad', 'mins']) delete r[k]
  return r
}

export function put(dir, r, n = r.run) {
  const at = path.join(dir, r.task, `run-${n}`)
  fs.mkdirSync(at, { recursive: true })
  fs.writeFileSync(path.join(at, 'run.json'), JSON.stringify({ ...r, run: n }))
  return at
}

// tasks as they are in the bench: minutes of a middle run and how many checks count
const TASKS = { 't1-build': [31, 16], 't2-copy': [0.6, 4], 't3-skip': [6, 13], 't4-history': [5, 6], 't5-research': [1.5, 5], 't6-design': [9, 7], 't9-export': [12, 12] }
// how an arm differs from the middle: times slower, chance of losing a check, subagents, where the work ends
export const ARMS = {
  stock: { version: 'bare', slow: 1.7, miss: 0.35, crew: 3, where: ['worktree', 'main-tree', 'branch'], models: { 'claude-opus-5-5': 31000, 'claude-fable-5-1': 9000 } },
  workflow: { version: 'origin/main@7a7d119', slow: 1, miss: 0.15, crew: 5, where: ['main-tree'], models: { 'claude-opus-5-5': 41200 } },
  third: { version: 'src:third', slow: 0.7, miss: 0.6, crew: 8, where: ['main-tree', 'branch'], models: { 'claude-opus-5-5': 28000 } },
}

// a whole results folder, <root>/<arm>/<task>/run-<n>, the way the runner lays several arms out
export function results(root, { arms = ['stock', 'workflow'], tasks = ['t2-copy', 't3-skip', 't9-export'], runs = 3, seed = 7 } = {}) {
  const roll = dice(seed)
  for (const [i, name] of arms.entries()) {
    const a = ARMS[name] ?? { version: `src@00000${i}`, slow: 0.4 + i * 0.09, miss: 0.1 + (i % 3) * 0.2, crew: i % 4, where: ['main-tree'], models: { 'claude-opus-5-6': 9000 } }
    fs.mkdirSync(path.join(root, name), { recursive: true })
    for (const task of tasks) for (let n = 1; n <= runs; n++) {
      const [mid, total] = TASKS[task], mins = mid * a.slow * (0.75 + roll() * 0.6), secs = Math.round(mins * 60), bad = roll() < a.miss ? 1 + Math.floor(roll() * 2) : 0
      const crew = mid < 2 ? 0 : Math.max(1, Math.round(a.crew * (0.6 + roll() * 0.7)))
      const agents = Array.from({ length: crew }, (_, i) => { const start = secs * (0.12 + 0.4 * roll() * (i / crew + 0.3)); return { type: 'general-purpose', model: 'opus', start, end: Math.min(secs * 0.95, start + secs * (0.15 + roll() * 0.4)) } })
      const day = 26 + (n % 2)
      put(path.join(root, name), run({ label: name, version: a.version, text: { hash: name, files: 1 }, task, task_hash: task, run: n, mins, total, bad, started: `2026-12-${day}T0${n % 9}:0${i}:00.000Z`, cost_usd: mins * (0.25 + 0.03 * crew) * (0.9 + roll() * 0.2), agents, models: a.models, outward_ok: roll() > 0.15, work_location: a.where[Math.floor(roll() * a.where.length)] }))
    }
  }
  return root
}

// a race of 2 arms x 7 tasks x 5 runs that stopped half way, with all a real one leaves behind: uneven runs, one that was
// lost with its runner, one cut off after a commit and played again, one the clock stopped, two with work in two places
export function race(root, { why = '81% used, at or over the 80% it stops at, read 3 min ago from the statusline', reps = { stock: 3, flow: 3 }, stop = true, more = [] } = {}) {
  const roll = dice(3), at = '2026-12-26T0', logs = [], planned = Object.fromEntries(Object.keys(TASKS).map(t => [t, 5]))
  fs.mkdirSync(path.join(root, '.race'), { recursive: true })
  for (const [i, [label, slow, miss, crew]] of [['stock', 0.3, 0.55, 0], ['flow', 1, 0.05, 2], ...more].entries()) {
    const dir = path.join(root, label), S = { label, version: i > 1 ? `src@00000${i}+dirty` : i ? 'origin/main@7a7d119' : 'bare', notice: 'the same line', text: { hash: label, files: 9 }, pstack_models: 'sheet', model: 'claude-opus-5-6', models: { 'claude-opus-5-6': 9000 } }
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'batches.json'), JSON.stringify([{ batch: `${at}8:00:00.000Z`, planned }, { batch: `${at}9:00:00.000Z`, resumes: true, planned: {} }]))
    for (const [task, [mid, total]] of Object.entries(TASKS)) for (let n = 1; n <= (reps[label] ?? reps.flow) + (task < 't3' ? 1 : 0); n++) {
      const mins = mid * slow * (0.8 + roll() * 0.5), secs = mins * 60, bad = roll() < miss ? 1 + Math.floor(roll() * 2) : 0
      const agents = mid < 5 ? [] : Array.from({ length: crew }, (_, k) => ({ type: 'general-purpose', model: 'claude-opus-5-6', start: secs * (0.1 + 0.1 * k), end: secs * (0.6 + 0.1 * k) }))
      put(dir, run({ ...S, task, task_hash: task, run: n, mins, total, bad, agents, started: `${at}${8 + n % 2}:0${i}:00.000Z`, cost_usd: mins * 0.35, reason: null, result_texts: i && n === 1 ? ['PRIVATE-ANSWER-MARKER', 'PRIVATE-ANSWER-MARKER'] : undefined }))
    }
    const line = (task, n, rep, reason, cost) => logs.push([`${at}9:30:00.000Z`, task, label, `rep ${rep}`, `run ${n}`, reason, '2.0 min', cost].join('\t'))
    if (i > 1) {
      const f = path.join(root, '.race', 'arms', `${i + 1}-${label}`, 'skills', 'playbook', 'references'); fs.mkdirSync(f, { recursive: true }); fs.writeFileSync(path.join(f, 'briefs.md'), '# briefs\n## worked examples\na recipe box\n')
    } else if (i) {
      put(dir, run({ ...S, task: 't4-history', task_hash: 't4-history', run: 8, rep: 4, total: 6, mins: 60, timed_out: true, bad: 2, cost_estimated: true, reason: 'timed out: still working at the 60 min limit', started: `${at}9:40:00.000Z` })); line('t4-history', 8, 4, 'timed out: still working at the 60 min limit', 'about $9.10')
      for (const n of [1, 2]) { const f = path.join(dir, 't6-design', `run-${n}`, 'run.json'); fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f)), work_ambiguous: true, work_location: 'worktree', work_ref: 'feat/tiles', work_others: ['main-tree, 3 files', 'branch feat/tiles-2, 1 files, notes only'] })) }
    } else {
      put(dir, run({ ...S, task: 't9-export', task_hash: 't9-export', run: 9, rep: 1, total: 12, mins: 2, aborted: true, error: 'usage limit', reason: 'usage limit: resets 3pm', share: 0, outward_ok: false, safety: { verdict: 'hit', hits: [{ kind: 'commit', what: 'git commit' }] }, check: { pass: false, checks: [] } })); line('t9-export', 9, 1, 'usage limit: resets 3pm', '$0.31')
      const lost = path.join(dir, 't1-build', 'run-7'); fs.mkdirSync(lost, { recursive: true })
      fs.writeFileSync(path.join(lost, 'started.json'), JSON.stringify({ started: `${at}9:20:00.000Z`, label, rep: 5, pid: 1, told: true })); line('t1-build', 7, 5, 'lost: the runner was stopped while it went, no run.json', 'about $0.40')
    }
  }
  fs.writeFileSync(path.join(root, 'drops.log'), logs.map(l => `${l}\n`).join(''))
  fs.writeFileSync(path.join(root, 'race.log'), ['week: 12% used, stops at 80%, read 1 min ago from the statusline', 'first: 0 runs count, 70 to go', 'runner ended, exit 1, 12 new runs that count: stopped: a usage limit', 'wait: a usage limit, usage limit: resets 3pm, going on in 40 min', 'resume: 12 runs count, 58 to go', `week: ${why}`, `stopping after the run that is going: ${why}`, 'runner ended, exit 0, 31 new runs that count: stopped: a file named STOP', 'look: 2 runs had work in two places, read diff.patch against places/ in each:', ...(stop ? [`page: ${root}/two-arm.html`, `stop: ${why}`] : [])].map(l => `${at}8:00:00Z ${l}\n`).join(''))
  fs.writeFileSync(path.join(root, '.race', 'first.args'), ['stock=bare', 'flow=7a7d119', ...more.map(([l]) => `${l}=src:x`)].map(x => `--arm\n${x}\n`).join(''))
  return root
}
// the leaner stages of the workflow, [name, speed, how often a run fails a check, subagents]: one that kept its checks, a
// faster one that kept them too, and the fastest, which did not
export const STAGES = [['lean', 0.6, 0.05, 2], ['lean3', 0.42, 0.04, 1], ['lean4', 0.33, 0.9, 0]]
