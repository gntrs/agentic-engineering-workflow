#!/usr/bin/env node
// what bench/race.sh asks between two runs of the runner. each word prints one line and is done, nothing here waits.
//   plan <out> <args>           keeps what the race runs in <out>/.race: the flags for the first start and for --resume, the
//                               commits behind the refs, a copy of the plugin and its model sheet. again with the same: ok
//   mode <out>                  first, resume or done
//   count <out> | tally <out>   the runs that count, and the same in words
//   week <out> <percent>        what the plan's week is at. exit 9 when it is at the percent or over
//   limit <out> [byte] [since]  a usage limit or an outage stopped the runner: "<seconds> <limit|outage|login> <why>", exit 9 when
//                               waiting is no use. else nothing. without byte: only a limit whose end is known and ahead
//   fresh <out>                 one line for each run that ended since the last time it was asked
//   look <out>                  one line for each run whose work was in two places, so somebody can see the right one was scored
//   cost <out> <since>          whole dollars at list price of the runs that ended since
//   last                        the line that says why the runner ended, from its output on stdin
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { armsOf, left, saved, keepVersion } from './run.mjs'
import { needsRun, spentUp, windows, percent, refused } from './score.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const FAR = 6 * 3600000 // a limit that ends later than this is the week's, not the five hours'
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return null } }
const listOf = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').slice(0, -1) : null)
const value = (a, n) => { const i = a.indexOf(n); return i < 0 ? null : a[i + 1] }

// the results folders of a race: the folder itself, or one per arm
export const folders = out => [out, ...(fs.existsSync(out) ? fs.readdirSync(out).filter(d => !d.startsWith('.')).map(d => path.join(out, d)) : [])].filter(d => fs.existsSync(path.join(d, 'batches.json')))
const runsOf = out => folders(out).flatMap(saved)
export const count = out => runsOf(out).filter(r => !needsRun(r)).length
const missing = out => folders(out).reduce((n, d) => n + Object.values(left(d)).reduce((m, l) => m + l.length, 0), 0)

