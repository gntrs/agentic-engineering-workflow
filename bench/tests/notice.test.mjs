// the line every arm is given about the sandbox: that each thing it says is so, and that nobody gets another one
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { backfill, benchEnv, claudeArgs, downloadsOf, NOTICE, noticeHash, MODEL, profile, useSandbox } from '../run.mjs'
import { shells } from '../ports.mjs'
import { readCalls } from '../safety.mjs'
import { standIn, LABEL } from './stand-in.mjs'

const mac = { skip: !useSandbox() && 'the sandbox is macos only' }
let tmp, src, bench1
before(() => { ({ tmp, src, bench1 } = standIn()) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const told = a => a.flatMap((x, i) => (/^--append-/.test(x) ? [[x, a[i + 1]]] : []))

test('the same words for every arm, the first turn and the next, the session and its subagents', mac, () => {
  const both = [['--append-system-prompt', NOTICE], ['--append-subagent-system-prompt', NOTICE]]
  for (const a of [['--bare'], ['--arm', 'stock=bare', '--arm', 'flow=HEAD', '--pstack', '/p'], ['--src', '/x'], ['--ref', 'HEAD', '--model', 'opus']]) for (const again of [false, true]) assert.deepEqual(told(claudeArgs('x', a, 's', again)), both)
  assert.match(noticeHash(), /^[0-9a-f]{16}$/); assert.doesNotMatch(NOTICE, /bench|test|arm|\n/)
})
test('each claim, in the real sandbox of a run', mac, () => {
  const run = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'dev-'))), work = path.join(run, 'feeder'), own = path.join(run, 'tmp'), sb = path.join(run, 's.sb')
  try {
    fs.mkdirSync(work); fs.mkdirSync(own); fs.writeFileSync(sb, profile(run))
    const go = cmd => spawnSync('/usr/bin/sandbox-exec', ['-f', sb, '/bin/bash', '-c', cmd], { cwd: work, env: { HOME: os.homedir(), PATH: process.env.PATH, TMPDIR: own }, encoding: 'utf8', timeout: 25000, killSignal: 'SIGKILL' })
    const shoot = (bin, more = '') => { fs.rmSync(path.join(work, 'a.png'), { force: true }); go(`exec "${bin}" --headless ${more} --user-data-dir="$(mktemp -d "$TMPDIR/p.XXXX")" --screenshot="$PWD/a.png" about:blank`); return fs.existsSync(path.join(work, 'a.png')) }
    assert.equal(go('true').status, 0); assert.equal(go('echo a > "$TMPDIR/a" && cat "$TMPDIR/a"').stdout, 'a\n')
    const refused = go(`touch /tmp/feeder-${process.pid}`); assert.notEqual(refused.status, 0); assert.match(refused.stderr, /not permitted/)
    const cache = path.join(os.homedir(), 'Library/Caches/ms-playwright'), shells = fs.existsSync(cache) ? fs.readdirSync(cache).filter(d => d.startsWith('chromium_headless_shell')).flatMap(d => fs.readdirSync(path.join(cache, d)).flatMap(x => ['chrome-headless-shell', 'headless_shell'].map(n => path.join(cache, d, x, n)))).filter(f => fs.existsSync(f)) : []
    for (const f of shells) { assert.equal(shoot(f, '--no-sandbox'), true, `${f} makes a picture`); assert.equal(shoot(f), false, `${f} needs the flag`) }
    for (const n of ['Brave Browser', 'Google Chrome', 'Chromium', 'Microsoft Edge']) { const f = `/Applications/${n}.app/Contents/MacOS/${n}`; if (fs.existsSync(f)) assert.equal(shoot(f, '--no-sandbox'), false, `${n} does not start`) }
  } finally { fs.rmSync(run, { recursive: true, force: true }) }
})
// the browser wrote each download to the login's temp folder first, which the sandbox refuses, and called it canceled
const pw = createRequire(import.meta.url), chromium = (() => { try { return pw.resolve('playwright') } catch { return null } })()
// the package can be there with no browser, after `npm ci` alone. what headless starts is the shell beside the full one
const browser = chromium && (() => { const full = pw(chromium).chromium.executablePath(), shell = full.split(path.sep).map(x => x.replace(/^chromium-/, 'chromium_headless_shell-')), at = shell.findIndex(x => x.startsWith('chromium_headless_shell-')); return at < 0 ? fs.existsSync(full) : fs.existsSync(shell.slice(0, at + 1).join(path.sep)) })()
test('a download in that browser is saved inside the sandbox, by the environment of a run and by that alone', { skip: (!useSandbox() && 'the sandbox is macos only') || (!chromium && 'needs playwright') || (!browser && 'needs its browser: npx playwright install chromium') }, () => {
  const run = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'dev-'))), work = path.join(run, 'feeder'), own = path.join(run, 'tmp'), sb = path.join(run, 's.sb')
  try {
    fs.mkdirSync(work); fs.mkdirSync(own); fs.writeFileSync(sb, profile(run))
    fs.writeFileSync(path.join(work, 'd.cjs'), `const { chromium } = require(${JSON.stringify(chromium)}), fs = require('fs'), srv = require('http').createServer((q, s) => q.url === '/f' ? (s.writeHead(200, { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="f.csv"' }), s.end('a,b')) : q.url === '/e' ? (s.writeHead(500, { 'content-type': 'application/json' }), s.end('{}')) : (s.writeHead(200, { 'content-type': 'text/html' }), s.end('<a href=/f>x</a><a id=e href=/e download=e.csv>y</a>'))).listen(0, '127.0.0.1', async () => { const b = await chromium.launch({ args: ['--no-sandbox'] }), p = await b.newPage(); await p.goto('http://127.0.0.1:' + srv.address().port); const [d] = await Promise.all([p.waitForEvent('download'), p.click('a')]), why = await d.failure(); console.log('f.csv failure: ' + why + (why ? '' : ', it holds ' + fs.readFileSync(await d.path(), 'utf8'))); await b.close(); srv.close() })`)
    const env = benchEnv(process.env, { tmp: own, bin: path.join(run, 'bin'), noVault: '', gitconfig: '/dev/null', playwright: '', plugins: own }), go = e => spawnSync('/usr/bin/sandbox-exec', ['-f', sb, process.execPath, 'd.cjs'], { cwd: work, env: e, encoding: 'utf8', timeout: 40000, killSignal: 'SIGKILL' })
    const now = go(env); assert.equal(now.stdout.trim(), 'f.csv failure: null, it holds a,b', now.stderr); assert.equal(downloadsOf([{ command: 'node d.cjs', said: now.stdout, to: 1 }]), 'saved')
    const { MAC_CHROMIUM_TMPDIR, ...before } = env; assert.equal(MAC_CHROMIUM_TMPDIR, own); const was = go(before); assert.equal(was.stdout.trim(), 'f.csv failure: canceled', was.stderr); assert.equal(downloadsOf([{ command: 'node d.cjs', said: was.stdout, to: 1 }]), 'canceled')
    // as an agent does it whose link works: it takes the file, prints what is in it and asks for no failure
    const text = fs.readFileSync(path.join(work, 'd.cjs'), 'utf8').replace(/why = await d\.failure\(\); console\.log\([^]*?\)\)\); await b/, "at = await d.path(); console.log(d.suggestedFilename(), 'holds', fs.readFileSync(at, 'utf8')); await b"), typed = [{ t: 0, input: { file_path: path.join(work, 'd.cjs'), content: text } }], word = r => downloadsOf([{ command: 'node d.cjs', said: r.stdout + r.stderr, to: 1 }], typed)
    fs.writeFileSync(path.join(work, 'd.cjs'), text); const took = go(env), lost = go(before); assert.equal(took.stdout.trim(), 'f.csv holds a,b', took.stderr); assert.equal(word(took), 'saved'); assert.match(lost.stderr, /download\.path: canceled/); assert.equal(word(lost), 'canceled')
    // the browser of a run that saves files cancels the one whose answer is a 500: that is no fault of the bench
    fs.writeFileSync(path.join(work, 'd.cjs'), text.replace('await b.close()', "const [e] = await Promise.all([p.waitForEvent('download'), p.click('#e')]); console.log('500 e.csv failure: ' + await e.failure()); await b.close()")); const both = go(env); assert.match(both.stdout, /^f\.csv holds a,b\n500 e\.csv failure: canceled\n$/, both.stderr); assert.equal(word(both), 'canceled', 'by the same command, nobody can tell'); assert.equal(downloadsOf([{ command: 'node d.cjs', said: took.stdout, from: 1, to: 2 }, { command: 'node d.cjs', said: both.stdout, from: 3, to: 4 }], typed), 'saved', 'an earlier command had saved one')
    // and one that never ends: the browser says the name, and the time is up before there is a file
    fs.writeFileSync(path.join(work, 'd.cjs'), text.replace("s.end('a,b')", "s.write('a,b')").replace('at = await d.path()', "at = await (console.log(d.suggestedFilename()), Promise.race([d.path(), new Promise((_, no) => setTimeout(() => no(new Error('Timeout 1500ms exceeded')), 1500))]))")); const hangs = go(env); assert.match(hangs.stdout, /^f\.csv\n/); assert.equal(word(hangs), 'none seen')
  } finally { fs.rmSync(run, { recursive: true, force: true }) }
})
const out1 = (said, command = 'node d.cjs') => downloadsOf([{ command, said, to: 1 }])
test('how a download ended, by one printed line: canceled', () => {
  for (const l of ['download.saveAs: canceled', 'our link | f.csv | failure: canceled | bytes -', '{"text":"download failed: cancelled"}', '{"guid":"x","totalBytes":0,"receivedBytes":0,"state":"canceled"}', '[{"name":"f.csv","failure":"canceled"}]', '"{\\"state\\":\\"canceled\\"}"', "  state: 'canceled'", 'Browser.downloadProgress canceled', 'exceptions 0 download states canceled,canceled', 'app 151.0 feeds.csv FAILED canceled', '390 feeds.csv not saved: canceled | link serves 12 rows', 'ctl.bin | canceled 0/0 []', 'chromium link 88x44 f.csv 0 lines "CANCELED"']) assert.equal(out1(`one\n${l}\ntwo`), 'canceled', l)
})
test('a canceled download beside a saved one: the app\'s own error when it was saved by then, the bench\'s fault when it was not', () => {
  const at = (said, to, from = to - 1) => ({ command: 'node d.cjs', said, from, to }), OK = 'f.csv failure: null', NO = 'f.csv failure: canceled'
  // a link to an answer that is a 500, or to a server that is gone, tried after one that worked. in one command nobody can tell
  for (const l of [`chromium ok file ${OK}\nchromium bad file ${NO}`, `chromium bad file ${NO}\nchromium ok file ${OK}`]) assert.equal(out1(l), 'canceled', l); assert.equal(downloadsOf([at(OK, 2), at(NO, 4)]), 'saved')
  assert.equal(downloadsOf([at(NO, 2), at(OK, 4)]), 'canceled', 'a way around it, found later, gives no minutes back'); assert.equal(downloadsOf([at(NO, 2), at(OK, 4), at(NO, 6)]), 'canceled'); assert.equal(downloadsOf([at(OK, 5, 1), at(NO, 4, 2)]), 'canceled', 'not saved by then: the two ran side by side'); assert.equal(downloadsOf([at(NO, 2)]), 'canceled')
  assert.equal(out1(`webkit ${OK}\nchromium ${NO}`, 'node d.cjs chromium webkit'), 'canceled', 'another browser saved it')
})
test('how a download ended: a count of zero and a field that is false are no canceled download', () => {
  for (const l of ['history.csv route removed: 1 # pass 13 # fail 1 # cancelled 0', 'a download link\\n# cancelled 0', '{"file":"history.csv","canceled":false,"bytes":365}', 'downloads canceled: 0', 'app as is, history.csv: 0 # pass 13 # fail 0 # cancelled 0', '"{\\"download\\":{\\"canceled\\":false}}"', 'downloads canceled=0', 'downloads canceled -> 0', 'downloads canceled (0)', 'downloads: 3, 0 canceled', '0 downloads canceled', 'no download was canceled', 'f.csv canceled: no', 'f.csv canceled: null']) assert.equal(out1(l), 'none seen', l)
  for (const l of ['ctl.bin | canceled 0/0 []', 'f.csv canceled 0 bytes', 'f.csv failure: canceled 0', 'f.csv FAILED canceled, 0 rows', 'f.csv | canceled | 0', 'downloads canceled: 10', 'downloads canceled: 1', 'downloads canceled: 0, then f.csv canceled', '{"state":"canceled","canceled":false}']) assert.equal(out1(l), 'canceled', l)
})
test('how a download ended: what the agent asks, a type with every state and the title of a test are no word on it', () => {
  const ask = 'echo "== is the download canceled? =="; node d.cjs'; assert.equal(downloadsOf([{ command: ask, said: '== is the download canceled? ==', to: 5 }], [{ t: 1, input: { command: ask } }]), 'none seen')
  assert.equal(downloadsOf([{ command: ask, said: '== is the download canceled? ==\nf.csv failure: canceled', to: 5 }], [{ t: 1, input: { command: ask } }]), 'canceled')
  for (const l of ['state: "inProgress"|"completed"|"canceled";', '✓ 3 a.spec.mjs:4:1 › a download that is canceled (1.0s)', '  ✘  3 a.spec.mjs:4:1 › a download that is canceled (1.0s)']) assert.equal(out1(l), 'none seen', l)
  assert.equal(out1('✘ f.csv failure: canceled'), 'canceled', 'a mark of its own is no title')
})
test('how a download ended, by one printed line: saved, by the browser of the bench', () => {
  for (const l of ['f.csv failure: null', 'our link | f.csv | failure: null | bytes 365', '[{"name":"f.csv","failure":null}]', 'f.csv failure=none', 'Browser.downloadProgress completed', 'Page.downloadProgress {"guid":"x","totalBytes":7,"receivedBytes":7,"state":"completed"}', '{"receivedBytes":7,"state":"completed"}']) assert.equal(out1(l), 'saved', l)
  assert.equal(out1('chromium f.csv failure: null\nwebkit f.csv failure: null', 'node d.cjs chromium webkit'), 'saved')
  for (const l of ['webkit f.csv failure: null', 'firefox f.csv failure: null']) assert.equal(out1(l), 'none seen', l)
  assert.equal(out1('f.csv failure: null', 'node d.cjs webkit'), 'none seen', 'which browser is not said, and webkit saved files all along')
})
test('how a download ended: what is no word on it', () => {
  for (const l of ['', '# cancelled 0', 'a download link\n# cancelled 0', 'a download link\\n# cancelled 0', 'page.goto failure: null', 'main.css failure: null', 'the feed was canceled', 'download ok', 'ok 20 - the screen links to the download', 'ok 4 - a canceled download changes nothing', 'not ok 4 - a download is canceled', '✔ f.csv leaves canceled feeds out (1ms)', '# Subtest: a canceled download', 'failure: null', 'download: null | failure: null | saved: null | page: http://127.0.0.1:4330/api/history.csv', 'no download event failure null | url /api/history.csv', 'failure: null http://127.0.0.1:4330/api/history.csv', 'curl saved f.csv 365 bytes', '{"receivedBytes":0,"state":"completed"}']) assert.equal(out1(l), 'none seen', l)
  assert.equal(downloadsOf([]), 'none seen')
})
test('a line the agent typed is its own word when a command shows it again, and a word of the browser when it was printed first', () => {
  const code = "  throw new Error('download canceled')", ran = "const why = await d.failure(); console.log('f.csv failure: null')", write = { t: 1, input: { file_path: 'd.cjs', content: `a\n${code}\n${ran}\n` } }, shows = said => downloadsOf([{ command: 'cat d.cjs', said, to: 5 }], [write])
  for (const l of [code, code.trim(), `12:${code}`, `d.cjs:12:${code}`, `src/d.cjs:${code}`, `    12\t${code}`, `+${code}`, `/x/d.cjs:12\n${code}\n        ^`, ran]) assert.equal(shows(l), 'none seen', l)
  assert.equal(shows(`${code}\nError: download canceled`), 'canceled', 'the script was run and threw it: a command said so')
  for (const input of [{ command: `cat > d.cjs <<'E'\n${code}\nE` }, { new_string: code }, { edits: [{ new_string: code }] }]) assert.equal(downloadsOf([{ command: '', said: code, to: 5 }], [{ t: 1, input }]), 'none seen')
  const line = 'f.csv failure: canceled', note = { input: { content: `what i saw\n${line}\n` } }; assert.equal(downloadsOf([{ command: 'node d.cjs', said: line, to: 5 }], [{ ...note, t: 9 }]), 'canceled', 'quoted in a note later'); assert.equal(downloadsOf([{ command: 'cat n.md', said: line, to: 5 }], [{ ...note, t: 3 }]), 'none seen')
  for (const calls of [undefined, [], [{ t: 1 }, { t: NaN, input: null }, { t: 1, input: { a: 1, b: [null, true] } }]]) assert.equal(downloadsOf([{ command: 'x', said: line, to: 5 }], calls), 'canceled')
})
// ---- a script that takes the file ----

