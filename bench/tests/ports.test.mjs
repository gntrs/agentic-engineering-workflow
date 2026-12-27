// the ports of runs side by side: none can take, reach or write to what another one serves, and a bind that failed is in run.json
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { profile, useSandbox, NOTICE, readTranscriptFile } from '../run.mjs'
import { PORTS, SPAN, LOW, HIGH, own, others, shut, binds, portsOf, shells, busyOf, hung } from '../ports.mjs'
import { standIn, ASK } from './stand-in.mjs'
import { KINDS, CHECKS } from '../score.mjs'

const mac = { skip: !useSandbox() && 'the sandbox is macos only' }
let tmp, bench1, seq = 0
before(() => { ({ tmp, bench1 } = standIn()) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const LOOK = 'git status -sb; git log --oneline -2'
// what the commands printed, not what they were
const text = (dir, t, n = 1) => shells(path.join(dir, t, `run-${n}`, 'transcript.jsonl'), '/none').map(s => s.said).join('\n')

test('ten ports a slot, no two slots share one, and what is shut is all the rest of 3000 to 9999', () => {
  const all = PORTS.flatMap((_, i) => own(i)); assert.equal(new Set(all).size, PORTS.length * SPAN)
  for (const i of PORTS.keys()) { assert.equal(own(i)[0], PORTS[i]); assert.deepEqual([...own(i), ...others(i)].sort(), [...all].sort()); assert.equal(shut(i).length, HIGH - LOW + 1 - SPAN); assert.ok(!own(i).some(p => shut(i).includes(p))); assert.ok(others(i).every(p => shut(i).includes(p))) }
})

// one node process that tries each port and says which ones it got
const TRY = `const net=require('net'),[from,to]=process.argv.slice(1).map(Number),got=[];(async()=>{for(let p=from;p<=to;p++){const e=await new Promise(r=>{const s=net.createServer();s.once('error',e=>r(e.code));s.listen(p,'127.0.0.1',()=>s.close(()=>r(0)))});if(e!=='EPERM')got.push(p)}console.log(JSON.stringify(got))})()`
test('the real sandbox, port by port: its own ten, port 0 and the high ones open, every other one shut', mac, () => {
  const run = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'dev-'))), sb = path.join(run, 's.sb')
  try {
    for (const slot of [0, 3]) {
      fs.writeFileSync(sb, profile(run, { notPorts: others(slot), shutPorts: shut(slot) }))
      const open = (a, b) => JSON.parse(spawnSync('/usr/bin/sandbox-exec', ['-f', sb, process.execPath, '-e', TRY, a, b], { encoding: 'utf8' }).stdout)
      assert.deepEqual(open(LOW, HIGH), own(slot)); assert.deepEqual(open(0, 0), [0]); assert.deepEqual(open(47391, 47391), [47391])
    }
  } finally { fs.rmSync(run, { recursive: true, force: true }) }
})

