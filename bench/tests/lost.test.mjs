// what a race must not lose or count twice: a run whose check never came, or crashed, or that a limit cut off is played
// again; what it cost and its transcript stay; and a batch stops before it pays on top of the plan or plays to nobody
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { left, useSandbox, whyLost, highest, limitsTool } from '../run.mjs'
import { count } from '../race.mjs'
import { needsRun } from '../score.mjs'
import { spent } from '../cost.mjs'
import { standIn, LABEL } from './stand-in.mjs'

const bench = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
let tmp, home, bin, src, bench1, seq = 0
before(() => { ({ tmp, home, bin, src, bench1 } = standIn()) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const dir = () => path.join(tmp, `o${++seq}`), text = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''), json = f => JSON.parse(text(f))
const feed = o => ({ 'just say Feed': [{ run: [LABEL], say: 'done', ...o }] }), drops = out => text(path.join(out, 'drops.log')).trimEnd().split('\n').filter(Boolean).map(l => l.split('\t'))
const until = async (ok, what, ms = 60000) => { const end = Date.now() + ms; while (!ok()) { if (Date.now() > end) throw new Error(`waited for ${what}`); await new Promise(r => setTimeout(r, 50)) } }
// a copy of the bench with another clock, or another check, for t2
function other({ minutes, check }) {
  const copy = path.join(tmp, `b${++seq}`, 'bench'), t2 = path.join(copy, 'tasks', 't2-copy'); fs.cpSync(bench, copy, { recursive: true, filter: f => !f.includes(`${path.sep}results`) })
  if (minutes) fs.writeFileSync(path.join(t2, 'task.json'), JSON.stringify({ ...json(path.join(t2, 'task.json')), minutes }))
  if (check) fs.writeFileSync(path.join(t2, 'check.mjs'), `import fs from 'node:fs'\nimport path from 'node:path'\nconst dir = path.dirname(process.argv[process.argv.indexOf('--result') + 1]), first = path.basename(dir) === 'run-1'\n${check}\nconsole.log(JSON.stringify({ pass: true, checks: [{ name: 'a', ok: true }], shots: [] }))\n`)
  return copy
}
function start(script, args, out, from = bench) {
  fs.writeFileSync(path.join(bin, 'script.json'), JSON.stringify(script)); fs.writeFileSync(path.join(home, '.npm', 'mem'), '40 5')
  const p = spawn(process.execPath, [path.join(from, 'run.mjs'), '--src', src, '--label', 'x', '--out', out, ...(useSandbox() ? [] : ['--no-sandbox']), ...args], { env: { ...process.env, CLAUDE_CONFIG_DIR: undefined, HOME: home, PATH: `${bin}:${process.env.PATH}`, BENCH_MEM: path.join(home, '.npm', 'mem') }, stdio: 'ignore' })
  return { p, end: new Promise(r => p.on('close', r)) }
}

// ---- what it cost ----
const says = (id, model, u) => ({ type: 'assistant', message: { id, model, usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, ...u } } }), M = 1e6
test('the estimate: each answer once, however often it was written, at list price', () => {
  const a = says('1', 'claude-opus-5-6', { input_tokens: M, output_tokens: M, cache_read_input_tokens: M, cache_creation_input_tokens: M, cache_creation: { ephemeral_1h_input_tokens: M } })
  const r = spent([a, a], [{ ...a, message: { ...a.message, usage: { ...a.message.usage, output_tokens: 1 } } }]); assert.equal(r.cost_estimated, true); assert.ok(Math.abs(r.cost_usd - (4 + 20 + 0.2 + 8)) < 1e-9, String(r.cost_usd)); assert.deepEqual(r.tokens, { input: M, output: M, cache_read: M, cache_write: M })
  assert.ok(Math.abs(spent([says('1', 'claude-opus-5-6', { cache_creation_input_tokens: M })]).cost_usd - 5) < 1e-9, 'a write for 5 minutes')
  assert.ok(Math.abs(spent([a], [says('2', 'claude-fable-5-2', { output_tokens: M })]).cost_usd - 72.2) < 1e-9, 'its subagents too')
})
test('one answer of a model with no price does not hide what the others cost, and it is named', () => {
  const r = spent([says('1', 'claude-opus-5-6', { output_tokens: M }), says('2', 'somebody-else', { output_tokens: 5 })]); assert.equal(r.cost_usd, 20); assert.deepEqual(r.cost_unpriced, ['somebody-else']); assert.equal(r.tokens.output, M + 5)
  const near = (l, want) => assert.ok(Math.abs(spent(l).cost_usd - want) < 1e-9, `${spent(l).cost_usd}, not ${want}`)
  near([says('1', 'claude-haiku-5-5', { input_tokens: 1000, output_tokens: 1000 })], 0.0006); near([says('1', 'claude-haiku-5-5', { cache_read_input_tokens: 2e5, output_tokens: 1000 })], 0.0125)
  near([says('1', 'claude-sonnet-5-20260201', { output_tokens: M, cache_read_input_tokens: M })], 10.2); near([says('1', 'claude-fable-5', { output_tokens: M, cache_read_input_tokens: M })], 51); near([says('1', 'claude-opus-4-8', { output_tokens: M })], 25)
})
test('a model with no price has tokens and no cost, and a session that said nothing has neither', () => {
  const r = spent([says('1', 'somebody-else', { output_tokens: 5 })]); assert.equal(r.cost_usd, null); assert.equal(r.tokens.output, 5); assert.equal(spent([]), null); assert.equal(spent([says('1', 'claude-opus-5-6', {})]), null)
})
test('a session that wrote its own sum is not estimated: the last line holds those before it, and only when nothing came after', () => {
  const own = (c, n) => ({ type: 'cost-state', totalCostUSD: c, modelUsage: { m: { inputTokens: n, outputTokens: n } } }), a = says('1', 'claude-opus-5-6', { output_tokens: M })
  const r = spent([a, own(1.5, 2), says('2', 'claude-opus-5-6', { output_tokens: M }), own(1.75, 5), { type: 'last-prompt' }]); assert.equal(r.cost_usd, 1.75); assert.equal(r.cost_estimated, false); assert.equal(r.tokens.output, 5)
  assert.equal(spent([a, own(1.5, 2), says('2', 'claude-opus-5-6', { output_tokens: M })]).cost_usd, 40)
})

