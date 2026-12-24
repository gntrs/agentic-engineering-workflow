// the memory brake, with a machine and a clock that are made up
import { test } from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import { spawn } from 'node:child_process'
import { biggest, brake, percent, sums, used } from '../memory.mjs'

const MIN = 60000
function rig(jobs, { cost = 5 } = {}) {
  const m = { u: 40, c: cost, t: 0, said: [] }
  m.b = brake({ jobs, read: () => m.u, cost: () => m.c, say: x => m.said.push(x), now: () => m.t })
  // u percent used, going runs: may one more start?
  m.at = (u, going) => { m.u = u; return m.b.may(going) }
  // one that does start
  m.go = (u, going) => { const ok = m.at(u, going); if (ok) m.b.started(); return ok }
  return m
}

test('with room: three at once, then one more for each run that has ended, up to the five asked for', () => {
  const m = rig(5); assert.deepEqual([0, 1, 2, 3].map(n => m.go(40, n)), [true, true, true, false], 'three until one has ended')
  m.b.ended(); assert.equal(m.go(40, 3), true); assert.equal(m.go(40, 4), false, 'one step for one ended run')
  m.b.ended(); assert.equal(m.go(40, 4), true); m.b.ended(); assert.equal(m.go(40, 5), false, 'never more than asked')
  const two = rig(2); two.b.ended(); assert.deepEqual([1, 2].map(n => two.at(40, n)), [true, false])
})
test('the first three need room too, by the guess of 5% while nobody knows', () => {
  const m = rig(3, { cost: 0 }); assert.equal(m.at(85, 0), false, '85 and 5 is the bar'); assert.equal(m.at(84.9, 0), true)
  const big = rig(3, { cost: 11 }); assert.equal(big.at(79, 1), false, 'held at 79 with a run at 11'); assert.equal(big.at(78, 1), true)
  const small = rig(3, { cost: 1 }); assert.equal(small.at(85, 1), false, 'one that has only begun shows less than it will take'); small.b.ended(); assert.equal(small.at(85, 1), true, 'one that has ended has shown it')
})
test('a run that has just started is counted at the biggest size, until the reading holds it', () => {
  const m = rig(5, { cost: 11.2 }); assert.deepEqual([0, 1, 2].map(n => m.go(62, n)), [true, true, false], '62 and three of 11.2 is 95.6')
  m.t = MIN; assert.equal(m.go(75, 2), true, 'a minute later the two are in the reading'); assert.equal(m.go(75, 3), false)
  const left = rig(5, { cost: 11.2 }); left.go(62, 0); left.go(62, 1); left.b.ended(); assert.equal(left.at(62, 1), true, 'one that has ended is no longer waited for')
})
test('the biggest run so far is remembered, and asked for every time', () => {
  const m = rig(5, { cost: 20 }); m.b.ended(); m.b.look(); m.c = 1
  assert.equal(m.at(70, 3), false, '70 and 20 is the bar'); assert.equal(m.at(69, 3), true); assert.equal(m.at(75, 3), false); assert.equal(m.at(75, 2), false)
})
test('at 90 nothing starts, and after that not until 85', () => {
  const m = rig(3, { cost: 1 }); m.b.ended(); m.t = MIN; assert.equal(m.at(88.9, 1), true); assert.equal(m.at(90, 1), false); m.t += 7000
  assert.equal(m.at(88, 1), false); assert.equal(m.at(85.1, 1), false); assert.equal(m.at(85, 1), true); assert.equal(m.at(88, 1), true, 'the pause is over')
  assert.deepEqual(m.b.seen.pauses.map(p => [p.used, p.going, p.seconds]), [[90, 1, 7]]); assert.equal(m.b.seen.peak, 90); assert.equal(m.said.length, 2)
})
test('with nothing going there is no other run to wait for: room for one is enough, and a wait is said', () => {
  const m = rig(3, { cost: 2 }); m.b.ended(); assert.equal(m.at(92, 0), false); assert.equal(m.at(87, 0), true)
  const full = rig(3); assert.equal(full.at(87, 0), false); assert.match(full.said[0], /memory at 87%, a run takes up to 5\.0%: no room for one under 90%/); assert.equal(full.b.seen.pauses.length, 1); assert.equal(full.at(80, 0), true); assert.match(full.said[1], /starting again/)
})
test('stuck is five minutes with no room and nothing going, a run or a dip starts the clock again', () => {
  const m = rig(3), on = (u, going, t) => { m.t = t * 1000; m.at(u, going); return m.b.stuck() }
  assert.equal(on(95, 0, 0), false); assert.equal(on(87, 0, 299), false); assert.equal(on(87, 0, 300), true, 'no room counts like the bar')
  assert.equal(on(95, 1, 400), false); assert.equal(on(95, 0, 500), false); assert.equal(on(95, 0, 799), false); assert.equal(on(95, 0, 800), true)
})
test('memory that cannot be read: three at most, said once, and it goes on when it can be read again', () => {
  const m = rig(5); m.b.ended(); assert.deepEqual([2, 3].map(n => m.at(null, n)), [true, false]); assert.equal(m.said.filter(x => /cannot be read/.test(x)).length, 1); assert.equal(m.at(40, 3), true)
})
test('the percent, from what macos and linux print, files kept in memory left out', () => {
  const vm = 'Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free:  10.\nPages active:      999999.\nPages inactive:   900000.\nPages wired down:   131072.\nPages purgeable:   65536.\nAnonymous pages:   327680.\nFile-backed pages:  500000.\nPages stored in compressor:  999999.\nPages occupied by compressor:   131072.\n'
  assert.equal(percent(vm, 16 * 2 ** 30), 50); assert.equal(percent('MemTotal: 1000 kB\nMemFree: 1 kB\nMemAvailable: 250 kB\n', 0), 75)
  for (const bad of ['', 'x', 'Mach (page size of 16384 bytes)\nPages free: 1.\n', 'MemAvailable: 5 kB\n']) assert.equal(percent(bad, 1e9), null)
  if (['darwin', 'linux'].includes(process.platform)) assert.ok(used() > 1 && used() < 120, String(used()))
})
test('what a run takes: its session, what that started, and what only carries its folder', { skip: process.platform === 'win32' }, async () => {
  const kb = os.totalmem() / 1024, ps = [[10, 1, .02, 'claude -p x'], [11, 10, .03, 'bash'], [12, 11, .01, 'node server.mjs'], [13, 1, .04, 'node /t/aa/feeder/x'], [14, 1, .5, 'other']].map(([p, u, s, c]) => `${p} ${u} ${Math.round(s * kb)} ${c}`).join('\n')
  assert.equal(Math.round(biggest([{ dir: '/t/aa', pid: 10 }, { dir: '/t/bb', pid: 14 }], ps)), 50); assert.equal(Math.round(biggest([{ dir: '/t/aa', pid: 10 }], ps)), 10); assert.equal(biggest([], ps), 0)
  const c = spawn(process.execPath, ['-e', 'const b = Buffer.alloc(3e8, 1); console.log(b.length); setInterval(() => b[0], 1e3)'], { stdio: ['ignore', 'pipe', 'ignore'] })
  try { await new Promise(r => c.stdout.once('data', r)); assert.ok(biggest([{ dir: '/none', pid: c.pid }]) > 2.5e8 / os.totalmem() * 100) } finally { c.kill() }
})
test('the line for the report', () => assert.equal(sums({ peak: 90.4, most: 1, run_cost: 6.04, pauses: [{ seconds: 30 }, { seconds: 10 }] }), 'peak 90% used, at most 1 run at once, the biggest run took 6.0%, 2 pauses, 40 s in all'))
