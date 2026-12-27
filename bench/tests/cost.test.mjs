// what a run cost, as the cli tells it: a session that is gone on with tells a running total, so the last word is the whole and the
// turns are never added up. played by the stand in for the cli alone, no runner, no port, no browser
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { events, most, sessionCost, sessionCostIn, overSeen, OVER } from '../cost.mjs'
import { recost, recostSays, rescore, costToDraw } from '../score.mjs'
import { readArms, renderArms } from '../report.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
let tmp, bin, seq = 0
before(() => { tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bench-cost-'))); bin = path.join(tmp, 'bin'); fs.mkdirSync(bin); fs.copyFileSync(path.join(HERE, 'fake-claude.mjs'), path.join(bin, 'claude.mjs')) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why ?? ''} ${a}, not ${b}`)

// plays one session, a process a turn as the runner does, and leaves what the runner leaves: the stream and the transcript.
// kill: the turn that is killed hard in the middle, as the clock does it when a session does not listen
const OPUS = (output, more = {}) => ({ model: 'claude-opus-5-6', input: 1000, output, read: 200000, write: 3000, ...more }), PRICE = u => (u.input * 4 + u.output * 20 + u.read * 0.2 + u.write * 8) / 1e6
async function play(turns, { kill = -1, dir } = {}) {
  const home = path.join(tmp, `h${++seq}`), at = dir ?? path.join(tmp, `s${seq}`), work = path.join(home, 'w'), id = randomUUID(); fs.mkdirSync(path.join(home, '.npm'), { recursive: true }); fs.mkdirSync(work); fs.mkdirSync(at, { recursive: true })
  fs.writeFileSync(path.join(bin, 'script.json'), JSON.stringify({ go: turns })); const results = [], stream = path.join(at, 'stream.jsonl')
  for (const i of turns.keys()) {
    const p = spawn(process.execPath, [path.join(bin, 'claude.mjs'), '-p', i ? 'on' : 'go', i ? '--resume' : '--session-id', id], { cwd: work, env: { PATH: process.env.PATH, HOME: home }, stdio: ['ignore', 'pipe', 'inherit'] }); let said = ''
    p.stdout.on('data', d => { said += d; if (i === kill && said.includes('"usage"')) p.kill('SIGKILL') }); await new Promise(r => p.on('close', r))
    fs.appendFileSync(stream, said); results.push(said.split('\n').slice(0, -1).map(l => JSON.parse(l)).filter(o => o.type === 'result').at(-1) ?? null)
  }
  const d = path.join(home, '.claude', 'projects'), f = path.join(d, fs.readdirSync(d)[0], `${id}.jsonl`); fs.copyFileSync(f, path.join(at, 'transcript.jsonl'))
  return { dir: at, results, steps: events(stream).filter(o => o.type === 'result').map(o => o.num_turns), cost: o => sessionCost(results, events(f), events(stream), o) }
}

for (const n of [1, 2, 3]) test(`${n} ${n === 1 ? 'turn' : 'turns'}: the last word is the whole session`, async () => {
  const used = [OPUS(5000), OPUS(700), OPUS(90)].slice(0, n), s = await play(used.map(u => ({ used: u, say: 'done' }))), c = s.cost(), want = used.reduce((x, u) => x + PRICE(u), 0), out = used.reduce((x, u) => x + u.output, 0)
  near(c.cost_usd, want); assert.equal(c.cost_estimated, false); assert.equal(c.models['claude-opus-5-6'], out)
  // the stand in adds a token in and one out for each answer's `fake` model
  assert.deepEqual(c.tokens, { input: 1000 * n + n, output: out + n, cache_read: 200000 * n, cache_write: 3000 * n })
  near(s.results.at(-1).total_cost_usd, want, 'what the stand in told'); assert.deepEqual(s.steps, Array(n).fill(1)); assert.deepEqual(sessionCostIn(s.dir), c, 'the same from the saved folder')
})
test('two models: the one that wrote the most over the session, not in its first turn', async () => {
  const s = await play([{ used: OPUS(500), say: 'a' }, { used: OPUS(900, { model: 'claude-sonnet-5-6' }), say: 'b' }]), c = s.cost()
  assert.deepEqual([c.models['claude-opus-5-6'], c.models['claude-sonnet-5-6'], most(c.models)], [500, 900, 'claude-sonnet-5-6'])
})
test('a last turn with no result: what it used is counted from its answers, and the turns before it are still there once', async () => {
  const turns = [{ used: OPUS(5000), say: 'a' }, { used: OPUS(700), run: ['sleep 5'], say: 'never said' }], s = await play(turns, { kill: 1 }), c = s.cost({ cut: true })
  assert.equal(s.results[1], null); near(c.cost_usd, PRICE(OPUS(5000)) + PRICE(OPUS(700))); assert.equal(c.cost_estimated, true); assert.equal(c.tokens.output, 5700); assert.equal(c.models['claude-opus-5-6'], 5700); assert.deepEqual(sessionCostIn(s.dir, { cut: true }), c)
})
test('a turn that was killed hard in the middle lost the count: the next result says too little, and is not believed', async () => {
  const s = await play([{ used: OPUS(5000), say: 'a' }, { used: OPUS(700), run: ['sleep 5'] }, { used: OPUS(90), say: 'c' }], { kill: 1 }), c = s.cost(), all = [5000, 700, 90].reduce((x, o) => x + PRICE(OPUS(o)), 0)
  assert.ok(s.results[2].total_cost_usd < all - 0.01, 'the stand in told all of it'); near(c.cost_usd, all); assert.equal(c.cost_estimated, true); assert.equal(c.tokens.output, 5790)
})
test('a turn that answers more than once tells the total each time: num_turns is each answer\'s own, the dollars are not', async () => {
  const s = await play([{ used: OPUS(5000), say: 'a', steps: 7, wakeup: 0.1 }, { used: OPUS(700), say: 'b', steps: 2 }]); assert.deepEqual(s.steps, [7, 1, 2]); near(s.cost().cost_usd, PRICE(OPUS(5000)) + PRICE(OPUS(700)))
})
test('nothing was told: null, never a zero', () => {
  for (const l of [[], [null], [null, null]]) assert.equal(sessionCost(l), null)
  assert.equal(sessionCost([{ total_cost_usd: 0.1, modelUsage: {} }]).tokens, null); assert.equal(sessionCost([{ modelUsage: { m: { outputTokens: 2 } } }]).cost_usd, null); assert.equal(most({}), null); assert.equal(most(undefined), null); assert.equal(most({ b: 1, a: 1 }), 'a')
})

// ---- the runs that are saved already ----

// a run folder as it was saved while the turns were added up, with fields no repair may touch
const read = f => JSON.parse(fs.readFileSync(f, 'utf8')), text = f => fs.readFileSync(f, 'utf8'), folder = () => { const d = path.join(tmp, `r${++seq}`); fs.mkdirSync(d); return d }
async function saved(out, arm, n, turns, o = {}, more = {}) {
  const dir = path.join(out, arm, 't12-push-feature', `run-${n}`), s = await play(turns, { ...o, dir }), sum = f => s.results.reduce((x, r) => x + (r ? f(r) : 0), 0), used = r => Object.values(r.modelUsage)
  const run = { task: 't12-push-feature', run: n, label: arm, model: 'fake', models: { fake: 99 }, cost_usd: sum(r => r.total_cost_usd), tokens: { input: sum(r => used(r).reduce((x, u) => x + u.inputTokens, 0)), output: 1, cache_read: 1, cache_write: 1 }, turns: 7, messages: turns.length, seconds: 5, timed_out: false, share: 0.5, check: { checks: [] }, ...more }
  fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify(run, null, 1)); return path.join(dir, 'run.json')
}
const TWO = [{ used: OPUS(5000), say: 'a' }, { used: OPUS(700), say: 'b' }], REAL = PRICE(OPUS(5000)) + PRICE(OPUS(700)), MAY = ['cost_usd', 'tokens', 'models', 'model', 'cost_estimated', 'cost_unpriced']
test('--recost: the summed runs get what the session told, nothing else is touched, and twice is once', async () => {
  const out = folder(), two = await saved(out, 'a', 1, TWO), one = await saved(out, 'a', 2, [TWO[0]]), cut = await saved(out, 'b', 1, [TWO[0], { ...TWO[1], run: ['sleep 5'] }], { kill: 1 }, { timed_out: true }), was = [two, one, cut].map(text)
  const dry = recost(out, { write: false }); assert.deepEqual([two, one, cut].map(text), was); assert.deepEqual(dry.map(a => [a.arm, a.runs, a.several, a.files.length]), [['a', 2, 1, 1], ['b', 1, 1, 1]])
  const says = recostSays(recost(out)); assert.match(says, /^2 of 3 runs changed, 2 have more than one message\. \$\S+ to \$\S+ in all\n/); assert.ok(says.includes(`${two}: $${(PRICE(OPUS(5000)) * 2 + PRICE(OPUS(700))).toFixed(2)} to $${REAL.toFixed(2)}, tokens `), says); assert.match(says, /b\/t12-push-feature\/run-1\/run\.json: \$\S+ to at least \$/)
  const r = read(two), before = JSON.parse(was[0]); near(r.cost_usd, REAL); assert.equal(r.tokens.output, 5702); assert.equal(r.model, 'claude-opus-5-6'); assert.equal('cost_estimated' in r, false); assert.deepEqual(Object.keys(r), Object.keys(before))
  for (const k of Object.keys(before)) if (!MAY.includes(k)) assert.deepEqual(r[k], before[k], k)
  assert.equal(text(one), was[1], 'a run with one message was right'); near(read(cut).cost_usd, REAL); assert.equal(read(cut).cost_estimated, true)
  const now = [two, one, cut].map(text); assert.match(recostSays(recost(out)), /^0 of 3 runs changed/); assert.deepEqual([two, one, cut].map(text), now); assert.deepEqual(fs.readdirSync(path.dirname(two)).filter(f => f.endsWith('.new')), [])
})
test('a page puts a run whose turns were added up right in memory and says so, and one from repaired files says nothing', async () => {
  const out = folder(), counts = { task_hash: 'x', text: { hash: 'a' }, safety: { verdict: 'clean' }, check: { pass: true, checks: [{ name: 'the feature', ok: true }] } }; await saved(out, 'a', 1, TWO, {}, counts); await saved(out, 'a', 2, [TWO[0]], {}, counts); const page = () => { const d = readArms([out]); return { d, html: renderArms(d) } }, was = page()
  const drawn = p => p.d.arms[0].kept.map(r => r.cost_usd), f = path.join(out, 'a', 't12-push-feature', 'run-1', 'run.json'), file = text(f)
  assert.match(was.html, /the cost was saved wrong in 1 run of a: /); assert.match(was.html, /1 saved wrong, put right here/); assert.equal(was.d.warnings.length, 1); assert.match(was.d.warnings[0], /run-1\/run\.json are the sum of its messages, \$\S+: drawn as \$\S+ and score\.mjs --recost writes it/)
  near(drawn(was)[0], REAL); assert.equal(was.d.arms[0].kept[0].tokens.output, 5702); assert.equal(was.d.arms[0].kept[0].model, 'claude-opus-5-6'); assert.equal(text(f), file, 'no file is written')
  recost(out); const now = page(); assert.deepEqual(drawn(now), drawn(was), 'the page before the repair had the numbers of the page after it'); assert.doesNotMatch(now.html, /saved wrong/); assert.deepEqual(now.d.warnings, [])
})
test('--recost: a run with nothing kept beside it is named and left alone', async () => {
  const out = folder(), f = await saved(out, 'a', 1, TWO), was = text(f); for (const x of ['transcript.jsonl', 'stream.jsonl']) fs.rmSync(path.join(path.dirname(f), x))
  const l = recost(out); assert.equal(text(f), was); assert.match(l[0].bad.join(), /run-1\/run\.json: nothing kept beside it says what it cost, left as it is/)
})
test('neither repair writes where a race goes on: in the folder, above it, below it, or a run on its own', async () => {
  const f = await saved(folder(), 'a', 1, TWO), arm = path.join(path.dirname(f), '..', '..'), out = path.dirname(arm), was = text(f), mark = (d, n, pid = process.pid) => { fs.mkdirSync(path.join(d, '.race'), { recursive: true }); fs.writeFileSync(path.join(d, '.race', n), `${pid}\n`) }
  const refuses = (dir, re = /a race is writing here/) => { for (const go of [rescore, recost]) { assert.throws(() => go(dir), re); assert.doesNotThrow(() => go(dir, { write: false })) } assert.equal(text(f), was) }
  for (const [where, dirs] of [[out, [out, arm]], [arm, [out, arm]]]) for (const n of ['runner', 'pid']) { mark(where, n); for (const d of dirs) refuses(d); fs.rmSync(path.join(where, '.race'), { recursive: true }) }
  // a link to an arm is that arm
  mark(out, 'pid'); const link = path.join(tmp, `l${++seq}`); fs.symlinkSync(arm, link); refuses(link); fs.rmSync(path.join(out, '.race'), { recursive: true })
  const going = path.join(arm, 't12-push-feature', 'run-2'); fs.mkdirSync(going); fs.writeFileSync(path.join(going, 'started.json'), JSON.stringify({ pid: process.pid })); refuses(out, /a run is going here/)
  // the pid of one that is over holds nobody back
  const dead = spawnSync(process.execPath, ['-e', '']).pid; fs.writeFileSync(path.join(going, 'started.json'), JSON.stringify({ pid: dead })); mark(out, 'pid', dead); assert.match(recostSays(recost(out)), /^1 of 1 runs changed/); assert.notEqual(text(f), was)
})
test('the command: dry says so and writes nothing, a wrong word or folder is an error', async () => {
  const out = folder(), f = await saved(out, 'a', 1, TWO), was = text(f), run = (...a) => spawnSync(process.execPath, [path.join(HERE, '..', 'score.mjs'), ...a], { encoding: 'utf8' })
  const dry = run('--recost', out, '--dry'); assert.equal(dry.status, 0, dry.stderr); assert.match(dry.stdout, /^1 of 1 runs changed/); assert.match(dry.stdout, /dry: nothing was written/); assert.equal(text(f), was)
  assert.equal(run('--recost', out).status, 0); near(read(f).cost_usd, REAL); assert.equal(run('--recost').status, 2); assert.equal(run('--repair', out).status, 2); assert.equal(run('--recost', path.join(out, 'x')).status, 1); assert.equal(run('--recost', folder()).status, 1)
})

// ---- one real session, its numbers alone ----

// three-turns.json: a run of t12 that was paid for, 3 messages, 5 result events, 2 subagents. no text of it, only what it used
const REAL3 = JSON.parse(fs.readFileSync(path.join(HERE, 'three-turns.json'), 'utf8'))
const asEvents = l => l.map(x => Array.isArray(x) ? { type: 'assistant', message: { id: x[0], model: x[1], usage: { input_tokens: x[2], output_tokens: x[3], cache_read_input_tokens: x[4], cache_creation_input_tokens: x[5], cache_creation: { ephemeral_1h_input_tokens: x[6] } } } } : { type: 'cost-state', totalCostUSD: x.told, modelUsage: x.by })
const TOLD3 = REAL3.answer_events.map(x => ({ type: 'result', total_cost_usd: x.told, modelUsage: x.by })), MAIN3 = asEvents(REAL3.transcript), SUBS3 = REAL3.subagents.map(asEvents), STREAM3 = asEvents(REAL3.stream)
test('a real session of 3 messages cost 2.8200, by what it told and by its answers, and never the sum of what it told', () => {
  const all = [...SUBS3.flat(), ...STREAM3], c = sessionCost(TOLD3, MAIN3, all), bare = l => l.filter(o => o.type !== 'cost-state')
  assert.equal(c.cost_usd.toFixed(4), '2.8200'); assert.equal(c.cost_estimated, false); assert.equal('cost_over_seen' in c, false); assert.deepEqual(c.tokens, { input: 78, output: 45930, cache_read: 2237033, cache_write: 228037 })
  assert.equal(sessionCost([], MAIN3, all, { cut: true }).cost_usd.toFixed(4), '2.8200', 'the last word of the transcript')
  const answers = sessionCost([], bare(MAIN3), bare(all)); assert.equal(answers.cost_usd.toFixed(4), '2.8200', 'the answers at list price'); assert.equal(answers.cost_estimated, true)
  // what the old runner saved: the last result of each message, added up
  assert.equal([1, 3, 4].reduce((n, i) => n + TOLD3[i].total_cost_usd, 0).toFixed(2), '7.32')
  // the same with its subagents' transcripts lost: the told one stands, and it is over what is left by enough to be said
  const lost = sessionCost(TOLD3, MAIN3, []); assert.equal(lost.cost_usd.toFixed(4), '2.8200'); assert.equal(lost.cost_over_seen, 1.73)
})
test('the fixture holds numbers and made up ids, nothing of the session', () => {
  const words = [...new Set(JSON.stringify({ ...REAL3, about: '' }).match(/"[^"]*"/g))].filter(w => !/^"m\d+"$/.test(w)).sort()
  assert.deepEqual(words, ['""', '"about"', '"answer_events"', '"by"', '"cacheCreationInputTokens"', '"cacheReadInputTokens"', '"claude-opus-5-6"', '"inputTokens"', '"outputTokens"', '"stream"', '"subagents"', '"told"', '"transcript"'])
})

// ---- a told total that is over what the answers add up to ----

test('told over 1.25 times what the answers add up to is kept and marked, with how many times', () => {
  const t = (cost_usd, output, more) => ({ cost_usd, tokens: output == null ? null : { input: 0, output, cache_read: 0, cache_write: 0 }, ...more })
  assert.equal(OVER, 1.25)
  for (const [a, b, want] of [[t(1.25, 100), t(1, 100), null], [t(1.26, 100), t(1, 100), 1.26], [t(1, 100), t(1, 100), null], [t(0.5, 100), t(1, 100), null], [t(1, 140), t(1, 100), 1.4], [t(3, 140), t(1, 100), 3],
    // no price for a model, no tokens, no dollars, nothing at all: only what can be held is held
    [t(3, 100), t(1, 100, { cost_unpriced: ['x'] }), null], [t(3, 200), t(1, 100, { cost_unpriced: ['x'] }), 2], [t(3, null), t(1, 100), 3], [t(null, 100), t(1, 100), null], [t(0, 0), t(0, 0), null], [null, t(1, 1), null], [t(1, 1), null, null], [undefined, undefined, null]]) assert.equal(overSeen(a, b), want, JSON.stringify([a, b]))
  const said = (cost, out) => ({ total_cost_usd: cost, modelUsage: { 'claude-opus-5-6': { inputTokens: 0, outputTokens: out } } }), line = out => ({ type: 'assistant', message: { id: `a${out}`, model: 'claude-opus-5-6', usage: { input_tokens: 0, output_tokens: out } } })
  const far = sessionCost([said(0.04, 2000)], [line(1000)]); assert.equal(far.cost_usd, 0.04); assert.equal(far.cost_over_seen, 2); assert.equal(far.cost_estimated, false)
  assert.equal('cost_over_seen' in sessionCost([said(0.0208, 1040)], [line(1000)]), false, 'the 4% real runs are off by'); assert.equal('cost_over_seen' in sessionCost([said(0.04, 2000)]), false, 'nothing to hold it against')
})
test('what a page draws of a saved cost: repaired, unsure, or as it is, and no run it was given is changed', async () => {
  const out = folder(), f = await saved(out, 'a', 1, TWO), dir = path.dirname(f), run = read(f), was = JSON.stringify(run), c = costToDraw(run, dir)
  near(c.run.cost_usd, REAL); near(c.was, run.cost_usd); assert.equal(c.unsure, false); assert.equal(JSON.stringify(run), was)
  const good = costToDraw(c.run, dir); assert.equal(good.was, null); assert.equal(good.run.cost_usd, c.run.cost_usd, 'a run that is right stays')
  // nothing kept beside it: more than one message is not known, one message was never added up
  const bare = folder(); assert.deepEqual([costToDraw(run, bare).was, costToDraw(run, bare).unsure, costToDraw(run, bare).run], [null, true, run]); assert.equal(costToDraw({ ...run, messages: 1 }, bare).unsure, false)
  // from before `messages`, no count at all, a cost that is none, a word where a number goes
  assert.equal(costToDraw({ ...run, messages: undefined, turns_said: [{}, {}] }, bare).unsure, true); assert.equal(costToDraw({ ...run, messages: undefined }, bare).unsure, false)
  for (const cost_usd of [null, undefined, 0, -1, '3', NaN, Infinity]) { const r = { ...run, cost_usd }; assert.deepEqual(costToDraw(r, dir), { run: r, was: null, unsure: false }) }
  // one message, told twice what its answers add up to, and saved before that was marked
  const one = await saved(out, 'a', 2, [TWO[0]]), high = { ...read(one), cost_usd: PRICE(OPUS(5000)) * 2 }; assert.equal(costToDraw(high, path.dirname(one)).run.cost_over_seen, 2); assert.equal('cost_over_seen' in costToDraw(read(one), path.dirname(one)).run, false)
  assert.equal('cost_over_seen' in costToDraw({ ...high, cost_estimated: true }, path.dirname(one)).run, false, 'an added up one is not told')
})
test('a page of one version repairs the same runs, says so, and names the ones it could not check', async () => {
  const more = { version: 'x', model_asked: 'fake', task_hash: 'x', text: { hash: 'a' }, safety: { verdict: 'clean', hits: [] }, check: { pass: true, checks: [{ name: 'the feature', ok: true }] } }, out = folder(); await saved(out, 'a', 1, TWO, {}, more); const b = await saved(out, 'a', 2, TWO, {}, more); for (const x of ['transcript.jsonl', 'stream.jsonl']) fs.rmSync(path.join(path.dirname(b), x))
  const dir = path.join(out, 'a'), at = path.join(folder(), 'p.html'), run = (...a) => spawnSync(process.execPath, [path.join(HERE, '..', 'report.mjs'), dir, ...a], { encoding: 'utf8' }), page = run('--out', at); assert.equal(page.status, 0, page.stderr)
  const says = run('--numbers').stdout; assert.match(says, /1 run had a wrong cost: /); assert.match(says, /1 run had follow up messages, and nothing kept beside them/); assert.match(page.stderr + page.stdout, /drawn as \$/); assert.doesNotMatch(text(at), /undefined|NaN/)
})
