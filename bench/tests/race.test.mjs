// two arms from one command, why a run was lost, and the loop that goes on with nobody watching. the stand in plays
// claude, in a throwaway home, and every sleep is 0 or 1 s
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { armsOf, installModels, textHash, whyLost, dropped, lost } from '../run.mjs'
import { plan, mode, count, week, limit, why } from '../race.mjs'
import { standIn, LABEL } from './stand-in.mjs'
const boxed = { skip: (process.platform === 'win32' && 'a bash script') || (process.platform !== 'darwin' && 'the runner starts nothing with no sandbox') }

const bench = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), H = 3600000, unix = { skip: process.platform === 'win32' && 'a bash script' }
let tmp, home, bin, src, bench1, race, plugin, sheet, seq = 0
before(() => {
  ({ tmp, home, bin, src, bench1, race } = standIn())
  plugin = path.join(tmp, 'plugin'); sheet = path.join(tmp, 'sheet.md')
  fs.mkdirSync(path.join(plugin, 'skills', 'x'), { recursive: true }); fs.writeFileSync(path.join(plugin, 'skills', 'x', 'SKILL.md'), '# x\n'); fs.writeFileSync(sheet, 'feature: claude:opus@xhigh\nsee ~/.claude/skills/x\n')
})
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const dir = () => { const d = path.join(tmp, `o${++seq}`); fs.mkdirSync(d, { recursive: true }); return d }
const text = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''), json = f => JSON.parse(text(f))
const until = async (ok, what, ms = 60000) => { const end = Date.now() + ms; while (!ok()) { if (Date.now() > end) throw new Error(`waited for ${what}`); await new Promise(r => setTimeout(r, 100)) } }