// the flags as they are kept: refs are the commits they are now, a src: folder, the plugin and the sheet are copies
export function plan(out, args, repo = path.join(here, '..')) {
  const own = path.join(out, '.race'), as = n => path.join(own, `${n}.args`), asked = listOf(as('asked')), rest = args.filter((x, i) => x !== '--out' && args[i - 1] !== '--out')
  if (asked) {
    if (rest.length && rest.join('\n') !== asked.join('\n')) throw new Error(`${out} holds a race with other flags: ${asked.join(' ')}. go on with only --out, or give another folder`)
    return
  }
  if (!rest.length) throw new Error(`no race was started in ${out} yet: give the flags of run.mjs too`)
  for (const f of ['--resume', '--dry', '--keep', '--self-test', '--backfill']) if (rest.includes(f)) throw new Error(`${f} is not for a race`)
  if (folders(out).length) throw new Error(`${out} already holds runs that no race started: give a new folder`)
  const arms = armsOf(rest), first = [...rest], sha = ref => execFileSync('git', ['-C', repo, 'rev-parse', '--short', `${ref}^{commit}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  for (const x of arms) if (x.ref) { const at = value(rest, '--arm') ? first.indexOf(`${x.label}=${x.ref}${x.asks ?? ''}`) : first.indexOf('--ref') + 1; if (at > 0) first[at] = value(rest, '--arm') ? `${x.label}=${sha(x.ref)}${x.asks ?? ''}` : sha(x.ref); else first.push('--ref', sha('HEAD')) }
  for (const [i, x] of arms.entries()) if (x.src) {
    const dir = path.join(own, 'arms', `${i + 1}-${x.label || 'src'}`), at = value(rest, '--arm') ? first.indexOf(`${x.label}=src:${x.src}${x.asks ?? ''}`) : first.indexOf('--src') + 1
    try { keepVersion(path.resolve(x.src), dir) } catch (e) { throw new Error(`${x.src}: a src: folder has to be a git repo. ${String(e.stderr || e.message).trim().split('\n')[0]}`) }
    first[at] = value(rest, '--arm') ? `${x.label}=src:${dir}${x.asks ?? ''}` : dir
  }
  for (const [flag, name] of [['--pstack', 'pstack'], ['--pstack-models', 'pstack-models.md']]) {
    const from = value(rest, flag); if (!from) continue
    if (!fs.existsSync(from)) throw new Error(`${flag} ${from}: not there`)
    fs.cpSync(path.resolve(from), path.join(own, name), { recursive: true, dereference: true }); first[first.indexOf(flag) + 1] = path.join(own, name)
  }
  // a version with no label is named after its ref: the name it would have had
  if (!value(rest, '--arm') && !rest.includes('--label') && !rest.includes('--bare') && !rest.includes('--src')) first.push('--label', value(rest, '--ref') || 'HEAD')
  first.push('--out', out)
  const drop = ['--tasks', '--runs', '--total']
  const resume = ['--resume', ...first.filter((x, i) => !drop.includes(x) && !drop.includes(first[i - 1]))]
  for (const [n, l] of [['first', first], ['resume', resume], ['asked', rest]]) fs.writeFileSync(as(n), l.map(x => `${x}\n`).join(''))
}

// the first start writes the plan of every arm before any run. killed between two of them, the plan is half a plan
export function mode(out) {
  const arms = armsOf(listOf(path.join(out, '.race', 'first.args')) || []), have = folders(out)
  if (have.length < arms.length) {
    if (have.some(d => saved(d).length)) throw new Error(`${out}: an arm has runs and another has no plan`)
    for (const d of have) fs.rmSync(path.join(d, 'batches.json'))
    return 'first'
  }
  return missing(out) ? 'resume' : 'done'
}

// how full the plan's week is. two places know: the snapshot the statusline leaves, and what the last sessions of the race
// were told by the api. a snapshot goes stale with nobody at the keyboard, so its age is always said, and an old number
// that was already too high still stops the race: a week only fills up, until it starts over
export function week(out, stopAt, { now = Date.now(), home = os.homedir(), tool = [path.join(here, '..', 'tools', 'limits.mjs'), path.join(home, '.claude', 'tools', 'limits.mjs')].find(f => fs.existsSync(f)) } = {}) {
  const says = tool ? (() => { try { return JSON.parse(spawnSync(process.execPath, [tool, '--json'], { encoding: 'utf8', env: { ...process.env, HOME: home } }).stdout) } catch { return null } })() : null
  const snap = read(path.join(process.env.CLAUDE_CONFIG_DIR || path.join(home, '.claude'), 'usage', 'limits.json')), runs = runsOf(out), known = []
  const fresh = says && /\b7d (\d+(?:\.\d+)?)%/.exec(says.why)
  if (Number.isFinite(snap?.seven_day?.used) && Number.isFinite(snap.written_at)) known.push({ used: snap.seven_day.used, t: snap.written_at, resets: snap.seven_day.resets_at, from: 'the statusline' })
  else if (fresh) known.push({ used: Number(fresh[1]), t: now, resets: null, from: 'limits.mjs' })
  // an event names the limit it is about, mostly the five hours, and carries the week beside it. the weeks of one model are
  // left aside
  for (const r of runs) for (const l of windows(r.limits)) if (l.type.startsWith('seven_day') && Number.isFinite(l.utilization)) known.push({ used: percent(l.utilization), t: l.t, resets: l.resetsAt ? (l.resetsAt < 1e12 ? l.resetsAt * 1000 : l.resetsAt) : null, from: 'a session of the race' })
  // the newest reading says which week it is. in one week the number only goes up, so the highest word on it is the true
  // one: the statusline was seen to say 0% an hour after a session was told 5%
  const newest = known.sort((a, b) => b.t - a.t)[0], same = known.filter(x => x === newest || (x.resets && newest.resets && Math.abs(x.resets - newest.resets) < 3600000))
  const k = same.sort((a, b) => b.used - a.used || b.t - a.t)[0]
  if (!k) return { stop: false, text: `unknown, ${says?.why || 'no limits.mjs'}. nothing is stopping this race at ${stopAt}%` }
  const hours = (now - k.t) / 3600000, spent = runs.filter(r => Date.parse(r.ended) > k.t).reduce((n, r) => n + (r.cost_usd || 0), 0)
  const age = hours * 60 <= 30 ? `read ${Math.round(hours * 60)} min ago from ${k.from}` : `STALE, ${hours.toFixed(1)} h old, from ${k.from}, and $${spent.toFixed(2)} of runs at list price since`
  if (k.resets && k.resets <= now) return { stop: false, text: `started over since the last reading (${Math.round(k.used)}%, ${age}), so unknown` }
  const stop = k.used >= stopAt
  return { stop, text: `${Math.round(k.used * 10) / 10}% used, ${stop ? `at or over the ${stopAt}% it stops at` : `stops at ${stopAt}%`}, ${age}` }
}

// what an outage looks like in the reason of an aborted run: the line, or the api itself, is down. nothing about the run
const OUTAGE = /overloaded|connection (error|refused|reset|closed|timed out)|unable to connect|fetch failed|network error|socket hang up|request timed out|internal server error|bad gateway|service unavailable|\b(ENOTFOUND|ECONN[A-Z]+|ETIMEDOUT|EAI_AGAIN|ENETUNREACH|ENETDOWN)\b|\b(api error|status)\b\D{0,12}5\d\d\b/i

// the login of the machine ran out. a session cannot renew it from inside the sandbox, race.sh does before the next start
const LOGIN = /\blog ?in\b|\/login|not (logged|signed) in|\bsign[ -]?in\b|\boauth\b|authentication_error|\b401\b/i

// did a usage limit or an outage stop the runner, and how long to wait. null when it was something else. since: a run that
// ended before is of another runner. a finished run can say it too: the plan is used up and the next one would be paid for
export function limit(out, printed, { now = Date.now(), home = os.homedir(), since = 0 } = {}) {
  const until = (at, why) => (at - now > FAR ? { far: true, text: `${why}, and it ends only at ${new Date(at).toISOString()}` } : { seconds: Math.max(60, Math.ceil((at - now) / 1000) + 120), text: why })
  const ms = x => (x < 1e12 ? x * 1000 : x)
  if (/budget says five-hour-tight/.test(printed || '')) {
    const at = read(path.join(process.env.CLAUDE_CONFIG_DIR || path.join(home, '.claude'), 'usage', 'limits.json'))?.five_hour?.resets_at
    return at > now ? until(at, 'the five hour limit is near') : { seconds: 1800, text: 'the five hour limit is near, no reset time known' }
  }
  if (/budget says week-at-floor/.test(printed || '')) return { far: true, text: 'the week is at its floor' }
  const last = runsOf(out).sort((a, b) => Date.parse(b.ended) - Date.parse(a.ended))[0]
  if (!last || Date.parse(last.ended) < since) return null
  // extra usage starts over with the month: what the race waits for is the plan's own window, when that is known
  const up = spentUp(last.limits), ends = l => Math.max(0, ...l.map(x => ms(x.resetsAt || 0)))
  const own = windows(last.limits).filter(l => l.type !== 'overage' && (l.isUsingOverage || refused(l) || percent(l.utilization) >= 90)), at = up ? ends(own) || ends(up.limits) : 0
  if (at > now) return until(at, last.aborted ? `a usage limit, ${last.reason}` : up.why)
  if (printed === null) return null
  // paid, and nobody knows until when: trying again would be paid for too
  if (up?.paid && !at) return { far: true, text: `${up.why}, and no reset time is known` }
  if (!last.aborted) return up && !at ? { seconds: 1800, text: `${up.why}, no reset time known` } : null
  if (up || /\b(usage|session|rate|weekly|5.hour|opus)[ _-]?limit|hit your .*limit|limit reached|\b429\b/i.test(last.reason || '')) return { seconds: 1800, text: `a usage limit, no reset time known, ${last.reason}` }
  if (LOGIN.test(last.reason || '')) return { seconds: 60, login: true, text: `the login ran out, ${last.reason}` }
  return OUTAGE.test(last.reason || '') ? { seconds: 3600, outage: true, text: `the api or the line is down, ${last.reason}` } : null
}

// the runs that ended and nobody was told of yet, in the order they ended. told is the list of those that were. a line's number
// is how many that count were told up to it, so it only goes up by one: a run that ended before one already told comes after it
export function fresh(out) {
  const f = path.join(out, '.race', 'told'), told = new Set(listOf(f) || []), all = count(out) + missing(out), name = r => `${r.label}\t${r.task}\t${r.run}`
  const runs = runsOf(out).sort((a, b) => Date.parse(a.ended) - Date.parse(b.ended)), rows = []
  let n = runs.filter(r => told.has(name(r)) && !needsRun(r)).length
  for (const r of runs) {
    if (told.has(name(r))) continue
    const why = needsRun(r); if (!why) n++
    rows.push(`${n} of ${all} done, ${r.label}, ${r.task}, rep ${r.rep}, ${(r.seconds / 60).toFixed(1)} min, ${Number.isFinite(r.cost_usd) ? `$${r.cost_usd.toFixed(2)}` : 'cost unknown'}, ${Number.isFinite(r.share) ? `share ${Math.round(r.share * 100)}%` : 'no share'}${why ? `, does not count: ${r.reason || why}` : ''}`)
    fs.appendFileSync(f, `${name(r)}\n`)
  }
  return rows
}

// what the runs that ended since then cost, at list price
export const cost = (out, since) => runsOf(out).filter(r => Date.parse(r.ended) >= since).reduce((n, r) => n + (r.cost_usd || 0), 0)

// the runs where another place changed the app too: a wrong pick is up to all of a run's share
export const look = out => runsOf(out).filter(r => r.work_ambiguous && !needsRun(r)).map(r => `${r.label} ${r.task} run ${r.run}: scored ${r.work_location}${r.work_ref ? ` ${r.work_ref}` : ''}, beside it ${(r.work_others || []).join('; ')}`)

// the runner's own last word. after its "memory: " line come the reports it has made of each arm, and what those say, a folder
// they refuse too, is no reason why the runner ended. a "stopped" is one, whatever it says after that
export const why = printed => {
  const l = printed.split('\n').map(x => x.trim()).filter(Boolean), at = l.findLastIndex(x => x.startsWith('memory: ')), own = at < 0 ? l : l.slice(0, at)
  return (own.filter(x => x.startsWith('stopped')).at(-1) || own.filter(x => /^(refused|nothing is left)|Error\b/.test(x)).at(-1) || (at < 0 ? l.at(-1) : 'it ran to its end') || 'it said nothing').slice(0, 400)
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [word, out, ...rest] = process.argv.slice(2)
  try {
    if (word === 'plan') plan(out, rest)
    else if (word === 'mode') console.log(mode(out))
    else if (word === 'count') console.log(count(out))
    else if (word === 'tally') console.log(`${count(out)} runs count, ${folders(out).length ? missing(out) : 'all'} to go`)
    else if (word === 'fresh') { for (const l of fresh(out)) console.log(l) }
    else if (word === 'cost') console.log(Math.floor(cost(out, Number(rest[0]) * 1000)))
    else if (word === 'look') { const l = look(out); if (l.length) console.log([`${l.length} runs had work in two places, read diff.patch against places/ in each:`, ...l].join('\n')) }
    else if (word === 'week') { const w = week(out, Number(rest[0])); console.log(w.text); if (w.stop) process.exitCode = 9 }
    else if (word === 'limit') {
      const l = limit(out, rest.length ? fs.readFileSync(path.join(out, '.race', 'runner.log')).subarray(Number(rest[0])).toString('utf8') : null, { since: Number(rest[1] || 0) * 1000 })
      if (l) console.log(l.far ? l.text : `${process.env.RACE_WAIT || l.seconds} ${l.outage ? 'outage' : l.login ? 'login' : 'limit'} ${l.text}`)
      if (l?.far) process.exitCode = 9
    } else if (word === 'last') console.log(why(fs.readFileSync(0, 'utf8')))
    else throw new Error(`unknown ${word}. this is a helper of bench/race.sh`)
  } catch (e) { console.error(e.message); process.exitCode = 2 }
}