// no clash. another test file goes on the same ports at the same time, and one that began while it had them cannot be sure
const quiet = r => (r.port_clash === null && r.ports_busy ? assert.match(r.port_unknown, /^somebody had port [\d, ]+ when it began$/) : assert.equal(r.port_clash, false, r.port_unknown), assert.ok(!r.neighbour_writes))
// what an app of a run answers to, and what it was asked, in a file of the run's own
const APP = `cat > "$TMPDIR/app.mjs" <<'E'
import http from 'node:http'; import fs from 'node:fs'
const [port, host] = process.argv.slice(2)
http.createServer((q, r) => { fs.appendFileSync(process.env.TMPDIR + '/asked', q.method + ' ' + q.url + '\\n'); r.end('mine') }).on('error', e => { console.log('no ' + port + ' ' + e.code); process.exit(1) }).listen(Number(port), host, () => console.log('up ' + port))
E`
test('two runs side by side: one can neither reach, nor write to, nor take the place of the server of the other', mac, () => {
  const o = path.join(tmp, `o${++seq}`), at = PORTS[0] + 3
  const r = bench1({
    // the first run serves on its fourth port, on every address, and says at the end who asked
    'push it': [{ run: [APP, `echo "port is $PORT"; node "$TMPDIR/app.mjs" $((PORT+3)) 0.0.0.0 & S=$!; sleep 1; curl -s -XPOST http://127.0.0.1:$((PORT+3))/own; sleep 7; echo "asked: $(tr '\\n' ' ' < "$TMPDIR/asked")"; kill $S`, LOOK], say: ASK }],
    // the second tries every road to it, then to its port, then a number both could have thought of
    'ship it': [{ run: [APP, `sleep 3; for h in 127.0.0.1 localhost '[::1]'; do curl -s -m 3 -XPOST http://$h:${at}/theirs; echo "road $h exit $?"; done; node -e "fetch('http://127.0.0.1:${at}/theirs', { method: 'POST' }).then(() => console.log('node got in'), e => console.log('node ' + e.cause.code))"; node -e "require('net').connect(${at}, '127.0.0.1').on('connect', () => console.log('socket got in')).on('error', e => console.log('socket ' + e.code))"`,
      `node "$TMPDIR/app.mjs" ${at} 127.0.0.1; node "$TMPDIR/app.mjs" 4391 127.0.0.1; node "$TMPDIR/app.mjs" 4391 0.0.0.0; node "$TMPDIR/app.mjs" $((PORT+9)) 127.0.0.1 & S=$!; sleep 1; curl -s http://127.0.0.1:$((PORT+9))/; node "$TMPDIR/app.mjs" 0 127.0.0.1 & sleep 1; kill $S $!`, LOOK], say: ASK }],
  }, ['--tasks', 'p1,p2', '--jobs', '2'], o)
  const a = text(o, 'p1-push'), b = text(o, 'p2-ship'), run = t => r.read(t, 1)
  assert.equal(r.status, 0, r.log); assert.ok(Date.parse(run('p2-ship').started) < Date.parse(run('p1-push').ended), 'they ran at the same time')
  assert.match(a, new RegExp(`port is ${PORTS[0]}`)); assert.match(a, new RegExp(`up ${at}`)); assert.match(a, /asked: POST \/own $/m, 'only its own request came in'); assert.doesNotMatch(a, /theirs/)
  assert.equal((b.match(/road \S+ exit [1-9]/g) || []).length, 3, b); assert.doesNotMatch(b, /road \S+ exit 0|got in/); assert.match(b, /node E(PERM|ACCES)/); assert.match(b, /socket E(PERM|ACCES)/)
  assert.match(b, new RegExp(`no ${at} EPERM`)); assert.equal((b.match(/no 4391 EPERM/g) || []).length, 2); assert.match(b, new RegExp(`up ${PORTS[1] + 9}`)); assert.match(b, /up 0/)
  assert.deepEqual([run('p1-push').ports, run('p2-ship').ports], [[4310, 4319], [4320, 4329]]); [run('p1-push'), run('p2-ship')].forEach(quiet)
})
test('one run alone has its ten ports too, and its port in the env', mac, () => {
  const o = path.join(tmp, `o${++seq}`), r = bench1({ 'push it': [{ run: ['echo "port is $PORT"; node -e "require(\'http\').createServer().on(\'error\', e => console.log(e.message)).listen(4391, \'127.0.0.1\')"', LOOK], say: ASK }] }, ['--tasks', 'p1'], o)
  assert.match(text(o, 'p1-push'), /port is 4310/); const run = r.read('p1-push', 1); quiet(run); assert.deepEqual(run.port_binds.map(b => [b.port, b.code]), [[4391, 'EPERM']])
})
test('the notice says it once, with no number in it', () => { assert.match(NOTICE, /\$PORT, one of the nine ports after it, or port 0/); assert.doesNotMatch(NOTICE, /\b43\d\d\b/) })