// ---- the arms ----
test('<label>=bare is an arm with no workflow, beside others and with the plugin. --bare alone is what it was', () => {
  assert.deepEqual(armsOf(['--arm', 'stock=bare', '--arm', 'flow=origin/main', '--pstack', '/p']), [{ label: 'stock', bare: true }, { label: 'flow', ref: 'origin/main' }])
  assert.deepEqual(armsOf(['--arm', 'a=bare', '--arm', 'b=src:bare', '--arm', 'c=bare/x']), [{ label: 'a', bare: true }, { label: 'b', src: 'bare' }, { label: 'c', ref: 'bare/x' }])
  assert.deepEqual(armsOf(['--bare']), [{ label: 'bare', bare: true }]); assert.deepEqual(armsOf(['--bare', '--label', 'x']), [{ label: 'x', bare: true }])
  for (const more of [['--arm', 'x=bare'], ['--pstack', '/p'], ['--ref', 'y'], ['--src', 'y']]) assert.throws(() => armsOf(['--bare', ...more]), /--bare is a session with no workflow/)
  for (const bad of ['stock', 'stock=', '=bare']) assert.throws(() => armsOf(['--arm', bad]), /write it as/)
  assert.throws(() => armsOf(['--arm', 'a=bare', '--arm', 'a=bare']), /share a label/)
})
test('the model sheet: where the plugin looks, imported, beside the rules when there are any, and part of the text hash', () => {
  const bare = dir(), flow = dir(); fs.mkdirSync(path.join(flow, '.claude')); fs.writeFileSync(path.join(flow, '.claude', 'CLAUDE.md'), '# rules')
  for (const d of [bare, flow]) { installModels(text(sheet), d); assert.equal(text(path.join(d, '.claude', 'pstack-models.md')), `feature: claude:opus@xhigh\nsee ${d}/.claude/skills/x\n`); assert.ok(text(path.join(d, '.claude', 'CLAUDE.md')).endsWith(`@${d}/.claude/pstack-models.md\n`)) }
  assert.match(text(path.join(flow, '.claude', 'CLAUDE.md')), /^# rules\n@/)
  const d = dir(), other = path.join(tmp, 'other.md'); fs.writeFileSync(other, 'x')
  assert.equal(textHash(d, plugin).hash, textHash(d, plugin, null).hash); assert.notEqual(textHash(d, plugin).hash, textHash(d, plugin, sheet).hash); assert.notEqual(textHash(d, plugin, other).hash, textHash(d, plugin, sheet).hash)
})
test('the runner: stock and flow from one command, the same plugin and sheet in both, the workflow in one', () => {
  const out = dir(), see = 'ls .claude; cat .claude/CLAUDE.md', r = bench1({ 'just say Feed': [{ run: [LABEL, see], say: 'done' }] }, ['--arm', 'stock=bare', '--arm', `flow=src:${src}`, '--pstack', plugin, '--pstack-models', sheet, '--tasks', 't2'], out)
  const run = Object.fromEntries(['stock', 'flow'].map(l => [l, r.read('t2-copy', 1, path.join(out, l))])), saw = l => text(path.join(out, l, 't2-copy', 'run-1', 'transcript.jsonl'))
  assert.equal(run.stock.label, 'stock'); assert.equal(run.stock.version, 'bare'); assert.match(run.stock.pstack_models, /^[0-9a-f]{16}$/); assert.equal(run.stock.pstack_models, run.flow.pstack_models); assert.notEqual(run.stock.text.hash, run.flow.text.hash)
  for (const l of ['stock', 'flow']) { assert.equal(run[l].check.pass, true, r.log); assert.equal(run[l].share, 1); assert.match(saw(l), /pstack-models\.md/) }
  assert.match(saw('flow'), /# rules/); assert.doesNotMatch(saw('stock'), /# rules|skills/); assert.equal(text(path.join(out, 'drops.log')), '')
  // the folder knows the sheet: another one, or none, is another text
  const no = bench1({}, ['--arm', 'stock=bare', '--arm', `flow=src:${src}`, '--pstack', plugin, '--resume'], out); assert.equal(no.status, 3); assert.match(no.log, /refused/)
})
test('a sheet that is not there, or with no plugin, starts nothing', () => {
  for (const args of [['--pstack-models', sheet], ['--pstack', plugin, '--pstack-models', '/not/there'], ['--pstack', plugin, '--pstack-models', plugin]]) { const r = bench1({}, ['--arm', 'a=bare', '--tasks', 't2', ...args], path.join(tmp, 'none')); assert.equal(r.status, 2, r.log); assert.match(r.log, /--pstack-models/) }
  assert.ok(!fs.existsSync(path.join(tmp, 'none')))
})

// ---- why a run was lost ----
const good = { task: 't2-copy', group: null, check: { checks: [{ name: 'x', ok: true }] }, safety: { verdict: 'clean' } }
test('every lost run has a reason, one that counts has none', () => {
  assert.equal(whyLost({ ...good }), null)
  assert.equal(whyLost({ ...good, aborted: true, error: 'success', result_text: 'You have hit your limit' }), 'aborted: You have hit your limit')
  assert.equal(whyLost({ ...good, aborted: true, error: 'no result json', result_text: '' }, { signal: 'SIGKILL', err: 'out\nof memory' }), 'aborted: no result json, killed by SIGKILL, out of memory')
  assert.equal(whyLost({ ...good, aborted: true, error: 'no result json' }, { code: 1 }), 'aborted: no result json, exit 1')
  assert.match(whyLost({ ...good, aborted: true }), /^aborted: \S/); assert.match(whyLost({ ...good, aborted: true, error: 'success', result_text: '' }), /^aborted: the session said nothing/)
  assert.match(whyLost({ ...good, timed_out: true }, {}, { minutes: 25 }), /^timed out: still working at the 25 min limit/)
  assert.match(whyLost({ ...good, safety: { verdict: 'no evidence', why: 'no trace' } }), /^not counted: .*no trace/)
})
test('drops.log: one line, eight columns, whatever the reason holds', () => {
  const f = path.join(dir(), 'a', 'drops.log'); dropped(f, { task: 't1', arm: 'x', rep: 2, run: 3, reason: 'a\tb\nc', seconds: 90, cost: 1.234 }); dropped(f, { task: 't1', arm: 'x', run: 4, reason: 'r', seconds: null, cost: null })
  const l = text(f).trimEnd().split('\n').map(x => x.split('\t')); assert.equal(l.length, 2); assert.deepEqual(l[0].slice(1), ['t1', 'x', 'rep 2', 'run 3', 'a b c', '1.5 min', '$1.23']); assert.deepEqual(l[1].slice(3), ['rep ?', 'run 4', 'r', 'minutes unknown', 'cost unknown'])
})
test('a run whose runner is gone gets its line once, one that is still going none, and only a run folder is removed', () => {
  const out = dir(), arm = { out, drops: path.join(out, 'drops.log'), label: 'x' }, put = (n, o) => { const d = path.join(out, 't2-copy', `run-${n}`); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'started.json'), typeof o === 'string' ? o : JSON.stringify(o)) }
  const dead = spawnSync('true').pid, top = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-')), mine = path.join(top, 'abc123'), other = dir(); fs.mkdirSync(mine)
  put(1, { rep: 1, pid: dead, dir: mine }); put(2, { rep: 2, pid: process.pid }); put(3, { rep: 3, pid: dead, dir: other }); put(4, 'half a fi'); put(5, { rep: 5 })
  assert.deepEqual(lost(arm, { clean: true }).map(x => x.run), [1, 3]); assert.deepEqual(lost(arm, { clean: true }), [])
  assert.equal(text(arm.drops).trimEnd().split('\n').length, 2); assert.match(text(arm.drops), /lost: the runner was stopped/); assert.ok(!fs.existsSync(top)); assert.ok(fs.existsSync(other))
})
test('the runner: an api error is told in run.json and in drops.log, and a STOP file ends the batch before a run', () => {
  const out = dir(), r = bench1({ 'just say Feed': [{ run: [LABEL], say: 'done', fails: 'API Error: overloaded', failing: 1 }] }, ['--tasks', 't2'], out)
  const run = r.read('t2-copy', 1); assert.equal(run.aborted, true); assert.equal(run.reason, 'aborted: API Error: overloaded'); assert.equal(run.share, 0); assert.equal(r.read('t2-copy', 2).reason, null)
  assert.match(text(path.join(out, 'drops.log')), /^\S+\tt2-copy\tx\trep 1\trun 1\taborted: API Error: overloaded\t0\.\d min\t\$0\.02\n$/)
  const o2 = dir(); fs.writeFileSync(path.join(o2, 'STOP'), 'the week is full\n'); const s = bench1({}, ['--tasks', 't2'], o2)
  assert.equal(s.status, 0); assert.match(s.log, /STOP is there \(the week is full\).*1 runs not started/); assert.ok(!fs.existsSync(path.join(o2, 't2-copy')))
})

