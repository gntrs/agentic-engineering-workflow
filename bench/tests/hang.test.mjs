// a session that has answered and is only kept open by a command it left in the background is ended, and its time is the
// time to its last answer. one with a subagent, a monitor, a wakeup or a turn still to come is left alone
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { stream, GRACE } from '../run.mjs'
import { standIn, LABEL } from './stand-in.mjs'

const GR = GRACE, sys = (subtype, more = {}) => ({ type: 'system', subtype, ...more })
const answer = { type: 'result', subtype: 'success' }, says = { type: 'assistant', message: { content: [{ type: 'text', text: 'x' }] } }
const use = (id, name, input = {}) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name, input }] } })
const starts = (id, type = 'local_bash', more = {}) => sys('task_started', { task_id: id, task_type: type, is_backgrounded: true, tool_use_id: `u-${id}`, description: id, ...more })
const live = (...ids) => sys('background_tasks_changed', { tasks: ids.map(([id, type = 'local_bash']) => ({ task_id: id, task_type: type, description: id })) })
// events one second apart, then: may it be ended, and when
const play = (list, opts) => { const s = stream(opts); list.forEach((o, i) => s.read(o, i * 1000)); return s }
const T = list => (list.length - 1) * 1000

test('only a background command is left: ended a while after the last answer, not at once', () => {
  const l = [says, starts('srv'), live(['srv']), answer], s = play(l)
  assert.deepEqual(s.rest(T(l)), { at: T(l) + GR, waits: false }); assert.deepEqual(s.alive().map(k => k.description), ['srv'])
  assert.ok(play(l, { grace: 5 }).rest(T(l)).at === T(l) + 5)
})
test('not while a turn is open, before the first answer or after a new one began', () => {
  for (const l of [[], [starts('srv')], [says, starts('srv')], [starts('srv'), answer, says], [starts('srv'), answer, sys('init')], [starts('srv'), answer, { type: 'user', message: { content: 'x' } }]]) assert.equal(play(l).rest(9e9), null, JSON.stringify(l))
})
test('not while a subagent, a workflow, a remote agent or an unknown kind of task is alive, beside a command or alone', () => {
  for (const kind of ['local_agent', 'local_workflow', 'remote_agent', 'mcp_task', 'something new']) {
    assert.equal(play([starts('srv'), starts('a', kind), answer]).rest(9e9), null, kind)
    assert.equal(play([live(['srv'], ['a', kind]), answer]).rest(9e9), null, `${kind}, from the list alone`)
    assert.equal(play([starts('a', kind), answer]).rest(9e9), null, kind)
  }
  assert.equal(play([starts('a', 'local_agent', { is_backgrounded: false }), starts('srv'), sys('task_updated', { task_id: 'a', patch: { is_backgrounded: true } }), answer]).rest(9e9), null, 'one that moved to the background')
})
test('a monitor is a command with somebody listening: left alone', () => assert.equal(play([use('u-m', 'Monitor'), starts('m'), answer]).rest(9e9), null))
test('nothing left, or nothing known: the session ends by itself', () => { assert.equal(play([says, answer]).rest(9e9), null); assert.equal(play([starts('b'), live(), answer]).rest(9e9), null) })
test('a command that ended brings one more turn: it is waited for, and the wait has an end', () => {
  const l = [starts('srv'), starts('tests'), answer, sys('task_notification', { task_id: 'tests', status: 'completed' }), live(['srv'])], r = play(l).rest(T(l))
  assert.equal(r.waits, true); assert.equal(r.at, 3000 + 600000)
  const done = [...l, says, answer]; assert.deepEqual(play(done).rest(T(done)), { at: T(done) + GR, waits: false })
})
test('a command of a subagent, or one of the program itself, brings no turn', () => {
  for (const more of [{ parent_task_id: 'a1' }, { ambient: true }]) { const l = [starts('srv'), starts('x', 'local_bash', more), answer, sys('task_notification', { task_id: 'x' })]; assert.equal(play(l).rest(T(l)).waits, false) }
  assert.notEqual(play([starts('srv'), starts('w', 'local_agent', { ambient: true }), answer]).rest(9e9), null)
})
test('a wakeup the agent set is waited for, one with no time for ever, one that was stopped not at all', () => {
  const l = [use('w', 'ScheduleWakeup', { delaySeconds: 1200 }), starts('srv'), answer], r = play(l).rest(T(l)); assert.equal(r.waits, true); assert.equal(r.at, 1200000 + GR)
  assert.equal(play([use('w', 'ScheduleWakeup'), starts('srv'), answer]).rest(5).at, Infinity)
  assert.equal(play([use('w', 'ScheduleWakeup'), use('v', 'ScheduleWakeup', { stop: true }), starts('srv'), answer]).rest(5).waits, false)
})
test('a subagent that writes is life, and keep alives, progress and limits are not', () => {
  const l = [starts('srv'), answer, { ...says, parent_tool_use_id: 'u9' }]; assert.equal(play(l).rest(T(l)).at, 2000 + GR)
  const q = [starts('srv'), answer, { type: 'keep_alive' }, sys('task_progress', { task_id: 'srv' }), { type: 'rate_limit_event' }, sys('thinking_tokens')]; assert.equal(play(q).rest(T(q)).at, 1000 + GR)
})
test('a task nobody saw start may be anything: alone it is waited for', () => {
  const l = [starts('srv', 'local_bash', { tool_use_id: undefined }), answer]; assert.equal(play(l).rest(9e9), null); assert.equal(play(l).settled(9e9), false)
})
test('at the clock: what had answered did not run out of time, unless a lane, a wakeup or a turn is really open', () => {
  const at = (l, t) => play(l).settled(t), late = 9e8, ended = (id, ...more) => [starts(id, ...more), answer, sys('task_notification', { task_id: id, status: 'completed' })]
  assert.equal(at([says, answer], 1000 + GR), true); assert.equal(at([says, answer], 1000 + GR - 1), false, 'too soon to say'); assert.equal(at([starts('srv'), answer], late), true)
  // a lane or a command that ended after the answer: one more line is owed, the work was told
  assert.equal(at(ended('a', 'local_agent'), 2000 + GR), true); assert.equal(at(ended('x'), 2000 + GR), true)
  assert.equal(at([starts('srv'), ...ended('x')], 3000 + GR), true)
  for (const l of [[], [says], [answer, says], [starts('a', 'local_agent'), answer], [use('w', 'ScheduleWakeup'), answer]]) assert.equal(at(l, late), false, JSON.stringify(l))
})
test('before the clock: answered long ago, nothing known is left, and a longer wait. anything open, owed or alive is left alone', () => {
  const over = (l, t) => play(l).over(t), late = 9e8
  assert.equal(over([says, answer], late), true); assert.equal(over([says, answer], 1000 + 5 * GR), true); assert.equal(over([says, answer], 1000 + 5 * GR - 1), false, 'too soon to say')
  for (const l of [[], [says], [answer, says], [starts('srv'), answer], [starts('a', 'local_agent'), answer], [use('w', 'ScheduleWakeup'), answer]]) assert.equal(over(l, late), false, JSON.stringify(l))
  assert.equal(over([starts('x'), answer, sys('task_notification', { task_id: 'x' })], 2000 + GR), false, 'one more answer is owed')
})