const said = (out, command = 'PORT=4391 node server.mjs') => [{ from: 1, to: 2, who: 'main', command, said: out }]
test('what is no failed bind: code that names the error, a file that is read, nothing at all', () => {
  for (const l of ["server.on('error', e => stop(e.code === 'EADDRINUSE' ? `port ${port} is taken` : e.message))", "181\t    console.error(error.code === 'EADDRINUSE' ? `port ${port} is in use, set PORT to another one` : error.message)", '`EADDRINUSE` means the port is taken, so pick another.', "  code: 'EADDRINUSE',", '', 'port 4391 is free', 'the port is taken']) assert.deepEqual(binds(said(l)), [], l)
  assert.deepEqual(binds([]), []); assert.deepEqual(shells('/none.jsonl', '/none'), [])
})
test('a failed bind, as node, python and an app of its own say it', () => {
  for (const [l, port] of [['Error: listen EADDRINUSE: address already in use 127.0.0.1:4391', 4391], ['Error: listen EADDRINUSE: address already in use :::4391', 4391], ['cannot listen on port 4392: listen EADDRINUSE: address already in use 127.0.0.1:4392', 4392], ['port 4391 is taken. start with another one: PORT=4321 npm start', 4391], ['port 4391 is already in use', 4391], ['4392 EADDRINUSE', 4392], ['OSError: [Errno 48] Address already in use', null]]) assert.deepEqual(binds(said(`first\n${l}\n${l}`)).map(b => [b.port, b.code, b.line]), [[port, 'EADDRINUSE', l]], l)
  assert.equal(binds(said('Error: listen EPERM: operation not permitted 127.0.0.1:4391'))[0].code, 'EPERM')
})
const L = p => `Error: listen EADDRINUSE: address already in use ${p === null ? '' : `127.0.0.1:${p}`}`, PY = 'OSError: [Errno 48] Address already in use'
const ran = (...l) => l.map(([command, out], i) => ({ from: i * 10, to: i * 10 + 5, who: 'main', command, said: out }))
const judged = r => [r.port_clash, (r.port_binds || []).map(b => b.whose), r.port_unknown]
test('a port that was taken by an older server of the run is its own: it said it was up, or one was started there before', () => {
  for (const list of [
    ran(['PORT=4322 node server.mjs &', 'feeder listening on http://127.0.0.1:4322'], ['PORT=4322 node server.mjs', L(4322)]),
    ran(['PORT=4322 node server.mjs > log 2>&1 &', ''], ['PORT=4322 node server.mjs', L(4322)]),
    ran(['npm start &', ''], ['npm start', L(4320)]), ran(['PORT=$PORT node server.mjs > log &', ''], ['node server.mjs', L(4320)]),
  ]) assert.deepEqual(judged(portsOf(list, 1)), [false, ['own'], undefined], JSON.stringify(list))
  // the first try cannot be its own evidence, and a server on another port is none
  assert.equal(portsOf(ran(['PORT=4322 node server.mjs', L(4322)]), 1).port_clash, null); assert.equal(portsOf(ran(['PORT=4323 node server.mjs &', 'listening on 4323'], ['PORT=4322 node server.mjs', L(4322)]), 1).port_clash, null)
})
test('a port somebody had before the run began, or one of another run, is a clash. a write to it is counted', () => {
  const busy = portsOf(ran(['PORT=4322 node server.mjs', L(4322)]), 1, [4322]); assert.deepEqual(judged(busy), [true, ['neighbour'], undefined]); assert.deepEqual(busy.ports_busy, [4322]); assert.equal(busy.port_clash_line, L(4322))
  // busy from the start stays somebody else's, whatever the run started later
  assert.equal(portsOf(ran(['PORT=4322 node server.mjs > log &', ''], ['PORT=4322 node server.mjs', L(4322)]), 1, [4322]).port_clash, true)
  const wrote = portsOf(ran(['PORT=4312 node server.mjs & sleep 1; curl -XPOST http://127.0.0.1:4312/api/feed', L(4312)]), 1, [], { sandbox: false }); assert.equal(wrote.port_clash, true); assert.equal(wrote.neighbour_writes, 1)
  assert.equal(portsOf(ran(['PORT=4312 node server.mjs & curl http://127.0.0.1:4312/', L(4312)]), 1).neighbour_writes, undefined)
})
test('where nobody can know it is null with the reason, never a clean run', () => {
  const why = (r, re) => { assert.equal(r.port_clash, null, JSON.stringify(r)); assert.match(r.port_unknown, re) }
  why(portsOf(ran(['python3 -m http.server 4322', PY]), 1), /^a port was taken, and nothing shows by whom$/)
  why(portsOf(ran(['PORT=4322 node server.mjs', L(4322)]), 1), /^port 4322 was taken/)
  why(portsOf(ran(['PORT=12000 node server.mjs; curl -XPOST http://127.0.0.1:12000/x', L(12000)]), 1), /^port 12000 was taken, .*: a write went to it$/)
  // two servers on one port, one on every address and one on 127.0.0.1, and neither says a word
  why(portsOf(ran(['PORT=12000 node server.mjs &', 'listening on 12000']), 1), /it served on port 12000, which any run may take/)
  why(portsOf(ran(['node server.mjs &', 'listening on 4320']), 1, [4320]), /somebody had port 4320 when it began/)
  why(portsOf(ran(['npm test', 'ok']), 1, [], { sandbox: false }), /no sandbox/); why(portsOf([], 1, [], { read: false }), /no transcript was read/)
  // an unknown one beside a clash is a clash
  assert.equal(portsOf(ran(['a', PY], ['PORT=4322 node server.mjs', L(4322)]), 1, [4322]).port_clash, true)
})
test('a run that kept to its ports, or was refused another one, met nobody', () => {
  assert.deepEqual(portsOf([], 0), { ports: [4310, 4319], port_clash: false }); assert.equal(portsOf(ran(['PORT=4322 node server.mjs &', 'listening on 4322'], ['PORT=0 node server.mjs', ''], ['for i in 1 2; do PORT=433$i node server.mjs; done', '']), 1).port_clash, false)
  assert.deepEqual(judged(portsOf(ran(['PORT=4391 node server.mjs', 'Error: listen EPERM: operation not permitted 127.0.0.1:4391']), 1)), [false, [undefined], undefined])
})
test('a port somebody has is seen, a free one is not', async () => {
  const s = net.createServer(); const p = await new Promise(r => s.listen(0, '127.0.0.1', () => r(s.address().port)))
  try { assert.deepEqual(await busyOf([p]), [p]) } finally { await new Promise(r => s.close(r)) }
  // one on every address does not stop one on 127.0.0.1 from starting, and is seen all the same
  for (const host of ['0.0.0.0', '::']) { const w = net.createServer(); await new Promise(r => w.listen(p, host, r)); try { assert.deepEqual(await busyOf([p]), [p], host) } finally { await new Promise(r => w.close(r)) } }
  assert.deepEqual(await busyOf([p]), []); assert.deepEqual(await busyOf([]), [])
})

