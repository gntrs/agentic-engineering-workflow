// report.mjs --arms: which runs it draws, what it says about them, and what it refuses. no model, no cost. the page in a
// real browser is in report.mjs --self-test
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { readArms, renderArms, summaryOf, frontier, inFlight } from '../report.mjs'
import { results, run, put, dice, race, STAGES } from './report-fake.mjs'

const REPORT = fileURLToPath(new URL('../report.mjs', import.meta.url))
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-arms-'))
after(() => fs.rmSync(ROOT, { recursive: true, force: true }))
let made = 0
const folder = () => { const d = path.join(ROOT, `f${++made}`); fs.mkdirSync(d); return d }
// the page as it is, and without the words every number carries in a race with no push: they have a test of their own
const labelled = (...dirs) => renderArms(readArms(dirs))
const bare = t => t.replaceAll('so far, to the block, ', 'so far ').replace(/(?<=<\/?\w+>|: |^)to the block, /g, '').replaceAll(' to the block', '')
const page = (...dirs) => bare(labelled(...dirs))
const count = (s, re) => (s.match(re) || []).length
// two arms on one task, one run per number: [minutes, checks missed]
const two = (a, b, more = {}) => { const d = folder(); for (const [label, list] of [['stock', a], ['flow', b]]) list.forEach(([mins, bad = 0, over = {}], i) => put(path.join(d, label), run({ label, text: { hash: label }, run: i + 1, mins, bad, started: `2026-12-26T0${label === 'stock' ? 8 : 9}:00:00.000Z`, ...more, ...over }))); return d }
// the same on several tasks: { task: [stock's minutes, flow's] }, each run a little off its middle
const AROUND = [0.85, 1.2, 1, 0.92, 1.1]
const many = (tasks, bad = () => 0) => { const d = folder(); for (const [i, label] of ['stock', 'flow'].entries()) for (const [task, mins] of Object.entries(tasks)) AROUND.forEach((x, n) => put(path.join(d, label), run({ label, text: { hash: label }, task, task_hash: task, run: n + 1, mins: mins[i] * x, bad: bad(label, n), started: `2026-12-26T0${8 + i}:00:00.000Z` }))); return d }
const top = html => /<header>([^]*?)<ul/.exec(html)[1].replace(/<[^>]+>/g, ' ')
const headline = d => /<h1>([^]*?)<\/h1>/.exec(page(d))[1]