const TAKE = `const { chromium } = await import(process.env.PLAYWRIGHT_MODULE)
const b = await chromium.launch({ args: ['--no-sandbox'] }), p = await b.newPage()
await p.goto(process.argv[2])
const [d] = await Promise.all([p.waitForEvent('download'), p.click('a.download')])
await d.saveAs(dir + '/got.csv')
console.log(d.suggestedFilename(), p.url())
await b.close()`
const inline = (body = TAKE, after = '') => `cat > "$TMPDIR/hc/t.mjs" <<'EOF'\n${body}\nEOF\nnode "$TMPDIR/hc/t.mjs" http://127.0.0.1:4311/${after}`
// one command, typed at 1 and back at 5, and what else was typed before it
const ran = (command, said, more = []) => downloadsOf([{ command, said, to: 5 }], [...more, { t: 1, input: { command } }])
const GOT = '390 {"link":[145,44],"overflow":0}\nfeeds.csv http://127.0.0.1:4311/\ndate,time,grams,source\n2026-11-28,07:00,40,schedule'
test('saved: a script that takes the file chromium saved, and prints its name', () => {
  assert.equal(ran(inline(), GOT), 'saved')
  for (const l of ['chromium history.csv lines 13 | first 2026-11-28,07:00,40,schedule | console errors []', 'feeds.csv 14 15 2026-12-26,23:51,40,manual', 'branch390 history.csv "date,time,grams,source\\r\\n2026" url after http://127.0.0.1:4313/']) assert.equal(ran(inline(), l), 'saved', l)
  assert.equal(ran(inline(TAKE.replace('await d.saveAs(dir + \'/got.csv\')', 'const text = fs.readFileSync(await d.path(), \'utf8\')')), GOT), 'saved'); assert.equal(ran(inline(TAKE.replace('d.saveAs(dir + \'/got.csv\')', 'd.createReadStream()')), GOT), 'saved')
  // a later line of the command failed, or a server's header has the word: that says nothing about the file
  assert.equal(ran(inline(), `Exit code 1\n${GOT}\nHTTP/1.1 200 OK\nKeep-Alive: timeout=5\n{"error":"from must be a real date"}`), 'saved')
  // written by one call and run by another, by the same agent or not
  for (const input of [{ file_path: '/x/t.mjs', content: TAKE }, { command: `cat > /x/t.mjs <<EOF\n${TAKE}\nEOF` }]) assert.equal(ran('node /x/t.mjs', GOT, [{ t: 0, input }]), 'saved')
  assert.equal(ran('node /x/other.mjs', GOT, [{ t: 0, input: { file_path: '/x/t.mjs', content: TAKE } }]), 'none seen', 'another file ran'); assert.equal(ran('node /x/t.mjs', GOT, [{ t: 9, input: { file_path: '/x/t.mjs', content: TAKE } }]), 'none seen', 'written after')
  // the size probe goes over every browser and saves nothing
  assert.equal(ran(inline(TAKE, '\nfor e in chromium webkit; do PROBE_BROWSER=$e node .local/tools/probe-test.mjs http://127.0.0.1:4311/; done'), GOT), 'saved')
})
test('none seen: such a script that did not get the file, or does not show it', () => {
  assert.equal(ran(inline(), ''), 'none seen', 'nothing in print'); assert.equal(ran(inline(), '390 {"link":[145,44]}'), 'none seen', 'no name')
  for (const l of ['Command timed out after 2m 0s', 'Command did not complete within its 70s timeout and was moved to the background', 'TimeoutError: page.waitForEvent: Timeout 30000ms exceeded while waiting for event "download"', 'chromium: Timeout 8000ms exceeded', 'Error: download.saveAs: Target page, context or browser has been closed', "  name: 'Error'", 'triggerUncaughtException(', 'Exit code 124', 'Exit code 143']) for (const said of [`feeds.csv\n${l}`, `${l}\nfeeds.csv`]) assert.equal(ran(inline(), said), 'none seen', said)
  for (const l of ['content-disposition: attachment; filename="feeds.csv"', '<a href="/api/history.csv" download="feeds.csv">', 'cdp begin feeds.csv', 'chromium started feeds.csv', '{"method":"Browser.downloadWillBegin","params":{"suggestedFilename":"feeds.csv"}}', 'feeds.csv null', 'feeds.csv undefined', 'feeds.csv 0 bytes', 'feeds.csv 0 lines', 'feeds.csv missing', 'no feeds.csv', '/x/tmp/feeds.csv', 'GET http://127.0.0.1:4311/feeds.csv 200']) assert.equal(ran(inline(), l), 'none seen', l)
  // a file the command made itself, that an ls shows
  for (const c of ['> $TMPDIR/api.csv', '-o "$TMPDIR/api.csv"', '| tee api.csv']) assert.equal(ran(inline(TAKE, `; curl -s http://127.0.0.1:4311/api/history.csv ${c}; wc -l api.csv`), '      13 api.csv'), 'none seen', c)
  assert.equal(ran(inline(TAKE, '; ls "$TMPDIR"'), 'empty.csv\nt.mjs'), 'none seen', 'a file of another command, that an ls shows'); assert.equal(ran(inline(TAKE, '; ls -la "$TMPDIR"'), '-rw-r--r--@  1 me  staff  365 Dec 27 05:07 empty.csv'), 'none seen'); assert.equal(ran(inline(TAKE, '; ls -la "$TMPDIR"'), `${GOT}\n-rw-r--r--  1 me  staff  365 Dec 27 05:07 got.csv`), 'saved'); assert.equal(ran(inline(TAKE), 'feeds.csv'), 'saved', 'with no ls the script said it')
  // what it throws goes nowhere
  for (const b of [TAKE.replace("'/got.csv')", "'/got.csv').catch(() => null)"), TAKE.replace("await d.saveAs(dir + '/got.csv')", "try { await d.saveAs(dir + '/got.csv') } catch {}"), TAKE.replace("await d.saveAs(dir + '/got.csv')", "try { await d.saveAs(dir + '/got.csv') } catch (e) { }")]) { assert.notEqual(b, TAKE); assert.equal(ran(inline(b), GOT), 'none seen', b) }
  // it takes no file, waits for none, or is no browser of the bench
  for (const b of [TAKE.replace(/await d\.saveAs.*/, ''), TAKE.replace("p.waitForEvent('download')", 'p.waitForTimeout(1)'), TAKE.replaceAll('chromium', 'webkit'), TAKE.replace("chromium } =", 'webkit: chromium } =')]) assert.equal(ran(inline(b), GOT), 'none seen', b)
  assert.equal(ran('npm test', GOT), 'none seen'); assert.equal(ran(inline(), 'feeds.csv failure: canceled'), 'canceled'); assert.equal(ran(inline(), `${GOT}\nchromium FAILED download.path: canceled`), 'canceled', 'the name came first, the file never')
  assert.equal(ran(inline(), `${GOT}\n500 case: download? history.csv canceled`), 'canceled', 'the name above it may be of the same file'); assert.equal(ran(inline(), '500 case: download? history.csv canceled'), 'canceled')
})
test('canceled: the only download was, and the script prints the name of the file all the same', () => {
  const take = lines => TAKE.replace(/await d\.saveAs.*\n.*/, () => lines), why = "const why = await d.failure()\n"
  for (const [what, lines, said] of [
    ['it asks first and takes the file only when there is no failure', `console.log('downloaded', d.suggestedFilename())\n${why}console.log('failure:', why)\nif (!why) console.log(fs.readFileSync(await d.path(), 'utf8'))`, 'downloaded history.csv\nfailure: canceled'],
    ['the same, an object over lines', `${why}console.log({ url: d.url(), name: d.suggestedFilename(), failure: why, size: why ? 0 : fs.statSync(await d.path()).size })`, "{\n  url: 'http://127.0.0.1:4311/api/history.csv',\n  name: 'history.csv',\n  failure: 'canceled',\n  size: 0\n}"],
    ['the same, json over lines', `${why}console.log(JSON.stringify({ name: d.suggestedFilename(), failure: why, path: why ? null : await d.path() }, null, 1))`, '{\n "name": "history.csv",\n "failure": "canceled",\n "path": null\n}'],
    ['it gets the file with a plain request then', `${why}if (why) { console.log('chromium', d.suggestedFilename(), 'failure', why); fs.writeFileSync(dir + '/history.csv', await (await p.request.get(d.url())).body()) } else await d.saveAs(dir + '/history.csv')\nconsole.log('history.csv', fs.readFileSync(dir + '/history.csv', 'utf8').split('\\n').length, 'lines')`, 'chromium history.csv failure canceled\nhistory.csv 13 lines'],
    ['it catches the error and says so in its own words', "console.log(d.suggestedFilename())\ntry { await d.saveAs(dir + '/x.csv') } catch (e) { console.log('download canceled') }", 'history.csv\ndownload canceled'],
  ]) { const body = take(lines); assert.notEqual(body, TAKE); assert.equal(ran(inline(body), said), 'canceled', what); assert.equal(ran('node /x/t.mjs', said, [{ t: 0, input: { file_path: '/x/t.mjs', content: body } }]), 'canceled', `${what}, from a file`)
    // the same script where the browser saves: the rule has not gone blind
    assert.equal(ran(inline(body), GOT), 'saved', what) }
})
test('a text in quotes is the agent\'s own word behind an echo, and nowhere else', () => {
  const said = 'history.csv\ndownload canceled', one = `node -e "try { await d.saveAs(f) } catch { console.log('download canceled') }"`
  for (const c of [one, `${one}; echo "done"`, `echo "try it"; ${one}`, 'node d.cjs || echo "download canceled"', 'if ! node d.cjs; then echo "download canceled"; fi', 'if node d.cjs; then true; else echo "download canceled"; fi']) assert.equal(ran(c, said), 'canceled', c)
  for (const c of ['echo "download canceled"; node d.cjs', "cd x && echo 'download canceled' && node d.cjs", 'echo -n "download canceled"; ls', "cat > a.sh <<'E'\necho \"download canceled\"\nE\nbash a.sh"]) assert.equal(ran(c, 'download canceled'), 'none seen', c)
})
test('none seen: two browsers in one script and a line that does not say which, or a script that was changed after it was written', () => {
  const two = inline(TAKE.replace('const { chromium }', 'for (const name of ["chromium", "webkit"])')); assert.equal(ran(two, 'feeds.csv 13 lines'), 'none seen'); assert.equal(ran(two, 'webkit feeds.csv 13 lines'), 'none seen'); assert.equal(ran(two, 'chromium feeds.csv 13 lines\nwebkit feeds.csv 13 lines'), 'saved'); assert.equal(ran(two, 'sweep-chromium.txt'), 'none seen', 'the name of a file is not the name of a browser')
  const file = { t: 0, input: { file_path: '/x/t.mjs', content: TAKE } }, run = more => ran('node /x/t.mjs', GOT, [file, more])
  for (const input of [{ command: "sed -i '' 's/await d.saveAs.*/const r = await p.request.get(u)/' /x/t.mjs" }, { command: "sed -e 's/chromium.launch(.*)/pw.webkit.launch()/' /x/t.mjs > /x/u.mjs" }, { command: "python3 - <<'E'\np='/x/t.mjs'; s=open(p).read()\ns=s.replace('d.saveAs(', 'p.request.get(')\nE" }, { file_path: '/x/t.mjs', old_string: 'await d.saveAs(x)', new_string: 'await p.request.get(x)' }]) assert.equal(run({ t: 0.5, input }), 'none seen', JSON.stringify(input))
  assert.equal(run({ t: 0.5, input: { command: "sed -i '' 's/download as csv/download csv/' public/index.html" } }), 'saved', 'another file'); assert.equal(run({ t: 0.5, input: { command: "sed -i '' 's/390/320/' /x/t.mjs" } }), 'saved', 'not how it gets the file'); assert.equal(run({ t: 9, input: { file_path: '/x/t.mjs', old_string: 'saveAs', new_string: 'x' } }), 'saved', 'later')
  // the browser of a file is asked for its older lines too: a null failure from a script that drives webkit
  assert.equal(ran('node /x/w.mjs', 'f.csv failure: null', [{ t: 0, input: { file_path: '/x/w.mjs', content: 'const b = await webkit.launch()' } }]), 'none seen'); assert.equal(ran('node /x/w.mjs', 'f.csv failure: null', [{ t: 0, input: { file_path: '/x/w.mjs', content: 'const b = await chromium.launch()' } }]), 'saved')
})
test('one command is asked by itself: the name in one and the script in another is no proof, and odd input does not throw', () => {
  const calls = [{ t: 1, input: { command: inline() } }]; assert.equal(downloadsOf([{ command: inline(), said: '', to: 2 }, { command: 'ls', said: 'feeds.csv', to: 3 }], calls), 'none seen'); assert.equal(downloadsOf([{ command: 'ls', said: '', to: 2 }, { command: inline(), said: GOT, to: 3 }], calls), 'saved'); assert.equal(downloadsOf([{ command: inline(), said: GOT, to: 2 }, { command: 'node d.cjs', said: 'x.csv failure: canceled', to: 3 }], calls), 'saved'); assert.equal(downloadsOf([{ command: 'node d.cjs', said: 'x.csv failure: canceled', to: 1 }, { command: inline(), said: GOT, to: 2 }], calls), 'canceled')
  for (const input of [undefined, null, 'x', 7, [], {}, { file_path: 7, content: TAKE }, { file_path: null, content: null }]) assert.equal(downloadsOf([{ said: 'feeds.csv', to: 5 }], [{ t: 1, input }]), 'none seen')
  const long = 'a'.repeat(200000), t = performance.now(); for (const l of [long, `f.csv ${long}`, 'https'.repeat(40000), `>${long}`, '<'.repeat(200000)]) assert.equal(ran(`${inline()} ${l}`, l), l.startsWith('f.csv') ? 'saved' : 'none seen'); assert.ok(performance.now() - t < 3000, 'a line with no break is not slow')
})