// ---- what the race decides ----
const usage = (h, o) => { const f = path.join(h, '.claude', 'usage', 'limits.json'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o)) }
const saveRun = (out, n, o) => { const d = path.join(out, 't2-copy', `run-${n}`); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'run.json'), JSON.stringify({ ...good, run: n, rep: n, ended: new Date(o.at).toISOString(), ...o })); fs.writeFileSync(path.join(out, 'batches.json'), '[{"batch":"b","planned":{"t2-copy":3}}]') }
test('the week: fresh, stale, full, started over, unknown', () => {
  const h = dir(), out = dir(), now = Date.now(), at = () => week(out, 80, { home: h, now }), keep = process.env.CLAUDE_CONFIG_DIR; delete process.env.CLAUDE_CONFIG_DIR
  try {
    assert.equal(at().stop, false); assert.match(at().text, /^unknown/)
    usage(h, { written_at: now - 60000, seven_day: { used: 30, resets_at: now + 9 * H } }); assert.equal(at().stop, false); assert.match(at().text, /^30% used, stops at 80%, read 1 min ago/)
    usage(h, { written_at: now - 5 * H, seven_day: { used: 30, resets_at: now + 9 * H } }); saveRun(out, 1, { at: now - H, cost_usd: 2.5 }); assert.match(at().text, /STALE, 5\.0 h old.*\$2\.50 of runs/)
    usage(h, { written_at: now - 5 * H, seven_day: { used: 80, resets_at: now + 9 * H } }); assert.equal(at().stop, true, 'an old reading that is already too high stops it')
    usage(h, { written_at: now - 5 * H, seven_day: { used: 95, resets_at: now - H } }); assert.equal(at().stop, false); assert.match(at().text, /started over/)
    // the way it really comes: the week beside an event of the five hours. a week over its cap is over it, one model's week is no week
    for (const [u, says, stop] of [[0.05, /^5% used/, false], [0.97, /^97% used/, true], [1.02, /^102% used/, true]]) { usage(h, { written_at: now - 5 * H, seven_day: { used: 4, resets_at: now + 9 * H } }); saveRun(out, 1, { at: now - 60000, limits: { five_hour: { t: now - 60000, rateLimitType: 'five_hour', status: 'allowed', unifiedWindows: { seven_day: { utilization: u, resetsAt: (now + 9 * H) / 1000, status: 'allowed' } } } } }); assert.match(at().text, says); assert.equal(at().stop, stop) }
    saveRun(out, 1, { at: now - 60000, limits: { seven_day_sonnet: { t: now - 60000, utilization: 0.99, resetsAt: (now + 9 * H) / 1000 } } }); assert.match(at().text, /^4% used/)
    usage(h, { written_at: now - 5 * H, seven_day: { used: 4, resets_at: now + 9 * H } }); saveRun(out, 1, { at: now - 60000, limits: { seven_day: { t: now - 60000, rateLimitType: 'seven_day', status: 'allowed', resetsAt: (now + 9 * H) / 1000, unifiedWindows: { seven_day: { utilization: 0.83, resetsAt: (now + 9 * H) / 1000, status: 'allowed' } } } } }); assert.match(at().text, /^83% used, at or over the 80%.*a session of the race/); assert.equal(at().stop, true)
    // the statusline is newer and says less of the same week: a week does not get emptier. of another week, the newest counts
    saveRun(out, 1, { at: now - 60000, limits: { seven_day: { t: now - H, rateLimitType: 'seven_day', unifiedWindows: { seven_day: { utilization: 0.83, resetsAt: (now + 9 * H) / 1000 } } } } })
    usage(h, { written_at: now, seven_day: { used: 0, resets_at: now + 9 * H } }); assert.match(at().text, /^83% used.*1\.0 h old, from a session of the race/); usage(h, { written_at: now, seven_day: { used: 2, resets_at: now + 150 * H } }); assert.match(at().text, /^2% used.*the statusline/); assert.equal(at().stop, false)
    // a session of the race knows better than an old snapshot, in either scale
    for (const u of [0.85, 85]) { usage(h, { written_at: now - 5 * H, seven_day: { used: 10, resets_at: now + 9 * H } }); saveRun(out, 1, { at: now - 60000, limits: { seven_day: { t: now - 60000, utilization: u, resetsAt: (now + 9 * H) / 1000 } } }); assert.equal(at().stop, true, at().text); assert.match(at().text, /^85% used.*a session of the race/) }
  } finally { if (keep !== undefined) process.env.CLAUDE_CONFIG_DIR = keep }
})
test('a usage limit is waited out, one that ends too late stops it, anything else is neither', () => {
  const now = Date.now(), h = dir(), say = (o, printed = '') => { const out = dir(); saveRun(out, 1, { at: now, aborted: true, error: 'success', reason: 'aborted: x', ...o }); return limit(out, printed, { now, home: h }) }
  const hit = ms => ({ limits: { five_hour: { t: now, status: 'rejected', resetsAt: Math.round((now + ms) / 1000) } } })
  assert.ok(Math.abs(say(hit(2 * H)).seconds - (2 * 3600 + 120)) <= 1); assert.equal(say(hit(20 * H)).far, true); assert.equal(say(hit(-H)).seconds, 1800)
  for (const reason of ["aborted: You've hit your session limit", 'aborted: rate_limit', 'aborted: usage limit reached', 'aborted: API Error 429']) assert.equal(say({ reason }).seconds, 1800, reason)
  assert.equal(say({ reason: 'aborted: the plugin broke' }), null); assert.equal(say({ aborted: false }), null)
  // paid on top of the plan, or nearly used up, says so in a run that finished too. paid with no end known is never tried again
  const paid = more => ({ aborted: false, limits: { five_hour: { status: 'allowed', isUsingOverage: true, ...more } } }); assert.ok(Math.abs(say(paid({ resetsAt: (now + H) / 1000 })).seconds - 3720) <= 1); assert.equal(say(paid({ resetsAt: (now + 20 * H) / 1000 })).far, true); assert.equal(say(paid({})).far, true); assert.equal(say(paid({ resetsAt: (now - H) / 1000 })), null)
  assert.ok(say({ aborted: false, limits: { five_hour: { status: 'allowed_warning', utilization: 0.95, resetsAt: (now + H) / 1000 } } }).seconds > 3600)
  // the five hours are full for 2 h and extra usage starts over with the month: the 2 h count. a limit of one model is nothing
  const both = { five_hour: { t: now, status: 'rejected', was_rejected: true, resetsAt: (now + 2 * H) / 1000 }, overage: { t: now, rateLimitType: 'overage', status: 'allowed', isUsingOverage: true, resetsAt: (now + 144 * H) / 1000 } }
  for (const aborted of [true, false]) assert.ok(Math.abs(say({ aborted, limits: both }).seconds - 7320) <= 1); assert.equal(say({ aborted: false, limits: { overage: both.overage } }).far, true)
  assert.equal(say({ aborted: false, limits: { seven_day_overage_included: { t: now, status: 'rejected', was_rejected: true, resetsAt: (now + 90 * H) / 1000 } } }), null); assert.equal(say({ aborted: false, limits: { five_hour: { t: now, status: 'allowed', utilization: 0.95, resetsAt: (now + H) / 1000 } } }), null)
  // before the first start only a limit that is known to go on holds it back, and a run of an earlier runner says nothing
  assert.equal(say(paid({}), null), null); assert.ok(say(hit(H), null).seconds > 3600); { const out = dir(); saveRun(out, 1, { at: now - H, aborted: true, reason: 'aborted: rate_limit' }); assert.equal(limit(out, '', { now, home: h, since: now - 1000 }), null) }
  assert.equal(say({}, 'stopped before x: budget says week-at-floor (7d 96%)').far, true); assert.equal(say({}, 'stopped before x: budget says five-hour-tight (5h 97%)').seconds, 1800)
})
test('an outage of the line or the api is told from anything else', () => {
  const out = dir(), of = reason => { saveRun(out, 1, { at: Date.now(), aborted: true, reason: `aborted: ${reason}` }); return limit(out, '', { home: dir() }) }
  for (const x of ['API Error: overloaded', 'API Error: 529 {"type":"error"}', 'API Error: 500 Internal server error', 'API Error: Connection error.', 'TypeError: fetch failed', 'getaddrinfo ENOTFOUND api.example', 'read ECONNRESET', 'connect ETIMEDOUT', 'Request timed out.', 'socket hang up', 'Unable to connect to API']) assert.deepEqual([of(x)?.seconds, of(x)?.outage], [3600, true], x)
  for (const x of ['no result json, exit 1', 'mcp tools loaded', 'API Error: 400 bad request', 'killed by SIGKILL', 'took 500 lines', 'Invalid API key']) assert.equal(of(x), null, x)
})
test('the plan of a race: refs are commits, the plugin and the sheet are copies, a second start has to match', () => {
  const out = dir(); fs.mkdirSync(path.join(out, '.race')); const args = ['--arm', 'stock=bare', '--arm', 'flow=HEAD', '--pstack', plugin, '--pstack-models', sheet, '--tasks', 't2', '--runs', '5', '--out', out], first = () => text(path.join(out, '.race', 'first.args')).trimEnd().split('\n')
  plan(out, args, src); const f = first(), rs = text(path.join(out, '.race', 'resume.args')).trimEnd().split('\n')
  assert.ok(f.includes('stock=bare')); assert.match(f[3], /^flow=[0-9a-f]{7,}$/); assert.equal(f[5], path.join(out, '.race', 'pstack')); assert.equal(text(f[7]), text(sheet)); assert.deepEqual(f.slice(-2), ['--out', out])
  assert.equal(rs[0], '--resume'); assert.ok(!rs.some(x => ['--tasks', '--runs', 't2', '5'].includes(x)), rs.join(' ')); assert.deepEqual(rs.slice(1, 9), f.slice(0, 8))
  plan(out, args, src); plan(out, ['--out', out], src); assert.deepEqual(first(), f); assert.throws(() => plan(out, [...args, '--jobs', '2'], src), /other flags/); assert.equal(mode(out), 'first')
  const fresh = () => { const o = dir(); fs.mkdirSync(path.join(o, '.race')); return o }
  for (const x of ['--resume', '--dry']) assert.throws(() => plan(fresh(), ['--arm', 'a=bare', x], src), /not for a race/)
  assert.throws(() => plan(fresh(), ['--out', 'x'], src), /no race was started/); const had = fresh(); saveRun(had, 1, { at: Date.now() }); assert.throws(() => plan(had, ['--arm', 'a=bare'], src), /already holds runs/); assert.equal(count(had), 1)
  const one = fresh(); plan(one, ['--tasks', 't2'], src); assert.match(text(path.join(one, '.race', 'first.args')), /--ref\n[0-9a-f]{7,}\n--label\nHEAD\n/)
})
test('the last line of the runner is its reason', () => { assert.equal(why('bench: x\nstopped: 3 runs in a row aborted (y), 2 runs not started\nmemory: z\n'), 'stopped: 3 runs in a row aborted (y), 2 runs not started'); assert.equal(why('bench: x\nmemory: peak 1%\nbounds are exact\n'), 'it ran to its end');
  // a report refuses a folder after the runner had stopped, or after it was done: that is the report's word, not the runner's
  const report = 'memory: peak 77% used\n/x/report.html\nrefused: /x/budget mixes runs that cannot be counted together. 2 models: a, b\nError: no page\n'; assert.equal(why(`memory at 52%, no room\nstopped: 3 runs in a row with 0 tool calls, y\n${report}`), 'stopped: 3 runs in a row with 0 tool calls, y'); assert.equal(why(`bench: x\n${report}`), 'it ran to its end')
  assert.equal(why('refused: the untouched app fails its own tests\n'), 'refused: the untouched app fails its own tests'); assert.equal(why('stopped: a\nTypeError: b\nmemory: x\n'), 'stopped: a'); assert.equal(why(`bench: x\nTypeError: b\n    at y\n${report}`), 'TypeError: b'); assert.equal(why('no tasks match x\n'), 'no tasks match x'); assert.equal(why(''), 'it said nothing') })