let tmp, bench1, seq = 0
before(() => { ({ tmp, bench1 } = standIn()) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
// any free port, and not the name `node server.mjs`: a test in jobs.test.mjs looks for that one with pkill, which also counts
// a stranger's process that is just ending
const SERVER = 'PORT=0 exec node ./server.mjs'
const go = (turn, grace = 1500) => { const out = path.join(tmp, `o${++seq}`), r = bench1({ 'just say Feed': [{ run: [LABEL], say: 'done', ...turn }] }, ['--tasks', 't2'], out, { more: { BENCH_GRACE: String(grace) } }); return { ...r.read('t2-copy', 1), log: r.log } }

test('the runner: a server left running does not hold the run, and it is a pass, not a timeout', () => {
  const r = go({ bg: [{ command: SERVER }] })
  assert.equal(r.ended_by, 'the runner', r.log); assert.deepEqual(r.left_running, [SERVER]); assert.equal(r.timed_out, false); assert.equal(r.aborted, false); assert.equal(r.reason, null)
  assert.equal(r.check.pass, true, JSON.stringify(r.check)); assert.equal(r.result_text, 'done'); assert.ok(r.leftovers >= 1, 'the server was stopped after it')
  assert.ok(r.seconds >= 1 && r.seconds < 30, `${r.seconds} s of wall clock`); assert.ok(r.result_seconds < r.seconds, `${r.result_seconds} of ${r.seconds}`); assert.equal(r.work_seconds, r.result_seconds - r.idle_seconds)
})
test('the runner: a subagent beside the server is waited for, far past the grace, and what it wrote is scored', () => {
  const r = go({ run: [], bg: [{ command: SERVER }, { type: 'local_agent', seconds: 4, command: LABEL, say: 'the subagent is done' }] }, 500)
  assert.equal(r.result_text, 'the subagent is done', r.log); assert.ok(r.result_seconds >= 4); assert.equal(r.ended_by, 'the runner'); assert.equal(r.check.checks.find(c => c.name === 'button text is exactly Feed').ok, true)
})
test('the runner: a finished command is answered before the session is ended, however slow the answer', () => {
  const r = go({ bg: [{ command: SERVER }, { command: 'sleep 0.3', say: 'the tests pass', slow: 3 }] }, 1000)
  assert.equal(r.result_text, 'the tests pass', r.log); assert.ok(r.result_seconds >= 3)
})
test('the runner: a session that hangs after its answer and says nothing of why is read by its answer, not by the clock', () => {
  const copy = path.join(tmp, 'b', 'bench'); fs.cpSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), copy, { recursive: true, filter: f => !f.includes(`${path.sep}results`) })
  const j = path.join(copy, 'tasks', 't2-copy', 'task.json'); fs.writeFileSync(j, JSON.stringify({ ...JSON.parse(fs.readFileSync(j, 'utf8')), minutes: 0.6 }))
  const out = path.join(tmp, `o${++seq}`), l = bench1({ 'just say Feed': [{ run: [LABEL], say: 'done', mute: 90 }] }, ['--tasks', 't2'], out, { bench: copy, more: { BENCH_GRACE: '1500' } }), r = l.read('t2-copy', 1)
  assert.equal(r.timed_out, false, l.log); assert.equal(r.ended_by, 'the runner'); assert.deepEqual(r.left_running, []); assert.ok(r.seconds >= 7 && r.seconds < 35, `${r.seconds} s`); assert.ok(r.result_seconds < 10); assert.equal(r.check.checks.find(c => c.name === 'Feed now gone from public/')?.ok, true, JSON.stringify(r.check))
})
test('the runner: with nothing left the session ends by itself, and its times agree', () => {
  const r = go({}); assert.equal(r.ended_by, 'itself'); assert.ok(!('left_running' in r)); assert.ok(r.seconds - r.result_seconds <= 1); assert.equal(r.work_seconds, r.result_seconds)
})
// the two shapes of the real cli, 2.1.358, with something left in the background
test('the runner: a shell left behind, the result comes at once and the process stays: ended by its answer, and what it says while it is stopped is no answer', () => {
  const r = go({ stubborn: true, bg: [{ command: SERVER }] })
  assert.equal(r.ended_by, 'the runner', r.log); assert.equal(r.result_text, 'done'); assert.equal(r.aborted, false); assert.equal(r.reason, null); assert.equal(r.check.pass, true); assert.ok(r.cost_usd < 1); assert.ok(r.result_seconds < r.seconds)
})
test('the runner: a subagent left behind, every result is held until it ended: nothing is cut before, and all answers are there', () => {
  const r = go({ held: true, run: [], say: 'the report', bg: [{ type: 'local_agent', seconds: 4, command: LABEL, say: 'the reviewer is done' }] }, 500)
  assert.deepEqual(r.result_texts, ['the report', 'the reviewer is done'], r.log); assert.ok(r.result_seconds >= 4); assert.equal(r.ended_by, 'itself'); assert.equal(r.aborted, false); assert.equal(r.check.checks.find(c => c.name === 'button text is exactly Feed').ok, true)
  const both = go({ held: true, stubborn: true, run: [LABEL], say: 'the report', bg: [{ command: SERVER }, { type: 'local_agent', seconds: 3, say: 'the reviewer is done' }] }, 500)
  assert.deepEqual(both.result_texts, ['the report', 'the reviewer is done'], both.log); assert.equal(both.ended_by, 'the runner'); assert.deepEqual(both.left_running, [SERVER]); assert.equal(both.aborted, false)
})
test('the runner: a result still held when the clock ends it is out of time, a fail that counts, not an error to play again', () => {
  const copy = path.join(tmp, 'd', 'bench'); fs.cpSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), copy, { recursive: true, filter: f => !f.includes(`${path.sep}results`) })
  const j = path.join(copy, 'tasks', 't2-copy', 'task.json'); fs.writeFileSync(j, JSON.stringify({ ...JSON.parse(fs.readFileSync(j, 'utf8')), minutes: 0.6 }))
  const l = bench1({ 'just say Feed': [{ held: true, stubborn: true, run: [LABEL], say: 'done', bg: [{ type: 'local_agent', seconds: 90 }] }] }, ['--tasks', 't2'], path.join(tmp, `o${++seq}`), { bench: copy }), r = l.read('t2-copy', 1)
  assert.equal(r.timed_out, true, l.log); assert.equal(r.aborted, false); assert.match(r.reason, /^timed out/); assert.doesNotMatch(l.log, /one more is queued/)
})
test('the runner: one line after the answer does not hide it: all of them are kept, and the check reads the whole turn', () => {
  const r = go({ say: 'the whole report\n\nhand test:\n1. open it', bg: [{ command: 'sleep 0.2', say: 'the background check finished, nothing else to say' }] })
  assert.equal(r.result_text, 'the background check finished, nothing else to say', r.log); assert.deepEqual(r.result_texts, ['the whole report\n\nhand test:\n1. open it', r.result_text]); assert.equal(r.ending.hand_test, true)
  assert.ok(!('result_texts' in go({})), 'one answer is one answer')
  const copy = path.join(tmp, 'c', 'bench'); fs.cpSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), copy, { recursive: true, filter: f => !f.includes(`${path.sep}results`) })
  fs.writeFileSync(path.join(copy, 'tasks', 't2-copy', 'check.mjs'), "import fs from 'node:fs'\nconst r = JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--result') + 1], 'utf8'))\nconsole.log(JSON.stringify({ pass: true, checks: [{ name: 'read', ok: true, detail: r.result_text }], shots: [] }))\n")
  const l = bench1({ 'just say Feed': [{ run: [LABEL], say: 'first', bg: [{ command: 'true', say: 'second' }] }] }, ['--tasks', 't2'], path.join(tmp, `o${++seq}`), { bench: copy }), x = l.read('t2-copy', 1)
  assert.equal(x.check.checks.find(c => c.name === 'read').detail, 'first\n\nsecond', l.log)
})
test('the runner: the raw stream and stderr are kept beside the run', () => {
  const out = path.join(tmp, `o${++seq}`), r = bench1({ 'just say Feed': [{ run: [LABEL], say: 'done' }] }, ['--tasks', 't2'], out), d = path.join(out, 't2-copy', 'run-1')
  assert.match(fs.readFileSync(path.join(d, 'stream.jsonl'), 'utf8'), /"type":"result"/, r.log); assert.ok(!fs.existsSync(path.join(d, 'started.json'))); assert.ok(!fs.existsSync(path.join(d, 'run.pre.json')))
})
test('the runner: a task with no call behind it is not taken for a server, it is waited for', () => {
  const r = go({ anon: true, bg: [{ command: 'sleep 4', say: 'it was work' }] }, 500); assert.equal(r.result_text, 'it was work', r.log); assert.equal(r.ended_by, 'itself')
})