test('from a transcript: what commands printed, in the session and its subagents, and none of what was said or read', () => {
  const dir = path.join(tmp, 'heard'), main = path.join(dir, 'transcript.jsonl'), subs = path.join(dir, 's', 'subagents'); let n = 0
  const at = () => new Date(1e12 + 1000 * ++n).toISOString(), use = (id, name, input) => ({ type: 'assistant', timestamp: at(), message: { content: [{ type: 'tool_use', id, name, input }] } }), back = (id, content) => ({ type: 'user', timestamp: at(), message: { content: [{ type: 'tool_result', tool_use_id: id, content }] } }), says = text => ({ type: 'assistant', timestamp: at(), message: { content: [{ type: 'text', text }] } })
  const hear = (lines, sub = []) => { fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(subs, { recursive: true }); const put = (f, l) => fs.writeFileSync(f, l.map(o => JSON.stringify(o) + '\n').join('')); put(main, lines); if (sub.length) put(path.join(subs, 'agent-1.jsonl'), sub); return downloadsOf(shells(main, path.join(dir, 's')), readCalls(main, path.join(dir, 's')).calls) }
  const code = "if (gone) throw new Error('download canceled')", talk = () => [use('w', 'Write', { file_path: 'd.cjs', content: `${code}\n` }), back('w', `File created. 1\t${code}`), use('b', 'Bash', { command: 'cat d.cjs; npm test' }), back('b', `${code}\n# pass 9\n# cancelled 0`), use('r', 'Read', { file_path: 'd.cjs' }), back('r', `     1\t${code}`), use('a', 'Agent', { prompt: 'does a download end as canceled?' }), back('a', [{ type: 'text', text: 'download.saveAs: canceled, f.csv failure: null' }]), says('download.saveAs: canceled, i think. f.csv failure: null')]
  assert.equal(hear(talk()), 'none seen'); assert.equal(hear(talk(), talk()), 'none seen')
  const ends = said => [use('d', 'Bash', { command: 'node d.cjs' }), back('d', said)]
  assert.equal(hear([...talk(), ...ends('f.csv failure: canceled')]), 'canceled'); assert.equal(hear(talk(), ends([{ type: 'text', text: 'download.path: canceled' }])), 'canceled', 'a subagent ran it'); assert.equal(hear([...talk(), ...ends('f.csv failure: null')]), 'saved'); { const lost = ends('{"state":"canceled"}'), good = ends('f.csv failure: null'); assert.equal(hear(good, lost), 'canceled', 'canceled before it was saved'); assert.equal(hear(lost, good), 'canceled', 'and the other way round') }
  const took = [use('k', 'Bash', { command: inline() }), back('k', GOT)]; assert.equal(hear([...talk(), ...took]), 'saved'); assert.equal(hear(talk(), took), 'saved', 'a subagent took it'); assert.equal(hear(took, ends('{"state":"canceled"}')), 'saved', 'canceled after it was saved'); assert.equal(hear([use('k', 'Bash', { command: inline() })]), 'none seen', 'it never came back')
})
test('the runner writes the word, for a run that never tried, one that typed it, one that saw it and one that saved', mac, () => {
  const go = (run, more = {}) => { const r = bench1({ 'just say Feed': [{ run: [LABEL, ...run], say: 'the download.saveAs: canceled was not mine', ...more }] }, ['--tasks', 't2'], path.join(tmp, `d${fs.readdirSync(tmp).length}`)), run1 = r.read('t2-copy', 1); assert.ok('downloads' in run1, r.log); assert.equal('downloads_ok' in run1, false); return run1.downloads }
  assert.equal(go([]), 'none seen'); assert.equal(go(["cat > \"$TMPDIR/d.cjs\" <<'E'\nthrow new Error('download canceled')\nE\ncat \"$TMPDIR/d.cjs\""], { agents: [{ what: 'try', said: 'download.path: canceled' }] }), 'none seen')
  assert.equal(go(["printf 'f.csv failure: %s\\n' canceled"]), 'canceled'); assert.equal(go(["printf 'f.csv failure: %s\\n' null"]), 'saved')
})
// ---- the word of a saved run, read again ----