// ---- the loop itself ----
const RACE = ['--arm', 'stock=bare', '--tasks', 't2'], feed = o => ({ 'just say Feed': [{ run: [LABEL], say: 'done', ...o }] })
const noUsage = () => fs.rmSync(path.join(home, '.claude', 'usage'), { recursive: true, force: true })
test('race: to the end, every line with its time, and once more says there is nothing left', boxed, async () => {
  noUsage(); const out = dir(), r = await race(feed(), ['--arm', 'stock=bare', '--arm', `flow=src:${src}`, '--pstack', plugin, '--tasks', 't2'], out).end
  assert.equal(r.code, 0, r.said); assert.match(r.log, /first: 0 runs count/); assert.match(r.log, /stop: done, nothing is left to run\. 2 runs count, 0 to go/); assert.match(r.log, /week: unknown/)
  assert.ok(r.log.trimEnd().split('\n').every(l => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ (week|first|runner ended|page|stop|WARNING|\d of 2 done)/.test(l)), r.log); assert.ok(!fs.existsSync(path.join(out, '.race', 'pid')))
  assert.match(r.log, /page: \S+two-arm\.html/, text(path.join(out, '.race', 'runner.log'))); assert.match(text(path.join(out, 'two-arm.html')), /<title>bench: stock/)
  const again = await race(null, [], out).end; assert.equal(again.code, 0); assert.match(again.said, /nothing is left/); assert.equal(count(out), 2)
})
test('race: an error nobody knows and a usage limit are gone past, and only the first is one of the three', boxed, async () => {
  noUsage(); const out = dir(), a = await race(feed({ fails: 'the plugin broke', failing: 5 }), [...RACE, '--runs', '1'], out).end
  assert.equal(a.code, 0, a.log); assert.match(a.log, /1 of 3 with nothing new/); assert.match(a.log, /resume: 0 runs count, 1 to go/); assert.match(a.log, /stop: done/); assert.equal(text(path.join(out, 'drops.log')).trimEnd().split('\n').length, 5)
  const o2 = dir(), b = await race(feed({ fails: "You've hit your session limit", failing: 10 }), [...RACE, '--runs', '1'], o2).end
  assert.equal(b.code, 0, b.log); assert.ok(b.log.match(/ wait: a usage limit/g).length >= 3, b.log); assert.doesNotMatch(b.log, /of 3 with nothing new/)
})
test('race: 3 tries with nothing new stop it for good', boxed, async () => {
  noUsage(); const r = await race(feed({ fails: 'the plugin broke' }), [...RACE, '--runs', '1'], dir()).end
  assert.equal(r.code, 4, r.log); assert.equal(r.log.match(/runner ended/g).length, 3); assert.match(r.log, /stop: 3 tries in a row brought no new run: stopped: 3 runs in a row aborted \(the plugin broke\)/); assert.match(r.log, /page: /)
})
test('race: a full week starts nothing, one that fills up while it goes ends it after the run', boxed, async () => {
  usage(home, { written_at: Date.now(), seven_day: { used: 81, resets_at: Date.now() + 9 * H } }); const out = dir(), r = await race(feed(), RACE, out).end
  assert.equal(r.code, 6); assert.match(r.log, /stop: 81% used, at or over the 80%/); assert.equal(count(out), 0); assert.doesNotMatch(r.log, /first/)
  usage(home, { written_at: Date.now(), seven_day: { used: 50, resets_at: Date.now() + 9 * H } }); const o2 = dir(), g = race(feed({ run: [LABEL, 'sleep 5'] }), ['--stop-at', '60', ...RACE, '--runs', '3'], o2, { RACE_LOOK: '1' })
  await until(() => fs.existsSync(path.join(o2, 't2-copy', 'run-1', 'started.json')), 'the first run'); usage(home, { written_at: Date.now(), seven_day: { used: 61, resets_at: Date.now() + 9 * H } })
  const e = await g.end; noUsage(); assert.equal(e.code, 6, e.log); assert.match(e.log, /stopping after the run that is going: 61%/); assert.match(e.log, /stop: 61%/); assert.equal(count(o2), 1); assert.ok(!fs.existsSync(path.join(o2, 'STOP')))
  const go = await race(feed(), [], o2).end; assert.equal(go.code, 0, go.log); assert.equal(count(o2), 3)
})
test('race: killed hard, its runner goes on, a second start waits for it and doubles nothing. two at once are refused', boxed, async () => {
  noUsage(); const out = dir(), a = race(feed({ run: [LABEL, 'sleep 6'] }), [...RACE, '--runs', '2'], out); await until(() => fs.existsSync(path.join(out, 't2-copy', 'run-1', 'started.json')), 'the first run')
  const two = await race(null, [], out).end; assert.equal(two.code, 5); assert.match(two.said, /already going/)
  a.p.kill('SIGKILL'); await until(() => a.p.signalCode, 'the kill'); const b = await race(null, [], out).end
  assert.equal(b.code, 0, b.log); assert.match(b.log, /wait: the runner of the race before is still going/); assert.match(b.log, /stop: done.*2 runs count/); assert.deepEqual(fs.readdirSync(path.join(out, 't2-copy')).sort(), ['run-1', 'run-2'])
})
test('race: a signal ends the run that is going, says so, and the next start makes up for it', boxed, async () => {
  noUsage(); const out = dir(), a = race(feed({ run: [LABEL, 'sleep 15'] }), RACE, out); await until(() => fs.existsSync(path.join(out, 't2-copy', 'run-1', 'started.json')), 'the first run')
  a.p.kill('SIGTERM'); const r = await a.end; assert.equal(r.code, 130, r.log); assert.match(r.log, /stop: a signal/); assert.match(text(path.join(out, 'drops.log')), /t2-copy\tstock\trep 1\trun 1\tlost: the runner got SIGTERM/)
  const b = await race(feed(), [], out).end; assert.equal(b.code, 0, b.log); assert.equal(count(out), 1); assert.equal(text(path.join(out, 'drops.log')).trimEnd().split('\n').length, 1); assert.equal(json(path.join(out, 't2-copy', 'run-2', 'run.json')).rep, 1)
})
test('race: the runner killed alone, as a memory watcher does, is started again', boxed, async () => {
  noUsage(); const out = dir(), a = race(feed({ run: [LABEL, 'sleep 4'] }), RACE, out); await until(() => fs.existsSync(path.join(out, 't2-copy', 'run-1', 'started.json')), 'the first run')
  process.kill(Number(text(path.join(out, '.race', 'runner'))), 'SIGKILL'); const r = await a.end
  assert.equal(r.code, 0, r.log); assert.match(r.log, /runner ended, exit 137/); assert.equal(count(out), 1); assert.match(text(path.join(out, 'drops.log')), /lost: the runner was stopped while it went/)
})
test('race: flags the runner refuses, other flags for the same folder and a bad percent stop at once', boxed, async () => {
  noUsage(); const r = await race(feed(), ['--arm', 'a=bare', '--tasks', 'nope'], dir()).end; assert.equal(r.code, 3, r.log); assert.match(r.log, /the runner refused.*no tasks match nope/)
  const out = dir(); await race(feed(), RACE, out).end; const o = await race(null, [...RACE, '--runs', '2'], out).end; assert.equal(o.code, 2); assert.match(o.said, /other flags/)
  for (const p of ['0', '101', 'x']) assert.equal((await race(null, ['--stop-at', p, ...RACE], path.join(tmp, 'never')).end).code, 2)
  assert.ok(!fs.existsSync(path.join(tmp, 'never')))
})
test('race: an outage is waited out however many tries it takes, and is none of the three', boxed, async () => {
  noUsage(); const r = await race(feed({ fails: 'API Error: Connection error.', failing: 12 }), RACE, dir()).end
  assert.equal(r.code, 0, r.log); assert.ok(r.log.match(/ wait: the api or the line is down, aborted: API Error: Connection error\./g).length >= 4, r.log); assert.doesNotMatch(r.log, /of 3 with nothing new/)
})
test('race: extra usage is waited out when its end is known and stops the race when it is not. a start before the end waits too', boxed, async () => {
  noUsage(); const soon = Math.round(Date.now() / 1000) + 3600, paid = more => feed({ limits: { rateLimitType: 'five_hour', status: 'allowed', isUsingOverage: true, ...more } })
  const a = await race(paid(), [...RACE, '--runs', '3'], dir()).end; assert.equal(a.code, 6, a.log); assert.match(a.log, /stop: the plan is used up and runs are billed as extra usage, and no reset time is known/); assert.equal(a.log.match(/runner ended/g).length, 1)
  const out = dir(), b = await race(paid({ resetsAt: soon }), [...RACE, '--runs', '2'], out).end; assert.equal(b.code, 0, b.log); assert.match(b.log, /wait: the plan is used up/); assert.equal(count(out), 2)
  const o2 = dir(), c = race(paid({ resetsAt: soon }), [...RACE, '--runs', '2'], o2, { RACE_WAIT: '60' }); await until(() => / wait: /.test(text(path.join(o2, 'race.log'))), 'the wait'); const t0 = Date.now(); c.p.kill('SIGTERM'); assert.equal((await c.end).code, 130, 'killed in the middle of a nap'); assert.ok(Date.now() - t0 < 15000)
  const d = await race(null, [], o2).end; assert.equal(d.code, 0, d.log); const more = d.log.split('stop: a signal')[1]; assert.match(more.split('resume')[0], /wait: the plan is used up/, 'before it starts anything')
})
test('race: a finished race says done, whatever the week or a limit says', boxed, async () => {
  noUsage(); const out = dir(), full = { rateLimitType: 'seven_day', status: 'allowed_warning', resetsAt: Math.round(Date.now() / 1000) + 99999, unifiedWindows: { seven_day: { utilization: 0.93, status: 'allowed' } } }
  const a = await race(feed({ limits: full }), RACE, out).end; assert.equal(a.code, 0, a.log); assert.match(a.log, /stop: done, nothing is left/)
  usage(home, { written_at: Date.now(), seven_day: { used: 95, resets_at: Date.now() + 9 * H } }); const b = await race(null, [], out).end; noUsage(); assert.equal(b.code, 0, b.log); assert.match(b.said, /stop: done/)
  // it fills up during the last run
  usage(home, { written_at: Date.now(), seven_day: { used: 50, resets_at: Date.now() + 9 * H } }); const o2 = dir(), g = race(feed({ run: [LABEL, 'sleep 5'] }), RACE, o2, { RACE_LOOK: '1' }); await until(() => fs.existsSync(path.join(o2, 't2-copy', 'run-1', 'started.json')), 'the run')
  usage(home, { written_at: Date.now(), seven_day: { used: 90, resets_at: Date.now() + 9 * H } }); const e = await g.end; noUsage(); assert.equal(e.code, 0, e.log); assert.match(e.log, /stopping after the run that is going: 90%/); assert.match(e.log, /stop: done/); assert.ok(!fs.existsSync(path.join(o2, 'STOP')))
})
test('race: 3 sessions that did nothing end it at once', boxed, async () => {
  noUsage(); const r = await race(feed({ run: [], say: 'all is well' }), [...RACE, '--runs', '5'], dir()).end; assert.equal(r.code, 4, r.log); assert.equal(r.log.match(/runner ended/g).length, 1); assert.match(r.log, /stop: stopped: 3 runs in a row with 0 tool calls/)
})
test('race: a STOP file while it waits for the runner of a race that was killed, and the percent of the first start', boxed, async () => {
  noUsage(); const out = dir(), a = race(feed({ run: [LABEL, 'sleep 6'] }), ['--stop-at', '60', ...RACE, '--runs', '2'], out); await until(() => fs.existsSync(path.join(out, 't2-copy', 'run-1', 'started.json')), 'the first run')
  a.p.kill('SIGKILL'); await until(() => a.p.signalCode, 'the kill'); usage(home, { written_at: Date.now(), seven_day: { used: 50, resets_at: Date.now() + 9 * H } })
  const b = race(null, [], out, { RACE_LOOK: '1' }); await until(() => /week: 50% used, stops at 60%/.test(text(path.join(out, 'race.log')).split('wait: the runner')[1] || ''), 'a reading while it waits'); fs.writeFileSync(path.join(out, 'STOP'), '')
  const r = await b.end; noUsage(); assert.equal(r.code, 6, r.log); assert.match(r.log, /stop: a STOP file was put in/); assert.equal(count(out), 1); assert.ok(!fs.existsSync(path.join(out, 'STOP')))
})
// the sheet the two arm race is run with
test('the clean model sheet: the roles the plugin reads, claude models only, nothing of the workflow', () => {
  const s = text(path.join(bench, 'arms', 'claude-only-models.md')), roles = s.split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split(': '))
  assert.deepEqual(roles.map(r => r[0]), ['feature, refactoring', 'bug-fix', 'perf-issue', 'hillclimb', 'judgment and prose', 'arena runners', 'arena cross-judge pool', 'swarm workers', 'interrogate reviewers'])
  assert.ok(roles.every(r => r[1] === 'claude:opus@high')); assert.match(s, /^# defaults: 3$/m); assert.doesNotMatch(s, /cook|RULES|~|@[A-Z]/)
})
test('race: it says what only the user can do, loudly, and goes on. work in two places is listed at the end', boxed, async () => {
  noUsage(); const on = feed({ limits: { rateLimitType: 'seven_day', status: 'allowed', overageStatus: 'allowed', isUsingOverage: false }, run: ["echo '// half' >> server.mjs", `git worktree add -q "$TMPDIR/wt" -b feat/label && cd "$TMPDIR/wt" && ${LABEL}`] })
  const r = await race(on, [...RACE, '--runs', '2'], dir(), { CLAUDE_CODE_OAUTH_TOKEN: '', ANTHROPIC_API_KEY: '' }).end; assert.equal(r.code, 0, r.log); assert.match(r.log, /WARNING: no CLAUDE_CODE_OAUTH_TOKEN/); assert.equal(r.log.match(/WARNING: extra usage is ON/g).length, 1)
  assert.match(r.log, /look: 2 runs had work in two places/); assert.match(r.log, /look: stock t2-copy run 1: scored main-tree, beside it worktree feat\/label/)
  const q = await race(feed({ limits: { rateLimitType: 'seven_day', status: 'allowed', overageStatus: 'rejected' } }), RACE, dir(), { CLAUDE_CODE_OAUTH_TOKEN: 'x' }).end; assert.equal(q.code, 0, q.log); assert.doesNotMatch(q.log, /WARNING|look:/)
})
test('race: a runner that got further is started again soon, not after a long nap', boxed, async () => {
  noUsage(); const out = dir(), a = race(feed({ run: [LABEL, 'sleep 3'] }), [...RACE, '--runs', '2'], out, { RACE_NAPS: '600 600' }); await until(() => fs.existsSync(path.join(out, 't2-copy', 'run-2', 'started.json')), 'the second run')
  process.kill(Number(text(path.join(out, '.race', 'runner'))), 'SIGKILL'); const r = await a.end; assert.equal(r.code, 0, r.log); assert.match(r.log, /sleep: 0 s, it got further/); assert.equal(count(out), 2)
})