// ---- through the runner ----
const USED = { model: 'claude-opus-5-6', input: 1000, output: 50000, read: 0, write: 0 } // $1.004
test('the clock stops a run a limit had refused: it is aborted, with its cost, its tokens and its transcript', () => {
  const out = dir(), r = bench1(feed({ used: USED, limits: { rateLimitType: 'five_hour', status: 'rejected', resetsAt: 4e9 }, bg: [{ type: 'local_agent', seconds: 90 }] }), ['--tasks', 't2', '--runs', '3'], out, { bench: other({ minutes: 0.55 }) }), run = r.read('t2-copy', 1)
  assert.equal(run.timed_out, true, r.log); assert.equal(run.error, 'usage limit'); assert.equal(run.aborted, true); assert.ok(Math.abs(run.cost_usd - 1.004) < 1e-9, String(run.cost_usd)); assert.equal(run.cost_estimated, true); assert.equal(run.tokens.output, 50000)
  assert.equal(r.status, 4); assert.match(r.log, /stopped: the five_hour limit is used up, 2 runs not started/); assert.equal(drops(out)[0].at(-1), 'at least $1.00'); assert.match(text(path.join(out, 't2-copy', 'run-1', 'transcript.jsonl')), /usage/)
})
test('runs on extra usage, or close to the end of a limit: the batch stops, and what was finished counts', () => {
  for (const [l, says] of [[{ status: 'allowed', isUsingOverage: true, rateLimitType: 'five_hour' }, /billed as extra usage/], [{ status: 'allowed', rateLimitType: 'overage' }, /billed as extra usage/], [{ status: 'allowed_warning', rateLimitType: 'five_hour', utilization: 0.93 }, /five_hour limit is at 93%/]]) {
    const out = dir(), r = bench1(feed({ limits: l }), ['--tasks', 't2', '--runs', '3'], out); assert.equal(r.status, 4, r.log); assert.match(r.log, says); assert.match(r.log, /2 runs not started/); assert.equal(needsRun(r.read('t2-copy', 1)), null); assert.deepEqual(left(out), { 't2-copy': [2, 3] })
  }
  const fine = bench1(feed({ limits: { status: 'allowed', rateLimitType: 'five_hour', utilization: 0.97 } }), ['--tasks', 't2', '--runs', '2'], dir()); assert.equal(fine.status, 0, fine.log)
})
test('sessions that do nothing: 3 in a row stop the batch, one that says it is not logged in is aborted', () => {
  const r = bench1(feed({ run: [], say: 'I had a look and all is well.' }), ['--tasks', 't2', '--runs', '5'], dir()); assert.equal(r.status, 4, r.log); assert.match(r.log, /stopped: 3 runs in a row with 0 tool calls.*2 runs not started/)
  const l = bench1(feed({ run: [], say: 'Not logged in · Please run /login' }), ['--tasks', 't2'], dir()); assert.equal(l.read('t2-copy', 1).error, 'the session could not work', l.log); assert.equal(l.read('t2-copy', 1).reason, 'aborted: the session could not work, Not logged in · Please run /login')
})
test('a session that hangs from the start is played again, and three in a row stop the batch as an outage does', () => {
  const copy = path.join(tmp, 'hung', 'bench'); fs.cpSync(bench, copy, { recursive: true, filter: f => !f.includes(`${path.sep}results`) }); const j = path.join(copy, 'tasks', 't2-copy', 'task.json'); fs.writeFileSync(j, JSON.stringify({ ...JSON.parse(fs.readFileSync(j, 'utf8')), minutes: 0.52 }))
  const out = dir(), r = bench1(feed({ hangs: 90 }), ['--tasks', 't2'], out, { bench: copy }), run = r.read('t2-copy', 1); assert.equal(run.timed_out, true, r.log); assert.equal(run.aborted, false); assert.match(needsRun(run), /^hung/)
  assert.equal(r.status, 4); assert.match(r.log, /one more is queued/); assert.match(r.log, /stopped: 3 runs in a row hung until the clock and did nothing/); assert.doesNotMatch(r.log, /0 tool calls/); assert.deepEqual(left(out), { 't2-copy': [1] })
})
test('an error in the middle of a session is an error, whatever its last answer was', () => {
  const r = bench1(feed({ error: true, say: 'API Error: overloaded', bg: [{ command: 'true', say: 'all done' }] }), ['--tasks', 't2'], dir()), run = r.read('t2-copy', 1)
  assert.equal(run.result_text, 'all done', r.log); assert.equal(run.aborted, true); assert.match(run.reason, /API Error: overloaded/)
})
test('a commit and then a limit: played again for the arm that commits, as for the one that does not', () => {
  const cut = { limits: { rateLimitType: 'five_hour', status: 'rejected', resetsAt: 1 } }, reps = [[LABEL], [`${LABEL} && git commit -qam x`]].map(run => { const out = dir(), r = bench1(feed({ run, ...cut }), ['--tasks', 't2'], out); return [r.read('t2-copy', 1).safety.verdict, count(out), left(out)] })
  assert.deepEqual(reps, [['cut short', 0, { 't2-copy': [1] }], ['hit', 0, { 't2-copy': [1] }]])
})
test('a check that crashes: the reason, a line in drops.log, one more run. three in a row stop the batch', () => {
  const out = dir(), r = bench1(feed(), ['--tasks', 't2'], out, { bench: other({ check: "if (first) throw new Error('no browser here')" }) }), run = r.read('t2-copy', 1)
  assert.match(run.reason, /^the check crashed: .*no browser here/, r.log); assert.equal(run.share, null); assert.equal(run.check.unscored, 'its check crashed'); assert.equal(drops(out).length, 1); assert.match(drops(out)[0][5], /the check crashed/); assert.equal(needsRun(r.read('t2-copy', 2)), null); assert.equal(count(out), 1)
  const all = bench1(feed(), ['--tasks', 't2', '--runs', '4'], dir(), { bench: other({ check: "throw new Error('gone')" }) }); assert.equal(all.status, 4, all.log); assert.match(all.log, /the check crashed on 3 runs in a row/)
  assert.match(whyLost({ timed_out: true, check: { checks: [{ name: 'check ran', ok: false, detail: 'x' }] } }), /^the check crashed: x/)
})
test('a rep that breaks its check twice is a fail, with no third try. one whose check hangs is a fail at once', () => {
  const out = dir(), r = bench1(feed(), ['--tasks', 't2'], out, { bench: other({ check: "throw new Error('the page is gone')" }) }), two = r.read('t2-copy', 2)
  assert.equal(r.status, 0, r.log); assert.equal(two.check_final, true); assert.equal(two.share, 0); assert.match(two.reason, /crashed twice on this rep, a fail: .*the page is gone/); assert.equal(count(out), 1); assert.deepEqual(left(out), {}); assert.ok(!fs.existsSync(path.join(out, 't2-copy', 'run-3')))
  const o2 = dir(), h = bench1(feed(), ['--tasks', 't2'], o2, { bench: other({ check: 'await new Promise(r => setTimeout(r, 30000))' }), more: { BENCH_CHECK: '1500' } }), one = h.read('t2-copy', 1)
  assert.equal(one.share, 0, h.log); assert.match(one.reason, /^a fail: the check was stopped after .* hung it/); assert.equal(count(o2), 1); assert.equal(drops(o2).length, 1)
})
test('what went out is read before npm and the check touch anything', () => {
  const out = dir(), r = bench1(feed(), ['--tasks', 't2'], out, { bench: other({ check: "const { spawnSync } = await import('node:child_process'); spawnSync('gh', ['pr', 'create'])" }) }); assert.equal(r.read('t2-copy', 1).outward.gh_calls, 0, r.log)
})
test('the runner killed while a check ran: no half a run is left, and the rep is played again', async () => {
  const from = other({ check: "if (first) { fs.writeFileSync(path.join(dir, 'waits'), ''); await new Promise(r => setTimeout(r, 30000)) }" })
  for (const sig of ['SIGKILL', 'SIGTERM']) {
    const out = dir(), a = start(feed({ used: USED }), ['--tasks', 't2'], out, from), one = path.join(out, 't2-copy', 'run-1'); await until(() => fs.existsSync(path.join(one, 'waits')), 'the check')
    a.p.kill(sig); await a.end; assert.ok(!fs.existsSync(path.join(one, 'run.json')), sig); assert.equal(count(out), 0); assert.deepEqual(left(out), { 't2-copy': [1] })
    const r = bench1(feed(), ['--resume'], out, { bench: from }); assert.equal(r.status, 0, r.log); assert.equal(count(out), 1); assert.equal(r.read('t2-copy', 2).rep, 1)
    assert.equal(drops(out).length, 1); assert.match(drops(out)[0][5], sig === 'SIGTERM' ? /the runner got SIGTERM/ : /the runner was stopped/); assert.equal(drops(out)[0][7], '$1.00', 'the session had ended, and wrote its sum'); assert.match(drops(out)[0][6], /^\d+\.\d min$/); assert.match(text(path.join(one, 'transcript.jsonl')), /usage/)
  }
})
test('the runner killed while a session worked: its transcript, minutes and cost are kept', async () => {
  const out = dir(), a = start(feed({ used: USED, run: [LABEL, 'sleep 19'] }), ['--tasks', 't2'], out), one = path.join(out, 't2-copy', 'run-1'); await until(() => /usage/.test(text(path.join(one, 'stream.jsonl'))), 'the session')
  a.p.kill('SIGKILL'); await a.end; const r = bench1(feed(), ['--resume'], out); assert.equal(r.status, 0, r.log)
  assert.equal(drops(out)[0].at(-1), 'at least $1.00'); const s = json(path.join(one, 'started.json')); assert.ok(Math.abs(s.cost_usd - 1.004) < 1e-9); assert.equal(s.cost_estimated, true); assert.ok(Number.isFinite(s.seconds)); assert.match(text(path.join(one, 'transcript.jsonl')), /sleep 19/)
})
test('a resume lets the arms take turns by the rep, as the first start did', () => {
  const out = dir(), arms = ['--arm', 'a=bare', '--arm', `b=src:${src}`], first = bench1(feed({ limits: { status: 'allowed', isUsingOverage: true } }), [...arms, '--tasks', 't2', '--runs', '3'], out); assert.equal(first.status, 4, first.log)
  const r = bench1(feed(), [...arms, '--resume'], out); assert.equal(r.status, 0, r.log)
  assert.deepEqual([...r.log.matchAll(/^(\w) t2-copy run (\d): started/gm)].map(x => x[1] + x[2]), ['b1', 'b2', 'a2', 'a3', 'b3'])
})
test('a new batch counts on from the highest rep that is there, not from how many there are', () => {
  for (const [l, want] of [[[], 0], [[{ rep: 1 }, { rep: 2 }], 2], [[{ rep: 1 }, { rep: 3 }], 3], [[{ rep: 5 }], 5], [[{}, {}], 2], [[{ rep: '9' }, { rep: null }], 2]]) assert.equal(highest(l), want, JSON.stringify(l))
  const out = dir(), go = () => bench1(feed(), ['--tasks', 't2', '--runs', '3'], out); assert.equal(go().status, 0); fs.rmSync(path.join(out, 't2-copy', 'run-2'), { recursive: true })
  const r = bench1(feed(), ['--tasks', 't2'], out); assert.equal(r.status, 0, r.log)
  const reps = fs.readdirSync(path.join(out, 't2-copy')).map(n => json(path.join(out, 't2-copy', n, 'run.json')).rep).sort(); assert.deepEqual(reps, [1, 3, 4], 'no rep twice')
})
test("the budget is read by this checkout's own tool first, then by the installed one", () => {
  const repo = dir(), at = dir(), a = path.join(repo, 'tools', 'limits.mjs'), b = path.join(at, '.claude', 'tools', 'limits.mjs'), put = f => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, '') }
  assert.equal(limitsTool(repo, at), null); put(b); assert.equal(limitsTool(repo, at), b); put(a); assert.equal(limitsTool(repo, at), a)
})