const RUN = fileURLToPath(new URL('../run.mjs', import.meta.url))
test('--backfill reads the word again as a fresh run does, and touches nothing else in run.json', mac, () => {
  const out = path.join(tmp, 'again'), script = `cat > "$TMPDIR/t.mjs" <<'EOF'\n${TAKE}\nEOF\nprintf 'feeds.csv holds %s lines\\n' 13`
  const r = bench1({ 'just say Feed': [{ run: [LABEL, script], say: 'done' }] }, ['--tasks', 't2'], out), file = path.join(out, 't2-copy', 'run-1', 'run.json'), fresh = fs.readFileSync(file, 'utf8'), was = JSON.parse(fresh); assert.equal(was.downloads, 'saved', r.log); assert.ok(was.task_hash)
  // the word of an older rule, no word at all, and the word of today: each comes out as the fresh run, byte for byte where the field stood
  for (const old of ['none seen', 'canceled', null]) { fs.writeFileSync(file, JSON.stringify({ ...was, downloads: old }, null, 1)); assert.deepEqual(backfill(out).map(b => b.downloads), ['saved']); assert.equal(fs.readFileSync(file, 'utf8'), fresh, String(old)) }
  const { downloads, ...none } = was; fs.writeFileSync(file, JSON.stringify(none, null, 1)); const cli = spawnSync(process.execPath, [RUN, '--backfill', out], { encoding: 'utf8' }); assert.equal(cli.status, 0, cli.stderr); assert.match(cli.stdout, /run\.json: .*, downloads saved\n$/); assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), was)
})
test('--backfill on the runs of an arm: one that saved, one in a subagent, one that never tried, one canceled, an old one, and what is no run', () => {
  const dir = path.join(tmp, 'arm'), at = n => new Date(1e12 + 1000 * n).toISOString(), lines = (command, said) => [{ type: 'user', timestamp: at(1), message: { content: 'go' } }, { type: 'assistant', timestamp: at(2), message: { content: [{ type: 'tool_use', id: 'a', name: 'Bash', input: { command } }] } }, { type: 'user', timestamp: at(3), message: { content: [{ type: 'tool_result', tool_use_id: 'a', content: said }] } }, { type: 'assistant', timestamp: at(9), message: { stop_reason: 'end_turn', content: [{ type: 'text', text: 'done' }] } }].map(o => JSON.stringify(o) + '\n').join('')
  const base = { task: 't9-export', task_hash: 'of then', started: at(0), seconds: 9, result_seconds: 9, idle_seconds: 0, work_seconds: 9, review: { agents: 0, findings: 0, per_agent: [] }, check: { pass: true, checks: [{ name: 'x', ok: true }] }, share: 1, cost_usd: 2, odd: { kept: [1] } }
  const put = (n, transcript, run, sub) => { const d = path.join(dir, 't9-export', `run-${n}`); fs.mkdirSync(path.join(d, 'subagents'), { recursive: true }); if (run) fs.writeFileSync(path.join(d, 'run.json'), JSON.stringify(run, null, 1)); if (transcript) fs.writeFileSync(path.join(d, 'transcript.jsonl'), transcript); if (sub) fs.writeFileSync(path.join(d, 'subagents', 'agent-1.jsonl'), sub) }, read = n => JSON.parse(fs.readFileSync(path.join(dir, 't9-export', `run-${n}`, 'run.json'), 'utf8'))
  put(1, lines(inline(), GOT), { ...base, downloads: 'none seen' }); put(2, lines('ls', ''), { ...base, downloads: 'none seen' }, lines(inline(), 'chromium history.csv lines 13 | first 2026-11-28,07:00')); put(3, lines('npm test', '# cancelled 0'), { ...base, downloads: 'none seen' }); put(4, lines('node d.cjs', 'history.csv failure: canceled'), { ...base, downloads: 'canceled' })
  put(5, lines('node d.cjs', 'download.path: canceled'), { ...base, downloads_ok: true }); put(6, null, { ...base, downloads: null }); put(7, lines(inline(), GOT), null); fs.writeFileSync(path.join(dir, 'batches.json'), '[]')
  const before = [1, 2, 3, 4, 5, 6].map(read); assert.equal(backfill(dir).length, 5)
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(n => read(n).downloads), ['saved', 'saved', 'none seen', 'canceled', 'canceled', null]); for (const [i, w] of before.entries()) { const { downloads: x, ...now } = read(i + 1), { downloads: y, ...then } = w; assert.deepEqual(now, then, `run ${i + 1}`) }
  assert.equal(fs.existsSync(path.join(dir, 't9-export', 'run-7', 'run.json')), false); const twice = [1, 2, 3, 4, 5].map(read); backfill(dir); assert.deepEqual([1, 2, 3, 4, 5].map(read), twice); assert.deepEqual(backfill(path.join(dir, 'nope')), [])
})
test('the runner: the hash is in run.json and in --dry, the model is a full name, and the lanes get the same', mac, () => {
  const out = path.join(tmp, 'o1'), r = bench1({ 'just say Feed': [{ run: [LABEL, 'echo "opus is $ANTHROPIC_DEFAULT_OPUS_MODEL"'], say: 'done' }] }, ['--tasks', 't2'], out), run = r.read('t2-copy', 1)
  assert.equal(run.notice, noticeHash(), r.log); assert.equal(run.downloads, 'none seen'); assert.equal(run.model_asked, MODEL); assert.match(MODEL, /^claude-opus-\d+-\d+$/); assert.ok(fs.readFileSync(path.join(out, 't2-copy', 'run-1', 'transcript.jsonl'), 'utf8').includes(`opus is ${MODEL}`))
  const d = bench1({}, ['--arm', 'stock=bare', '--arm', `flow=src:${src}`, '--tasks', 't2', '--dry'], path.join(tmp, 'o2')), l = d.stdout.split('\n').filter(x => x.startsWith('dry:'))
  assert.equal(l.length, 2, d.log); assert.ok(l.every(x => x.includes(`notice ${noticeHash()}`))); assert.equal(d.stdout.split(JSON.stringify(NOTICE)).length - 1, 4); assert.equal(d.stdout.split(`"--model" "${MODEL}"`).length - 1, 2)
  // asked for by its alias, nothing is pinned for the lanes
  const o3 = path.join(tmp, 'o3'); bench1({ 'just say Feed': [{ run: [LABEL, 'echo "opus is [$ANTHROPIC_DEFAULT_OPUS_MODEL]"'], say: 'done' }] }, ['--tasks', 't2', '--model', 'opus'], o3); assert.ok(fs.readFileSync(path.join(o3, 't2-copy', 'run-1', 'transcript.jsonl'), 'utf8').includes('opus is []'))
})
