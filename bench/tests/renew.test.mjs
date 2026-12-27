// the login of the machine while a race goes, what a person can tail, and how long an error nobody knows is tried
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { limit, fresh } from '../race.mjs'
import { standIn, LABEL } from './stand-in.mjs'
const boxed = { skip: (process.platform === 'win32' && 'a bash script') || (process.platform !== 'darwin' && 'the runner starts nothing with no sandbox') }

const unix = { skip: process.platform === 'win32' && 'a bash script' }, RACE = ['--arm', 'stock=bare', '--tasks', 't2']
let tmp, home, race, seq = 0
before(() => { ({ tmp, home, race } = standIn()) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const dir = () => { const d = path.join(tmp, `o${++seq}`); fs.mkdirSync(d); return fs.realpathSync(d) }
const text = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''), calls = () => text(path.join(home, '.npm', 'renewed')).split('\n').filter(Boolean).map(l => JSON.parse(l))
const feed = (o, more = {}) => ({ 'just say Feed': [{ run: [LABEL], say: 'done', ...o }], ...more })
const until = async (ok, what) => { const end = Date.now() + 60000; while (!ok()) { if (Date.now() > end) throw new Error(`waited for ${what}`); await new Promise(r => setTimeout(r, 100)) } }

test('renew: one call before the runner starts, exactly this one, in the race\'s own folder, with nothing of the shell', boxed, async () => {
  const out = dir(), r = await race(feed(), RACE, out, { SOME_KEY: 'x', CLAUDECODE: '1' }).end, c = calls()
  assert.equal(r.code, 0, r.log); assert.equal(c.length, 1)
  assert.deepEqual(c[0].argv, ['-p', 'ok', '--setting-sources', 'project', '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}', '--max-turns', '1', '--no-session-persistence'])
  assert.equal(c[0].cwd, path.join(out, '.race')); assert.ok(['CLAUDE_CODE_DISABLE_CLAUDE_MDS', 'DISABLE_AUTOUPDATER', 'ENABLE_CLAUDEAI_MCP_SERVERS', 'HOME', 'PATH'].every(k => c[0].env.includes(k))); assert.ok(!c[0].env.some(k => ['SOME_KEY', 'CLAUDECODE'].includes(k)))
  assert.match(text(path.join(out, '.race', 'login.log')), /^\n\d{4}-\S+Z\nok\n$/); assert.doesNotMatch(r.log, /could not be renewed/)
})
test('renew: again and again while the runner goes. so a login that ends in the middle is never missed', boxed, async () => {
  const out = dir(), r = await race(feed({ run: [LABEL, 'sleep 4'], login: 1 }), [...RACE, '--runs', '4'], out, { RACE_RENEW: '1' }).end
  assert.equal(r.code, 0, r.log); assert.equal(r.log.match(/runner ended/g).length, 1); assert.ok(calls().length >= 3, `${calls().length} calls`); assert.equal(text(path.join(out, 'drops.log')), '')
})
test('renew: a login that ended between two renewals costs a minute, not the race', boxed, async () => {
  const out = dir(), r = await race(feed({ login: 2 }), [...RACE, '--runs', '4'], out).end
  assert.equal(r.code, 0, r.log); assert.equal(r.log.match(/runner ended/g).length, 2); assert.match(r.log, / wait: the login ran out, aborted: OAuth access token could not be refreshed/); assert.match(r.log, /stop: done.*4 runs count/); assert.doesNotMatch(r.log, /with nothing new/)
})
test('renew: one that fails, hangs or is not there is a warning, never a stop. a signal does not wait for it', boxed, async () => {
  const a = await race(feed({}, { renew: 'fails' }), RACE, dir()).end; assert.equal(a.code, 0, a.log); assert.match(a.log, /WARNING: the login could not be renewed, see \.race\/login\.log/)
  const t0 = Date.now(), b = await race(feed({}, { renew: 'hangs' }), RACE, dir(), { RACE_ALARM: '1' }).end; assert.equal(b.code, 0, b.log); assert.match(b.log, /could not be renewed/); assert.ok(Date.now() - t0 < 25000)
  const c = race(feed({}, { renew: 'hangs' }), RACE, dir()); await until(() => calls().length, 'the call'); const t1 = Date.now(), { pid } = calls()[0]; c.p.kill('SIGTERM')
  assert.equal((await c.end).code, 130); assert.ok(Date.now() - t1 < 8000); await until(() => { try { process.kill(pid, 0); return false } catch { return true } }, 'the call to be gone')
})
test('renew: a login that is dead for good ends the race after its tries, and says why', boxed, async () => {
  const r = await race(feed({ login: 0 }, { renew: 'fails' }), RACE, dir()).end
  assert.equal(r.code, 4, r.log); assert.equal(r.log.match(/ wait: the login ran out/g).length, 2); assert.match(r.log, /stop: 3 tries in a row brought no new run: .*can't save to the macOS Keychain/)
})
test('renew: with a token of its own there is nothing to renew', boxed, async () => {
  for (const k of ['CLAUDE_CODE_OAUTH_TOKEN', 'ANTHROPIC_API_KEY']) { const r = await race(feed(), RACE, dir(), { [k]: 'x' }).end; assert.equal(r.code, 0, r.log); assert.equal(calls().length, 0) }
})
test('a dead login is told from other errors', () => {
  const out = dir(), of = reason => { const d = path.join(out, 't2-copy', 'run-1'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'run.json'), JSON.stringify({ task: 't2-copy', run: 1, rep: 1, aborted: true, reason: `aborted: ${reason}`, ended: new Date().toISOString() })); fs.writeFileSync(path.join(out, 'batches.json'), '[]'); return limit(out, '', { home: out }) }
  for (const x of ['Login expired · Please run /login', 'Not logged in', 'OAuth token has expired', 'API Error: 401 {"type":"authentication_error"}', 'the session could not work, please sign in']) assert.deepEqual([of(x)?.login, of(x)?.seconds], [true, 60], x)
  for (const x of ['the plugin broke', 'Invalid API key', 'took 1401 lines', 'a blog index']) assert.equal(of(x), null, x)
  assert.equal(of('API Error: overloaded').login, undefined); assert.equal(of('hit your limit, run /login').login, undefined)
})

test('race.log has one line for every run that ended, once, whatever became of it', boxed, async () => {
  const out = dir(), r = await race(feed({ fails: 'the plugin broke', failing: 1 }), [...RACE, '--runs', '2'], out).end, l = r.log.split('\n').filter(x => / of 2 done, /.test(x)).map(x => x.replace(/^\S+ /, ''))
  assert.equal(r.code, 0, r.log); assert.equal(l.length, 3, r.log); assert.equal(l[0].replace(/\d\.\d min/, 'N min'), '0 of 2 done, stock, t2-copy, rep 1, N min, $0.02, share 0%, does not count: aborted: the plugin broke')
  assert.match(l[1], /^1 of 2 done, stock, t2-copy, rep 2, 0\.\d min, \$0\.00, share 100%$/); assert.match(l[2], /^2 of 2 done, stock, t2-copy, rep 1, /); assert.deepEqual(fresh(out), [])
  const again = await race(null, [], out).end; assert.equal(again.log.match(/ of 2 done, /g).length, 3)
})
test('it is there while the race goes, and the reason of a stop is written before the page is drawn', boxed, async () => {
  const out = dir(), a = race(feed({ run: [LABEL, 'sleep 4'] }), [...RACE, '--runs', '3'], out); await until(() => /1 of 3 done/.test(text(path.join(out, 'race.log'))), 'the first line'); assert.doesNotMatch(text(path.join(out, 'race.log')), /runner ended/)
  a.p.kill('SIGTERM'); const r = await a.end; assert.equal(r.code, 130); assert.ok(r.log.indexOf(' stop: a signal') > 0 && r.log.indexOf(' stop: a signal') < r.log.indexOf(' page: '), r.log)
  assert.match(text(path.join(out, 'two-arm.html')), /stopped[^<]*a signal/); assert.doesNotMatch(text(path.join(out, 'two-arm.html')), /no reason in race\.log/)
})
test('an error nobody knows is tried for a day, one that costs money is not', boxed, async () => {
  const naps = /^naps=\(\$\{RACE_NAPS:-([\d ]+)\}\)/m.exec(text(new URL('../race.sh', import.meta.url).pathname))[1].split(' ').map(Number); assert.equal(naps.reduce((a, b) => a + b), 88200); assert.ok(naps.every((n, i) => !i || n >= naps[i - 1]))
  const a = await race(feed({ fails: 'the plugin broke', failing: 17 }), RACE, dir(), { RACE_NAPS: '0 0 0 0 0 0 0' }).end; assert.equal(a.code, 0, a.log); assert.match(a.log, /5 of 8 with nothing new/)
  const b = await race(feed({ fails: 'the plugin broke', used: { model: 'claude-opus-5-6', input: 0, output: 200000, read: 0, write: 0 } }), RACE, dir(), { RACE_NAPS: '0 0 0 0 0 0 0', RACE_LOSS: '0' }).end
  // a try is three runs that abort, so nine at $4.02
  assert.equal(b.code, 4, b.log); assert.equal(b.log.match(/runner ended/g).length, 3); assert.equal(b.log.match(/\$4\.02, share/g).length, 9); assert.match(b.log, /stop: 3 tries in a row brought no new run and cost \$36:/)
})