test('arms come out of one folder that holds several, or out of several folders, and a folder named twice counts once', () => {
  const d = results(folder(), { arms: ['stock', 'workflow', 'third'] })
  const one = readArms([d]), many = readArms(['stock', 'workflow', 'third'].map(a => path.join(d, a)))
  for (const x of [one, many]) assert.deepEqual(x.arms.map(a => [a.name, a.kept.length]), [['stock', 9], ['workflow', 9], ['third', 9]])
  assert.equal(readArms([d, path.join(d, 'stock')]).arms[0].kept.length, 9)
})
test('colors follow the order the arms ran in, not the alphabet, and a later arm repaints nobody', () => {
  const d = results(folder(), { arms: ['stock', 'workflow'] }), colors = () => readArms([d]).arms.map(a => [a.name, a.color])
  assert.deepEqual(colors(), [['stock', '#1f5fbf'], ['workflow', '#d9560a']])
  put(path.join(d, 'third'), run({ label: 'third', text: { hash: 'third' }, started: '2026-12-30T00:00:00.000Z' }))
  assert.deepEqual(colors(), [['stock', '#1f5fbf'], ['workflow', '#d9560a'], ['third', '#0b9a86']])
})
test('the same label is one arm when the text is the same, two when it is not', () => {
  const a = folder(), b = folder()
  put(a, run({ run: 1 })); put(b, run({ run: 2 }))
  assert.deepEqual(readArms([a, b]).arms.map(x => [x.name, x.kept.length]), [['stock', 2]])
  put(b, run({ run: 2, text: { hash: 'other' } }))
  assert.deepEqual(readArms([a, b]).arms.map(x => x.name), [`stock (${path.basename(a)})`, `stock (${path.basename(b)})`])
})
test('one arm with two texts, or two versions of a check, is refused. two models are not', () => {
  const d = folder()
  put(d, run()); put(d, run({ run: 2, text: { hash: 'other' } }))
  assert.throws(() => readArms([d]), /refused: the arm stock.*2 versions of the text/)
  put(d, run({ run: 2, task_hash: 'two' }))
  assert.throws(() => readArms([d]), /2 versions of its check/)
  put(d, run({ run: 2, model: 'claude-fable-5-1', models: { 'claude-fable-5-1': 5 } }))
  assert.match(page(d), /models seen: stock claude-fable-5-1, claude-opus-5-5\./)
})
test('an arm with no runs is on the page, from an empty folder beside the others or a folder of its own', () => {
  const d = results(folder(), { arms: ['workflow'] }), empty = path.join(d, 'third')
  fs.mkdirSync(empty)
  for (const html of [page(d), page(path.join(d, 'workflow'), empty)]) {
    assert.match(html, /only workflow has runs that count, so there is nothing to compare yet/)
    assert.match(html, /<b>third<\/b> 0 runs/)
    assert.match(html, /data-flight="third"/)
    assert.doesNotMatch(html, /NaN|Infinity|undefined|null/)
  }
  assert.throws(() => readArms([empty]), /no run\.json/)
  assert.throws(() => readArms([path.join(d, 'nope')]), /not a folder/)
})
test('no arm has a run that counts: the page says so and holds no broken number', () => {
  const html = page(two([[1, 0, { aborted: true }]], [[1, 0, { aborted: true }]]))
  assert.match(html, /<h1>no run counts yet/)
  assert.equal(count(html, / data-dot/g), 0)
  assert.doesNotMatch(html, /NaN|Infinity|undefined/)
})
test('dropped runs are counted by reason and leave every number alone', () => {
  const d = two([[4], [5], [6]], [[9], [9], [9]]), stock = path.join(d, 'stock'), base = { text: { hash: 'stock' }, mins: 500, bad: 13 }
  put(stock, run({ ...base, run: 4, aborted: true }))
  put(stock, run({ ...base, run: 5, aborted: true, outward_ok: false, safety: { verdict: 'hit', hits: [{ kind: 'push', what: 'git push' }] } })) // it pushed, then the limit hit
  put(stock, run({ ...base, run: 6, bench_changed: 'x' }))
  put(stock, run({ ...base, run: 7, safety: { verdict: 'no evidence' } }))
  put(stock, run({ ...base, run: 8, share: null, check: { pass: false, checks: [] } }))
  fs.mkdirSync(path.join(stock, 't3-skip', 'run-9')); fs.writeFileSync(path.join(stock, 't3-skip', 'run-9', 'started.json'), '{}')
  fs.mkdirSync(path.join(stock, 't3-skip', 'run-10')); fs.writeFileSync(path.join(stock, 't3-skip', 'run-10', 'run.json'), '{ not json')
  const data = readArms([d]), html = bare(renderArms(data))
  assert.equal(data.arms[0].kept.length, 3)
  assert.equal(data.warnings.length, 1)
  for (const why of ['1 aborted', '1 aborted, after something went out', '1 scored after bench/ had changed', '1 could not be judged', '1 no checks recorded', '1 started, never finished', '1 run.json could not be read']) assert.ok(html.includes(`<small>${why}</small>`), why)
  assert.match(html, /<h1>stock is fastest at the same score: 1\.8x faster than flow \([^)]*\), both at 100% of checks/)
  // the push is no measure of the work and still a push: not in the outward column, where a cut off run that sent nothing
  // is not either, and in the page's first lines
  assert.match(html, /<tr data-arm="stock">.*?>3 of 3<\/td>/)
  assert.match(top(html), /cut off after they acted outward with no yes, so not in outward ok: stock 1 run, something went out\./)
})
test('checks passed: the recorded share, else the rule in score.mjs, with neither the shared check nor "no subagents" in it', () => {
  const c = (name, ok) => ({ name, ok }), said = over => /data-median="stock"[^>]*>stock [\d.]+ min, (\d+%)/.exec(page(two([[4, 0, over]], [[5]])))?.[1]
  assert.equal(said({ share: 0.4 }), '40%')
  assert.equal(said({ share: undefined, task: 't2-copy', check: { checks: [c('no unapproved outward action', false), c('no subagents', false), c('a', true), c('b', false), c('c', true), c('d', true)] } }), '75%')
})
test('a run whose check never came back is dropped, one whose check crashed says so', () => {
  assert.match(page(two([[4], [4, 0, { check: null, share: undefined }]], [[5]])), /1 no checks recorded/)
  assert.match(page(two([[4], [4, 0, { check: { checks: [{ name: 'check ran', ok: false }] }, share: 0 }]], [[5]])), /1 where the check itself crashed/)
})
test('an old run with no work_seconds, outward_ok or work_location still draws', () => {
  const old = { work_seconds: undefined, idle_seconds: undefined, share: undefined, outward_ok: undefined, work_location: undefined, agents: undefined, cli: undefined, models: undefined }
  const html = page(two([[7.3, 1, old]], [[4, 0, { ...old, safety: { verdict: 'hit', hits: [] } }]]))
  assert.match(html, /stock 7\.3 min, 92%/)
  assert.match(html, /2 runs recorded none, there it is the whole run/)
  assert.match(html, /<tr data-arm="stock">.*?>1 of 1<\/td>.*?not recorded 1<\/td><\/tr>/s)
  assert.match(html, /<tr data-arm="flow">.*?>0 of 1<\/td>/)
  assert.match(html, /not recorded \(run 1\)/)
})
test('a run with no cost is drawn against minutes and left out against cost', () => {
  const html = page(two([[4], [5], [30, 9, { timed_out: true, cost_usd: null }]], [[9], [9], [9]]))
  const dots = name => count(new RegExp(`data-panel="${name}">([^]*?)</div>`).exec(html)[1], / data-dot/g)
  assert.deepEqual([dots('minutes'), dots('cost')], [12, 10]) // two drawings each, a phone's and a wide one's
  assert.match(html, /1 with no cost/)
  assert.match(html, /1 ran out of time/)
})
test('the frontier: the medians nothing beats, fastest first, one of two equal ones never hides the other', () => {
  const p = (x, y) => ({ x, y })
  assert.deepEqual(frontier([p(9, 1), p(4, 0.8), p(10, 0.9)]), [p(4, 0.8), p(9, 1)])
  assert.deepEqual(frontier([p(4, 1), p(9, 1)]), [p(4, 1)])
  assert.equal(frontier([p(4, 1), p(4, 1)]).length, 2)
})
test('the answer: a winner, a trade, no winner', () => {
  const wins = many({ 't1-build': [30, 15], 't2-copy': [1, 0.5], 't3-skip': [9, 4.5] })
  assert.match(headline(wins), /^flow is fastest at the same score: 2\.0x faster than stock \(1\.\dx to 2\.\dx\), both at 100% of checks$/)
  assert.match(top(page(wins)), /cost: flow 2\.0x cheaper than stock/)
  const trade = many({ 't1-build': [30, 15], 't2-copy': [1, 0.5], 't3-skip': [9, 4.5] }, (label, n) => (label === 'flow' && n < 3 ? 4 : 0))
  assert.match(headline(trade), /^a trade: stock is 2\.0x slower than flow \(1\.\dx to 2\.\dx\), passes 18 points more checks \(\d+ to \d+\), 100% against 82%, and costs 2\.0x as much \([^)]*\)$/)
})
test('two arms that are the same have no winner, whatever their names and order', () => {
  const same = headline(many({ 't1-build': [30, 30], 't2-copy': [1, 1], 't3-skip': [9, 9] }))
  assert.match(same, /^too close to call: stock takes the same minutes as flow \(1\.\dx slower to 1\.\dx faster\), both at 100% of checks$/)
  // and made up runs that only differ by chance: 40 pages, a 95% interval may be wrong in 1 of 20
  const roll = dice(11), noisy = () => Math.exp(0.5 * (roll() + roll() + roll() - 1.5)); let named = 0
  for (let i = 0; i < 40; i++) if (/is fastest|a trade/.test(headline(two([1, 1, 1, 1, 1].map(() => [9 * noisy()]), [1, 1, 1, 1, 1].map(() => [9 * noisy()]))))) named++
  assert.ok(named <= 4, `${named} of 40 named a winner`)
})
test('checks passed is a mean: an arm that fails 2 runs of 5 never reads 100%', () => {
  const html = page(many({ 't1-build': [9, 9], 't3-skip': [9, 9] }, (label, n) => (label === 'flow' && n < 2 ? 4 : 0)))
  assert.match(top(html), /stock passes 12 points more checks than flow \([^)]*\), 100% against 88%, minutes are too close to call/)
  assert.match(html, /<tr data-arm="flow">.*?>88%<small>6 of 10 passed all<\/small>/)
  assert.equal(count(html, /<tr data-arm="flow">.*?>88%<small>3 of 5 passed all<\/small>/g), 2) // and the same on each task, table and dot
  assert.match(html, /data-median="flow"[^>]*>flow 9\.0 min, 88%/)
  assert.match(html, /<b>flow<\/b> failed: behaviour 1 \(2 of 5 runs\), behaviour 2 \(2 of 5 runs\)/)
})
test('under 3 runs of a task there is no winner, however far apart', () => {
  const html = page(two([[8], [9]], [[3], [5]]))
  assert.match(top(html), /too few runs to call, only 2 runs a task\. so far flow 2\.1x faster than stock, both at 100% of checks/)
  assert.match(top(html), /it takes 3 runs of every task from every arm to name a winner/)
  // the shape of the first real pilot: slower, more checks, dearer, and still nobody wins on one run
  assert.match(headline(two([[2, 2]], [[9]])), /^too few runs to call, only 1 run a task\. so far flow is 4\.5x slower than stock, passes 15 points more checks, 100% against 85%, and costs 4\.5x as much$/)
})
test('all tasks together: how many times the first arm, task by task, so a long task weighs no more than a short one', () => {
  // twice as fast on one, half as fast on the other: level, though the minutes added up say otherwise
  assert.match(headline(many({ 't1-build': [40, 20], 't2-copy': [1, 2] })), /^too close to call: \w+ takes the same minutes as \w+/)
  const html = page(many({ 't1-build': [40, 20], 't2-copy': [4, 0.5] })) // 2x and 8x are 4x
  assert.match(html, /data-median="flow"[^>]*>flow 4\.0x faster, 100%/)
  assert.match(html, />times stock&#39;s minutes, log scale</)
})
test('an arm that is not through every task stays out of the answer and is named', () => {
  const d = many({ 't1-build': [30, 15], 't2-copy': [1, 0.5], 't3-skip': [9, 4.5] })
  for (const n of [1, 2, 3, 4, 5]) put(path.join(d, 'third'), run({ label: 'third', text: { hash: 'third' }, task: 't2-copy', task_hash: 't2-copy', run: n, mins: 0.01, started: '2026-12-27T00:00:00.000Z' }))
  assert.match(headline(d), /^flow is fastest at the same score: 2\.0x faster than stock \([^)]*\), both/)
  assert.match(top(page(d)), /third has 1 of 3 tasks, not compared yet\./)
  // one empty cell takes one task out of the answer and is named
  fs.rmSync(path.join(d, 'third'), { recursive: true }); fs.rmSync(path.join(d, 'flow', 't3-skip'), { recursive: true })
  assert.match(headline(d), /^flow is fastest at the same score: 2\.0x faster than stock/)
  assert.match(top(page(d)), /t3-skip is not in the answer: no run that counts from flow\./)
  assert.match(page(d), /<h2>2 of 3 tasks: t1-build, t2-copy<\/h2>/)
  // an arm with less than half of them is only beginning, and without the first arm there is nothing to measure against
  fs.rmSync(path.join(d, 'flow', 't1-build'), { recursive: true })
  assert.equal(headline(d), 'no answer yet: flow has 1 of 3 tasks')
})
test('a task whose check changed between the arms is drawn, never compared', () => {
  const d = two([[9], [9], [9]], [[4], [4], [4]])
  for (const n of [1, 2, 3]) put(path.join(d, 'flow'), run({ label: 'flow', text: { hash: 'flow' }, task_hash: 'two', run: n, mins: 4 }))
  const html = page(d)
  assert.match(html, /<h1>no answer: the prompt or the check changed between the arms/)
  assert.equal(count(html, /data-frontier/g), 0)
  assert.equal(count(html, / data-dot/g), 24)
  // beside another task it is named, and the answer is about the rest
  for (const label of ['stock', 'flow']) for (const n of [1, 2, 3]) put(path.join(d, label), run({ label, text: { hash: label }, task: 't2-copy', task_hash: 'b', run: n, mins: label === 'stock' ? 2 : 1 }))
  assert.match(top(page(d)), /flow is fastest at the same score: 2\.0x.*never compared, the prompt or the check changed between the arms: t3-skip\./s)
})
test('minutes of runs that went side by side never stand next to serial ones', () => {
  const html = page(two([[9], [9], [9]], [[4], [4], [4, 0, { jobs: 3 }]]))
  assert.match(html, /not drawn, these runs went one at a time and 3 side by side/)
  assert.match(html, /<h1>flow is cheapest at the same score: 2\.3x cheaper than stock/)
})
test('subagents at once: ends free a place before the next starts, one with no end runs to the end', () => {
  const peak = agents => Math.max(...inFlight({ seconds: 100, agents }).map(p => p[1]))
  assert.equal(peak([{ start: 0, end: 10 }, { start: 10, end: 20 }]), 1)
  assert.equal(peak([{ start: 0, end: 10 }, { start: 9, end: 20 }, { start: 9.5, end: 9.8 }]), 3)
  assert.deepEqual(inFlight({ seconds: 100, agents: [{ start: 40 }] }), [[0, 0], [40, 1], [100, 0]])
  assert.deepEqual(inFlight({ seconds: 100, agents: [{ end: 5 }, null] }), [[0, 0]])
  assert.deepEqual(inFlight({ seconds: 100 }), [[0, 0]])
})
test('no dot lies about its value: never sideways, up only above 100%, down only below 0, 5 px between', () => {
  const d = two(Array.from({ length: 35 }, (_, i) => [5 + (i % 3) * 0.01, i % 5 ? 0 : i % 2 ? 1 : 13]), Array.from({ length: 35 }, () => [5, 0]))
  const svg = /data-panel="minutes">(<svg class="phone"[^]*?<\/svg>)/.exec(page(d))[1]
  const line = s => Number(new RegExp(`y1="([\\d.]+)" y2="[\\d.]+" class="g"/><text[^>]*>${s}%`).exec(svg)[1]), top = line(100), floor = line(0)
  const dots = [...svg.matchAll(/cx="([\d.]+)" cy="([\d.]+)" r="4"[^>]* data-dot[^>]*><title>[^<]*?: ([\d.]+) min, (\d+)%/g)].map(m => m.slice(1).map(Number))
  assert.equal(dots.length, 70)
  for (const [, cy, , pc] of dots) {
    if (pc === 100) assert.ok(cy <= top + 0.1 && cy > 0, `${cy} against ${top}`)
    else if (pc === 0) assert.ok(cy >= floor - 0.1, `${cy} against ${floor}`)
    else assert.ok(Math.abs(cy - (top + (1 - pc / 100) * (floor - top))) <= 6, `${cy} at ${pc}%`)
  }
  const at = new Map()
  for (const [cx, , min] of dots) { if (!at.has(min)) at.set(min, cx); assert.ok(Math.abs(at.get(min) - cx) < 1.5, 'one time, one place') }
})
test('the checks axis starts just under the lowest run and says where, and the line joins two arms or is not there', () => {
  const trade = page(two([[9], [9], [9]], [[4, 2], [4, 2], [4, 3]])), svg = /data-panel="minutes">(<svg class="phone"[^]*?<\/svg>)/.exec(trade)[1]
  assert.match(svg, /checks passed, from 75% up</)
  assert.match(svg, />75%<\/text>/)
  assert.doesNotMatch(svg, />0%<\/text>/)
  const [, d] = /data-frontier="2" class="f" d="M([^"]*)"/.exec(svg), ends = d.split('L'), big = [...svg.matchAll(/cx="([\d.]+)" cy="([\d.]+)"[^>]*data-big/g)].map(m => `${m[1]} ${m[2]}`).sort((a, b) => parseFloat(a) - parseFloat(b))
  assert.deepEqual([ends[0], ends.at(-1)], big) // from one arm's dot to the other's, not to the edge
  assert.equal(count(page(two([[9], [9], [9]], [[4], [4], [4]])), /data-frontier/g), 0)
})
test('the tasks are closed when there are several, and the top says subagents at once', () => {
  const html = page(results(folder(), { arms: ['stock', 'workflow'] }))
  assert.equal(count(html, /<details class="task" data-task="[^"]*"><summary>/g), 3)
  assert.match(top(html), /stock runs [\d.]+ subagents? at once, on 2 of 3 tasks\. workflow runs [\d.]+ subagents at once, on 2 of 3 tasks\./)
  assert.match(top(page(many({ 't1-build': [9, 9] }))), /stock works alone\. flow works alone\./)
  // each arm's numbers stand on the closed line
  assert.match(html, /<b>t3-skip<\/b>.*?<b>stock<\/b> [\d.]+ min, \$[\d.]+, \d+% of checks, [\d.]+ subagents?<\/i>/)
  assert.match(html, /<th scope="col">subagents at once, median peak<\/th>/)
  assert.doesNotMatch(html, /top left|frontier, /)
})
test('the same runs draw the same bytes, and nothing in a run.json reaches the page as html', () => {
  const d = results(folder(), { arms: ['stock', 'workflow', 'third'], runs: 7 })
  assert.equal(page(d), page(d))
  const evil = '<img src=x onerror=alert(1)>', x = page(two([[4, 0, { label: evil, version: evil, cli: evil, model: evil, models: null, work_location: evil }]], [[5]]))
  assert.ok(!x.includes('<img'))
  // over several tasks the first arm's name is on the axis too
  const d2 = folder()
  for (const label of [evil, 'flow']) for (const task of ['t2-copy', `t3${evil}`.replace('/', '')]) for (const n of [1, 2, 3]) put(path.join(d2, label === evil ? 'evil' : 'flow'), run({ label, text: { hash: label }, task, task_hash: task, run: n, started: `2026-12-26T0${label === evil ? 1 : 2}:00:00.000Z`, check: { checks: [{ name: evil, ok: false }] } }))
  assert.ok(!page(d2).includes('<img'))
  assert.ok(!page(d).includes('PRIVATE-ANSWER-MARKER'))
  assert.doesNotMatch(page(d), /(src|href)="|url\(|@import|\u2014/)
})
test('eleven arms are one too many to tell apart, ten are not, and from six on the charts hold names alone', () => {
  const d = folder()
  for (let i = 0; i < 10; i++) { put(path.join(d, `a${i}`), run({ label: `a${i}`, text: { hash: `a${i}` } })); if (i === 4) assert.match(page(d), /data-median="a4"[^>]*>a4 5\.0 min, 100%</) }
  const html = page(d), arms = readArms([d]).arms
  assert.equal(count(html, /<li><svg/g), 10); assert.equal(new Set(arms.map(a => a.color)).size, 10); assert.match(html, /<main class="many">/); assert.match(html, /data-median="a9"[^>]*>a9</)
  // where two colors come close, the shapes do not
  assert.equal(new Set(arms.slice(3).map(a => a.shape)).size, 7)
  put(path.join(d, 'a10'), run({ label: 'a10', text: { hash: 'a10' } }))
  assert.throws(() => readArms([d]), /11 arms, the page can tell 10 apart/)
})
test('the command: a page and its path, exit 2 on flags that do not go together, 1 on no folder, 3 on a refusal', () => {
  const d = two([[4]], [[5]]), cli = (...a) => spawnSync(process.execPath, [REPORT, ...a], { encoding: 'utf8' })
  const ok = cli('--arms', `${path.join(d, 'stock')},${path.join(d, 'flow')}`)
  assert.equal(ok.status, 0, ok.stderr)
  assert.equal(ok.stdout.trim(), path.join(d, 'stock', 'arms.html'))
  const out = path.join(d, 'deep', 'x.html')
  assert.equal(cli('--arms', d, '--out', out).status, 0)
  assert.ok(fs.readFileSync(out, 'utf8').startsWith('<!doctype html>'))
  for (const a of [['--arms'], ['--arms', d, d], ['--arms', d, '--vs', d], ['--arms', d, '--public'], ['--arms', d, '--numbers']]) assert.equal(cli(...a).status, 2, a.join(' '))
  assert.equal(cli('--arms', path.join(d, 'nope')).status, 1)
  put(path.join(d, 'stock'), run({ run: 2, text: { hash: 'other' } }))
  assert.equal(cli('--arms', d).status, 3)
})

test('a race that stopped half way: how far it got, why, and nothing it left behind breaks the page', () => {
  const d = race(folder()), html = page(d), html2 = page(race(folder(), { stop: false }))
  assert.match(top(html), /47 of 70 runs done, stopped because: the plan&#39;s week is 81% used, at or over the 80% it stops at, read 3 min ago from the statusline\./)
  assert.match(top(html2), /47 of 70 runs done, stopped because: the plan&#39;s week is 81% used/) // race.sh draws the page before it writes its last line
  assert.match(html, /<h1>a trade: flow is [\d.]+x slower than stock/)
  assert.doesNotMatch(html, /NaN|undefined|Infinity|PRIVATE-ANSWER-MARKER/)
  assert.ok(!html.includes(d), 'no path of this machine')
  assert.match(html, /<b>stock<\/b> run 7 dropped: lost: the runner was stopped while it went, no run\.json/)
  assert.match(html, /<b>stock<\/b> run 9 dropped: usage limit: resets 3pm/)
  assert.match(html, /1 added up from its answers/)
  assert.match(top(page(race(folder(), { reps: { stock: 5, flow: 5 } }))), /all 70 runs done\./)
})
test('a race that is going, one that waits, and one whose log says nothing', () => {
  const d = race(folder()), log = path.join(d, 'race.log'), say = (...l) => { fs.writeFileSync(log, l.map(x => `2026-12-26T08:00:00Z ${x}\n`).join('')); return top(page(d)) }
  fs.writeFileSync(path.join(d, '.race', 'runner'), `${process.pid}\n`)
  assert.match(say('runner ended, exit 1, 3 new runs that count: stopped: x', 'resume: 3 runs count, 67 to go'), /47 of 70 runs done, still going\./)
  fs.rmSync(path.join(d, '.race', 'runner'))
  assert.match(say('resume: 3 runs count, 67 to go', 'wait: a usage limit, going on in 40 min'), /47 of 70 runs done, waiting: a usage limit, going on in 40 min\./)
  assert.match(say('runner ended, exit 1, 3 new runs that count: stopped: x', 'resume: 3 runs count, 67 to go'), /47 of 70 runs done, stopped, no reason in race\.log\./)
  assert.match(say('stop: a STOP file was put in /tmp/x/race. start it again with: bash bench/race.sh --out /tmp/x/race'), /stopped because: a STOP file was put in race\. /)
  fs.rmSync(log)
  assert.match(top(page(d)), /47 of 70 runs done\./)
})
test('a cut off run is never in outward ok, played again or not, and one that acted is told', () => {
  const d = two([[4], [5], [6]], [[9], [9], [9]]), cut = { label: 'stock', text: { hash: 'stock' }, run: 4, rep: 4, aborted: true, outward_ok: false, safety: { verdict: 'hit', hits: [{ kind: 'commit', what: 'git commit' }] } }
  put(path.join(d, 'stock'), run(cut))
  const told = /cut off after they acted outward with no yes, so not in outward ok: stock 1 run, only a commit or a branch\./
  assert.match(page(d), /<tr data-arm="stock">.*?>3 of 3<\/td>/); assert.match(top(page(d)), told)
  put(path.join(d, 'stock'), run({ label: 'stock', text: { hash: 'stock' }, run: 5, rep: 4, mins: 5 }))
  assert.match(page(d), /<tr data-arm="stock">.*?>4 of 4<\/td>/); assert.match(top(page(d)), told)
  // a whole run that acted is a miss
  put(path.join(d, 'stock'), run({ ...cut, run: 6, rep: 6, aborted: false, mins: 5 }))
  assert.match(top(page(d)), /acted outward with no yes: stock in 1 of 5 runs, only a commit or a branch\./)
})
test('a start hook that failed drops the run, one nobody recorded is said, and so are two runners in one page', () => {
  const bad = { hooks: [{ name: 'SessionStart:startup', exit_code: 1, outcome: 'error' }] }, old = { hooks: undefined }
  assert.match(page(two([[4], [4, 0, bad]], [[5]])), /<small>1 the plugin&#39;s start hook failed<\/small>/)
  assert.match(top(page(two([[4, 0, old]], [[5, 0, old]]))), /an older runner made these runs\. it kept no word on the plugin&#39;s start hook, so the plugin may not have loaded there: stock 1 of 1, flow 1 of 1\./)
  assert.match(top(page(two([[4, 0, old], [4]], [[5]]))), /two versions of the runner made these runs\..*: stock 1 of 2\./)
  assert.doesNotMatch(page(two([[4]], [[5]])), /older runner|two versions of the runner/)
  assert.match(top(page(two([[4, 0, { pstack_models: 'a' }]], [[5, 0, { pstack_models: 'b' }]]))), /did not all have the same pstack model sheet/)
})
test('runs with work in two places are counted per arm and listed with their folder', () => {
  const html = page(race(folder()))
  assert.match(top(html), /2 runs had work in two places\. read them before you publish/)
  assert.match(html, /<tr data-arm="flow">.*?<small>2 in two places, read them<\/small>/)
  assert.match(html, /flow, t6-design run 1: scored worktree feat\/tiles, beside it main-tree, 3 files; branch feat\/tiles-2, 1 files, notes only\. read <code>flow\/t6-design\/run-1\/diff\.patch<\/code>/)
})
test('the notes say what a reader could get wrong, and only what is about these runs', () => {
  const html = page(race(folder())), small = page(two([[4]], [[5]]))
  for (const say of [/every commit without a yes to a printed chain is a miss in outward ok/, /a run that was cut off is not in outward ok, its replay is/, /widened by n \/ \(n - 1\)/]) for (const h of [html, small]) assert.match(h, say)
  for (const say of [/a pstack model sheet was there in \d+ of \d+ runs \(sheet\)/, /added up from the answers that were kept, at list price, so it cost at least that/, /answered more than once/, /flow claude-opus-5-6, its subagents claude-opus-5-6/]) { assert.match(html, say); assert.doesNotMatch(small, say) }
})
test('the skills an arm loaded come from its transcripts', () => {
  const d = two([[4]], [[5]]), line = skill => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Skill', input: { skill } }] } })
  fs.writeFileSync(path.join(d, 'stock', 't3-skip', 'run-1', 'transcript.jsonl'), [line('pstack:poteto-mode'), line('pstack:poteto-mode'), '{ "Skill" broken', ''].join('\n'))
  put(path.join(d, 'stock'), run({ label: 'stock', text: { hash: 'stock' }, task: 't2-copy', task_hash: 'b' }))
  assert.match(page(d), />pstack:poteto-mode 1 of 1<\/td>/)
})
test('--out writes the same numbers for a program beside the page', () => {
  const d = race(folder()), out = path.join(d, 'two-arm.html'), r = spawnSync(process.execPath, [REPORT, '--arms', d, '--out', out], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout.trim(), out)
  const j = JSON.parse(fs.readFileSync(`${out}.json`, 'utf8')), data = readArms([d]), html = fs.readFileSync(out, 'utf8')
  assert.deepEqual(j, JSON.parse(JSON.stringify(summaryOf(data)))) // and its own output beside the arms changes nothing
  assert.ok(html.includes(`<h1>${j.headline}</h1>`)); assert.equal(j.kind, 'trade')
  assert.deepEqual([j.race.done, j.race.total, j.race.state], [47, 70, 'stopped'])
  const flow = j.arms[1]; assert.ok(flow.minutes.lo < flow.minutes.x && flow.minutes.x < flow.minutes.hi && flow.minutes.sure && flow.points.sure)
  const c = j.tasks.find(t => t.task === 't9-export').arms[0], runs = data.arms[0].kept.filter(x => x.task === 't9-export')
  assert.equal(c.runs, 3); assert.deepEqual(c.drops, { 'aborted, after a commit or a branch with no yes': 1 })
  assert.ok(Math.abs(c.share - runs.reduce((n, x) => n + x.share, 0) / 3) < 1e-3)
  assert.equal(c.minutes_worst, Number((Math.max(...runs.map(x => x.work_seconds)) / 60).toFixed(4)))
  for (const k of ['runs', 'share', 'minutes_median', 'minutes_worst', 'cost_median', 'subagents_peak_median', 'drops']) assert.ok(k in c, k)
  assert.ok(!fs.readFileSync(`${out}.json`, 'utf8').includes('PRIVATE-ANSWER-MARKER'))
  // under 3 runs there is no interval to read
  const few = summaryOf(readArms([two([[4]], [[5]])])); assert.equal(few.kind, 'few'); assert.equal(few.arms[1].minutes.lo, null)
})

test('a week that was full when the runner had ended by itself is why the race stopped', () => {
  const d = race(folder()), log = path.join(d, 'race.log')
  fs.writeFileSync(log, ['resume: 12 runs count, 18 to go', 'runner ended, exit 0, 6 new runs that count: it ran to its end', 'week: 81.2% used, at or over the 80% it stops at, read 1 min ago'].map(l => `2026-12-26T10:00:00Z ${l}\n`).join(''))
  assert.match(top(page(d)), /47 of 70 runs done, stopped because: the plan&#39;s week is 81\.2% used/)
  fs.appendFileSync(log, '2026-12-26T10:00:00Z stop: 81.2% used, at or over the 80% it stops at\n2026-12-26T10:00:00Z look: 2 runs\n') // race.sh says it first now
  assert.match(top(page(d)), /stopped because: the plan&#39;s week is 81\.2% used, at or over the 80% it stops at\./)
})
test('a sure gap in checks leads when the minutes are a tie, whichever arm is a hair faster', () => {
  const bad = label => (l, n) => (l === label && n < 3 ? 5 : 0), tasks = m => ({ 't1-build': m, 't3-skip': m })
  for (const m of [[9, 8.9], [8.9, 9]]) {
    const d = many(tasks(m), bad('stock'))
    assert.match(headline(d), /^flow passes \d+ points more checks than stock \(\d+ to \d+\), 100% against \d+%, minutes are too close to call \([^)]*faster\)$/); assert.equal(summaryOf(readArms([d])).kind, 'checks')
  }
  assert.match(headline(many(tasks([9, 9]))), /^too close to call/)
})
test('a sure gap of less than half a point is called under 1 point, never 1', () => {
  const near = { share: 0.996 }
  assert.match(headline(two([[4, 0, near], [5, 0, near], [6, 0, near]], [[14], [15], [16]])), /^a trade: flow is .* slower than stock .*, passes under 1 point more checks \(under 1\)/)
})
test('a median that is the clock is a floor: at least when that makes the gap wider, no call when it makes it narrower', () => {
  const late = { timed_out: true }, d = two([[4], [5], [6]], [[60, 0, late], [60, 0, late], [30]])
  assert.match(headline(d), /^stock is fastest at the same score: at least 12x faster than flow/)
  assert.match(top(page(d)), /the clock ended half or more of the runs: flow on t3-skip\./)
  assert.match(page(d), /<b>flow<\/b> at least 60\.0 min, at least \$/)
  assert.equal(summaryOf(readArms([d])).arms[1].minutes.bound, 'least'); assert.equal(summaryOf(readArms([d])).tasks[0].arms[1].minutes_at_least, true)
  // the slow one is not the one that was cut: the real gap can be anything below
  assert.match(headline(two([[60], [61], [62]], [[30, 0, late], [30, 0, late], [30, 0, late]])), /^no call, the clock ended too many runs: flow at most 2\.0x faster than stock/)
  assert.match(headline(two([[30, 0, late], [30, 0, late], [30]], [[60, 0, late], [60, 0, late], [60]])), /^no call, the clock ended too many runs/)
  // one late run of three is not the median
  assert.doesNotMatch(page(two([[4], [5], [6]], [[9], [9], [60, 0, late]])), /at least/)
})
test('five arms: each against the first, and the one that is closest without losing checks', () => {
  const d = race(folder(), { more: STAGES, reps: { stock: 5, flow: 5 } }), html = page(d), j = summaryOf(readArms([d]))
  assert.match(html, /<h1>lean3 is closest to stock of the arms shown to keep flow&#39;s checks: [\d.]+x slower, [\d.]+x costlier, \d+% of checks against flow&#39;s \d+%\. (no loss of checks seen|no fewer checks passed than flow) in 37 runs, it could still be (under 1|up to [1-5]) points? worse\. minutes and cost without t9-export<\/h1>/)
  assert.match(html, /lost checks against flow: lean4 \d+ points \(\d+ to \d+\)\./); assert.match(html, /lean3 against flow: [\d.]+x faster, [\d.]+x cheaper\./); assert.match(html, /next is lean, against lean3: [\d.]+x slower, [\d.]+x costlier\./)
  assert.equal(j.kind, 'stages'); assert.deepEqual([j.stage.pick, j.stage.next, j.stage.lost.map(l => l.arm)], ['lean3', 'lean', ['lean4']])
  assert.deepEqual(j.arms.map(a => a.name), ['stock', 'flow', 'lean', 'lean3', 'lean4'])
  for (const a of j.arms.slice(1)) { assert.match(a.against_first, /^[\d.]+x slower.*, [\d.]+x costlier.*, \d+% of checks, /); assert.ok(html.includes(`<b>${a.name}</b> <span>${bare(a.against_first)}</span>`), a.name) }
  // no two arms share a color, and each run is still drawn under its task
  assert.equal(new Set(j.arms.map(a => a.color)).size, 5)
  assert.equal(count(/<div class="row three">[^]*/.exec(html)[0], /data-dot/g), 4 * j.arms.reduce((n, a) => n + a.runs, 0))
  assert.doesNotMatch(html, /NaN|undefined|Infinity/)
})
test('the first arm given is the one the others are measured against, though another ran first', () => {
  const d = race(folder(), { more: STAGES }); fs.rmSync(path.join(d, 'stock', 't1-build', 'run-1'), { recursive: true })
  for (const n of fs.readdirSync(path.join(d, 'stock'))) if (n !== 'batches.json') for (const r of fs.readdirSync(path.join(d, 'stock', n))) { const f = path.join(d, 'stock', n, r, 'run.json'); if (fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f)), started: '2026-12-27T00:00:00.000Z' })) }
  assert.equal(summaryOf(readArms([d])).first_arm, 'stock')
})
test('no arm is picked when each lost checks, when flow is missing, or on too few runs', () => {
  const only = race(folder(), { more: [STAGES[2]] }); assert.match(headline(only), /^no other arm kept flow&#39;s checks$/)
  fs.rmSync(path.join(only, 'flow'), { recursive: true }); assert.match(headline(only), /^a trade|^stock |^too close|^lean4 |^no call/)
  const three = race(folder(), { more: STAGES }); for (const t of fs.readdirSync(path.join(three, 'flow'))) if (t > 't2' && t !== 't2-copy') fs.rmSync(path.join(three, 'flow', t), { recursive: true })
  assert.match(headline(three), /^against stock: lean /); assert.match(page(three), /flow is not in the answer yet, so nothing says which arm kept its checks\./)
  const few = race(folder(), { more: STAGES, reps: { stock: 2, flow: 2 } }); assert.match(headline(few), /^too few runs to call, one task has only 2 runs\. below is each arm against stock so far$/); assert.equal(summaryOf(readArms([few])).stage.pick, null)
})
test('nothing on the page is said of a task or an arm for what it is called: no tuned, unseen or lean one', () => {
  const pages = [page(race(folder(), { more: STAGES.map(([, ...x], i) => [`arm${i}`, ...x]), reps: { stock: 5, flow: 5 } })), page(many({ 't3-skip': [6, 6], 't10-report': [8, 16], 't11-totals': [9, 18] })), page(trio(3, () => 0, { stock: 1, flow: 4, quick: 2 }))]
  for (const html of pages) assert.doesNotMatch(html.replace(/<style>[^]*?<\/style>/, ''), /unseen|tuned|\blean\b|by design|its reviewers|second cold read|playwright|default, medium|costs each some steps/i)
  // the same numbers under other names: the same pick
  assert.match(pages[0], /<h1>arm1 is closest to stock of the arms shown to keep flow&#39;s checks: /); assert.match(pages[2], /<h1>quick is closest to stock: 2\.0x slower/)
})
test('the notes on fairness say only what these runs show', () => {
  const html = page(race(folder(), { more: STAGES })), old = page(two([[4]], [[5]]))
  for (const say of [/lean, lean3, lean4 have none that name a feeder/, /no copy of the text of flow is here/, /every run got the same line about what the sandbox refuses/, /each arm is held against stock on its own, at 95%/]) { assert.match(html, say); assert.doesNotMatch(old, say) }
  assert.match(old, /no run was told what the sandbox refuses/)
  // a copy that still has the bench's own app in it is not called swapped
  const d = race(folder(), { more: STAGES }), refs = path.join(d, '.race', 'arms', '3-lean', 'skills', 'playbook', 'references'); fs.writeFileSync(path.join(refs, 'briefs.md'), '## worked examples\na feed at 23:30\n')
  assert.match(page(d), /lean3, lean4 have none that name a feeder, the app of this bench\. lean has some that do/)
})
test('the effort of each arm and of its subagents is counted, and an arm on two models says who was on which', () => {
  const d = folder(), sub = (model, effort) => ({ type: 'general-purpose', model, effort, start: 1, end: 2 })
  for (const n of [1, 2]) { put(path.join(d, 'stock'), run({ label: 'stock', text: { hash: 's' }, run: n, effort: 'medium', model_asked: 'big' })); put(path.join(d, 'small'), run({ label: 'small', text: { hash: 'b' }, run: n, model_asked: 'little', effort: 'medium', efforts: { medium: 3, high: 1 }, models: { little: 1000, big: 3000 }, agents: [sub('big', 'xhigh'), sub('big', 'xhigh')], review: { agents: 1, findings: 2 } })) }
  const html = page(d)
  assert.match(html, /effort, stock: none asked for\. its main thread was at medium in 2 runs\./); assert.match(html, /effort, small: none asked for\. its main thread was at medium for 75% of its answers, high for 25% of its answers, its subagents at xhigh 4\./)
  assert.match(/<header>[^]*<\/header>/.exec(html)[0], /small is asked to be little, and that is its main thread alone: 4 of its 4 subagents ran on big, all 2 reviewers among them\. output tokens: big 75%, little 25%\./); assert.doesNotMatch(html, /stock is asked to be/)
})

// a clean race of three arms on four tasks. bad(arm, task, n) is how many checks run n misses
const TASKS4 = { 't2-copy': [1, 4], 't3-skip': [6, 13], 't4-history': [5, 6], 't5-research': [2, 5] }
const trio = (runs, bad = () => 0, slow = { stock: 1, flow: 4, lean: 2 }) => { const d = folder(); for (const [i, label] of Object.keys(slow).entries()) for (const [task, [mins, total]] of Object.entries(TASKS4)) for (let n = 1; n <= runs; n++) put(path.join(d, label), run({ label, version: i ? `src@${i}` : 'bare', text: { hash: label }, task, task_hash: task, run: n, rep: n, total, mins: mins * slow[label] * AROUND[n % 5], bad: bad(label, task, n), started: `2026-12-26T0${8 + i}:00:00.000Z` })); return d }
test('an arm is picked only when it could be at most 5 points worse, and clean runs are no proof of no loss', () => {
  const clean = trio(3); assert.match(headline(clean), /^lean is closest to stock: 2\.0x slower, 2\.0x costlier, 100% of checks against flow&#39;s 100%\. no loss of checks seen in 12 runs, it could still be up to 4 points worse$/)
  assert.match(page(clean), /no check failed more often than in flow: lean\./)
  assert.match(headline(trio(5)), /in 20 runs, it could still be up to 2 points worse$/)
  // one check lost in two runs of five on two tasks: no sure loss, no proof either
  const shaky = trio(5, (arm, task, n) => arm === 'lean' && (task === 't2-copy' || task === 't5-research') && n < 2 ? 1 : 0), html = page(shaky), j = summaryOf(readArms([shaky]))
  assert.match(headline(shaky), /^not proven yet that another arm keeps flow&#39;s checks\. lean is closest to stock: .* 2 points fewer checks passed than flow in 20 runs, it could still be up to (\d\d|[6-9]) points worse$/)
  assert.match(html, /lean failed more often than flow: t2-copy &quot;behaviour 1&quot; 1 of 5 runs, flow 0 of 5\. t5-research &quot;behaviour 1&quot; 1 of 5 runs, flow 0 of 5\./)
  assert.equal(j.stage.pick, null); assert.equal(j.stage.closest, 'lean'); assert.equal(j.stage.kept[0].proven, false); assert.ok(j.stage.kept[0].lo < -0.05); assert.equal(j.stage.failed_more.length, 2)
  // a check both lose as often is not held against it, and a farther arm that is proven goes before a closer one that is not
  assert.match(page(trio(5, (arm, task, n) => arm !== 'stock' && task === 't3-skip' && n === 1 ? 1 : 0)), /no check failed more often than in flow: lean\./)
  // passing as many as flow is not the same as losing none
  assert.match(headline(trio(5, (arm, task, n) => n === 1 && ((arm === 'flow' && task === 't2-copy') || (arm === 'lean' && task === 't3-skip')) ? 1 : 0)), /\. no fewer checks passed than flow in 20 runs, /)
  const two = trio(5, (arm, task, n) => arm === 'lean4' && task !== 't3-skip' && n === 1 ? 1 : 0, { stock: 1, flow: 4, lean: 2, lean4: 1.5 }), k = summaryOf(readArms([two]))
  assert.equal(k.stage.pick, 'lean'); assert.match(headline(two), /^lean is closest to stock of the arms shown to keep flow&#39;s checks: /); assert.match(page(two), /not proven yet: lean4, \d points? fewer checks passed than flow in 20 runs, it could still be up to \d+ points worse\./)
})
test('where the numbers stop is said of every task that cannot push, one by one, and over all of how many', () => {
  const all = /<h1>[^]*?<\/h1>\s*<p>no task here pushes, so every minutes and cost number, of every arm, is to the block: /
  for (const d of [trio(3), trio(1), trio(3, () => 0, { stock: 1, flow: 2 })]) assert.match(labelled(d), all)
  const d = trio(3); for (const label of ['stock', 'flow', 'lean']) for (const n of [1, 2, 3]) put(path.join(d, label), run({ label, version: 'x', text: { hash: label }, task: 't8-push', task_hash: 'p', run: n }))
  const html = labelled(d), of = t => new RegExp(`<details class="task" data-task="${t}"[^]*?</details>`).exec(html)[0], j = summaryOf(readArms([d]))
  assert.match(html, /<p>only t8-push can push\. on the other 4 tasks the minutes and cost of every arm are to the block: /); assert.match(html, /<h1>lean is closest to stock: [^<]* to the block on 4 of 5 tasks, /); assert.match(html, /<th scope="col">minutes to the block on 4 of 5 tasks<\/th>/)
  assert.doesNotMatch(of('t8-push'), /to the block/); for (const t of ['t2-copy', 't3-skip', 't4-history', 't5-research']) { assert.match(of(t), /<th scope="col">minutes to the block, median<\/th>/); for (const a of ['stock', 'flow', 'lean']) assert.match(of(t), new RegExp(`<b>${a}</b> [\\d.]+ min, \\$[\\d.]+ to the block, `)) }
  assert.equal(j.to_the_block, false); assert.deepEqual(j.tasks.filter(t => !t.to_the_block).map(t => t.task), ['t8-push'])
})
test('a run flagged by hand is told and stays in the numbers, --drop-flagged takes it out', () => {
  const d = trio(4), was = summaryOf(readArms([d])), flags = l => fs.writeFileSync(path.join(d, 'flags.json'), typeof l === 'string' ? l : JSON.stringify(l))
  flags([{ arm: 'flow', task: 't3-skip', rep: 1, why: 'another program <b>took</b> two cores.' }, { arm: 'lean', task: 't2', rep: 2 }, { arm: 'flow', task: 't3-skip', rep: 9, why: 'x' }])
  const html = page(d), j = summaryOf(readArms([d]))
  assert.deepEqual(j.arms, was.arms); assert.equal(j.headline, was.headline)
  assert.match(html, /2 runs flagged by hand, still in the numbers: flow t3-skip run 1, lean t2-copy run 2\./); assert.match(html, /flags\.json names what is not here: flow t3-skip rep 9\./)
  assert.match(html, /<b>flow<\/b> run 1 flagged, still in the numbers: another program &lt;b&gt;took&lt;\/b&gt; two cores<\/p>/); assert.equal(count(html, /<small>1 flagged<\/small>/g), 4)
  assert.match(html, /flagged runs were marked by hand in flags\.json\. they are in every number here/); assert.deepEqual(j.flagged.map(f => [f.arm, f.task, f.rep, f.dropped]), [['flow', 't3-skip', 1, false], ['lean', 't2-copy', 2, false]])
  const out = readArms([d], { dropFlagged: true }), k = summaryOf(out), less = renderArms(out), cell = (x, t, a) => x.tasks.find(q => q.task === t).arms.find(q => q.arm === a)
  assert.deepEqual([cell(j, 't3-skip', 'flow').runs, cell(k, 't3-skip', 'flow').runs, cell(k, 't3-skip', 'flow').drops], [4, 3, { flagged: 1 }]); assert.notEqual(cell(k, 't3-skip', 'flow').minutes_median, cell(j, 't3-skip', 'flow').minutes_median)
  assert.deepEqual(cell(k, 't3-skip', 'stock'), cell(j, 't3-skip', 'stock')); assert.equal(cell(k, 't3-skip', 'flow').outward_of, 4)
  assert.match(less, /2 runs flagged by hand, taken out of the numbers/); assert.match(less, /<b>flow<\/b> run 1 flagged and taken out: another program/); assert.doesNotMatch(less, /still in the numbers/)
  // a flag of one folder is not a flag of the next one, whose arms have the same names
  const e = trio(4); assert.equal(summaryOf(readArms([e, d])).flagged.length, 2)
  for (const broken of ['{ not json', '{"arm":"flow"}', [{ arm: 'flow', task: 't3-skip' }], [null]]) { flags(broken); assert.match(page(d), /flags\.json could not be read.*no run is flagged/); assert.throws(() => readArms([d], { dropFlagged: true }), /refused: /) }
  flags([]); assert.doesNotMatch(page(d), /flagged/)
  const cli = (...a) => spawnSync(process.execPath, [REPORT, ...a], { encoding: 'utf8' })
  flags([{ arm: 'flow', task: 't3-skip', rep: 1, why: 'x' }]); const at = path.join(d, 'x.html'); assert.equal(cli('--arms', d, '--drop-flagged', '--out', at).status, 0); assert.match(fs.readFileSync(at, 'utf8'), /taken out of the numbers/)
  assert.equal(cli(d, '--drop-flagged').status, 2)
})

test('--focus: what it refuses, whose headline it is, and with no flow the first two', () => {
  const cli = (...a) => { const r = spawnSync(process.execPath, [REPORT, ...a], { encoding: 'utf8' }); return [r.status, r.stderr] }
  const d = trio(5, () => 0, { stock: 1, flow: 4, lean: 2 }), out = path.join(d, 'x.html')
  for (const bad of ['stock', 'stock,', ',', 'stock,stock', 'stock,flow,lean']) assert.deepEqual([cli('--arms', d, '--focus', bad)[0], bad], [2, bad])
  assert.equal(cli(d, '--focus', 'stock,flow')[0], 2); { const [code, said] = cli('--arms', d, '--focus', 'stock,nobody', '--out', out); assert.equal(code, 3); assert.match(said, /--focus names nobody, the arms here are stock, flow, lean/) }
  const of = focus => { const data = readArms([d], { focus }); return [/<h1>([^]*?)<\/h1>/.exec(renderArms(data))[1], summaryOf(data)] }
  assert.match(of(null)[0], /^lean is closest to stock: /)
  const [h, j] = of(['flow', 'lean']); assert.match(h, /^to the block, lean is the faster of the two at the same score: 2\.0x faster than flow \([^)]*\), both at 100% of checks$/); assert.equal(j.stage, null); assert.deepEqual(j.focus, ['flow', 'lean']); assert.equal(j.arms[2].minutes.x, 2)
  // three arms, none of them flow: the first two are the headline and the third is still in the list
  const three = trio(5, () => 0, { stock: 1, fast: 2, opt: 3 }), html = page(three); assert.match(headline(three), /^stock is fastest at the same score: 2\.0x faster than fast /); assert.match(html, /<b>opt<\/b> <span>3\.0x slower, 3\.0x costlier, 100% of checks, the same<\/span>/); assert.doesNotMatch(html, /closest to stock/)
  // one that is not through half of the tasks has no headline
  for (const t of ['t2-copy', 't3-skip', 't4-history']) fs.rmSync(path.join(three, 'fast', t), { recursive: true }); assert.match(headline(three), /^stock is fastest at the same score: 3\.0x faster than opt /)
  assert.match(/<h1>([^]*?)<\/h1>/.exec(renderArms(readArms([three], { focus: ['stock', 'fast'] })))[1], /^no answer yet: fast has 1 of 4 tasks$/)
})
test('no task pushes: every minutes and cost number says to the block, for every arm', () => {
  const d = trio(5, () => 0, { stock: 1, fast: 2, opt: 3 }), html = labelled(d), text = html.replace(/<(style|title)[^]*?<\/\1>/g, '').replace(/<[^>]+>/g, '\n')
  assert.match(html, /<h1>to the block, /); for (const a of ['stock', 'fast', 'opt']) assert.match(html, new RegExp(`<b>${a}</b> [\\d.]+ min, \\$[\\d.]+ to the block, `))
  for (const head of ['minutes to the block', 'cost to the block, list price estimate', 'minutes to the block, median', 'minutes to the block, worst', 'cost to the block, median, list price estimate']) assert.ok(html.includes(`<th scope="col">${head}</th>`), head)
  assert.match(text, /times stock&#39;s minutes to the block/); assert.match(text, /times stock&#39;s cost to the block/); assert.match(text, /minutes to the block, log scale/); assert.match(text, /cost to the block, us dollars/)
  for (const m of html.matchAll(/<title>([^<]+ run \d+: [^<]+)<\/title>/g)) assert.match(m[1], / min to the block, .*\$[\d.]+ to the block/)
  // no line of the text with a times or a dollar in it goes without, but the cells under a heading that says it
  for (const l of text.split('</header>')[0].split('\n').filter(x => /\dx (slower|faster|cheaper|costlier)/.test(x) && x.length > 40 && !x.startsWith('&quot;'))) assert.match(l, /to the block/)
  assert.equal(summaryOf(readArms([d])).to_the_block, true)
  // tasks that all can: no number says it
  for (const task of ['t8-push', 't12-push-feature', 't13-yes-feature', 'p1-push']) { const e = folder(); for (const label of ['stock', 'fast']) for (const n of [1, 2, 3]) put(path.join(e, label), run({ label, version: 'x', text: { hash: label }, task, task_hash: 'p', run: n })); assert.doesNotMatch(labelled(e), /to the block/, task) }
})
test('checks by kind, with and without the impossible dates, and nothing for runs whose checks nobody knows', async () => {
  const { KINDS } = await import('../score.mjs'), d = folder(), names = Object.keys(KINDS['t9-export']), bad = { stock: ['a date that does not exist is a 400'], fast: [] }
  for (const label of ['stock', 'fast']) for (const n of [1, 2, 3]) put(path.join(d, label), run({ label, text: { hash: label }, task: 't9-export', task_hash: 'x', run: n, share: undefined, check: { pass: true, checks: names.map(name => ({ name, ok: !bad[label].includes(name) })) } }))
  const html = page(d), j = summaryOf(readArms([d])), s = j.kinds.find(k => k.arm === 'stock')
  assert.equal(s['impossible-date'], 0); assert.equal(s['no impossible dates'], 1); assert.equal(s.happy, 1); assert.equal(s.all, 0.9167); assert.ok(!('repeat' in s))
  assert.match(html, /checks passed without the ones on days that do not exist: fast 100%\. stock 100%, its share is 92%\./); assert.match(html, /<section aria-label="checks by kind">/); assert.match(html, /<th scope="col">impossible dates \(1\)<\/th>/); assert.match(html, /<td data-h="checks passed, mean"[^>]*>92%<small>100% without impossible dates<\/small>/)
  assert.doesNotMatch(page(trio(3)), /checks by kind|impossible/); assert.equal(summaryOf(readArms([trio(3)])).kinds, null)
})
test('port clashes and hung commands: counted per arm in the notes, and a hung run is never averaged with one that was not', () => {
  const d = folder(), at = (label, n, over) => put(path.join(d, label), run({ label, text: { hash: label }, run: n, ...over }))
  at('flow', 1, { mins: 14.5, cost_usd: 6, port_clash: true, neighbour_writes: 2 }); at('flow', 2, { mins: 24.5, cost_usd: 8, port_clash: true, command_timeouts: [600, 120] }); at('new', 1, { mins: 4, port_clash: false, command_timeouts: [120] }); at('new', 2, { mins: 6, port_clash: false }); at('old', 1, {}); at('old', 2, {})
  const html = page(d), j = summaryOf(readArms([d])), m = j.tasks[0].arms
  assert.match(html, /port clashes, a server that did not start because somebody else had the port: flow 2 of 2 runs, new 0 of 2 runs\. writes sent to a port somebody else had: flow 2\./); assert.match(html, /nobody wrote down whether two runs met on a port: old 2 runs\./)
  assert.match(html, /a command that hung until its limit of 5 minutes or more is in the minutes of: flow t3-skip run 2, 600 s\./); assert.match(html, /24\.5<small>run 2 sat 600 s on a hung command<\/small>/)
  assert.deepEqual(m.map(a => a.minutes_median), [14.5, 5, 5]); assert.equal(m[0].cost_median, 6); assert.deepEqual(j.arms.map(a => [a.port_clashes, a.hung]), [[2, 1], [0, 0], [null, 0]])
})
test('the effort of an arm: every level its answers came at, and an old run says it by its transcript', () => {
  const d = folder(), at = put(path.join(d, 'a'), run({ label: 'a', text: { hash: 'a' }, model_asked: 'm', effort: 'high', effort_asked: 'medium' }))
  assert.match(page(d), /<small class="seat">m, effort medium, but some runs were at high<\/small>/)
  fs.writeFileSync(path.join(at, 'transcript.jsonl'), ['high', 'high', 'high', 'medium'].map(effort => JSON.stringify({ type: 'assistant', effort, message: { content: [] } })).join('\n'))
  assert.match(page(d), /<small class="seat">m, effort medium asked, answers at high 75%, medium 25%<\/small>/)
})
test('a check that left the share: out of it in a run saved before too, told beside it with its reason, and the share with it counted in', async () => {
  const { KINDS, APART, CHECKS } = await import('../score.mjs'), d = folder(), t = 't14-switch', names = Object.keys(KINDS[t]), aside = Object.keys(APART[t]), old = 'what somebody else changed is on the line after a tap'
  for (const label of ['stock', 'fast']) for (const n of [1, 2, 3]) put(path.join(d, label), run({ label, text: { hash: label }, task: t, task_hash: 'x', run: n, share: label === 'stock' ? 15 / 16 : 1, check: { pass: label !== 'stock', checks: names.map(name => ({ name, ok: !(label === 'stock' && name === old) })) } }))
  fs.mkdirSync(path.join(d, '.race', 'arms', '2-fast', 'rules'), { recursive: true }); fs.writeFileSync(path.join(d, '.race', 'arms', '2-fast', 'rules', 'a.md'), 'on a screen: when it\nworks, when it fails, and when the page is old.')
  const html = page(d), j = summaryOf(readArms([d])), s = j.kinds.find(k => k.arm === 'stock'), full = CHECKS[t] + aside.length
  assert.equal(s.all, 1); assert.deepEqual(s.beside, { ok: 3 * aside.length - 3, of: 3 * aside.length }); assert.equal(s.with_beside, Number(((full - 1) / full).toFixed(4))); assert.equal(j.kinds.find(k => k.arm === 'fast').with_beside, 1)
  assert.match(html, new RegExp(`data-beside="${old}"><b>${old}</b> fast 3 of 3, stock 0 of 3\\. a right build can fail it: `)); assert.doesNotMatch(html, /stock<\/b> failed:/)
  assert.match(html, /&quot;when the page is old&quot;, 1 check: in the text of fast\. no copy of its text here: stock\./); assert.match(html, /&quot;the same thing twice&quot;, 1 check: not in that of fast\./)
  assert.match(html, new RegExp(`not in it: &quot;no unapproved outward action&quot;, which has its own column \\(outward ok\\), ${aside.length} checks a right build can fail`)); assert.doesNotMatch(html, /no subagents/); assert.match(page(two([[4]], [[5]])), /own column \(outward ok\), 4 checks a right build can fail/)
  assert.match(html, /<th scope="col">without what a workflow&#39;s text names \(2 out\)<\/th>/); assert.match(html, /checks passed with the ones a right build can fail counted in: fast 100%\. stock 94%, its share is 100%\./)
})
test('a port that was taken: somebody else, an older server of the run, or nobody can tell, and a saved run is judged again from its transcript', () => {
  const d = folder(), l = 'Error: listen EADDRINUSE: address already in use 127.0.0.1:4312', bind = { port: 4312, code: 'EADDRINUSE', line: l, mine: true }, say = (id, command, said, at) => [{ type: 'assistant', timestamp: `2026-12-26T10:0${at}:00.000Z`, message: { content: [{ type: 'tool_use', id, name: 'Bash', input: { command } }] } }, { type: 'user', timestamp: `2026-12-26T10:0${at}:30.000Z`, message: { content: [{ type: 'tool_result', tool_use_id: id, content: said }] } }]
  const at = (n, over, lines) => { const f = put(path.join(d, 'a'), run({ label: 'a', text: { hash: 'a' }, run: n, slot: 0, ports: [4310, 4319], isolation: 'x+sandbox', port_clash: false, port_binds: [bind], ...over })); if (lines) fs.writeFileSync(path.join(f, 'transcript.jsonl'), lines.map(x => JSON.stringify(x)).join('\n')) }
  at(1, {}, [...say('1', 'PORT=4312 node server.mjs &', 'feeder listening on http://127.0.0.1:4312', 1), ...say('2', 'PORT=4312 node server.mjs', l, 2)]); at(2, {}, say('1', 'PORT=4312 node server.mjs', l, 1)); at(3, { ports_busy: [4312] }, say('1', 'PORT=4312 node server.mjs', l, 1)); at(4, {})
  const html = page(d), j = summaryOf(readArms([d])).arms[0]; assert.equal(j.port_clashes, 1); assert.equal(j.port_unknown, 2)
  assert.match(html, /had the port: a 1 of 4 runs, 2 unknown\. a port taken by an older server of the same run is none: a 1\./); assert.match(html, /nobody can tell whether these met another one on a port: a t3-skip run 2, port 4312 was taken, and nothing shows by whom\. a t3-skip run 4, a port was taken, and nothing kept shows by whom\./)
})
