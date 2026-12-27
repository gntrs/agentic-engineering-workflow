// how many runs may go side by side, by the memory of this machine. it never stops a run that is going: that would
// throw away a paid result, or drop the heavy runs from the counts. it only decides when the next one may start.
import fs from 'node:fs'
import os from 'node:os'
import { spawnSync } from 'node:child_process'

export const FULL = 90 // percent used: at this or more nothing new starts
export const CLEAR = 85 // and after that, not until it is down to this while other runs go on
export const FIRST = 3 // so many until a run has ended, and the most when memory cannot be read
export const GUESS = 5 // percent a run takes, until one has ended and shown it
// the tests stand in a file for the machine: "<percent used, or none> [<percent the biggest run takes>]"
const FAKE = process.env.BENCH_MEM || null
export const TICK = FAKE ? 100 : 5000 // ms between two looks
export const STUCK = FAKE ? 1500 : 5 * 60000 // ms with no room and nothing going before the batch gives up
export const SETTLE = FAKE ? 30000 : 60000 // ms until the reading holds what a new run takes

const out = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64e6 }).stdout || ''
const fake = i => { const v = Number(fs.readFileSync(FAKE, 'utf8').trim().split(/\s+/)[i]); return Number.isFinite(v) ? v : null }

// percent of the physical memory in use, null when it cannot be read. files kept in memory do not count, the system
// gives those back at once. macos: what programs hold (anonymous, less what they marked as free to take), wired and
// compressor pages, the number activity monitor shows. linux: all but MemAvailable
export function percent(text, total) {
  let used = null
  if (/page size of/.test(text)) {
    const n = k => { const m = new RegExp(`^${k}:\\s+(\\d+)`, 'm').exec(text); return m ? Number(m[1]) : NaN }
    used = (n('Anonymous pages') - n('Pages purgeable') + n('Pages wired down') + n('Pages occupied by compressor')) * Number(/page size of (\d+)/.exec(text)[1]) / total
  } else if (/^MemAvailable:/m.test(text)) {
    const n = k => Number(new RegExp(`^${k}:\\s+(\\d+)`, 'm').exec(text)?.[1])
    used = 1 - n('MemAvailable') / n('MemTotal')
  }
  return used > 0 && used <= 1.5 ? used * 100 : null
}
export function used() {
  try {
    if (FAKE) return fake(0)
    if (process.platform === 'darwin') return percent(out('/usr/bin/vm_stat', []), os.totalmem())
    if (process.platform === 'linux') return percent(fs.readFileSync('/proc/meminfo', 'utf8'), 0)
    return process.platform === 'win32' ? (1 - os.freemem() / os.totalmem()) * 100 : null
  } catch { return null }
}

// what the biggest of these runs takes now, in percent of the physical memory: its session and everything that session
// started, by resident size. memory two of its processes share is counted twice, so it reads high. runs: [{ dir, pid }]
export function biggest(runs, ps = null) {
  if (FAKE) { try { return fake(1) ?? 0 } catch { return 0 } }
  if (!runs.length || process.platform === 'win32') return 0
  const all = (ps ?? out('ps', ['-axo', 'pid=,ppid=,rss=,command='])).split('\n').flatMap(l => { const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(l); return m ? [{ pid: +m[1], up: +m[2], kb: +m[3], cmd: m[4] }] : [] })
  return Math.max(...runs.map(r => {
    const own = new Set(all.filter(p => p.pid === r.pid || p.cmd.includes(r.dir)).map(p => p.pid))
    for (let n = -1; n !== own.size;) { n = own.size; for (const p of all) if (own.has(p.up)) own.add(p.pid) }
    return all.filter(p => own.has(p.pid)).reduce((s, p) => s + p.kb, 0) * 1024 / os.totalmem() * 100
  }))
}

// the brake of one batch. look(): read the machine. may(going): can one more start now? started(), ended(): a run did
export function brake({ jobs, read = used, cost = () => 0, say = console.log, now = Date.now }) {
  const seen = { peak: null, most: 0, run_cost: 0, pauses: [], unreadable: false }
  // raise: one step up for each run that has ended. young: when each of the last runs started
  let allowed = Math.min(jobs, FIRST), shown = false, pause = null, stuckSince = null, raise = false, young = []
  const look = () => {
    const u = read()
    if (u === null) { if (!seen.unreadable && jobs > FIRST) say(`memory cannot be read here: ${FIRST} runs side by side at most, not ${jobs}`); seen.unreadable = true } else seen.peak = Math.max(seen.peak ?? 0, u)
    seen.run_cost = Math.max(seen.run_cost, cost())
    if (pause !== null) seen.pauses.at(-1).seconds = Math.round((now() - pause) / 1000)
    return u
  }
  // the most a run has taken so far. a run that has only begun is small, so until one has ended the guess is the least
  const size = () => (shown && seen.run_cost > 0 ? seen.run_cost : Math.max(GUESS, seen.run_cost))
  // what is used now, the runs too new to be in that number, and one more
  const after = (u, going) => u + size() * (Math.min(going, young.length) + 1)
  function may(going) {
    const u = look()
    if (u === null) return going < Math.min(jobs, FIRST)
    young = young.filter(t => now() - t < SETTLE)
    const fits = after(u, going) < FULL
    if (going || fits) stuckSince = null
    else stuckSince ??= now()
    // with nothing going, no room for one run is a pause like any other: nobody else will say why it waits
    if (pause === null && (u >= FULL || (!going && !fits))) { pause = now(); seen.pauses.push({ at: new Date(pause).toISOString(), used: Math.round(u), going, seconds: 0 }); say(`memory at ${Math.round(u)}%${u >= FULL ? `: no new run until it is down to ${CLEAR}%` : `, a run takes up to ${size().toFixed(1)}%: no room for one under ${FULL}%`}${going ? `, ${going} going on` : ''}`) }
    if (pause !== null) {
      if (u >= FULL || (going ? u > CLEAR : !fits)) return false
      say(`memory at ${Math.round(u)}%: starting again after ${seen.pauses.at(-1).seconds} s`); pause = null
    }
    if (going >= jobs || !fits) return false
    if (going < allowed) return true
    if (!raise) return false
    raise = false; allowed++; say(`memory at ${Math.round(u)}%, a run takes ${size().toFixed(1)}% at most: up to ${allowed} side by side`)
    return true
  }
  return { may, look, seen, started: () => { young.push(now()) }, ended: () => { shown = true; raise = true }, going: n => { seen.most = Math.max(seen.most, n) }, stuck: () => stuckSince !== null && now() - stuckSince >= STUCK }
}

export const sums = s => `${s.peak === null ? 'could not be read' : `peak ${Math.round(s.peak)}% used`}, at most ${s.most} ${s.most === 1 ? 'run' : 'runs'} at once, the biggest run took ${s.run_cost.toFixed(1)}%, ${s.pauses.length ? `${s.pauses.length} ${s.pauses.length === 1 ? 'pause' : 'pauses'}, ${s.pauses.reduce((n, p) => n + p.seconds, 0)} s in all` : 'no pause'}`