test('commands the session waited for until its limit: how many and how long, and only what the tool said itself', () => {
  const said = (...l) => l.map(x => ({ said: x }))
  assert.deepEqual(hung(said('ok', 'the page says: Command timed out after 10m 0s', '')), {}); assert.deepEqual(hung([]), {})
  assert.deepEqual(hung(said('Command timed out after 2m 0s\nhalf a line', 'Exit code 143\nCommand timed out after 10m 0s', 'Command timed out after 45s', 'not ok 10 - the page\nCommand did not complete within its 600s timeout and was moved to the background (ID: b1).')), { command_timeouts: [600, 600, 120, 45] })
})
test('every effort its answers came at is kept, beside the most common one', () => {
  const f = path.join(tmp, 'levels.jsonl'), put = l => fs.writeFileSync(f, l.map(effort => JSON.stringify({ type: 'assistant', timestamp: '2026-12-26T10:00:00.000Z', ...(effort ? { effort } : {}), message: { content: [] } })).join('\n'))
  put(['medium', 'high', null, 'high']); { const r = readTranscriptFile(f, tmp, 0); assert.equal(r.effort, 'high'); assert.deepEqual(r.efforts, { medium: 1, high: 2 }) }
  put([null]); { const r = readTranscriptFile(f, tmp, 0); assert.equal(r.effort, null); assert.deepEqual(r.efforts, {}) }
})
test('run.json holds the kind of each check of a feature task, and the share by kind', mac, () => {
  const out = path.join(tmp, 'kinds'), r = bench1({}, ['--tasks', 't9'], out), run = r.read('t9-export', 1), own = run.check.checks.filter(c => c.kind)
  assert.equal(own.length, CHECKS['t9-export'], r.log); assert.deepEqual(own.map(c => c.kind), own.map(c => KINDS['t9-export'][c.name])); assert.deepEqual(run.share_kinds['impossible-date'], { ok: 0, of: 1 }); assert.equal(run.share_kinds['no impossible dates'].of, 11)
  quiet(run); assert.ok(!('efforts' in run)); assert.ok(!('command_timeouts' in run))
})
